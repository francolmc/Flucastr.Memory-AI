# Backlog

Living document maintained by the planner. Priority is MoSCoW; order within a section is priority.

## Must

- [ ] B27 Hacer reproducible la preparación aislada de pruebas offline → comprobado desde caché temporal vacía con suite completa y datos ficticios, sin modificar lockfile ni debilitar pruebas
- [ ] B10 Simplificar la instalación segura y repetible del servidor doméstico → comprobado preparando dos veces en entorno temporal con datos ficticios, validando plantillas y conservando archivos existentes; instalación real no verificada
  - [ ] B10.1 Preparar y validar la configuración sin sobrescribir archivos ni ejecutar pasos privilegiados → comprobado con pruebas aisladas y plantillas de servicio y backup
- [ ] B14 Probar la recuperación desde backup en una base aislada
- [ ] B11 Guiar la conexión inicial de un agente preservando su configuración y secretos
- [ ] B12 Hacer visible la memoria al inicio sin bloquear al agente ante fallos
- [ ] B13 Validar el recorrido real entre equipos y sesiones con datos ficticios

## Should

- [ ] B15 Definir el modelo de confianza y permisos de agentes y proyectos
- [ ] B20 Corregir documentación de conexión y límites actuales
- [ ] B17 Validar y documentar agentes prioritarios uno por uno
- [ ] B18 Simplificar la distribución e instalación del cliente
- [ ] B19 Definir copia independiente y alertas de backup
- [ ] B16 Evaluar y, si se aprueba, implementar acceso MCP remoto seguro

## Could

- [ ] B21 Evaluar la relevancia del contexto inicial preservando FTS5
- [ ] B22 Ampliar soporte a agentes y plataformas elegidos con pruebas reales


## Won't

- [ ] B26.3 Validación formal del primer handoff del hook — alcance fallido; excluida del cierre reducido autorizado, sin declarar validado ese handoff.

## Done

- [x] B26 Cierre de alcance reducido autorizado: documentos, doctor, pruebas aisladas e integración y activación local comprobados; primer handoff sin validación formal, equivalencia y cobertura total no garantizadas; detalle en `docs/archive/tasks/B26.md`.

- [x] B9 `mem doctor` validado con 107 pruebas y servidor ficticio; guía en `docs/cliente-mem.md`; permisos generales y recorrido real no verificados, este último en B13
- [x] B25 Propuestas revisables no bloqueantes validadas con 106 pruebas y agentes simulados; contexto en `docs/project.md`; uso real y entre equipos pendiente en B13
- [x] B24 Revisión segura validada con 41 pruebas aisladas; texto libre no se guarda automáticamente; límites en `docs/archive/tasks/B24.md` y decisión en `docs/project.md`
- [x] B23 Diseño de autonomía aprobado; sin implementación, detalles en `docs/archive/tasks/B23.md` y decisión central en `docs/project.md`
- [x] B8 Identidad local compartida validada con 22 pruebas focales; decisión en `docs/project.md` y guías; recorrido entre equipos reales pendiente en B13
- [x] B7 Entorno objetivo y recorrido Mac Claude Code → Pi WSL definidos en `docs/project.md`; instalación y disponibilidad reales pendientes de validación
- [x] B5 Historia e informes revisados de forma acotada: se conservan en su ubicación y la rama antigua intacta; contenido de informes y referencias en `old/v1/registro/` no revisados
- [x] B6 Migraciones SQLite documentadas y contrastadas con código y pruebas existentes; host y ejecución de pruebas no verificados; contexto conservado en `docs/proyecto.md`
- [x] B4 Revisados los planes: arquitectura integrada con estado histórico discrepante; documentación parcial y evidencia en rama no integrada; informes y cambios de estado pendientes de decisión
- [x] B3 Documentación MCP corregida y contrastada con código y guías; sin prueba nueva de producto; contexto conservado en `docs/proyecto.md`
- [x] B2 `AGENTS.md` reducido a 2.973 bytes y MCP actualizado a seis herramientas; reglas esenciales conservadas; doctor documental sin hallazgos
- [x] B1 Contexto del kit creado y revisado en `docs/project.md`; `docs/proyecto.md` y referencias conservados; base pendiente de confirmación
