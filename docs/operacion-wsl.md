# Operar el servidor de memoria en WSL

Esta guía instala manualmente `mem serve`, el backup nocturno y Tailscale Serve en la distribución WSL elegida por Franco. Los archivos del repositorio son plantillas: rellena los marcadores en copias locales, revísalas y luego instálalas con `sudo`.

## Requisitos previos

- WSL 2 actualizado con systemd habilitado en esa distribución; comprueba `ps -p 1 -o comm=` y que devuelva `systemd`. Microsoft documenta cómo habilitarlo en [WSL](https://learn.microsoft.com/en-us/windows/wsl/systemd): `/etc/wsl.conf` con `[boot]` y `systemd=true`, después `wsl.exe --shutdown` en PowerShell y reiniciar la distribución.
- Node.js `>=24.22.1 <25`, npm, Git, Bash, `sqlite3` con FTS5, `flock`, cron y Tailscale.
- Un checkout estable del repositorio en el sistema de archivos Linux de WSL, compilado con `npm ci && npm run build`.
- Un token recibido por el canal privado elegido por Franco. No lo pongas en la unidad, cron, argumentos, historial de shell ni logs.

systemd permite administrar servicios dentro de WSL, pero por sí solo no mantiene viva la distribución cuando Windows termina o apaga WSL. Esta instalación no configura el inicio de Windows, energía, Tailscale ni la continuidad 24/7.

## Preparar rutas y token

Desde tu checkout, define las rutas que usarás en las plantillas. Mantén la base y el destino de backups en el disco Linux local de WSL:

```sh
MEM_USER="$(id -un)"
MEM_HOME="$HOME"
MEM_REPO="$(git rev-parse --show-toplevel)"
MEM_NODE="$(command -v node)"
MEM_DB="$MEM_HOME/.mem/mem.sqlite"
MEM_BACKUP_DIR="$MEM_HOME/.mem/backups"
install -d -m 700 "$MEM_HOME/.mem" "$MEM_BACKUP_DIR"
```

Crea el archivo de token solo si aún no existe; el modo noclobber evita truncar un token existente. Edita el archivo usando el canal privado y protege sus permisos:

```sh
( set -o noclobber; : > "$MEM_HOME/.mem/token" ) || { echo 'El token ya existe; no se modificó.' >&2; exit 1; }
chmod 600 "$MEM_HOME/.mem/token"
${EDITOR:-nano} "$MEM_HOME/.mem/token"
```

No copies el token aquí ni lo incluyas en las unidades. `mem serve` lo lee de ese archivo por medio de `HOME`.

## Revisar e instalar las plantillas

Genera ambas copias revisables en un directorio existente y vacío. El preparador exige valores explícitos, valida caracteres y crea cada destino exclusivamente; nunca instala ni ejecuta los archivos. Si alguno ya existe, corrige el conflicto manualmente sin sobrescribirlo.

```sh
PREP_DIR="$HOME/.mem/server-config"
install -d -m 700 "$PREP_DIR"
node "$MEM_REPO/scripts/prepare-server.mjs" --out "$PREP_DIR" --user "$MEM_USER" --home "$MEM_HOME" --repo "$MEM_REPO" --node "$MEM_NODE" --db "$MEM_DB" --backup-dir "$MEM_BACKUP_DIR"
SERVICE="$PREP_DIR/flucastr-memory.service"
CRON="$PREP_DIR/flucastr-memory.cron"
grep -n '@MEM_' "$SERVICE" "$CRON"
${EDITOR:-nano} "$SERVICE" "$CRON"
grep -n '@MEM_' "$SERVICE" "$CRON"
```

Las dos órdenes `grep` no deben mostrar resultados. Revisa que el usuario no tenga privilegios, las rutas sean absolutas, el servicio use el resultado de `command -v node` y cron use el mismo checkout, DB y destino. El preparador requiere que `MEM_REPO` no contenga espacios; `MEM_HOME`, `MEM_DB`, `MEM_BACKUP_DIR` y `MEM_NODE` admiten espacios. La plantilla programa el backup a las 03:00, hora local de la distribución. La generación no valida este host ni sustituye la revisión manual.

Las rutas de `MEM_HOME`, `MEM_DB`, `MEM_BACKUP_DIR` y `MEM_NODE` admiten espacios. Para esta entrega y su validación, mantén `MEM_REPO` como ruta absoluta sin espacios. Para todas las rutas, limita los componentes a letras, números, punto, guion bajo, guion y espacios; no uses apóstrofos, comillas, barras invertidas ni saltos de línea. El usuario debe ser un nombre simple sin espacios. La prueba automatizada valida la unidad y ejecuta el servicio con `HOME` y `MEM_DB` con espacios, además de correr cron hacia un destino con espacios.

Valida la unidad y luego instálala:

```sh
systemd-analyze verify "$SERVICE"
sudo install -o root -g root -m 644 "$SERVICE" /etc/systemd/system/flucastr-memory.service
sudo install -o root -g root -m 644 "$CRON" /etc/cron.d/flucastr-memory
sudo systemctl daemon-reload
sudo systemctl enable --now flucastr-memory.service
sudo systemctl status flucastr-memory.service --no-pager
```

El estado esperado es `active (running)` y el listener se mantiene en `127.0.0.1:7420`. Para investigar un fallo, consulta `sudo journalctl -u flucastr-memory.service -n 50 --no-pager`. No habilites Tailscale Serve hasta revisar su configuración actual.

## Comprobar backup y retención

Haz una copia manual mientras el servidor está activo. El comando imprime el archivo publicado:

```sh
BACKUP="$(bash "$MEM_REPO/scripts/backup-memory.sh" "$MEM_DB" "$MEM_BACKUP_DIR")"
sqlite3 -readonly "$BACKUP" 'PRAGMA integrity_check;'
```

La salida de integridad de la copia elegida debe ser `ok`. El cron conserva las siete copias verificadas más recientes. Si el host no ejecutó una copia, comprueba que WSL estaba iniciado a las 03:00 y revisa `sudo journalctl -u cron.service -n 50 --no-pager`.

### Repetir restauración aislada con datos ficticios

Desde la raíz del checkout compilable, con sus dependencias instaladas y `sqlite3` disponible, ejecuta la prueba automatizada:

```sh
npm run build && node --test --test-name-pattern='closed backup restores to an isolated database' dist/test/backup.test.js
```

La prueba crea una base fuente ficticia con una memoria de marcador, genera un backup temporal y lo copia a una ruta de base nueva (que debe no existir). Comprueba `PRAGMA integrity_check`, arranca `mem serve` únicamente en `127.0.0.1` con un token ficticio y verifica una búsqueda autenticada del marcador. Compara los hashes de la fuente y del backup antes y después de servir la copia, y limpia los temporales al terminar.

Esta comprobación automatizada usa temporales y datos ficticios: no toca ni valida la base, el servicio ni la instalación reales de este host. No copies el resultado sobre una base activa ni sobrescribas una base existente.

## Habilitar acceso privado con Tailscale

En el mismo WSL, revisa primero la configuración existente:

```sh
tailscale status
tailscale serve status
```

Si ya hay un servicio en la raíz HTTPS, conserva su configuración. Consulta cómo añadir un proxy para este puerto a la configuración existente antes de cambiar nada; no reemplaces la raíz ni ejecutes `tailscale serve reset`.

Tras confirmar que el destino `127.0.0.1:7420` es el esperado, configura Serve en segundo plano:

```sh
tailscale serve --bg http://127.0.0.1:7420
tailscale serve status
```

Serve presenta HTTPS dentro del tailnet y reanuda la configuración tras reinicios de Tailscale. Usa la URL HTTPS que imprime para `MEM_URL`; no habilites Funnel.

## Comprobaciones del host

- Tras reiniciar la distribución, ejecuta `systemctl is-active flucastr-memory.service` y `tailscale serve status`.
- Desde PowerShell puedes listar y arrancar la distribución con `wsl.exe --list --verbose` y `wsl.exe -d <Distribución>`.
- Después de suspensión, reinicio o apagado de Windows, verifica manualmente que WSL vuelva a arrancar y que el servicio y Tailscale Serve estén disponibles. systemd no mantiene WSL encendido por sí solo.
- Desde una sesión Bash en un cliente autorizado, el modo remoto de `./verify` comprueba lectura sin escribir por defecto:

```sh
read -r -s -p 'MEM_TOKEN: ' MEM_TOKEN
printf '\n'
export MEM_TOKEN
VERIFY_TARGET="https://mem-server.tailnet.ts.net" ./verify
unset MEM_TOKEN
```

Reemplaza la URL de ejemplo por la dirección HTTPS real de Tailscale Serve. Se espera `VERIFY OK (solo lectura)`. La opción de escritura está apagada por defecto y no forma parte de esta comprobación manual.

Registra aquí la comprobación manual del host cuando la instalación exista:

| Momento | Comando | Resultado esperado | Evidencia de Franco |
| --- | --- | --- | --- |
| Inicio de la distribución | `ps -p 1 -o comm=` y `systemctl is-active flucastr-memory.service` | `systemd` y `active` | Pendiente |
| Listener del servidor | `ss -ltnp` | `127.0.0.1:7420` escucha; no `0.0.0.0:7420` | Pendiente |
| Cron activo | `systemctl is-active cron.service` | `active` | Pendiente |
| Backup manual/nocturno | `sqlite3 -readonly <copia> 'PRAGMA integrity_check;'` y revisar `MEM_BACKUP_DIR` | `ok`; quedan siete copias válidas como máximo | Pendiente |
| Arranque o reinicio de Tailscale | `tailscale serve status` | HTTPS apunta a `http://127.0.0.1:7420` y solo al tailnet; se conservó cualquier configuración anterior | Pendiente |
| Lectura remota | `VERIFY_TARGET=<URL-HTTPS> ./verify` desde cliente autorizado con `MEM_TOKEN` leído de forma privada | `VERIFY OK (solo lectura)` | Pendiente |
| Reinicio/suspensión de Windows | Repetir comprobaciones de servicio, cron, Serve y lectura remota | Anotar cuándo WSL quedó disponible y el tiempo sin servicio | Pendiente |
