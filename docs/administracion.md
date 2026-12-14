# Administración

Las pantallas de administración requieren una sesión con rol `admin`. Todas las solicitudes incluyen el token de la sesión actual.

El panel principal, en `/admin`, abre en Estadísticas con un período inicial de 30 días. El gráfico reconstruye el estado de las solicitudes en cada corte a partir de su fecha de ingreso y de revisión. Las solicitudes demoradas llevan más de 48 horas pendientes.

Un alta es evaluable cuando transcurrieron 14 días desde la creación del perfil publicador. Se cuenta como publicada si el publicador creó una publicación dentro de ese plazo. Las tasas de consultas cuentan publicaciones distintas que recibieron al menos una vista y una consulta en el período, sobre el total de publicaciones con vistas. Los cambios en puntos porcentuales usan el período anterior cuando hay datos para ambas tasas.

El listado de publicaciones se encuentra en `/admin?tab=publications`. Consultas por ciudad, solicitudes, publicaciones e historiales administrativos usan páginas de la API.

Las rutas `/admin/users` y `/admin/applications` permiten administrar usuarios y revisar solicitudes para convertirse en publicador.

En Usuarios podés buscar por nombre, apellido o correo y combinar los filtros de rol, estado y fecha de registro. Para consultar un solo día, seleccioná la misma fecha en ambos campos.

Desde **Ver detalle** podés consultar el historial administrativo de la cuenta, solicitar la corrección de datos y enviar un enlace de recuperación a su correo registrado si está activa. En las cuentas publicadoras, la ficha reúne los datos fiscales, las páginas de publicaciones activas y pausadas y sus estadísticas acumuladas. **Ver todas las publicaciones** abre el listado del panel filtrado por esa cuenta.

Cuando se solicita una corrección, el titular recibe una notificación con los campos a revisar y el motivo. La notificación lo lleva a **Mi perfil**, donde puede actualizar sus datos y confirmar un cambio de correo.

## Moderación de publicaciones

Desde el listado o el detalle en `/admin/properties/:id` podés pausar, reactivar o eliminar una publicación de forma lógica. La edición del contenido corresponde al publicador titular.

Para pausar o eliminar, elegí **Información incorrecta o desactualizada**, **Contenido inapropiado**, **Publicación duplicada** u **Otro motivo**. Podés agregar hasta 1.000 caracteres de observaciones. Si elegís **Otro motivo**, ingresá una explicación en ese campo.

El publicador recibe una notificación con la acción, el motivo y las observaciones que hayas ingresado. El historial del detalle muestra quién intervino, la fecha y los datos registrados. Solo un administrador puede levantar una pausa administrativa, siempre que la cuenta del publicador esté activa y habilitada. Las publicaciones eliminadas se conservan en el historial y quedan fuera del catálogo.

La comunicación con estos endpoints está centralizada en `src/services/adminService.ts`.
