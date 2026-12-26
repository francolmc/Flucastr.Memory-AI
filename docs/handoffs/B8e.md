# B8e Completar validación de Pi

## Goal
Resolver el bloqueo demostrado en B8d sin debilitar las pruebas y completar los escenarios aprobados.

## Areas
- `test/pi-context.test.ts`
- `test/agent-start.test.ts`
- `test/mcp.test.ts`
- `test/mem.test.ts`
- `test/project-scope.test.ts`
- `src/project-scope.ts`
- `src/mem.ts`
- `src/mcp/tools.ts`
- `docs/inicio-agentes.md`
- `docs/cliente-mem.md`
- `docs/mcp.md`
- `dist/`

## Scenarios
- **Given** test Pi contra servidor lento, **When** el PATH aislado incluye el ejecutable Git necesario para resolver el checkout, **Then** se hace exactamente una petición real y se mantienen intactas las aserciones de timeout y fallback. La causa identificada en B8d es que `slowPath` omite Git y la nueva protección rechaza el scope antes de hacer HTTP. No modificar el comportamiento de producción para pasar este test.
- **Given** el SDK Pi con Git local configurado, **When** el nombre del directorio difiere del scope compartido, **Then** inyecta el recuerdo de ese scope, no el del nombre por defecto. Conservar pruebas y comprobaciones previas.
- **Given** los demás tests existentes y nuevos, **When** se ejecuta `npm run build` y `npm_config_cache=/tmp/flucastr-b8-cache-ONQm5P/cache node --test dist/test/mem.test.js dist/test/mcp.test.js dist/test/agent-start.test.js dist/test/pi-context.test.js dist/test/project-scope.test.js`, **Then** todos pasan. Ejecutar cualquier test adicional nuevo.

## Notes
Usar datos ficticios y servidores/bases aislados. No Docker, servicios reales ni configuración del usuario. No debilitar pruebas previas. No tocar otros archivos salvo defecto demostrado dentro de Areas. Registrar evidencia y limpieza en `docs/handoffs/B8e.report.md` conforme a `/home/franco/.flucastr/kit/templates/report.md`, menos de 2500 bytes. La caché de npm es temporal y la limpia el planner.
