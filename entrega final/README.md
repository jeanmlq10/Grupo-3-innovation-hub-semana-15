# Entrega final · Proyéctate

Proyéctate es un ecosistema web y móvil para que estudiantes de la Universidad del Norte publiquen ideas, encuentren colaboradores y construyan confianza mediante tareas, participaciones y trayectoria. Esta carpeta reúne los materiales de presentación recibidos y explica cómo se relacionan con el software del repositorio.

## Material incluido

| Archivo | Contenido |
| --- | --- |
| [Pieza de comunicación](Proyectate_pieza_de_comunicacion.pdf) | Problema y oportunidad, contexto y usuarios, propuesta de valor, interfaces móviles y web, y criterios visuales. Es el PDF suministrado por el equipo. |
| [Protocolo de entrega final](protocolo%20entrega%20final.pdf) | Requisitos mínimos y dinámica de la sustentación del Taller de Diseño de Interacción. Es el documento suministrado por el curso. |

## Vídeo final

**Enlace al vídeo final (máximo 7 minutos):** [Ver vídeo final de Proyéctate](https://youtu.be/Hy764JfqOt4).

El [vídeo de la migración Flutter → React Native](https://youtu.be/9NJa4Hqf84k) ya enlazado en el README principal es una evidencia anterior. Se mantiene separado del vídeo final solicitado por este protocolo.

## Trabajo realizado

### Producto y diseño

- Se definió la propuesta de valor para tres perfiles: quien crea proyectos, quien colabora y quien primero explora o sigue una idea. La pieza de comunicación presenta el problema, el contexto universitario, los niveles de participación y la identidad visual.
- Se diseñaron [wireframes organizados por tareas](../semana15/docs/WIREFRAMES_DISENADOS_POR_TAREAS.md) y un [prototipo visual web](../semana15/docs/disenos-web.html). Las [evidencias de flujos web](../semana15/docs/EVIDENCIAS_FLUJOS_WEB.md) muestran pantallas de la implementación.
- Se aplicaron el logo, la mascota y la paleta de Proyéctate a los clientes, adaptando la distribución a móvil y escritorio. La [documentación de paridad visual](../semana15/docs/PARIDAD_UI_WEB.md) registra los criterios de comparación.

### Aplicaciones e integración

- Andrew migró la aplicación móvil de Flutter a Expo/React Native. El código actual está en [`semana15/mobile/`](../semana15/mobile/) y la versión Flutter permanece en el [repositorio histórico](https://github.com/jeanmlq10/Grupo-10-innovation-hub).
- Jean y Óscar desarrollaron la web con Next.js en [`semana15/src/`](../semana15/src/). Incluye acceso y cuenta, exploración y detalle de proyectos, creación y edición, tareas, solicitudes, notificaciones, mensajes y perfil con trayectoria.
- Ambos clientes usan el contrato compartido de Roble `movil_flutter_dcaabc5f4e`. La web muestra los datos de la cuenta autenticada y se trabajó la paridad de portadas, archivos y estadísticas del perfil con la app móvil. Cada cliente conserva su propia sesión.
- Jean integró ambos clientes y la documentación en este repositorio. El trabajo se realizó localmente; por eso los commits del repositorio unificado aparecen a nombre de Jean aunque hubo contribuciones de Óscar y Andrew.

La web y la app móvil son **clientes distintos** que comparten datos en Roble. La pieza de comunicación describe la experiencia web como la misma aplicación compilada para navegador; esa frase expresa la experiencia buscada, pero la implementación entregada aquí usa Next.js para web y React Native para móvil.

### Comprobación y límites

- El repositorio incluye pruebas automáticas, lint y compilación en CI, además de una [guía de prueba manual con Roble](../semana15/docs/E2E_MANUAL_ROBLE.md). La comparación manual del perfil web y móvil mostró coincidencia de cifras y barras para la cuenta probada.
- La web conserva una demostración local con datos ficticios. Es útil para mostrar interacción y diseño, pero no demuestra sincronización con Roble.
- La [auditoría de acceso](../semana15/docs/ROBLE_ACCESS_AUDIT.md) documenta permisos del contrato que necesitan revisión antes de una publicación con datos reales. Los endpoints autenticados de la web están configurados para desarrollo local; la entrega no equivale a un despliegue público de producción.

## Relación con el protocolo del curso

| Requisito del protocolo | Material y estado en este repositorio |
| --- | --- |
| Prototipos de alta fidelidad con interacciones clave | Prototipo, wireframes y clientes ejecutables citados arriba. Conviene mostrar las interacciones en vivo durante la sustentación. |
| Vídeo de máximo 7 minutos: situación de uso con siete tareas y validación | [Enlace al vídeo final](https://youtu.be/Hy764JfqOt4) incluido. El protocolo adjunto no enumera cuáles son las siete tareas; el equipo debe comprobar que el vídeo cubre esas tareas y la validación conforme a la rúbrica. |
| Pieza de comunicación impresa y en PDF | PDF incluido aquí. La impresión y el montaje físico se gestionan fuera del repositorio. |
| Protocolo de validación e informe de resultados | **Pendiente de incorporar** si el equipo dispone de esos documentos. El protocolo de entrega adjunto indica que son obligatorios, pero no contiene resultados de validación. |
| Entrega digital y sustentación | El PDF del curso indica subir el material a Brightspace antes de las **7:00 a. m. del lunes 30 de noviembre de 2026** y comenzar la sustentación a las **8:45 a. m.** en LAE, Bloque K, primer piso. La presentación dura hasta **17 minutos**, incluido el vídeo. |

Para la presentación, explicar el acuerdo entre diseño e ingeniería: conservar la identidad y los recorridos propuestos, adaptar la interfaz web a escritorio y usar un contrato de datos común. Mostrar un recorrido real de creación, exploración y colaboración con cuentas de prueba, sin exponer contraseñas, códigos ni datos privados.
