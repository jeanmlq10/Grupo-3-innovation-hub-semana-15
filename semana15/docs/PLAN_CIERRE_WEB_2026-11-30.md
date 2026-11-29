# Plan de cierre web de Proyéctate · presentación del lunes 30 de noviembre de 2026

**Base revisada:** repositorio unificado `semana15/` (Next.js en `src/`, Expo/React Native en `mobile/`), código y documentación disponibles el 27 de noviembre. **Responsable operativo:** Jean; se puede repartir solo si hay otra persona disponible. **Alcance:** plan de trabajo y validación; el estado de Roble en vivo no quedó comprobado en esta auditoría.

## Qué significa «lista»

1. **Demo integrada local:** todos los recorridos seleccionados se realizan con dos cuentas reales A/B en Roble, se reflejan en móvil y web, y sobreviven recarga y cambio de vista. Se demuestra en `localhost` con una cuenta ya iniciada como respaldo ante límites de Roble. Ninguna pantalla de demo local se presenta como dato sincronizado.
2. **Paridad funcional:** las funciones que móvil ya ofrece y son aplicables a navegador tienen una ruta web usable o una decisión explícita de alcance, con el mismo resultado persistido. Una pantalla dibujada sin operación no cuenta como terminada.
3. **Publicación con datos reales:** requiere además autorización de Roble del lado servidor, sesiones seguras para producción, aislamiento A/B y despliegue HTTPS. **Hoy no se puede afirmar este nivel:** los endpoints autenticados de la web devuelven 503 fuera de `NODE_ENV=development` y la documentación del contrato reporta permisos directos globales del rol `user`. Corregir solo la UI no resuelve ese acceso directo.

## Inventario comparado y pendientes

**Etiquetas:** C = existe código web y requiere E2E; P = paridad parcial; F = falta en web; X = bloqueo externo o de ambos clientes. La etiqueta no implica que ya haya pasado una prueba contra Roble.

| Flujo | Web respecto a móvil | Trabajo concreto y prueba de aceptación |
| --- | --- | --- |
| Bienvenida, registro institucional, código, reenvío, login y recuperación | C | Recorrer éxito, dato inválido, código vencido, 429, cierre y reapertura; comprobar mismo `userId` en ambos clientes. Revisar sesión en 5 vistas, al recargar y tras renovación de token. |
| Inicio con Microsoft | P/X | Móvil implementa PKCE para build propia, no Expo Go; web no tiene flujo equivalente. Confirmar proveedor y callback de Roble. Si es requisito de entrega, crear OAuth web con estado/PKCE y probar regreso; si no, declarar acceso por correo como camino aceptado. |
| Visitante y catálogo público | P/X | Móvil permite explorar sin sesión. Web real exige login; `ROBLE_PUBLIC_READ_ENABLED=false` tras exposición de borradores. Reabrir solo con una política o proyección pública que excluya borradores y campos privados; prueba anónima por lista e ID. |
| Explorar, búsqueda y filtros | C | Web ya ofrece fecha, disponibilidad de tareas y miembros, rol, búsqueda y categoría. Verificar combinaciones y estados vacíos en navegador y contra Roble. |
| Detalle de proyecto, portada y documentos | C | Web consulta portada y documentos, y el creador puede subir portada, adjuntar hasta tres documentos y eliminarlos. Verificar URLs firmadas, vencimiento, permisos creador/miembro/visitante, carga visual y archivos inexistentes en Roble vivo. Mantener contenido de tareas internas oculto para terceros. |
| Crear proyecto, borrador y publicar | P | Web tiene asistente de 6 pasos y tareas públicas/internas. La subida de archivos está disponible después de guardar el proyecto. Falta probar la secuencia real de almacenamiento, publicación parcial, reintento idempotente y recuperación por ID. |
| Mis proyectos, editar, eliminar | C | Web lista, edita, cambia estado y elimina lógicamente. Ya permite leer y editar tareas internas; una tarea interna guardada no se puede eliminar desde el asistente por seguridad de datos, pero sí se puede quitar antes de guardarla. Probar cupos ocupados, borrador privado, proyecto eliminado y URLs directas ajenas. |
| Solicitudes de rol/tarea y decisiones | C | Recorrer postulante B y creador A: enviar, impedir duplicado, aceptar, rechazar, cupos, miembro, avisos y sincronización móvil. Probar solicitud vencida y dos decisiones simultáneas. |
| Tareas y asignaciones | C | Web cambia estado y muestra contenido interno al creador o integrante verificado, tras comprobar `project_members`; el catálogo público no lo recibe. En móvil no hay una acción independiente para asignar/desasignar: aceptar una solicitud de tarea crea la pertenencia. Falta comprobarlo en Roble vivo. |
| Comentarios, respuestas y seguimiento | C | Verificar crear, responder, seguir/dejar de seguir, autoría, orden, recarga y enlaces al proyecto/perfil. Ocultar actividad de proyectos privados según permisos reales. |
| Notificaciones | C | Web ofrece categorías/filtros rápidos, marcar todas las visibles y navegación contextual. Verificar preferencias, contador, lectura cruzada y enlaces a solicitud, comentario, tarea o chat en Roble vivo. |
| Recordatorios automáticos | X | Móvil solo define el tipo; no hay generador programado. Especificar job, deduplicación y horario; no presentarlo como existente. No bloquear la demo principal si no es requisito. |
| Mensajes | C | Web lee/envía texto, consulta el chat cada 5 s y marca al abrir con contador de no leídos. Comprobar lectura cruzada y políticas de contacto en Roble vivo. Adjuntos de chat faltan también en móvil y requieren columna `attachmentFileId` y carga R2. |
| Perfil propio, público, privacidad, trayectoria y actividad | P | Web cubre consulta/edición y visibilidad. Comparar todos los campos, estadísticas y enlaces con móvil; verificar usuario B frente a perfil privado y restricciones de contacto. Eliminación de perfil y foto real no están completas; decidir alcance y contrato antes de construir. |
| Navegación y aspecto | P | Revisar rutas antiguas de demostración para que ninguna navegación real termine allí. Comparar con pantallas móviles y marca oficial en anchos 390, 768 y 1440 px; revisar teclado, foco, estados de carga/error/vacío, contraste, etiquetas y scroll. |
| Fiabilidad de Roble | P | Verificar 401, 403, 404, 429, 5xx, timeouts, token expirado y operación parcialmente escrita. No cerrar sesión ante error de lectura. Evitar reintentos de mutaciones sin comprobar filas; documentar recuperación. |
| Permisos y despliegue | X | Quitar `all:all` y permisos globales del rol común solo con plan compatible para ambos clientes. Aplicar autorización servidor para propietario, destinatario y miembro; probar acceso directo a API con A/B/anónimo. Sustituir sesión temporal dev y abrir endpoints productivos antes de desplegar. |
| Calidad y entrega | P | Ejecutar el guion manual cruzado en navegador y móvil con Roble vivo. La CI valida lint, pruebas y build web, además de tipos, lint y pruebas móviles; no puede validar el contrato ni las cuentas reales. Preparar evidencias y grabación sin datos sensibles. |

## Avance registrado el 27 de noviembre

- [x] Mensajes: contador de no leídos por conversación, marcado al abrir y opción de reintentar si falla la lectura. Se preserva la comprobación de destinatario y remitente en el servidor.
- [x] Avisos: categorías, preferencias, marcado de todos los visibles y enlaces al flujo relacionado. Los enlaces de chat validan el identificador antes de navegar.
- [x] Explorar: filtros por fecha, tareas abiertas, cupos y roles, además de búsqueda y categoría. La consulta de tareas agrega solo disponibilidad de tareas públicas pertenecientes al creador del proyecto.
- [x] El asistente de proyectos permite tareas «Solo equipo»: el contenido se escribe en `project_task_private`, la fila pública queda vacía y se conserva al editar. La eliminación de una tarea interna desde el asistente sigue deshabilitada para evitar pérdida de contenido si falta su fila privada.
- [x] Archivos: el creador puede subir portada y documentos desde el detalle de un proyecto guardado, y eliminar documentos propios. La web usa la secuencia de URL firmada, subida, confirmación y metadatos de Roble, con límites de tamaño, formato y cantidad; limpia el objeto si falla una etapa intermedia. Pendiente probar contra almacenamiento real y la recuperación de enlaces vencidos.
- [x] Las fichas públicas y propias, la edición de proyectos, las postulaciones y la trayectoria muestran el estado 403/429 cuando corresponde y permiten reintentar la lectura sin reiniciar la sesión.
- [x] Las tareas «solo equipo» se leen desde `project_task_private` en la ficha publicada únicamente después de confirmar que la cuenta es creadora o integrante registrado por el creador. Las otras cuentas no consultan la tabla privada ni reciben ese contenido.
- [x] Verificación local tras estos cambios: lint web y móvil, 78 pruebas web, 76 pruebas móviles, tipos móviles y build de Next.js pasan. La CI incorpora ambas aplicaciones. El smoke HTTP devuelve 200 en las rutas principales y 401 en cuatro API privadas sin sesión. Esto verifica código y respuestas simuladas, no el contrato vivo de Roble ni las interacciones del navegador.
- [ ] Siguiente puerta: ejecutar el recorrido E2E con dos cuentas en Roble y móvil, registrar fallos reproducibles y corregirlos. Priorizar estabilidad de sesión, creación/publicación, postulaciones y aislamiento A/B.

## Orden de ejecución para llegar al lunes

### Viernes 27 · inventario y base estable

- Congelar una rama de trabajo y registrar versión de web, móvil y contrato. Hacer respaldo de configuración de Roble antes de tocar permisos o tablas.
- Ejecutar `npm run lint`, `npm test`, `npm run build`, `npm run mobile:check`, `npm --prefix mobile run lint` y `npm --prefix mobile run test:ci`; separar fallos de código, entorno y red. Falta el E2E real.
- Preparar A/B, un proyecto de prueba desechable y un registro de evidencia. Verificar tablas/columnas actuales (`user_profiles`, `direct_messages`, `project_task_private`, `project_attachments`, `imageFileId`, `deletedAt`) sin alterar datos reales. El documento móvil dice que su migración de 10 nov está aplicada; se debe confirmar en el contrato usado hoy.
- Corregir primero fallos visibles del camino de demo: entrada tras login, sesión entre vistas, listas reales, detalles y mensajes. Un error reproducible tiene prioridad sobre paridad cosmética.

### Sábado 28 · cerrar flujos web existentes y paridad de alto impacto

- Terminar filtros de Explorar, navegación contextual y acciones masivas de Notificaciones, lectura de mensajes y estados de error/reintento.
- Cerrar creación/edición de proyecto con tareas internas y archivos R2 solo tras definir permisos y esquema. Cada operación debe respetar datos existentes y el ID compartido con móvil.
- Probar A/B por flujo tras cada cambio. Añadir pruebas de dominio/servidor para reglas de acceso y mutaciones; evitar pruebas que solo copien la implementación.

### Domingo 29 · integración, regresión y presentación

- Ejecutar completo `docs/E2E_MANUAL_ROBLE.md`: identidad, borrador, publicación, solicitud, aceptación/rechazo, avisos, edición, perfil, chat, comentarios/seguimiento, tarea interna, estado, borrado y archivos. Repetir con móvil como creador y web como postulante cuando corresponda.
- Repetir 4 pruebas de aislamiento: B intenta leer/editar borrador de A, avisos y chat de A, y datos sin sesión; también por API directa, no solo por interfaz. Si falla, no declarar producción lista.
- Revisar responsive y accesibilidad básica, build limpio, CI, README, variables de entorno, capturas y video. Ensayar un recorrido de 8–10 minutos con cuentas ya preparadas y un proyecto semilla; reservar proyecto separado para mutaciones en vivo.

### Lunes 30 · puerta de salida

- 60–90 minutos antes: comprobar Roble, login, catálogo, proyecto, una solicitud, notificaciones y chat; mantener sesión A/B abierta. No hacer cambios de esquema ni permisos poco antes de presentar.
- Si todos los pasos críticos pasan, mostrar datos reales y la sincronización. Si Roble falla, mostrar la demo local **identificándola claramente como demostración local** y explicar qué parte no sincronizó. No usar la demo local como evidencia de integración.

## Priorización si el tiempo no alcanza

**P0, obligatorios para una demo funcional real:** login/sesión, catálogo y detalle, crear/publicar/editar, solicitudes A/B, notificaciones, mensajes, perfil, aislamiento básico y E2E móvil↔web. Resolver cualquier 429 o fallo de sesión sin insistir con credenciales.

**P1, para paridad visible:** filtros completos, archivos desde web, tareas internas y asignaciones, marcado de mensajes y avisos, navegación contextual, responsive y accesibilidad.

**P2, solo después de P0/P1:** Microsoft web, adjuntos de chat, recordatorios automáticos, fotos de perfil y eliminación de cuenta. Algunos requieren nuevas columnas, job o proveedor; no prometerlos para el lunes sin una implementación y prueba real.

## Puertas de aceptación y registro

Para cada fila P0/P1 anotar **responsable, commit, cuenta, pasos, esperado, observado, captura sin datos sensibles y resultado móvil/web**. Marcar `aprobado` solo con operación real persistida y visibilidad correcta tras recargar; `bloqueado` si Roble impide completar el flujo. El checklist final es:

- [ ] Sesión A estable al navegar, recargar y renovar token; cierre de sesión bloquea rutas privadas.
- [ ] Proyecto creado en un cliente aparece correctamente en el otro; B no ve borradores o datos privados de A.
- [ ] Solicitudes, decisiones, cupos, tareas, avisos, comentarios y mensajes cambian igual en ambos clientes.
- [ ] Archivos muestran acceso temporal solo a personas autorizadas y el enlace vencido se recupera.
- [ ] Errores 401/403/404/429/5xx son comprensibles; ningún reintento duplica filas ni borra datos.
- [ ] Lint, pruebas y build pasan; E2E manual A/B tiene evidencia y no quedan fallos P0.
- [ ] Para publicación: API directa también impide acceso cruzado, sesión productiva segura, HTTPS y variables de entorno configuradas.

**Decisión de entrega:** si falla cualquier P0, se corrige o se documenta explícitamente como limitación de la demo. Si falla la puerta de producción, la presentación puede mostrar el cliente local, pero el producto no se declara listo para usuarios reales en una URL pública.

## Fuentes de esta auditoría

- `src/components/ProjectWizard.tsx`, `src/lib/roble/project-write.ts`, rutas en `src/app/`, `src/lib/roble/dev-session.ts`.
- `mobile/src/features/`, `mobile/MIGRACION.md`, `mobile/PENDIENTES.md`, `mobile/ROBLE_CAMBIOS.md`.
- `docs/ESTADO_PROYECTATE.md`, `docs/E2E_MANUAL_ROBLE.md`, `docs/PLAN_PERMISOS_ROBLE.md`.
