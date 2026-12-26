# B8f Report

**Status:** completed

## Done
Restauré el test de extremo a extremo de Claude SessionStart para clones Git de igual nombre sin configuración explícita. El test usa el servidor HTTP/SQLite y confirma recibos de proyecto/general y exclusión de otro proyecto; se conserva el caso configurado con identidad explícita compartida. Los fixtures son temporales y se limpian en `finally`.

## Files
- `test/agent-start.test.ts` — actualizado
- `dist/` — compilado por `npm run build`; sin cambios rastreados reportados

## Existing
- Read: `test/agent-start.test.ts`, `src/project-scope.ts`, `src/mem.ts`, `package.json`, `tsconfig.json` y handoff B8f.
- Reused or preserved: fixture HTTP/SQLite sintético, `runHook`, `memoriesFrom`, cleanup en finally y aserciones del caso de scopes explícitos compartidos.

## Attempts
- Suite solicitada, intento 1: falló porque fixture legacy agregado contaminaba una comparación de todos los recuerdos generales del caso existente. Ajusté el orden para mantener aislados los datos; intento 2 pasó. Después reforcé la comparación de IDs de los clones y repetí build y suite; pasó.

## Evidence
- Scenario: clones homónimos sin configuración
  - Command: `npm_config_cache=/tmp/flucastr-b8-cache-ONQm5P/cache node --test dist/test/mem.test.js dist/test/mcp.test.js dist/test/agent-start.test.js dist/test/pi-context.test.js dist/test/project-scope.test.js`
  - Result: pass — hook real para cada uno de dos repositorios aislados; ambos recibieron `homonym-project` y `homonym-general`, ninguno recibió `homonym-other`.
- Scenario: identidad compartida configurada
  - Command: misma suite indicada arriba
  - Result: pass — el caso existente con repositorios de nombres distintos y `project:compartido` sigue comprobando la lista idéntica de recuerdos.
- Scenario: build y suite completa
  - Command: `npm run build`; luego la suite especificada arriba con caché temporal del planner
  - Result: pass — TypeScript compiló; 22 tests pasaron, 0 fallaron.

## Deviations
Ninguna.
