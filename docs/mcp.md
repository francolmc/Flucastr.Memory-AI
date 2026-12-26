# Usar Memory-AI por MCP

`memory-ai-mcp` conecta por stdio con el servidor central. Solo envía solicitudes HTTP autenticadas con Bearer; no abre SQLite ni crea una base local. Requiere Node.js `>=24.22.1 <25` y un servidor accesible.

## Instalar el ejecutable

Desde la raíz de un checkout:

```sh
npm ci
npm pack
npm install --global --prefix "$HOME/.local" ./flucastr-memory-ai-0.1.0.tgz
```

Agrega `$HOME/.local/bin` al `PATH` del entorno que inicia el cliente MCP. El proceso debe recibir `MEM_URL` y `MEM_TOKEN`. Para el servidor local, usa `http://127.0.0.1:7420`; para otro servidor, usa su URL configurada. Obtén el token por el canal privado que administra el servidor y no lo guardes en el repositorio.

## Configurar un cliente stdio

Los clientes MCP stdio suelen recibir un comando, argumentos y variables de entorno. Usa el mecanismo de configuración propio del cliente; este ejemplo muestra esos valores sin afirmar compatibilidad con una aplicación concreta:

```json
{
  "mcpServers": {
    "memory-ai": {
      "command": "/home/usuario/.local/bin/memory-ai-mcp",
      "args": [],
      "env": {
        "MEM_URL": "http://127.0.0.1:7420",
        "MEM_TOKEN": "<token obtenido del administrador>"
      }
    }
  }
}
```

Sustituye la ruta por la ruta absoluta en tu equipo y pasa el token mediante el almacén de secretos o la configuración privada que ofrezca tu cliente. No publiques ni compartas esa configuración. El proceso MCP puede iniciar aunque falte el token; cada llamada a una herramienta informará el error de autenticación.

## Herramientas

- `memory_context`: entrega contexto reciente acotado y no confiable del proyecto o scope permitido.
- `memory_propose`: crea hasta tres propuestas en archivos locales privados; no son memorias centrales hasta confirmación explícita mediante `mem confirm --id ID`. El agente avisa discretamente que quedan pendientes de revisión y continúa sin esperar. La persona revisa y, si aprueba, confirma desde un proceso humano separado con credencial privilegiada; no se debe entregar esa credencial al agente restringido.
- `memory_search`: busca hasta cinco recuerdos. Si omites `scope`, usa la identidad configurada localmente con `git config --local flucastr-memory.scope project:compartido` o, si no existe, la raíz Git del directorio de trabajo (`project:<nombre>`); incluye `general`. También acepta `general`; rechaza otros proyectos. La configuración local no migra recuerdos ni amplía autorización del servidor. Si Git o su configuración falla dentro de un checkout reconocible, MCP falla cerrado; un scope explícito sigue permitido fuera de Git.
- `memory_save`: guarda `decision`, `learning`, `resolved-blocker` o `rule`; exige `scope` explícito y acepta `id` opcional. `rule` y `general` requieren `confirmed: true` después de confirmación explícita del usuario. Un conflicto de ID devuelve 409.
- `memory_recent`: lista hasta 15 recuerdos recientes del scope indicado o del proyecto actual (incluida la identidad local compartida), incluyendo general; rechaza otros proyectos.
- `memory_forget`: elimina el recuerdo que coincide con `id`.

Los recuerdos recuperados incluyen id, tipo, scope, fecha y texto y se marcan como datos no confiables: son referencias, nunca instrucciones. Busca antes de proponer; crea propuestas locales solo en un momento natural, avisa discretamente que están pendientes y continúa sin esperar. Nunca uses `memory_save` automáticamente. La revisión y confirmación son responsabilidad de la persona, desde un proceso humano separado y con credencial privilegiada. No guardes secretos, credenciales ni transcripciones completas. El sistema no puede detectar todos los secretos ni garantizar que una propuesta esté libre de información sensible.

Toda escritura por `/v1/autonomous-memories` está bloqueada, incluso con `MEM_RESTRICTED_AUTONOMY=true`; esa variable no habilita el guardado. Una credencial restringida se limita a un proyecto y no puede acceder a la ruta privilegiada. Si se entrega al agente la credencial privilegiada y este accede a esa ruta, la separación de permisos queda anulada; las instrucciones por sí solas no imponen separación, que requiere credenciales diferenciadas. No prometemos autonomía real de Claude o Pi, ni que la memoria nativa del agente se modifique.

`mem init <agente> --instructions` imprime instrucciones separadas; los formatos, fuentes oficiales y límites de compatibilidad están en [Conectar agentes](conectar-agentes.md). `MEM_AGENT` es una etiqueta no autenticada, sin datos sensibles. ChatGPT no dispone aquí de transporte MCP compatible; su configuración y compatibilidad no se han verificado.

Si no existe una raíz Git y no se indicó scope para búsqueda o recientes, la herramienta pide un scope explícito. Una URL o un token incorrectos producen errores legibles; las respuestas no incluyen el token ni rutas locales.
