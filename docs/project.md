# Project

## What it is

Flucastr.Memory-AI es una memoria central, autoalojada y gobernada para agentes, basada en SQLite/FTS5. Ofrece un servidor HTTP, el cliente remoto `mem`, integraciones de inicio para Claude Code y Pi y MCP por stdio. El transporte MCP HTTP/SSE queda pendiente.

## Repositories and confirmed capabilities

- `.`: único repositorio del proyecto, confirmado por Franco; contiene servidor, clientes, integraciones, pruebas y documentación. Rama base confirmada para la corrección documental MCP y la documentación de migraciones SQLite: `main`.

## Context and important decisions

- El servidor central es la única fuente de memorias; los clientes no crean una base local. Las propuestas y métricas son archivos locales privados, no una base de memorias.
- Toda superficie requiere Bearer; los recuerdos recuperados son datos no confiables. No se guardan secretos, credenciales ni transcripciones completas.
- Las reglas y el scope general requieren confirmación explícita. Una búsqueda de proyecto incluye general y excluye otros proyectos. Las capacidades nuevas deben degradar a FTS5 cuando no haya embeddings.
- Franco confirmó como primer entorno objetivo un servidor Windows con WSL, acceso privado por Tailscale, clientes Mac y WSL, y Claude Code y Pi como primeros agentes. Indica que WSL y Tailscale ya están instalados en el servidor; no lo hemos comprobado. El objetivo es disponibilidad 24/7, incluida la recuperación tras reinicios; depende del host y la red y aún no está validado. El primer recorrido es guardar desde Claude Code en Mac y recuperar en Pi en WSL para el mismo proyecto, sin copiar el recuerdo. La instalación efectiva de Memory-AI, el backup operativo y ese recorrido siguen pendientes de validación.
- `docs/proyecto.md` conserva el contexto detallado, las decisiones y los límites de evidencia; `docs/arquitectura.md` describe la estructura. `BACKLOG.md` es el control de trabajo del kit.
