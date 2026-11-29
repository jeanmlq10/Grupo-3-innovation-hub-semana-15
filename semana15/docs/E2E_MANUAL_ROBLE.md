# Guion E2E manual: móvil y web con dos cuentas

## Preparación

- Ejecutar la web con `npm run dev` y el contrato `movil_flutter_dcaabc5f4e` en `.env.local`.
- Usar dos cuentas reales distintas: **A**, creadora, y **B**, postulante. No escribir contraseñas, códigos ni tokens en capturas o evidencias.
- Abrir A y B en perfiles de navegador separados. Tener la app Expo/React Native de `mobile/` disponible para comparar la misma cuenta y el mismo proyecto.
- Elegir nombres únicos para proyectos de prueba y registrar sus ID desde las URL. No usar proyectos con participantes reales. Para las pruebas de privacidad, B debe estar fuera del equipo del proyecto que se inspecciona; basta crear otro proyecto con A, sin una tercera cuenta.

## Recorrido principal

| Paso | Cuenta y acción | Resultado esperado |
| --- | --- | --- |
| 1 | A inicia sesión en `/login` y abre `/cuenta`. | El `userId` coincide con el de A en móvil. |
| 2 | A abre `/mis-proyectos/roble`, crea un proyecto con nombre y guarda borrador. | Aparece en **Privados y borradores** de A y en móvil. B no puede abrirlo desde Explorar. |
| 3 | A edita el borrador: añade descripción, un rol con 1 cupo, una tarea con 1 cupo, duración y audiencia **Toda la comunidad**; publica. | Aparece en **Publicados**, en `/explorar/roble` de B y en la app móvil. Roles y tarea conservan los mismos cupos. |
| 4 | B abre el proyecto, solicita el rol y escribe un mensaje. | Se muestra confirmación, la solicitud aparece en `/postulaciones/roble` de B y llega un aviso a A. No se permite enviar una segunda solicitud pendiente al mismo rol. |
| 5 | A abre `/mis-proyectos/roble/[id]` → **Solicitudes** y acepta. | El estado pasa a **Aceptada**, se crea un miembro y el cupo libre del rol baja a 0. B ve la decisión y un aviso en web y móvil. |
| 6 | A marca el aviso recibido como leído en `/notificaciones/roble`. | Desaparece de **No leídos** incluso después de recargar; móvil refleja el mismo estado. |
| 7 | B intenta postularse a la tarea disponible. A rechaza desde **Solicitudes**. | B ve **Rechazada** y recibe un aviso. La tarea sigue con su cupo libre. |
| 8 | A edita el nombre o la descripción del proyecto. | B y móvil ven el cambio al recargar; la membresía y los cupos aceptados se conservan. |
| 9 | A edita nombre, biografía y preferencias en `/perfil/editar`, `/perfil/privacidad` y `/perfil/ajustes/notificaciones`. | Móvil muestra los mismos campos al recargar. El perfil privado deja de aparecer para B en `/usuarios/[id]`. |
| 10 | A vuelve a poner el perfil público. B abre el perfil desde el proyecto, envía un mensaje y A responde. | Ambos clientes muestran la conversación; al desactivar el contacto de A, B no puede iniciar otra conversación. |
| 11 | B sigue el proyecto, comenta y responde a un comentario desde su ficha. | Móvil muestra el seguimiento y los comentarios. `/perfil/actividad` y `/perfil/trayectoria` de B reflejan sus acciones. |
| 12 | A crea un segundo proyecto con una tarea «solo equipo» y después la edita. B, que aún no integra este segundo proyecto, abre su ficha. Luego B solicita un rol y A lo acepta. | Antes de aceptarlo, B no ve el título ni la descripción internos y no puede postularse a esa tarea. Después, A y B ven el contenido en web y móvil. El contenido permanece en `project_task_private` tras editar. |
| 13 | A cambia una tarea de **Disponible** a **En progreso** y luego a **Completada** desde la ficha web. | El mismo estado aparece en móvil al recargar y en la trayectoria del participante aceptado, si lo hay. |
| 14 | Con un proyecto de prueba sin usuarios reales, A pulsa **Eliminar proyecto** y confirma. | Desaparece de sus listas y del catálogo en web y móvil; B no puede abrir ni solicitar acceso por URL directa. La fila queda marcada con `deletedAt` en Roble. |
| 15 | En otro proyecto de prueba donde B aún no es integrante, A carga desde la web una portada y un PDF. Abre la ficha en móvil; B intenta ver el PDF, luego solicita un rol y A lo acepta. B vuelve a abrir la ficha. | La portada aparece en ambos clientes. El PDF solo es visible para A y para B después de aceptar su pertenencia al equipo. A puede eliminar el PDF desde web; desaparece de ambos clientes al recargar. Las URLs firmadas son temporales y pueden requerir recargar la ficha. |
| 16 | A completa primero el máximo de tres documentos en un proyecto de prueba; intenta adjuntar un cuarto y después un archivo de formato o tamaño inválido. | La web rechaza ambos sin agregar una fila ni dejar archivos huérfanos en Roble. |

## Comprobaciones de aislamiento

1. Con B, intenta abrir en la web la URL de edición del proyecto de A. Debe mostrar **Proyecto no disponible**; ningún dato debe cambiar.
2. Con B, intenta abrir un borrador privado de A desde una URL directa de `/explorar/roble/[id]`. Debe responder como no disponible.
3. Con A y B, compara `/notificaciones/roble` y `/postulaciones/roble`: cada cuenta debe mostrar solo sus avisos y sus solicitudes.
4. Cierra sesión en la web de B y comprueba que las rutas reales vuelven a pedir inicio de sesión.

## Registro de resultados

Anota por paso: **fecha y hora**, **cuenta**, **URL o pantalla móvil**, **resultado esperado**, **resultado observado**, **captura sin datos sensibles** y **ID del proyecto o solicitud**. Si falla una aceptación o publicación, revisa las filas relacionadas antes de reintentar: Roble no ofrece una transacción para varias tablas.

## Límite de esta prueba

La web filtra y comprueba propietario o destinatario en sus rutas de desarrollo, pero el rol común `user` de Roble aún tiene permisos directos demasiado amplios. Una prueba visual entre dos cuentas no sustituye la corrección del contrato descrita en [PLAN_PERMISOS_ROBLE.md](PLAN_PERMISOS_ROBLE.md). No habilitar el flujo en producción hasta resolverla.
