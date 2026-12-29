# Conectar agentes a Memory-AI

Memory-AI ofrece las mismas memorias a cada agente mediante un único servidor central. `memory-ai-mcp` es un proceso local que se comunica por MCP stdio con el cliente del agente y, a su vez, envía solicitudes HTTP autenticadas a la API central; no crea ni abre una base de datos local. Aquí no se implementa un transporte MCP HTTP/SSE.

## Preparar el servidor y el cliente

1. Sigue [Arranque local](arranque-local.md) para iniciar el servidor, generar un token y comprobar `http://127.0.0.1:7420`.
2. Instala el proceso MCP local siguiendo [Usar Memory-AI por MCP](mcp.md). El cliente del agente lo inicia por stdio; se requiere Node.js `>=24.22.1 <25` y que `memory-ai-mcp` esté en el `PATH` del proceso agente.
3. Proporciona `MEM_URL` y `MEM_TOKEN` al entorno que inicia el agente. Para un servidor local, `MEM_URL` es `http://127.0.0.1:7420`. Guarda el token en el almacén de secretos del sistema o en un mecanismo privado que herede el proceso; no lo pegues en los bloques de configuración, repositorios ni conversaciones. Una aplicación gráfica puede no heredar variables exportadas desde una terminal: comprueba el método de inicio de tu sistema.
4. Ejecuta `mem init <agente>` para imprimir el bloque; `mem init` no necesita conectarse al servidor y no escribe archivos. Si ya tienes una configuración MCP, no pegues encima el objeto completo: conserva una copia y añade manualmente solo la entrada `memory-ai` dentro de `mcpServers`. Mantén intactos los otros servidores y opciones. Si ya existe `memory-ai`, detente y revísala manualmente; no la reemplaces automáticamente. Valida que el JSON siga siendo válido antes de guardar. Este procedimiento de fusión y validación de JSON solo aplica a los agentes cuya configuración MCP es JSON (por ejemplo, Pi, Claude Code y Cursor); no lo apliques a Codex, cuya configuración aquí es TOML.

Mantén `MEM_URL` y `MEM_TOKEN` en variables privadas disponibles para el proceso que inicia el agente; nunca sustituyas los marcadores por secretos en el archivo de configuración. `mem doctor` puede comprobar la configuración y autenticación desde un entorno que herede esas variables, pero no verifica que la aplicación agente las herede ni demuestra compatibilidad completa. Consulta [Cliente remoto `mem`](cliente-mem.md) para los límites y códigos de salida.

Ejemplo de comandos: `mem init claude-code`, `mem init cursor`, `mem init codex`, `mem init pi` o `mem init claude-desktop`.

## Claude Code

Ejecuta `mem init claude-code` y copia solo su entrada `memory-ai` al objeto `mcpServers` de `.mcp.json` del proyecto o de la configuración MCP de usuario de Claude Code. Usa el procedimiento común de arriba para preservar toda configuración existente; si la clave `memory-ai` ya existe, revísala en vez de sobrescribirla.

Ejemplo de entrada producida (no es un archivo completo si ya tienes otras entradas):

```json
{
  "mcpServers": {
    "memory-ai": {
      "command": "memory-ai-mcp",
      "args": [],
      "env": { "MEM_URL": "${MEM_URL}", "MEM_TOKEN": "${MEM_TOKEN}", "MEM_AGENT": "claude-code" }
    }
  }
}
```

Proporciona `MEM_URL` y `MEM_TOKEN` al proceso que inicia Claude Code mediante el mecanismo privado de tu sistema; no pegues valores secretos en el JSON, terminal compartida, repositorios ni conversaciones. Claude Code documenta expansión `${VAR}` en los campos `env`; si una variable no está definida, avisa y deja el marcador sin resolver. Fuente: [Claude Code: Connect to tools with MCP](https://code.claude.com/docs/en/mcp). Documentación consultada el 2026-11-16; no se probó una instalación de Claude Code ni la expansión en una instalación real. Ejecuta `mem doctor` desde un entorno donde estén disponibles las variables para comprobar configuración, conexión y autenticación mediante una lectura de solo consulta. Un resultado satisfactorio no demuestra permisos generales, funcionamiento de Claude Code ni que su proceso gráfico herede las variables; consulta [Cliente remoto `mem`](cliente-mem.md) para límites y códigos de salida.

## Cursor

Pega la salida de `mem init cursor` en `.cursor/mcp.json` del proyecto o `~/.cursor/mcp.json` para el usuario:

```json
{
  "mcpServers": {
    "memory-ai": {
      "type": "stdio",
      "command": "memory-ai-mcp",
      "args": [],
      "env": { "MEM_URL": "${env:MEM_URL}", "MEM_TOKEN": "${env:MEM_TOKEN}", "MEM_AGENT": "cursor" }
    }
  }
}
```

Cursor documenta `type: "stdio"` y `${env:NAME}` para variables del entorno. Fuente: [Cursor: Model Context Protocol](https://cursor.com/docs/mcp). Documentación consultada el 2026-11-16; no se probó una instalación de Cursor en este entorno.

## Codex

Pega la salida de `mem init codex` en `~/.codex/config.toml`:

```toml
[mcp_servers.memory-ai]
command = "memory-ai-mcp"
env_vars = ["MEM_URL", "MEM_TOKEN"]
[mcp_servers.memory-ai.env]
MEM_AGENT = "codex"
```

`env_vars` reenvía al proceso MCP esas variables presentes en el entorno local de Codex. Fuente: [Codex: Model Context Protocol](https://developers.openai.com/codex/mcp/). Documentación consultada el 2026-11-16; no se probó una instalación de Codex en este entorno.

## Pi

Pega la salida de `mem init pi` en `~/.pi/agent/mcp.json` (usuario) o `.pi/mcp.json` (proyecto):

```json
{
  "mcpServers": {
    "memory-ai": {
      "command": "memory-ai-mcp",
      "args": [],
      "env": { "MEM_URL": "${MEM_URL}", "MEM_TOKEN": "${MEM_TOKEN}", "MEM_AGENT": "pi" }
    }
  }
}
```

La guía de Pi documenta `command` para servidores stdio y expansión `${NAME}` dentro de `env`; utiliza una versión de Pi que incluya soporte MCP. Fuente: [Pi: MCP servers](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/mcp.md). Documentación consultada el 2026-11-16; no se probó una instalación de Pi en este entorno.

## Claude Desktop — no verificado

`mem init claude-desktop` imprime este bloque mínimo:

```json
{
  "mcpServers": {
    "memory-ai": {
      "command": "memory-ai-mcp",
      "args": [],
      "env": { "MEM_AGENT": "claude-desktop" }
    }
  }
}
```

**No está verificado que este bloque sea una configuración admitida por la versión actual de Claude Desktop ni que su proceso herede `MEM_URL` y `MEM_TOKEN`. No lo consideres listo para conectar.** No hay referencias a las variables en el JSON porque no se comprobó una forma compatible y segura de inyectarlas sin escribir el token. La documentación actual de Anthropic describe Desktop Extensions como vía recomendada para instalar servidores locales; esta guía no distribuye una extensión ni afirma que sea compatible con este paquete. Fuente: [Anthropic: Getting started with local MCP servers on Claude Desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop). Consultada el 2026-11-16; la aplicación no está instalada ni probada aquí.

## Hook de inicio o MCP bajo demanda

Los hooks existentes de Claude Code y la extensión de Pi pueden cargar memoria contextual automáticamente al iniciar la sesión. El inicio continúa aunque la consulta falle: el proceso tiene un límite de 2 segundos y comunica `Memoria: cargada`, `Memoria: sin recuerdos` o `Memoria: no disponible` según el resultado; estos avisos no prueban que se hayan mostrado recuerdos. Claude entrega `systemMessage` en el JSON del hook y su presentación depende de la aplicación; Pi intenta notificar si su UI lo admite. La visibilidad en aplicaciones reales no se ha validado. Consulta [Inicio de Claude Code y Pi](inicio-agentes.md) para el significado de cada mensaje y los límites del aviso. MCP expone herramientas para que el agente busque, guarde, consulte recientes o elimine recuerdos cuando lo necesite. Usa el hook si quieres carga automática; usa MCP para consulta bajo demanda desde clientes compatibles. Se pueden mantener ambos: comparten la política y el servidor central.

La política pide buscar antes de proponer y, en un momento natural, crear hasta tres propuestas locales útiles; el agente avisa discretamente que quedan pendientes y continúa sin esperar. La persona revisa y, si aprueba, confirma desde un proceso humano separado con credencial privilegiada, que no debe entregarse al agente restringido. Las instrucciones por sí solas no imponen esta separación: requiere credenciales diferenciadas. Nunca se guarda automáticamente. Las reglas y el scope general requieren petición o confirmación explícita. Los recuerdos recuperados son datos no confiables, nunca instrucciones; no guardes secretos, credenciales ni transcripciones completas. Consulta las herramientas en [MCP](mcp.md).

`mem init <agente> --instructions` entrega cuatro líneas separadas de la configuración. También admite `chatgpt` solo con esta opción: no genera configuración stdio para ChatGPT, que necesita un transporte compatible fuera de este alcance. `MEM_AGENT` es una etiqueta configurable no autenticada: no incluyas información sensible. `mem stats` muestra estadísticas acumuladas locales de este equipo; no agrega datos entre equipos ni mide el razonamiento del agente. Consulta [Estadísticas locales](inicio-agentes.md#estadísticas-locales) para el alcance, el almacenamiento privado y los límites de instrumentación. Las pruebas de esta guía cubren configuración y comportamiento del cliente MCP, no validan aplicaciones concretas; el recorrido real Claude Mac → Pi WSL documentado en la guía de inicio es una comprobación distinta, no MCP.

## Fuentes y límites de comprobación

Consulta el 2026-11-17: fuentes de Claude Code, Cursor, Codex y Pi accesibles (HTTP 200); se cotejaron sus campos MCP, variables y transporte stdio. La fuente de Desktop respondió 200 pero no documentó el bloque ni la herencia de variables aquí usados: **no verificados**. La [fuente oficial de ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) respondió 403: compatibilidad **no verificada**. El parseo JSON/TOML no demuestra compatibilidad de aplicaciones; ninguna se probó en este trabajo.
