# B8f Restaurar regresión de Claude con clones homónimos

## Goal
Restaurar la comprobación de extremo a extremo de Claude SessionStart sustituida en B8c, conservando separadamente el nuevo caso de identidad compartida configurada.

## Areas
- `test/agent-start.test.ts`
- `dist/`

## Scenarios
- **Given** dos repositorios Git aislados con igual nombre de raíz y sin configuración `flucastr-memory.scope`, servidor HTTP/SQLite real y recuerdos sintéticos, **When** se ejecuta el hook Claude SessionStart en cada repositorio, **Then** ambos reciben los mismos recuerdos del proyecto y generales y excluyen otro proyecto, como en el test original previo a B8. Comprobar contenido efectivo, no solo el resolver.
- **Given** repositorios de nombres diferentes con identidad explícita compartida, **When** se ejecuta el test existente, **Then** sigue verificando los mismos casos sin quitar ni debilitar aserciones.
- **Given** todos los tests, **When** ejecutas `npm run build` y `npm_config_cache=/tmp/flucastr-b8-cache-ONQm5P/cache node --test dist/test/mem.test.js dist/test/mcp.test.js dist/test/agent-start.test.js dist/test/pi-context.test.js dist/test/project-scope.test.js`, **Then** pasan todos.

## Notes
Usar fixtures sintéticos y temporales con limpieza en finally. No tocar producción ni memoria nativa. Registrar evidencia y limpieza en `docs/handoffs/B8f.report.md` usando `/home/franco/.flucastr/kit/templates/report.md`, menos de 2500 bytes. Mantener la caché temporal del planner.
