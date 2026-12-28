# Project

## What it is

Flucastr.Memory-AI es una memoria central, autoalojada y gobernada para agentes, basada en SQLite/FTS5. Ofrece un servidor HTTP, el cliente remoto `mem`, integraciones de inicio para Claude Code y Pi y MCP por stdio. El transporte MCP HTTP/SSE queda pendiente.

## Repositories and confirmed capabilities

- `.`: único repositorio del proyecto, confirmado por Franco; contiene servidor, clientes, integraciones, pruebas y documentación. Rama base confirmada para la corrección documental MCP, la documentación de migraciones SQLite, B9, B10 y B27: `main`.

## Context and important decisions

- El servidor central es la única fuente de memorias de Memory-AI; los clientes no crean una base local. Las propuestas y métricas son archivos locales privados, no una base de memorias. Memory-AI debe convivir con la memoria nativa de cada agente o harness, sin reemplazarla ni alterar su uso normal; sus fallos no deben bloquear la sesión.
- Para corregir la identidad compartida entre clones, Franco confirmó el repositorio `.` y `main` como base y aprobó una asociación explícita por clon. La clave Git local no versionada `flucastr-memory.scope` permite elegir la identidad; sin asociación se conserva el comportamiento anterior. La validación local con datos ficticios cubrió CLI, MCP y arranque Claude/Pi; el recorrido real queda en B13. La asociación no migra recuerdos ni constituye autorización por proyecto.
- Toda superficie requiere Bearer; los recuerdos recuperados son datos no confiables. No se guardan secretos, credenciales ni transcripciones completas.
- Las reglas y el scope general requieren confirmación explícita. Franco aprobó como dirección explorar guardado autónomo optativo para ciertos recuerdos de proyecto sin interrumpir el trabajo, con revisión, controles y fallos no bloqueantes; aún no está implementado ni autorizado para activarse. Franco eligió permisos diferenciados y confirmó que el texto libre quede como propuesta revisable sin guardado central automático; la revisión no debe interrumpir el trabajo. Claude y Pi con propuestas locales, revisión humana separada y continuidad ante fallos se validaron con agentes simulados, credenciales ficticias y SQLite/HTTP aislados; no en sesiones reales. No protegen si se entrega una credencial privilegiada al agente; las propuestas locales podrían contener información sensible. Una búsqueda de proyecto incluye general y excluye otros proyectos. Las capacidades nuevas deben degradar a FTS5 cuando no haya embeddings.
- Franco confirmó como primer entorno objetivo un servidor Windows con WSL, acceso privado por Tailscale, clientes Mac y WSL, y Claude Code y Pi como primeros agentes. Indica que WSL y Tailscale ya están instalados en el servidor; no lo hemos comprobado. El objetivo es disponibilidad 24/7, incluida la recuperación tras reinicios; depende del host y la red y aún no está validado. El primer recorrido es guardar desde Claude Code en Mac y recuperar en Pi en WSL para el mismo proyecto, sin copiar el recuerdo. La instalación efectiva de Memory-AI, el backup operativo y ese recorrido siguen pendientes de validación.
- `docs/proyecto.md` conserva el contexto detallado, las decisiones y los límites de evidencia; `docs/arquitectura.md` describe la estructura. `BACKLOG.md` es el control de trabajo del kit.
