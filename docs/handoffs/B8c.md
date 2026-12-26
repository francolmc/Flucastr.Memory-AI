# B8c Validar recorrido de identidad compartida

## Goal
Completar la prueba de extremo a extremo que faltó en B8/B8b, corrigiendo solo defectos demostrados dentro del alcance aprobado.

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
- **Given** dos repositorios Git aislados de nombres distintos, configurados localmente con `flucastr-memory.scope=project:compartido`, **When** CLI guarda y MCP busca, propone y carga contexto, **Then** comparten el recuerdo y el scope general sin filtrar otro proyecto. Usar servidor HTTP y SQLite reales de prueba, datos y token ficticios; limpiar todo.
- **Given** los dos repositorios configurados, **When** Claude SessionStart y Pi procesan una sesión, **Then** reciben el mismo recuerdo no confiable; servidor inaccesible no bloquea. Usar pipeline existente con proveedor simulado, no aplicaciones reales ni datos de producción.
- **Given** asociación ausente, inválida, duplicada o Git/config inaccesible, **When** CLI/MCP resuelven scopes implícitos y explícitos, **Then** mantienen compatibilidad sin ajuste y fuera de Git, pero no tratan una configuración rota como autorización para otro scope. Comprobar fallos de rev-parse y config; explicitar límites si no es posible distinguirlos.
- **Given** pruebas nuevas y existentes, **When** ejecutas `npm run build` y `npm_config_cache=/tmp/flucastr-b8-cache-ONQm5P/cache node --test dist/test/mem.test.js dist/test/mcp.test.js dist/test/agent-start.test.js dist/test/pi-context.test.js dist/test/project-scope.test.js` y pruebas nuevas, **Then** todas pasan sin debilitar comprobaciones.

## Notes
B8 y B8b quedaron bloqueados sin prueba de dos clones. El fallo offline inicial se resolvió preparando una caché aislada desde el lock; el comando anterior pasó 20/20, no omitirlo. Si pruebas revelan defectos, corregirlos; no introducir nuevos comportamientos ajenos al alcance ni cambiar confirmaciones, permisos del servidor o memoria nativa. No Docker, producción, secretos ni configuración real. Herramientas: `/usr/bin/git`, `/run/user/1000/fnm_multishells/2030505_1798243019054/bin/npm`, `/run/user/1000/fnm_multishells/2030505_1798243019054/bin/node`. Documentar evidencia y limpieza de fixtures en `docs/handoffs/B8c.report.md`, según `/home/franco/.flucastr/kit/templates/report.md`, menos de 2500 bytes. La caché temporal la elimina el planner al finalizar.
