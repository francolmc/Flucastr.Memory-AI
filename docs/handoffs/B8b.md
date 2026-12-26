# B8b Completar identidad compartida y validar

## Goal
Corregir el intento previo de B8 y demostrar los escenarios aprobados, sin cambiar la memoria nativa de los agentes.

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
- **Given** dos clones aislados de nombres distintos con `git config --local flucastr-memory.scope project:compartido`, **When** CLI guarda y MCP consulta, propone y obtiene contexto, **Then** comparten solo ese proyecto y general; otro proyecto queda excluido. Probar HTTP y SQLite reales en loopback con token y datos ficticios y limpiar recursos temporales.
- **Given** esos clones y la integración de Claude/Pi, **When** empieza una sesión, **Then** cada integración entrega el recuerdo ficticio marcado no confiable; si falla servidor no bloquea. Probar sin proveedor real de modelo.
- **Given** ajuste ausente, sin Git, inválido, duplicado o inaccesible, **When** CLI/MCP reciben scope implícito o explícito, **Then** conservan compatibilidad solo si no hay ajuste o Git; ante ajuste inválido, duplicado o inaccesible fallan cerrados sin usar otro proyecto. MCP sigue rechazando un proyecto distinto al configurado, sin cambiar autorización del servidor.
- **Given** los cambios, **When** se ejecutan `npm run build` y `node --test dist/test/mem.test.js dist/test/mcp.test.js dist/test/agent-start.test.js dist/test/pi-context.test.js` más pruebas nuevas, **Then** pasan sin debilitar aserciones. Registrar cada prueba y resultado.
- **Given** la documentación, **When** se configuran ambos clones, **Then** explica `git config --local flucastr-memory.scope project:compartido`, precedencia, ausencia de migración y de autorización por proyecto, y coexistencia con memoria nativa.

## Notes
Primer intento: compilación OK, sin pruebas nuevas; suite 18 pass, 1 fail: falta `zod-to-json-schema@3.25.2` en caché offline de Pi. Sin omitir la prueba, preparar caché temporal desde `package-lock.json`, sin cambiar dependencias ni configuración global; si no hay paquetes, reportar bloqueo. Limpiar temporales.

Defecto reproducido: con `flucastr-memory.scope=invalid`, `mem context --scope project:otro` intentó conectar en vez de rechazar el scope. Hipótesis: configuración inválida se confunde con ausencia de Git; distinguir estados en CLI y MCP. Comprobar también valores repetidos/vacíos y fallos de Git; no revelar rutas o secretos. No escribir configuraciones reales. No Docker, producción, credenciales ni otros cambios. Git `/usr/bin/git`, npm `/run/user/1000/fnm_multishells/2030505_1798243019054/bin/npm`, Node `/run/user/1000/fnm_multishells/2030505_1798243019054/bin/node`. Informe `docs/handoffs/B8b.report.md` según `/home/franco/.flucastr/kit/templates/report.md`, menos de 2500 bytes.
