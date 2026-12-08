Analiza completamente la estructura y el código actual de Punto Club antes de realizar cualquier modificación.

Implementa las siguientes funcionalidades sin afectar los módulos existentes, conservando la identidad visual, el diseño responsive y el funcionamiento de la PWA.

### 1. Promoción navideña: DOBLE NAVIDAD

Implementar una promoción automática de $30.000 COP de descuento por la compra de dos pares de tenis.

- Aplicar el descuento automáticamente en el carrito.
- Permitir combinar diferentes modelos, colores y tallas.
- Por cada dos pares, aplicar $30.000 de descuento.
- No aplicar el descuento sobre el costo del envío.
- Mostrar el subtotal original, descuento navideño y total actualizado.
- Evitar la acumulación con otros cupones.
- Permitir activar, desactivar y configurar la vigencia de la promoción desde el panel administrativo.
- Validar el descuento también en el backend.

Cuando el cliente tenga un solo par en el carrito, mostrar el mensaje:

«¡Agrega otro par y ahorra $30.000 con nuestra promoción Doble Navidad!».

Cuando cumpla las condiciones:

«¡Felicidades! Has activado la promoción Doble Navidad».

### 2. Publicidad navideña

Agregar un banner responsive en la página principal con los siguientes textos:

DOBLE NAVIDAD

COMPRA 2 PARES Y AHORRA $30.000

¡Ahora con pago contra entrega!

Botón: Explorar colección.

Utilizar detalles navideños, nieve, regalos y los colores corporativos negro, blanco y verde lima, sin saturar la interfaz.

### 3. Nueva modalidad de pago contra entrega

En el checkout, agregar dos opciones de pago seleccionables:

**Pago anticipado**

El cliente paga el valor completo de los productos y el envío antes del despacho.

**Pago contra entrega**

El cliente paga anticipadamente únicamente el costo del envío y paga el valor restante de los productos cuando recibe su pedido.

Al seleccionar contra entrega, mostrar obligatoriamente el siguiente aviso:

«Para realizar un pedido contra entrega, debes pagar anticipadamente el costo del envío. El valor de tus productos será pagado al momento de recibirlos».

Agregar una casilla obligatoria:

«Entiendo y acepto que debo pagar el envío por adelantado para que mi pedido sea despachado».

No permitir continuar sin aceptar esta condición.

### 4. Resumen de pago

Cuando el cliente seleccione contra entrega, mostrar de manera diferenciada:

- Subtotal de productos.
- Descuento aplicado.
- Costo del envío.
- Total del pedido.
- Valor que debe pagar ahora.
- Valor pendiente por pagar al recibir.

El valor del envío debe obtenerse del sistema de tarifas existente, sin establecer un precio fijo en el código.

### 5. Confirmación del envío

Integrar el pago anticipado del envío con los métodos de pago existentes.

El cliente deberá completar el pago del envío mediante el procedimiento disponible en la plataforma.

El pedido deberá permanecer pendiente de verificación hasta que se confirme dicho pago.

No permitir que un pedido contra entrega sea despachado sin haber verificado el pago anticipado del envío.

### 6. Panel administrativo

Agregar información para identificar:

- Método de pago seleccionado.
- Promoción aplicada.
- Valor del descuento.
- Costo del envío.
- Estado del pago del envío.
- Valor pendiente por cobrar contra entrega.
- Comprobante de pago, si corresponde.

Permitir al administrador verificar el pago y continuar con la preparación del pedido.

### 7. Notificaciones

Integrar las nuevas modalidades con el sistema actual de notificaciones:

- Pedido recibido.
- Pago del envío pendiente.
- Pago del envío confirmado.
- Pedido en preparación.
- Pedido listo para salir.
- Pedido despachado.
- Pedido entregado.

Al despachar el pedido, conservar el envío del número de guía, transportadora y hora de salida.

### 8. Requisitos técnicos

- Mantener la estructura actual del proyecto.
- Utilizar nombres de variables, funciones, ID y clases en español.
- Escribir código sencillo, modular y comprensible para un estudiante de cuarto semestre de Ingeniería en Sistemas.
- Reutilizar los componentes existentes.
- Validar precios, descuentos y pagos desde el backend.
- No confiar exclusivamente en las validaciones del frontend.
- Evitar duplicaciones de descuentos y cobros.
- Verificar la compatibilidad con dispositivos móviles y computadores.
- No eliminar ni modificar funcionalidades que no estén relacionadas con estas novedades.

Antes de finalizar, realizar pruebas completas del carrito, promoción, checkout, pagos, notificaciones y panel administrativo.