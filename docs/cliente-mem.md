# Cliente remoto `mem`

`mem` consulta el servidor central y no guarda una base SQLite local. Requiere Node.js 24 y Git para detectar el proyecto actual. En Mac, el origen automático es `mem/mac`; en WSL es `mem/wsl`.

## Instalación desde el repositorio

En una copia compilada del repositorio, crea e instala el paquete en un prefijo de usuario:

```sh
npm pack
npm install --global --prefix "$HOME/.local" ./flucastr-memory-ai-0.1.0.tgz
```

Agrega `$HOME/.local/bin` al `PATH` de tu shell. Para comprobar la instalación, ejecuta `mem --help`.

## Configuración y comandos

`mem doctor` comprueba la configuración remota, la conexión y la autenticación mediante una búsqueda de solo lectura (`/v1/search`) con consulta vacía y el scope resuelto; descarta la respuesta. La respuesta queda limitada por el cliente a 4000 bytes. No prueba permisos generales ni modifica recuerdos, configuración o métricas. Salida `configuration`: `missing` o `invalid` identifica configuración ausente o inválida; `connection: unavailable` indica que no se obtuvo respuesta válida; `authentication: rejected` indica HTTP 401; `access-denied` indica HTTP 403, sin concluir que el token sea inválido. Código 0 indica lectura aceptada, 1 fallo de configuración remota/conexión/autenticación y 2 configuración o scope local inválido/no disponible. El scope se valida con el resolvedor Git habitual y se oculta (como `unavailable`) si contiene el token; ocultarlo no altera el scope enviado a la lectura remota ni implica que sea inválido.

Define `MEM_URL` como el origen HTTPS del servidor y `MEM_TOKEN` como el token entregado al configurar el servidor. No pases el token como argumento: el cliente solo lo lee del entorno. Cada equipo debe obtener el token por el canal privado que Franco configure.

```sh
mem save --type decision --text "Se eligió SQLite para la memoria"
mem search --query "SQLite memoria"
mem recent --limit 15
mem forget --id ID
```

Save, search y recent usan `project:<nombre de la raíz Git>` cuando no se indica `--scope`. Para compartir identidad entre clones con nombres distintos, configura en cada clon (no se versiona): `git config --local flucastr-memory.scope project:compartido`. Esta configuración local tiene precedencia sobre el nombre Git; debe ser un único valor `project:<identificador>` válido. Un valor inválido, repetido o inaccesible falla sin cambiar de scope. Fuera de Git puedes usar un `--scope` explícito; si Git falla dentro de un checkout reconocible, los comandos fallan en lugar de aceptar otro scope. No migra recuerdos: solo asocia consultas futuras y no autoriza proyectos en el servidor. No afecta la memoria nativa del agente. Fuera de un repositorio Git, esos comandos requieren `--scope`; por ejemplo `--scope general`. Save acepta `--origin` para reemplazar el origen automático.

`mem serve [--port N]` inicia el servidor local existente. El cliente remoto no recurre a una base local cuando el servidor no responde.

## Propuestas y escritura restringida

Las propuestas quedan en archivos locales privados hasta que una persona las confirma explícitamente con `mem confirm --id ID`; revisar o confirmar una propuesta no requiere detener al agente. No incluyas secretos, credenciales ni transcripciones completas: el sistema no puede detectar todos los secretos y una propuesta no está garantizada libre de información sensible.

Toda escritura por `/v1/autonomous-memories` está bloqueada, incluso si `MEM_RESTRICTED_AUTONOMY=true`; esa variable no habilita el guardado. Una credencial restringida se limita a un único `project:<identificador>` y no puede usar la ruta privilegiada. Entregar al agente una credencial privilegiada para acceder a esa ruta anula la separación de permisos. Usa `mem search`, `mem confirm` y `mem forget` de forma manual según corresponda. La memoria nativa del agente permanece intacta.
