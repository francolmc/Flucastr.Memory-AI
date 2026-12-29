# Preparación aislada para pruebas offline

Desde la raíz del checkout, con Node y npm compatibles y las dependencias del proyecto ya instaladas (`npm ci`), ejecuta lo siguiente. La suite también requiere SQLite/FTS5, `sqlite3`, `flock` y `systemd-analyze`.

```sh
(
  set -eu
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  cp package.json package-lock.json "$tmp/"
  npm ci --prefix "$tmp" --cache "$tmp/cache" --ignore-scripts --no-audit --no-fund
  npm_config_cache="$tmp/cache" npm test
)
```

La caché empieza vacía: prepararla requiere acceso al registro npm. La instalación de preparación ocurre en el directorio temporal y desactiva scripts; no modifica el lockfile ni las dependencias del checkout. Al terminar, incluso si falla un comando, se elimina el directorio temporal. Las dos pruebas Pi usan esa caché para su instalación `--offline`; el procedimiento no garantiza que toda la suite funcione sin red. Las pruebas usan datos ficticios y no validan una instalación ni una conexión real entre equipos.
