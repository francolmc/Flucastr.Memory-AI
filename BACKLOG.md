# Backlog

Living document maintained by the planner. Priority is MoSCoW; order within a section is priority.

## Must

## Should

- [ ] B17 Validar y documentar agentes prioritarios uno por uno
- [ ] B18 Simplificar la distribución e instalación del cliente
- [ ] B19 Definir copia independiente y alertas de backup
- [ ] B16 Evaluar y, si se aprueba, implementar acceso MCP remoto seguro

## Could

- [ ] B21 Evaluar la relevancia del contexto inicial preservando FTS5
- [ ] B22 Ampliar soporte a agentes y plataformas elegidos con pruebas reales


## Won't

- [ ] B26.3 Validación formal del primer handoff del hook — alcance fallido; excluida del cierre reducido autorizado, sin declarar validado ese handoff.

## Done

- [x] B20 Conexión, estadísticas y límites de evidencia corregidos y contrastados con código y registros; prueba documental 7/7, sin nueva validación real. Contexto conservado en las guías y README.

- [x] B15 Matriz de confianza y permisos y alcance Git contrastados con código y 10 pruebas ficticias; seguridad real no validada. Contexto preservado en `docs/confianza-permisos.md`.

- [x] B13 Claude real en Mac propuso dato ficticio, Franco lo confirmó en WSL y Pi real lo recuperó sin pegarlo en la sesión; hubo copia intermedia y ajustes de sandbox. Backup, reinicios y hook Claude sin verificar; contexto en `docs/project.md` y fricción en `docs/memory.md`.

- [x] B12 Avisos de estado Claude/Pi y continuidad ante fallos validados localmente con datos ficticios; visualización real no verificada. Contexto en `docs/inicio-agentes.md`; fricción de mutación en `docs/memory.md`.

- [x] B11 Guías manuales Claude Code y Pi y pruebas con datos ficticios validadas; aplicaciones reales y recorrido entre equipos sin verificar (B13). Contexto conservado en `docs/conectar-agentes.md`.

- [x] B14 Backup restaurado y buscado mediante servidor aislado, fuente y copia intactas; guía y suite validadas con datos ficticios. Host real no verificado; contexto en `docs/operacion-wsl.md`.

- [x] B10 Preparación de servicio y backup validada con datos ficticios y 110 pruebas, sin sobrescribir; instalación real no verificada. Franco aceptó cierre sin mutaciones; primer handoff sin aceptación formal. Fricción conservada en `docs/memory.md`.

- [x] B27 Preparación aislada documentada en `docs/pruebas-offline.md` y validada desde caché vacía con 107 pruebas; requiere registro npm, no garantiza suite totalmente offline ni uso real; sin contexto adicional que preservar.

- [x] B26 Cierre de alcance reducido autorizado: documentos, doctor, pruebas aisladas e integración y activación local comprobados; primer handoff sin validación formal, equivalencia y cobertura total no garantizadas; detalle en `docs/archive/tasks/B26.md`.

- [x] B9 `mem doctor` validado con 107 pruebas y servidor ficticio; guía en `docs/cliente-mem.md`; permisos generales y recorrido real no verificados, este último en B13
