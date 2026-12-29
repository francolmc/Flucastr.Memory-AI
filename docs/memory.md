# Project memory
<!-- Optional, at most 6,000 bytes. Short dated entries in the person's language: - YYYY-MM-DD [topic] [decision|learning] Text. -->

- 2026-12-29 [friction] [learning] La copia temporal de mutación del kit carece de dependencias; un wrapper temporal en PATH que ejecuta `npm ci --offline --ignore-scripts` allí permitió validar mutantes sin cambiar el proyecto.
- 2026-12-29 [friction] [learning] En el sandbox de Claude en Mac, `curl` alcanzó Tailscale por proxy pero Node falló con ENOTFOUND; `NODE_USE_ENV_PROXY=1` permitió la lectura. Las propuestas solo funcionaron con estado temporal escribible; el error original era genérico.
