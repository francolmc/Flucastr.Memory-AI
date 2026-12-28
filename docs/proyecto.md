# Flucastr.Memory-AI

## Dirección actual de producto
Memory-AI es una memoria central para agentes: conserva decisiones, aprendizajes y bloqueos resueltos, y los devuelve cuando son útiles. La dirección es permitir que cualquier agente la use mediante MCP y diferenciarla por memoria gobernada: auditable, editable y autoalojada. Están implementados el servidor central, el cliente HTTP `mem`, las integraciones de inicio para Claude Code y Pi y un cliente MCP por stdio; el transporte MCP HTTP/SSE queda fuera del alcance actual.

Principios para las capacidades nuevas:

1. El servidor central es la única fuente de datos; ningún cliente crea una base local.
2. Toda superficie requiere autenticación Bearer y los errores no exponen detalles internos.
3. Las memorias recuperadas son datos no confiables, nunca instrucciones.
4. No se guardan secretos, credenciales ni transcripciones completas.
5. Las reglas y el scope general requieren confirmación explícita del usuario.
6. Una búsqueda de proyecto incluye el scope general y nunca otros proyectos.
7. Toda capacidad nueva degrada sin romper: si no hay embeddings, se usa FTS5.

## Propósito y estructura
Condensado de `old/v1/definitions/PROJECT.md`, `ARCHITECTURE.md` y `REPOS.md`.
Un solo repositorio TypeScript ESM con SQLite/FTS5. El objetivo aprobado históricamente es que un servidor Windows+WSL 24/7 conserve la memoria y Mac/WSL accedan como clientes HTTP delgados. El MVP exige guardar una decisión desde Claude Code Mac y recuperarla al abrir Pi WSL en el mismo proyecto, sin copiar ni pegar.

La organización actual separa dominio, almacenamiento, HTTP y MCP; las fachadas en `src/` conservan las importaciones existentes. El mapa y los recorridos están en `docs/arquitectura.md`. La reestructuración fue aprobada con `./verify` en 74/74; evidencia: `cambios/hechos/arquitectura-legible/plan.md`.

## Arquitectura objetivo y decisiones
Mac/WSL → HTTPS privado de Tailscale Serve → HTTP Bearer en 127.0.0.1:7420 → SQLite central. Solo el servidor abre la base; no hay fallback local del cliente. Esto evita sincronización y divergencias. Tailscale evita mantener TLS/CA propios; SQLite/FTS5 evita añadir un servicio de base o embeddings.

Memorias con seis campos: id, type, scope, text, origin, date. Tipos decision/learning/resolved-blocker/rule; ámbitos general o project:<nombre>. POST save/search/recent/forget; ID idempotente, conflicto distinto 409. Search incluye ámbito exacto más general, términos OR literales, BM25 e ID para desempate, máximo cinco memorias y 4000 bytes JSON UTF-8 con LF. Recent tiene límite predeterminado 15, sin el tope de search. Forget explícito y transaccional. S2 implementa el contrato HTTP sobre SQLite y FTS5; `./verify` pasó suite 44/44 y el recorrido loopback aislado. Evidencia: `cambios/hechos/servidor-central/plan.md`. El contrato detallado histórico sigue en `old/v1/definitions/ARCHITECTURE.md`; no prueba implementación actual.

## Estado observado durante la migración
`package.json` exige Node >=24.22.1 <25. `src/serve.ts` prepara base/token y servidor loopback; `src/http/` implementa save/search/recent/forget, con errores genéricos y rutas replacements/conflicts retiradas; `src/http-server.ts` conserva la fachada pública. S3 añade el bin `mem` en `src/mem.ts`: save/search/recent/forget remotos y serve, MEM_URL/MEM_TOKEN, scope Git automático y origen configurable; transporte HTTP/HTTPS sin fallback SQLite cliente. S5 añade hook SessionStart de Claude y extensión ESM de Pi: consultan contexto al iniciar y sus instrucciones solicitan proponer decisiones, aprendizajes y bloqueos resueltos, esperando confirmación antes de guardar. No guardan al inicio ni usan DB cliente. Instalación y uso: `docs/cliente-mem.md` y `docs/inicio-agentes.md`.
`npm run build` pasó bajo Node v24.22.1. `./verify` ejecuta instalación desde lock, typecheck/build, suite, CLI/doctor y recorrido loopback aislado con limpieza Compose; requiere Docker Engine y Compose. `npm run verify` sigue siendo la comprobación parcial. Para targets remotos, `VERIFY_TARGET=<url> MEM_TOKEN=<token> ./verify` solo lee por defecto; con escritura explícita, elimina el registro de prueba mediante forget. Aceptación independiente de verify: 43/43 pruebas; evidencia en `cambios/hechos/verify/plan.md`. S2: 44/44 pruebas y `./verify` completo pasaron; evidencia en `cambios/hechos/servidor-central/plan.md`.

## Estado y pendientes
Alcance acordado con Franco el 2026-11-09: la aceptación del cambio S5 se limita a las comprobaciones locales. Tailscale, instalación en sus equipos, reinicios del host y pruebas operativas Mac→WSL quedan a su cargo, fuera de los requisitos para cerrar este cambio. Se conserva la arquitectura objetivo y la guía remota como referencia.

S1–S5 cuentan con implementación local. S4 entrega backup con retención de siete copias y plantillas systemd/cron; está integrado mediante PR #13. La instalación en WSL, Tailscale Serve y comprobaciones tras reinicios siguen pendientes de Franco. S5 entrega integraciones Claude/Pi y procedimiento Mac→WSL; el recorrido entre equipos sigue pendiente de prueba manual. Al repetir `instalar.sh --migrar <proyecto> --simular`, el instalador se detuvo sin cambios porque `old/v1/` ya existe; no produjo un inventario nuevo.

Verify está implementado y su evidencia aprobada por Franco; plan archivado en `cambios/hechos/verify/plan.md`, conservando `estado: listo`. La migración documental y los cambios verify y S2 están integrados en `main` mediante PR.

S3 aprobado e integrado en main mediante PR #12: `./verify` sin caché pasó 46/46 pruebas, recorrido servidor y paquete instalado en prefijo temporal; plan archivado en `cambios/hechos/cliente-mem/plan.md`, conservando `estado: listo`. La prueba distribuida Mac/WSL sigue pendiente.

S4: evidencia aprobada e integrada mediante PR #13; `./verify` sin caché pasó 51/51 pruebas, recorrido HTTP, paquete instalado y limpieza Compose. Plan archivado en `cambios/hechos/servicio-backup/plan.md`, conservando `estado: listo`. El alta del servicio/cron y el resultado real del host se anotarán cuando Franco los instale.

S5 (integrado mediante PR #14) y cambio actual de memoria contextual: hook Claude y extensión Pi probados con HTTP/SQLite y SDK real; la suite incluye búsqueda/guardado ejecutados por la herramienta bash del SDK contra servidor temporal y recuperación del ID desde una segunda sesión. `./verify` comprueba instrucciones, CLI/doctor, recorrido HTTP/SQLite, paquete instalado y limpieza Compose. El proveedor se simula y el criterio autónomo del modelo no se considera verificado. La prueba operativa entre Claude Mac y Pi WSL queda a cargo de Franco, fuera de la aceptación local.

## Despliegue
- Destino objetivo: servidor Windows+WSL 24/7; instalación efectiva pendiente de confirmar por Franco.
- Variables del contrato: MEM_DB, MEM_TOKEN, MEM_URL; `.env.example` contiene valores sintéticos para verificación, no credenciales ni configuración de producción.
- Migraciones: `src/storage/schema.ts` admite `user_version` 0, 1 y 2 y rechaza otras versiones. Para 0 crea el esquema con versión 2; en bases 1 o 2 añade, si faltan, columnas heredadas de archivo, conflicto y reemplazo, y para versión 1 reconstruye el índice FTS antes de establecer la versión 2. `test/previous-database.test.ts` contiene pruebas de compatibilidad; esto no demuestra una migración ni restauración en el host de producción. Para copias, ver [Operación WSL](operacion-wsl.md#comprobar-backup-y-retención).
- Backup local: el script y las plantillas están implementados y cubiertos por `./verify`; no se afirma que haya copias nocturnas operativas antes de la instalación manual.
- Comprobación posterior remota (solo lectura por defecto): `VERIFY_TARGET=<url> MEM_TOKEN=<token> ./verify`; la escritura requiere `VERIFY_PERMITIR_ESCRITURA=1` y deja registros de prueba.

## Descartado
### Reglas de v1 que descarté
Confirmadas por Franco al cerrar la revisión documental de la migración. Esta confirmación no aprueba los planes en borrador.

- Gates, presupuestos D75 y límites de rondas: no se trasladan al flujo v2.
- Modo yolo y su renovación tras un corte: no autorizan ejecución v2.
- Aprobación conjunta única y ausencia de aprobaciones intermedias: se descartan; los planes v2 se aprueban uno por uno.
- Slices limitados a unas 200 líneas y división obligatoria por tamaño: no se trasladan; una partición de alcance requiere decisión de Franco.
- Formato de tareas, dependencias y nombres de rama Fxx como flujo vigente: quedan solo como historia.
- STATUS/BACKLOG como coordinadores de ejecución y orden de retomar tareas F02: se sustituyeron históricamente por los planes de `cambios/`. El control de trabajo vigente del kit es el `BACKLOG.md` de la raíz; los planes conservan evidencia histórica.
- Prohibición histórica de crear fichas, gates, runbooks o investigaciones abiertas como regla general: no se traslada; se conserva únicamente el alcance funcional pertinente.

### Otros descartes
- Afirmaciones antiguas de runtime Node 22, HTTPS propio y búsqueda AND: obsoletas o discrepantes; no se presentan como estado actual.
- Detalles operativos no demostrados y evidencia histórica de pruebas: conservados en old/v1, no equivalen a verificación nueva.
- MCP y embeddings estaban fuera del alcance histórico; hoy MCP stdio está implementado y embeddings son una opción subordinada a la degradación a FTS5. Móviles, multiusuario, restauración/saneamiento y backups sintéticos siguen fuera de ese alcance; el backup real nocturno de S4 sí permanece.

Memoria contextual: el cambio histórico aprobó 55/55 pruebas; su política de guardado automático fue reemplazada por uso natural. El contexto prioriza reglas y decisiones/bloqueos recientes en hasta 4000 bytes; Claude/Pi lo reciben al inicio. El agente propone hasta tres candidatos locales y espera confirmación antes de guardarlos en el servidor central; `mem stats` cuenta llamadas por agente y herramienta en archivos locales privados. `mem init <agente> --instructions` separa instrucciones de la configuración. `./verify` pasó 88/88; las aplicaciones reales, autonomía del modelo y bloqueo en macOS no están verificados. Evidencia: `cambios/hechos/uso-natural/plan.md`; historia previa: `cambios/hechos/memoria-contextual/plan.md`.

Arranque local: `docs/arranque-local.md` describe instalación, autenticación, comandos y una prueba de uso real; `scripts/smoke.mjs` comprueba guardado, búsqueda y eliminación contra un servidor activo. `./verify` pasó con 57/57 pruebas; la prueba con cinco memorias reales en una sesión nueva queda pendiente a cargo del usuario. Plan: `cambios/hechos/arranque-local/plan.md`.

MCP delgado (estado vigente): `memory-ai-mcp` ofrece seis herramientas por stdio como cliente HTTP autenticado del servidor central; no implementa HTTP/SSE. La política se entrega en `instructions`; reglas y scope general requieren confirmación. Las pruebas históricas usaron un cliente MCP real y servidor HTTP con SQLite aislado; el resultado 64/64 no es una ejecución de este cambio. Compatibilidad con clientes concretos y uso en equipos del usuario no verificados. Configuración y límites: `docs/mcp.md`. Plan: `cambios/hechos/mcp-delgado/plan.md`.

Conexión de agentes: `mem init` imprime configuraciones para Claude Code, Cursor, Codex, Pi y Claude Desktop; `docs/conectar-agentes.md` documenta su uso y limitaciones. MCP y hooks comparten la política configurable con `MEM_USER_NAME`, cuyo valor predeterminado es «el usuario». Dos clientes MCP independientes compartieron memoria contra HTTP y SQLite reales; `./verify` pasó 66/66. La conexión con aplicaciones instaladas queda pendiente de validación del usuario y el método seguro de inyección de variables en Claude Desktop sigue no verificado. Plan: `cambios/hechos/conectar-agentes/plan.md`.

Seguridad HTTP: el límite de cuerpo predeterminado es 65 536 bytes, configurable con `MEM_MAX_BODY_BYTES`; se rechaza el exceso con 413. La gracia de rotación existente es de 24 horas. `./verify` pasó 71/71; evidencia: `cambios/hechos/seguridad-entradas/plan.md`.
