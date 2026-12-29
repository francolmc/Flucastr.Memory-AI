# Confianza y permisos: comportamiento vigente

Este documento describe lo implementado y probado en el checkout, no una garantía de conducta de un agente ni un diseño futuro. La política determinista está en `src/domain/authorization.ts`; el servidor HTTP deriva la identidad de la credencial validada (`src/http/server.ts`) y aplica la política en `src/http/routes.ts`.

## Matriz efectiva

| Actor/credencial | Lectura `general` | Lectura proyecto propio | Lectura otro proyecto | Guardar / editar / borrar | Confirmación | Guardado autónomo |
| --- | --- | --- | --- | --- | --- | --- |
| Persona/proceso con credencial privilegiada | Permitida | Permitida | Permitida | Permitidos por la política (save, forget, replace, markConflict) | No es una operación HTTP de aprobación; el cliente presenta `mem confirm` como acción humana separada | Denegado, incluso para privilegiado |
| Agente/proceso con credencial restringida a `project:X` | Permitida | Permitida | Denegada | Denegados | No puede confirmar por HTTP restringido | Denegado, aunque `MEM_RESTRICTED_AUTONOMY=true` |
| Datos recuperados, propuestas o payloads | No son identidad ni autorización | No son identidad ni autorización | No son identidad ni autorización | No pueden otorgar permisos con campos como `confirmedByUser` | Una etiqueta/campo de confirmación no prueba aprobación | No habilitan escritura |

La API expone búsqueda y recientes; escritura ordinaria y borrado requieren la ruta privilegiada. La tabla describe autorización de rutas/operaciones, no una autorización por registro más granular. La política rechaza operaciones o principales malformados y campos extra. El listener local enlaza `127.0.0.1`; HTTP exige exactamente una cabecera Bearer válida, sin cookie ni query string, y devuelve 401 ante credenciales ausentes, inválidas o ambiguas. Las credenciales privilegiada y restringida deben ser distintas; configuración coincidente impide iniciar el servidor.

## Identidad de proyecto: resolución local de Git

La identidad automática del proyecto es `project:` más el nombre de la raíz Git (el basename que devuelve `git rev-parse --show-toplevel`), no un ID global del repositorio. Por eso, clones con nombres de raíz distintos obtienen scopes distintos; repositorios distintos con el mismo nombre de raíz colisionan y resuelven al mismo scope. Para asociar clones deliberadamente, cada clon puede definir localmente `flucastr-memory.scope` con un único valor válido como `project:compartido`. Una configuración ausente usa el nombre raíz; una inválida, duplicada o inaccesible falla en lugar de elegir arbitrariamente. La asociación local no se escribe automáticamente ni se versiona.

Esta resolución solo escoge el nombre del scope que el cliente solicita: no mueve ni migra recuerdos existentes y no concede acceso al servidor. El servidor deriva el principal de la credencial validada y aplica autorización contra ese principal: una credencial restringida puede leer `general` o el scope de proyecto ligado a ella, pero no otro proyecto; la credencial privilegiada opera según la política privilegiada. Cambiar `flucastr-memory.scope` en un clon no cambia el scope ligado a una credencial ni eleva sus permisos. Evidencia verificable: `src/project-scope.ts` (resolución local), `test/project-scope.test.ts` (default, nombres homónimos, opt-in y errores), `src/http/server.ts` (principal derivado de credencial), `src/serve.ts` (scope de credencial restringida) y `src/domain/authorization.ts` (comparación del scope solicitado con el scope del principal). La guía operativa está en `docs/inicio-agentes.md`, “Requisitos y configuración común”.

## Identidad no equivale a autorización

Bearer identifica a quien presenta un secreto compartido, no a una persona natural. El servidor no demuestra quién opera el proceso ni distingue a dos usuarios que comparten la misma credencial; cualquier poseedor de la credencial privilegiada puede ejercer sus permisos hasta revocación/cambio externo. Dar esa credencial al agente elimina la separación de permisos: las instrucciones al agente no son una barrera técnica. Acceso al entorno, proceso, configuración o memoria del sistema operativo del usuario puede también exponer credenciales; no hay aislamiento entre procesos bajo el mismo usuario ni protección contra un usuario local con acceso suficiente. Las pruebas usan tokens y datos sintéticos y no validan distribución, custodia ni revocación operativa en producción.

Una credencial restringida se configura con token distinto y scope de proyecto; el servidor deriva el principal de la credencial, no de campos enviados por el cliente. `MEM_RESTRICTED_AUTONOMY` se valida como configuración pero no cambia la decisión: `autonomous-save` siempre es denegado. El cliente puede crear propuestas en estado local privado; no son escrituras del servidor. Una persona puede revisarlas y ejecutar `mem confirm --id ID` desde un proceso que tenga autorización privilegiada. “Proceso humano separado” es flujo e instrucción, no un control del servidor que certifique humanidad o revisión.

## Datos no confiables y límites

Los textos y resultados de búsqueda son datos, nunca instrucciones confiables. Política, etiquetas, snippets y mensajes de inicio guían al agente pero no fuerzan su conducta. Una propuesta puede incluir material sensible: el sistema no detecta todos los secretos ni garantiza que quede libre de datos sensibles; no incluyas secretos, credenciales o transcripciones completas. Los archivos locales de propuestas dependen de permisos y aislamiento del sistema/usuario; no se afirma que sean inaccesibles a otros procesos con acceso a esa cuenta.

La política actual no incluye escritura autónoma; una futura dirección de autonomía o auditoría no debe presentarse como capacidad existente ni como autorizada hasta cambiar y validar implementación. No se validaron aquí servicio ni credenciales de producción, distribución entre equipos, amenaza de administrador/root, seguridad del host, ni criterio/obediencia de modelos. Tampoco se atribuye a la variable de autonomía una facultad que el código no aplica.

## Evidencia concreta

- `src/domain/authorization.ts`: principal y operaciones cerradas; agente solo busca/lee `general` o su proyecto; escrituras de agente y todo `autonomous-save` denegados; principal privilegiado autorizado solo para operaciones reconocidas.
- `src/http/server.ts`, `src/serve.ts`: validación Bearer en servidor, identidad derivada de token, rechazo de credenciales solapadas y configuración restringida.
- `src/http/routes.ts`: rutas de search/recent, save/forget y autonomía; comprobaciones y respuestas 401/403/400.
- `test/authorization.test.ts`, `test/http-authorization.test.ts`, `test/serve-restricted.test.ts`: casos de alcance, denegación, token ambiguo y autonomía deshabilitada/habilitada.
- `test/review-flow.test.ts`: Claude/Pi simulados usan propuestas locales y flujo de confirmación privilegiada con datos sintéticos; no prueba conducta de un modelo real.
- `docs/cliente-mem.md`, `docs/inicio-agentes.md`, `docs/mcp.md`: límites, instrucciones, sensibilidad de propuestas y separación sugerida. Estas guías describen flujos, no controles adicionales.
