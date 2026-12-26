# B8d Validar identidad compartida sin regresiones

## Goal
Aplicar el nuevo enfoque aprobado para terminar B8 sin debilitar pruebas ni alterar memoria nativa.

## Areas
- `src/project-scope.ts`
- `src/mem.ts`
- `src/mcp/tools.ts`
- `test/`
- `docs/inicio-agentes.md`
- `docs/cliente-mem.md`
- `docs/mcp.md`
- `dist/`

## Scenarios
- **Given** los tests anteriores, **When** se revisan y ejecutan, **Then** se preserva la prueba original de dos repositorios con el mismo nombre sin configuración y se añade por separado la de nombres distintos configurados. No quitar ni debilitar aserciones existentes.
- **Given** dos clones de distinto nombre e identidad local igual a `project:compartido`, distinta de ambos nombres, **When** se guarda por CLI y se busca, propone y solicita contexto por MCP, **Then** se obtiene el mismo recuerdo ficticio, se incluye general y se excluye otro proyecto. HTTP/SQLite reales aislados y token ficticio; limpiar.
- **Given** identidad local distinta al nombre del directorio, **When** Claude SessionStart y Pi procesan el contexto, **Then** entregan el recuerdo esperado como no confiable; ante servidor inaccesible no bloquean. Usar SDK Pi y proveedor simulado, sin apps reales ni producción.
- **Given** ausencia real de Git frente a Git/config dañado o inaccesible en un checkout, **When** se usa scope explícito en CLI/MCP, **Then** se conserva el uso explícito fuera de Git y los fallos en checkout no permiten usar otro proyecto. Reproducir con fixtures aislados; si no puede distinguirlos sin cambiar el contrato, reportar bloqueo.
- **Given** las pruebas, **When** se ejecuta `npm run build` y `npm_config_cache=/tmp/flucastr-b8-cache-ONQm5P/cache node --test dist/test/mem.test.js dist/test/mcp.test.js dist/test/agent-start.test.js dist/test/pi-context.test.js dist/test/project-scope.test.js` y cualquier test nuevo, **Then** pasan sin debilitar expectativas.

## Notes
Existe un resolver local preliminar; corregir únicamente defectos demostrados. No cambiar autorización del servidor ni memoria nativa. Sin Docker, servicios reales, credenciales o configuración Git real. Reutilizar caché aislada existente; el planner la limpiará. Usar `/usr/bin/git`, `/run/user/1000/fnm_multishells/2030505_1798243019054/bin/npm` y `/run/user/1000/fnm_multishells/2030505_1798243019054/bin/node`. Documentar evidencia, intentos y limpieza de fixtures en `docs/handoffs/B8d.report.md` conforme a `/home/franco/.flucastr/kit/templates/report.md`, menos de 2500 bytes.
