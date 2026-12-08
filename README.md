# Punto Club — tienda + panel

> Antes se llamaba **kAIRO Sneakers**. El cambio de nombre es del 11 de noviembre de 2026.

Tienda en HTML/CSS/JS, funciones serverless en `api/` (Vercel) y base de datos en Supabase.

## Qué hay nuevo (29 de octubre de 2026)
- **Logos nuevos** en el encabezado, el ícono de la app (PWA), el favicon, el recibo y el panel.
- **Pantalla de carga con GSAP** (“Cargando tu experiencia · Punto Club · Arma tu estilo”): el tenis del logo se arma pieza por pieza mientras carga el catálogo. Reemplaza la intro 3D en la web y en la PWA. Respeta “reducir movimiento” y nunca bloquea más de 5 s.
  - Fuente: `src/loader.js` → `npm install && npm run build:loader` genera `public/js/loader.js`.
- **Pago por Nequi con QR** (`public/img/nequi-qr.png`, titular Luis Moreno, llave @3145312045): al confirmar el pedido se muestra el QR, el valor exacto y botones para copiar llave, valor y número de pedido. El cliente sube una foto JPG, PNG o WEBP del comprobante (obligatoria; ya no se pide número de referencia); se guarda en un bucket privado de Supabase y se abre desde el panel autenticado o, con enlace temporal, desde el seguimiento del pedido (número + últimos 4 dígitos), donde el cliente también puede descargarla.
- **La compra no se pierde**: el carrito y el pedido en curso se guardan en el navegador; si la página se recarga o el cliente cambia a la app de Nequi, al volver aparece otra vez la pantalla de pago. Mientras paga, se bloquea “jalar para recargar” y el navegador avisa antes de cerrar.
- **Números de pedido** `KS-AAAAMMDD-####`, **recibo** (`/recibo.html`) y **seguimiento** (`/seguimiento.html`) con número + últimos 4 dígitos del celular.
- **Panel → Pedidos**: estado por etapas (Recibido → Pago confirmado → En preparación → Enviado → Entregado), guía, transportadora, mensaje al cliente, recibo imprimible, enlace de seguimiento y WhatsApp.
- **“Sin caja”** en todas las tarjetas, el detalle, el carrito, el resumen de compra, el recibo y el mensaje de WhatsApp.
- **Hombre / Mujer**: tarjetas grandes con conteo, encabezado del género con sub-filtros por tipo (tenis, sandalias, chanclas, botas). Los filtros de género y categoría se combinan.

## Punto Club: nuevo nombre, envíos nacionales y pago solo por QR (11 de noviembre de 2026)
- **Nuevo nombre y logo.** kAIRO pasa a llamarse **Punto Club** en la tienda, la PWA (nombre, ícono, favicon), el panel, el recibo, los mensajes de WhatsApp y las páginas legales.
  - Logo: “PUNTO ● CLUB” con el punto lima de la marca y “SNEAKERS” debajo (`public/img/punto-club-negro.png` para fondos claros, `punto-club-blanco.png` para oscuros). Ícono de la app: una “P.” negra sobre lima.
  - Los íconos y favicons llevan el prefijo `pc-` (`pc-icon-192.png`, `pc-favicon.ico`…) y hay una copia de `favicon.ico` en la raíz de `public/`: al tener nombres nuevos, ni el navegador ni la app instalada ni Google pueden seguir usando los de kAIRO que tenían guardados.
  - Todo se genera con `node tools/generar-logos.js` (usa Chrome o Edge en modo headless y las fuentes de `public/fonts`). Para cambiar colores o proporciones, edita ese archivo y vuelve a correrlo.
  - Lo que **no** cambió a propósito: los buckets de Supabase (`kairo-images`, `kairo-comprobantes`) y las claves internas del navegador (`kairo.carrito.v1`, `kairo_token`…), para que no se pierdan fotos, carritos, favoritos ni “Mis pedidos”.
- **Números de pedido nuevos** `PC-AAAAMMDD-####`. Los pedidos viejos `KS-…` siguen funcionando en el seguimiento, el recibo y Mis pedidos.
- **Solo envíos nacionales** por transportadora, con **tarifa fija** (por defecto $25.000) que se edita en **Panel → Ajustes → Envío nacional**. Las promociones y cupones de envío gratis siguen aplicando.
  - El cliente escribe departamento (lista de los 32 + Bogotá), ciudad o municipio, dirección y barrio (opcional). La **cédula ahora es obligatoria** porque la pide la transportadora.
  - Se quitaron “Recoger en la tienda”, “Domicilio en Quibdó” y “separar y pagar al recoger”. Los pedidos viejos con esas opciones se siguen viendo bien en el panel y en Mis pedidos.
  - El código de domicilios por barrio (`lib/domicilios.js`, `lib/barrios-quibdo.js`) se borró; si algún día vuelven las entregas en Quibdó, está en el historial de git (commit `133ceda`).
- **Pago anticipado y contra entrega.** El pago anticipado admite transferencia/QR y Mercado Pago si está habilitado. En contraentrega se anticipa el envío configurado en el panel y el saldo se paga al recibir.
- **Wompi sigue en pausa**: aunque tenga llaves en Vercel, la tienda no lo ofrece. Su código (`lib/wompi.js`, `api/wompi.js`) se dejó para los pedidos viejos y por si se reactiva (habría que volver a agregar `'Wompi'` a `PAGOS` en `api/orders.js` y quitar `wompi: false` en `api/catalog.js`).
- **Base de datos:** ejecuta `lib/migracion-punto-club-2026-11.sql` en el editor SQL de Supabase (agrega `settings.envio_nacional` y cambia el nombre de la tienda). Mientras no la ejecutes, el envío cuesta $25.000 y el panel avisa que falta.
- **Políticas:** los términos se actualizaron para explicar el anticipo del envío y Doble Navidad; `versionPoliticas` pasó a `2026-12-01` en `public/js/negocio.js`. La tarifa vigente se obtiene desde los ajustes del servidor y se muestra antes de confirmar el pedido.

### Doble Navidad y pago contra entrega
- Doble Navidad descuenta **$30.000 COP por cada dos pares de la categoría Tenis**, incluso si son modelos, colores o tallas distintos. El servidor calcula el descuento; no afecta el envío ni se acumula con cupones o FIRST 10.
- En el checkout se puede elegir pago anticipado o contra entrega. En contraentrega se paga primero la tarifa de envío configurada en **Panel → Ajustes → Envío nacional**; los productos y el empaque se cobran al recibir. La aceptación del anticipo es obligatoria y el servidor impide preparar o despachar el pedido si no se verificó ese pago.
- Las transferencias/QR siguen usando el comprobante existente; Mercado Pago, si está habilitado, procesa solamente el valor que corresponde pagar ahora. El panel muestra el estado del anticipo, el comprobante, el descuento, el saldo por cobrar y la hora de salida junto con la guía y transportadora.
- **Panel → Ajustes → Doble Navidad** permite activar o apagar la promoción y configurar su inicio y fin en hora de Colombia. El banner de la tienda aparece cuando la promoción está vigente.
- **Base de datos:** ejecuta `lib/migracion-doble-navidad-2026-12.sql` en Supabase antes de activar la campaña.

### Seguimiento animado, guía de la transportadora y avisos al celular (11 de noviembre de 2026)
- **Mis pedidos se anima**: cada etapa tiene su ilustración (la caja salta mientras se prepara, el camión avanza cuando va en camino, un check con ondas al entregar), la línea de tiempo se va llenando paso a paso y la barra de progreso crece. Si el pedido cambió desde la última vez, la tarjeta se marca con **Novedad** y sale un aviso. Todo respeta “reducir movimiento” del celular.
- **Número de guía para el cliente**: cuando marcas un pedido como Enviado, el cliente ve la transportadora, la guía con botón **Copiar** y un botón **Rastrear** a la página oficial (Servientrega y Coordinadora; verificadas). En el panel hay un campo opcional **Enlace de rastreo** para pegar el enlace exacto que te dé cualquier transportadora.
- **Avisos al celular (notificaciones de la app, gratis)**: el cliente toca **Activar avisos** (en Mis pedidos o al terminar la compra) y le llega una notificación cada vez que guardas un cambio de estado o una guía nueva, aunque tenga la app cerrada. En iPhone solo funcionan si instaló la app en la pantalla de inicio (iOS 16.4 o más nuevo). Al guardar, el panel te dice si la notificación salió o si el cliente no tiene avisos activos.
- **Botón de WhatsApp por estado**: cada pedido nacional tiene un botón verde con el mensaje ya escrito para su estado actual (pago confirmado, en preparación, enviado con guía y enlace, entregado, cancelado). Después de cambiar el estado, el panel lo resalta para que solo pulses Enviar.
- **Aviso de pedido nuevo para la tienda**: en **Panel → Resumen** toca **📲 Activar avisos en este celular** (en cada celular o computador donde quieras enterarte). Cada pedido nuevo llega como notificación del sistema, con sonido y vibración, aunque el panel esté cerrado o la pantalla bloqueada. Con el panel abierto, además suena el “ding-dong” cada 5 segundos hasta que toques la pantalla. Si falta algo por configurar, el Resumen te lo dice.
- **Para activarlo**: ejecuta `lib/migracion-avisos-2026-11.sql` en Supabase y pon en Vercel (Settings → Environment Variables) las variables `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` que quedaron en tu `.env`. Luego vuelve a publicar. Nunca subas la llave privada a GitHub.

### Pedidos más ordenados y seguridad (14 de noviembre de 2026)
- **Pedidos en el panel**: cada pedido es una fila (número, hace cuánto, cliente, ciudad, pares, estado, total) que se abre con un toque; los que esperan pago llegan abiertos. Adentro: **Datos de envío** (destinatario, cédula, celular, dirección, ciudad, departamento, correo, notas) cada uno con botón de copiar, y **“Copiar para la guía”** que copia todo listo para la transportadora; **Productos** con foto, talla, color y cantidad; y **Seguimiento**. La recarga automática ya no borra lo que estés escribiendo en la guía o el mensaje.
- **Límite de intentos** (tabla `intentos`, ejecuta `lib/migracion-seguridad-2026-11.sql`): panel 5 contraseñas erradas por conexión → 15 min bloqueada (y pausa general con 60 errores en una hora); pedidos 8 por hora; 10 cupones inexistentes cada 30 min; PQR 5 por hora. Solo se guarda una huella de la IP, nunca la IP.
- **Aviso en el Resumen del panel** si alguien intentó adivinar la contraseña en las últimas 24 h.
- **Política de seguridad (CSP) sin `unsafe-inline` en scripts**: los scripts que estaban dentro del HTML pasaron a `js/arranque.js`, `js/app-inert.js`, `js/pqr.js`, `js/recibo.js` y `js/seguimiento.js`. Un código insertado en la página no se ejecuta. No agregues `<script>` ni `onclick="…"` dentro del HTML: ponlo en un archivo `.js`.
- Las respuestas del panel (datos personales) no se guardan en caché.

### Tallas por color (14 de noviembre de 2026)
- En el panel, cada color del producto tiene **sus propias tallas** (“Colores y tallas”). Las tallas del producto se calculan solas: son todas las que hay en algún color.
- En la tienda el cliente elige primero el color; las tallas que no hay en ese color salen tachadas. Si cambia a un color sin la talla elegida, se le avisa.
- El servidor rechaza el pedido si la talla no existe en ese color.
- No requiere SQL: las tallas se guardan dentro de cada color. Los productos antiguos (sin tallas por color) siguen usando las tallas del producto hasta que los edites y guardes.

### Cupones para ciertos productos y “segunda unidad” (13 de noviembre de 2026)
- **Cupón solo para ciertos productos**: en el cupón, “Sirve para” (toda la tienda, marca, categoría, género, un producto o **modelos cuyo nombre contiene…**, p. ej. `SB` → Nike SB). Si el carrito no tiene esos productos, el cupón no aplica; la compra mínima y el % se calculan **solo sobre esos productos** (ya con sus descuentos). “Tope del descuento” es lo máximo que se descuenta (10% hasta compras de $600.000 → tope $60.000).
- **Promoción “Segunda unidad con descuento”** (tipo nuevo): con los pares que aplican, ordenados de mayor a menor precio, el segundo de cada par lleva el % (2 pares → 1 con descuento; 3 → 1; 4 → 2). Se calcula sobre el precio final del producto. El carrito, el resumen de compra, el pedido y el recibo muestran el ahorro aparte. Las promociones “Solo informativa” **no descuentan nada**.
- **Para activarlo**: ejecuta `lib/migracion-cupones-alcance-2026-11.sql` en Supabase.

### Cupones y promociones con foto (12 de noviembre de 2026)
- **Como notificaciones dentro de la app, no dentro de la página**: los cupones públicos, las promociones y los avisos (antes “barra de aviso”) aparecen como una notificación flotante que baja desde arriba (en computador, a la derecha), una a la vez y **una vez por visita**. Se va sola a los 7 segundos (se pausa si la tocas), se cierra con la ✕ o deslizándola hacia arriba, y la siguiente llega 9 segundos después. Tocarla abre el detalle con las condiciones; el botón **Usar** aplica el cupón. Esperan mientras el cliente tiene otra ventana abierta o está pagando. No ocupan espacio ni mueven la página.
- **Cupones para ti**: en el panel, al crear o editar un cupón, marca **“Mostrar en la tienda”** y súbele una foto. Se ve como un ticket (valor, compra mínima, vencimiento y código) con el botón **Usar**: si el cliente tiene productos, el cupón se aplica al carrito; si no, queda guardado y se aplica solo cuando agregue algo. Los cupones sin esa casilla siguen siendo secretos.
- **Promociones con foto**: la foto encabeza la tarjeta y las de descuento tienen **Ver productos**, que filtra el catálogo por la marca, categoría, género o producto de la promoción.
- **Ventana al entrar**: marca **“Mostrar en una ventana al entrar”** en un cupón o promoción. Aparece unos segundos después de cargar la tienda, una sola vez por persona, con la foto y el botón para usarla.
- Las fotos grandes (las del celular) se reducen solas en el panel antes de subirse (máx. 1800 px, WEBP). Esto también aplica a productos y banners.
- **Para activarlo**: ejecuta `lib/migracion-cupones-fotos-2026-11.sql` en Supabase.

### Corrección: comprar desde Favoritos
- El detalle del tenis y la compra se abrían **detrás** de Favoritos y no se podía comprar desde ahí. Ahora cada ventana se abre encima de la anterior.

### Opiniones de clientes (12 de noviembre de 2026)
- **Solo compradores verificados**: cuando un pedido queda **Entregado**, en “Mis pedidos” aparece **¿Cómo te llegó?** con un botón **Opinar** por cada producto. El cliente da estrellas (general, rapidez del envío y calidad), dice si llegó en buen estado y cómo le quedó la talla, escribe su comentario y puede subir hasta 3 fotos. Una opinión por producto y por pedido. El aviso de “Entregado” en el celular lo invita a opinar.
- **Se publican solas** en el detalle de cada producto: promedio, barras por estrellas, “% dice: talla justa”, “% le llegó en buen estado” y cada opinión con la etiqueta **Compra verificada**, su talla, color, fotos y tu respuesta.
- **Privacidad**: cada opinión muestra **solo** el nombre corto (“Ana G.”), las estrellas, el comentario y sus fotos o video, con autorización expresa del cliente. Nunca la ciudad, la dirección, el nombre completo, el celular ni la cédula (la ciudad ya ni se guarda). Los resúmenes del producto (“% dice talla justa”) son anónimos.
- **Video**: el cliente puede subir un video (MP4, MOV o WEBM, máx. 30 MB). Va directo a Supabase con un permiso temporal que el servidor solo da a compradores verificados; Vercel no deja pasar archivos tan grandes. Se actualizaron los términos (sección 10) y la política de datos; `versionPoliticas` pasó a `2026-11-12` en `public/js/negocio.js`.
- **Panel → Opiniones**: todas las opiniones con filtros (sin responder, 1–2 estrellas, ocultas), respuesta pública, ocultar/volver a publicar y eliminar (borra también las fotos). Oculta solo las ofensivas, con datos personales o que no hablen del producto: esconder las negativas puede considerarse publicidad engañosa.
- **Para activarlo**: ejecuta `lib/migracion-opiniones-2026-11.sql` en Supabase (crea la tabla `reviews` y el bucket público `punto-club-opiniones` para las fotos). Sin ella la tienda funciona igual y el producto dice que aún no hay opiniones.

### Panel: alarma de pedidos y estadísticas
- **Aviso de pedidos:** cuando entra un pedido nuevo suena una vez un “ding-dong” suave, aparece un aviso, el título de la pestaña muestra 🔔 y llega una notificación del navegador. El panel revisa pedidos cada 20 segundos aunque esté en otra pestaña. Se apaga o se prueba en **Resumen → Sonido de pedidos / Probar sonido**. El navegador solo deja sonar después de tocar el panel una vez.
- **Estadísticas:** ventas de hoy, últimos 7 días, este mes y este año, comparadas con el periodo anterior; gráfica de ventas por hora/día/mes, productos más vendidos y tallas más pedidas. Cuenta todos los pedidos menos los cancelados.
- **PQR:** si aparece “Could not find the table 'public.pqrs'”, ejecuta `lib/migracion-legal-2026-09.sql` en el editor SQL de Supabase.

## Instalación
1. En Supabase → SQL Editor ejecuta, en orden: `lib/schema.sql` (solo si es una base nueva), `lib/migracion-legal-2026-09.sql`, `lib/migracion-promos-2026-10.sql`, `lib/migracion-pedidos-2026-10b.sql` (también crea el bucket privado para las fotos de comprobantes), `lib/migracion-domicilios-2026-11.sql` (cuentas de pago), `lib/migracion-punto-club-2026-11.sql` (envío nacional) y `lib/migracion-doble-navidad-2026-12.sql`.
2. Copia `.env.example` a `.env` y llénalo. En Vercel pon las mismas variables.
3. `npm install` y `npm run dev` → http://localhost:3000 (panel en `/admin.html`).
4. Opcional y **solo en una base nueva**: `npm run seed` carga el catálogo de ejemplo (sobrescribe los productos que tengan los mismos IDs).

## Antes de publicar
- Llena los datos legales en `public/js/negocio.js` (aparecen como [COMPLETAR] hasta que lo hagas). Ver `PENDIENTES-LEGALES.md`.
- Cambia la contraseña del panel (Ajustes) y **rota la clave service de Supabase** si alguna vez estuvo en un zip o repositorio.
- El recibo no es factura electrónica de la DIAN.

## Google Merchant Center (feed de productos)

- El catálogo para Google está en `https://TU-DOMINIO/feed.xml` (lo genera `api/feed.js` con los productos activos).
- En Merchant Center: **Productos → Fuentes → Agregar fuente → Archivo (URL)** y pega esa dirección (no la de la tienda: esa es una página HTML y Google la rechaza).
- Cada color es un producto con su foto; todos los colores de un modelo comparten `item_group_id`. Precio con la promoción vigente como `sale_price`, envío nacional incluido.
- Los productos **sin foto no se envían** (Google exige imagen real). Si un color no tiene foto propia, se usa la foto principal.
- Cada producto enlaza a `/?producto=ID&color=Color`, que abre el producto con ese color ya elegido.

## Gran apertura (pantalla "En construcción")

- Hasta el **lunes 16 de noviembre de 2026, 12:00 a. m. (hora de Colombia)** la tienda muestra el letrero "En construcción · Gran apertura" con cuenta regresiva (`public/js/apertura.js`, `public/css/apertura.css`).
- El servidor **no envía productos ni precios** antes de esa hora (`lib/apertura.js`): ni en la página ni desde la consola. Tampoco acepta pedidos ni cupones, y el feed de Google sale vacío.
- Al llegar a cero, la página se recarga sola y aparece la tienda.
- **Vista previa:** desde el panel, botón "Ver tienda": el administrador ve la tienda completa (con un aviso abajo) para revisarla antes de abrir.
- Cambiar la hora sin tocar código: variable `APERTURA` en Vercel (p. ej. `2026-11-16T00:00:00-05:00`). Abrir ya: `APERTURA=ya`. Luego vuelve a desplegar.

## Empaque: sin caja o con caja personalizada

- Al pedir, el cliente elige **Sin caja** (gratis, sale apenas se confirma el pago) o **Con caja personalizada** (+$10.000 por par; el par pasa por el taller de Quibdó y tarda más).
- **Plazos de entrega** (`lib/envios.js`, tabla `TRAMOS`): sin caja sale directo de la fábrica en Cali (1 a 10 días hábiles según el departamento); con caja suma Cali → Quibdó (3 a 5), la personalización (2 a 3) y Quibdó → destino (6 a 18 en total). El checkout muestra el plazo del departamento elegido, y el plazo queda guardado en el pedido (`customer.plazo`) para Mis pedidos, el panel, los avisos y el mensaje de WhatsApp.
- **FIRST 10, promo de apertura** (`lib/promo-apertura.js`, migración `lib/migracion-promo-apertura-2026-11.sql`, se enciende en Ajustes del panel): los primeros 10 clientes con pago confirmado tienen $10.000 de descuento automático (sin código) si sus productos suman desde $110.000. No aplica al envío ni a la caja, no se acumula con cupones y es uno por celular. Al registrar el pedido se reserva un cupo en la tabla `first10_cupos` (UPDATE condicional: dos compras a la vez nunca toman el mismo cupo); se confirma al pasar el pedido a "Pago confirmado" y se libera si se cancela o si pasan 24 h sin reportar el pago. La tienda consulta los cupos reales cada minuto (`/api/catalog?first10=1`) y muestra "FIRST 10 AGOTADO" al confirmarse el último.
- **Pago en línea con Mercado Pago** (`lib/mercadopago.js`, `lib/pago-mercadopago.js`; la ruta `/api/mercadopago` la atiende `api/wompi.js` porque el plan Hobby de Vercel permite máximo 12 funciones): Checkout Pro con la API de Orders. Se activa solo si existe `MP_ACCESS_TOKEN` (en Vercel). El cliente elige "Mercado Pago" al pagar, va a la página de Mercado Pago y vuelve a la tienda; el pedido pasa a "Pago confirmado" solo cuando el servidor consulta la orden en la API (`GET /v1/orders/{id}`) y ve `processed` con el valor exacto. Aviso (webhook): en Mercado Pago → Tu aplicación → Webhooks, URL `https://<dominio>/api/mercadopago` con el evento "Order"; su clave secreta va en `MP_WEBHOOK_SECRET`. Los montos van en pesos enteros, sin decimales.
- El valor lo cobra el servidor (`lib/empaque.js`); la tienda lo muestra con `cajaPrecio` de `public/js/negocio.js`. Si cambias el precio, cámbialo en los dos. Si cambias los días, edita `lib/envios.js` y el texto `plazoEntrega` de `negocio.js` (términos).
- Los pedidos con caja: en el panel llevan 🎁, el estado "En preparación" se llama "Personalizando tu caja" y las notificaciones y mensajes de WhatsApp explican la espera.
- El aviso "Precio de apertura + Black Friday" sale en cada producto; se cambia o se quita en `avisoPrecio` de `public/js/negocio.js`.
