'use strict';
/* POST /api/orders — registra un pedido.
   - Recalcula precios, promociones y cupón en el servidor (nunca confía en el navegador).
   - Asigna un número legible PC-AAAAMMDD-#### y arranca el seguimiento en "Recibido".
   - Guarda la prueba de la aceptación de términos y de la autorización de datos (Ley 1581). */
const supabase = require('../lib/supabase');
const { ok, err, allowCors, cleanText } = require('../lib/helpers');
const { priceCart } = require('../lib/pricing');
const { loadEnvio, departamento, plazoEntrega } = require('../lib/envios');
const { makeOrderNumber, clienteHash } = require('../lib/pedidos');
const { sendWhatsApp, adminWhatsApp } = require('../lib/whatsapp');
const { notifyAdmins, notifyOrder, pushReady } = require('../lib/push');
const { limitar, demasiados } = require('../lib/limite');
const { empaqueDe, valorCaja } = require('../lib/empaque');
const first10 = require('../lib/promo-apertura');
const mp = require('../lib/mercadopago');

/* Punto Club hace envíos nacionales por transportadora. El canal de pago y la modalidad
   (anticipado o contraentrega) se validan por separado. Wompi queda para pedidos antiguos. */
const ENTREGAS = ['Nacional'];
/* "MercadoPago": pago en línea (tarjeta, PSE…) con Checkout Pro; solo si MP_ACCESS_TOKEN está configurado */
const pagosActivos = () => mp.mpReady() ? ['Nequi', 'MercadoPago'] : ['Nequi'];
const money = n => '$' + Number(n || 0).toLocaleString('es-CO');

/* Celular colombiano: 10 dígitos que empiezan por 3 (se acepta con 57 adelante) */
function celularColombia(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2);
  return /^3\d{9}$/.test(d) ? d : '';
}

function receiptText(numero, items, customer, pricing) {
  const lines = items.map(i => `- ${i.brand} ${i.name} | Talla ${i.size}${i.color ? ' | ' + i.color : ''} x${i.qty} | ${money(i.price * i.qty)}`).join('\n');
  const extra = [];
  if (pricing.promoSavings) extra.push(`Ahorro por promociones: -${money(pricing.promoSavings)}`);
  if (pricing.segunda) extra.push(`(incluye ${pricing.segunda.title}: -${money(pricing.segunda.savings)})`);
  if (pricing.dobleNavidad) extra.push(`Doble Navidad: -${money(pricing.dobleNavidad.descuento)}`);
  if (pricing.coupon) extra.push(`Cupón ${pricing.coupon.code}: -${money(pricing.coupon.discount)}`);
  if (pricing.first10) extra.push(`Descuento FIRST 10 (apertura): -${money(pricing.first10.descuento)}`);
  extra.push(`Envío nacional: ${pricing.envio ? money(pricing.envio) : 'gratis'}`);
  if (pricing.caja) extra.push(`Caja personalizada: ${money(pricing.caja)}`);
  const pago = customer.modalidadPago === 'Contraentrega'
    ? `Contraentrega: paga ahora el envío (${money(pricing.pagarAhora)}) por ${customer.pago === 'MercadoPago' ? 'Mercado Pago' : 'transferencia o QR'}${customer.pago === 'Nequi' ? ' y envíanos el comprobante' : ''}. Pagarás ${money(pricing.saldoContraentrega)} de productos al recibir.`
    : customer.pago === 'MercadoPago'
      ? `Pago anticipado en Mercado Pago: ${money(pricing.pagarAhora)}.`
      : `Pago anticipado por transferencia o QR: ${money(pricing.pagarAhora)}. Envíanos el comprobante.`;
  const entrega = `Envío a: ${customer.direccion}${customer.barrio ? ', ' + customer.barrio : ''}, ${customer.ciudad}, ${customer.departamento}`;
  return `Punto Club — Pedido ${numero}\n\n${lines}\n\n${extra.join('\n')}\nTotal: ${money(pricing.totalConEnvio)}\n${pago}\n` +
    `${entrega}\n` + (customer.empaque === 'Con caja'
      ? `Empaque: con caja personalizada. Tu par pasa por nuestro taller en Quibdó, donde personalizamos tu caja, y de ahí sale hacia ti.\n`
      : 'Empaque: sin caja (el par va protegido en bolsa).\n') +
    `Entrega estimada: ${customer.plazo} después de confirmar el pago.\n\n` +
    `Sigue tu pedido en la sección "Mis pedidos" de la tienda (número ${numero}).`;
}

module.exports = async (req, res) => {
  allowCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return err(res, 'Método no permitido', 405);
  if (require('../lib/apertura').cerrada()) return err(res, 'La tienda todavía no abre. ¡Te esperamos en la gran apertura!', 403);

  const { items, customer: c = {}, consent = {}, coupon, cliente } = req.body || {};
  const modalidadPago = c.modalidadPago == null ? 'Anticipado' : c.modalidadPago;
  if (!['Anticipado', 'Contraentrega'].includes(modalidadPago)) return err(res, 'Elige una modalidad de pago válida.', 400);
  if (modalidadPago === 'Contraentrega' && c.aceptaContraentrega !== true) {
    return err(res, 'Debes aceptar el pago anticipado del envío para pedir contraentrega.', 400);
  }

  /* 1. Consentimiento (obligatorio, casillas sin marcar por defecto) */
  if (consent.terminos !== true) return err(res, 'Debes aceptar los términos y condiciones', 400);
  if (consent.datos !== true) return err(res, 'Debes autorizar el tratamiento de tus datos para poder enviar el pedido', 400);

  /* 2. Solo guardamos los datos necesarios para entregar el pedido */
  // La página vieja (guardada en el celular) mandaba "Recoger"/"Domicilio" y no tiene los campos nuevos
  if (!ENTREGAS.includes(c.entrega) || !c.departamento) return err(res, 'La tienda se actualizó: ahora hacemos envíos a toda Colombia. Recarga la página para escribir tu ciudad y dirección.', 409);
  const customer = {
    nombre: cleanText(c.nombre, 120),
    telefono: celularColombia(c.telefono),
    cedula: cleanText(c.cedula, 20).replace(/[^\dA-Za-z]/g, ''),
    correo: cleanText(c.correo, 120),
    direccion: cleanText(c.direccion, 200),
    barrio: cleanText(c.barrio, 80),
    ciudad: cleanText(c.ciudad, 80),
    departamento: departamento(c.departamento),
    notas: cleanText(c.notas, 500),
    pago: pagosActivos().includes(c.pago) ? c.pago : null,
    modalidadPago,
    entrega: 'Nacional',
    empaque: empaqueDe(c.empaque)
  };
  // Liga el pedido al dispositivo del cliente para "Mis pedidos" (solo se guarda el hash)
  const clienteId = clienteHash(cliente);
  if (clienteId) customer.clienteId = clienteId;
  if (!customer.nombre) return err(res, 'Escribe tu nombre completo', 400);
  if (!customer.telefono) return err(res, 'Escribe un celular colombiano válido (10 dígitos, empieza por 3)', 400);
  if (customer.cedula.length < 5) return err(res, 'Escribe tu cédula: la transportadora la pide para entregar', 400);
  if (!customer.departamento) return err(res, 'Elige el departamento de entrega', 400);
  if (customer.ciudad.length < 3) return err(res, 'Escribe la ciudad o municipio de entrega', 400);
  if (customer.direccion.length < 5) return err(res, 'Escribe la dirección de entrega', 400);
  if (customer.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.correo)) return err(res, 'El correo no es válido', 400);
  /* Plazo estimado que se le promete al cliente: queda guardado con el pedido */
  customer.plazo = plazoEntrega(customer.departamento, customer.empaque);
  if (!customer.pago) return err(res, mp.mpReady() ? 'Elige cómo vas a pagar. Si no ves las opciones, recarga la página.' : 'Por ahora solo recibimos pagos por transferencia o QR. Recarga la página.', 400);

  /* Freno contra pedidos falsos en serie (scripts o la consola del navegador) */
  if (await limitar(supabase, req, 'pedido', 8, 60)) return demasiados(res, 60, 'Has enviado muchos pedidos seguidos. Si necesitas ayuda, escríbenos por WhatsApp.');

  /* 3. Precios reales */
  const r = await priceCart(supabase, items, coupon);
  if (r.error) return err(res, r.error, r.status || 400);

  /* Envío nacional: tarifa fija (se edita en el panel). Se paga todo antes de despachar. */
  const tarifa = await loadEnvio(supabase);
  const envio = r.freeShipping ? 0 : tarifa;
  /* Caja personalizada: valor fijo por cada par (lo decide el servidor, no el navegador) */
  const caja = valorCaja(customer.empaque, r.items);
  /* FIRST 10: si cumple, se reserva un cupo (se confirma cuando se confirme el pago).
     Solo descuenta sobre los productos: nunca sobre el envío ni la caja. No se acumula con cupones. */
  const f10 = await first10.reservar(supabase, {
    telefono: customer.telefono, subtotal: r.subtotal,
    conCupon: !!r.coupon || !!r.dobleNavidad
  });
  const descF10 = f10.aplica ? Math.min(f10.valor, r.total) : 0;
  const totalProductos = r.total - descF10;
  const totalConEnvio = totalProductos + envio + caja;
  const pagarAhora = customer.modalidadPago === 'Contraentrega' ? envio : totalConEnvio;
  const saldoContraentrega = customer.modalidadPago === 'Contraentrega' ? totalConEnvio - pagarAhora : 0;
  customer.pagoEnvio = {
    estado: customer.modalidadPago !== 'Contraentrega' ? 'incluido_en_pago' : pagarAhora === 0 ? 'no_requerido' : 'pendiente',
    valor: envio,
    metodo: customer.pago
  };
  const pricing = {
    listSubtotal: r.listSubtotal, promoSavings: r.promoSavings, segunda: r.segunda, subtotal: r.subtotal,
    dobleNavidad: r.dobleNavidad,
    coupon: r.coupon ? { code: r.coupon.code, description: r.coupon.description, discount: r.coupon.discount, freeShipping: r.coupon.freeShipping } : null,
    first10: descF10 ? { descuento: descF10 } : null,
    freeShipping: r.freeShipping, shippingPromo: r.shippingPromo,
    entrega: 'Nacional', tarifaEnvio: tarifa, empaque: customer.empaque, caja,
    envio, total: totalProductos, totalConEnvio, pagarAhora, saldoContraentrega
  };
  customer.consent = {
    terminos: true, datos: true, marketing: consent.marketing === true,
    version: cleanText(consent.version, 20), fecha: new Date().toISOString()
  };
  const now = new Date().toISOString();
  const tracking = { history: [{ status: 'Recibido', at: now }], guia: '', transportadora: '', nota: '' };
  const items_ = r.items.map(({ image, ...i }) => ({ ...i, image, empaque: customer.empaque }));

  /* 4. Guardar (reintenta si el número ya existe; si faltan columnas nuevas, las guarda dentro de customer) */
  let numero, saved = false, lastError = null;
  for (let attempt = 0; attempt < 5 && !saved; attempt++) {
    numero = makeOrderNumber();
    let row = { id: numero, customer, items: items_, total: totalConEnvio, status: 'Recibido', pricing, tracking };
    let { error } = await supabase.from('orders').insert(row);
    if (error && /pricing|tracking/i.test(error.message) && /column/i.test(error.message)) {
      row = { id: numero, customer: { ...customer, pricing, tracking }, items: items_, total: totalConEnvio, status: 'Recibido' };
      ({ error } = await supabase.from('orders').insert(row));
    }
    if (!error) saved = true;
    else if (!/duplicate|unique/i.test(error.message)) { lastError = error; break; }
  }
  if (f10.aplica) {
    if (saved) await first10.asignar(supabase, f10.token, numero);
    else await first10.soltar(supabase, f10.token);
  }
  if (!saved) {
    console.error('Pedido no guardado:', lastError && lastError.message);
    return err(res, 'No se pudo guardar el pedido. Intenta de nuevo o escríbenos por WhatsApp.', 500);
  }

  /* 4b. Pago en línea: se crea la orden en Mercado Pago. Si falla, el pedido queda guardado
     y el cliente puede reintentar desde el paso de pago (botón "Pagar con Mercado Pago"). */
  let checkoutUrl = null;
  if (customer.pago === 'MercadoPago') {
    try {
      const orden = await mp.crearOrden(req, { numero, amount: pagarAhora, customer });
      checkoutUrl = orden.url;
      // Se parte del customer guardado (en bases viejas lleva dentro pricing y tracking)
      const { data: guardado } = await supabase.from('orders').select('customer').eq('id', numero).maybeSingle();
      await supabase.from('orders').update({ customer: { ...((guardado && guardado.customer) || customer), mercadopago:{ orderId: orden.id, status: 'created', estado: 'PENDING', at: new Date().toISOString() } } }).eq('id', numero);
    } catch (e) { console.error('[mercadopago] crear orden', numero, e.message); }
  }

  /* 5. Uso del cupón (optimista: si dos pedidos llegan a la vez, se cuenta el último valor leído + 1) */
  if (r.coupon) {
    await supabase.from('coupons').update({ uses: r.coupon.uses + 1 }).eq('code', r.coupon.code).then(() => {}, () => {});
  }

  /* 6. Avisos por WhatsApp (si Twilio está configurado) */
  const receipt = receiptText(numero, items_, customer, pricing);
  const adminNumber = adminWhatsApp();
  const [adminNotified, customerNotified] = await Promise.all([
    sendWhatsApp(adminNumber, `Nuevo pedido Punto Club\n\n${receipt}`),
    sendWhatsApp('+57' + customer.telefono, receipt)
  ]).catch(() => [false, false]);

  if (pushReady()) {
    const notificaciones = [
      notifyOrder(supabase, { id: numero, customer, pricing }, 'Recibido', tracking),
      ...(customer.modalidadPago === 'Contraentrega' && pagarAhora > 0
        ? [notifyOrder(supabase, { id: numero, customer, pricing }, 'Pago de envío pendiente', tracking)]
        : [])
    ];
    await Promise.all(notificaciones.map(p => Promise.resolve(p).catch(e => {
      console.error('[push] aviso de pedido recibido:', e.message);
      return 0;
    })));
  }

  /* 7. Aviso al celular de la tienda (notificación del sistema, suena aunque el panel esté cerrado) */
  await notifyAdmins(supabase, { id: numero, customer, total: totalConEnvio, pricing }).catch(e => console.error('[push] aviso a la tienda:', e.message));

  ok(res, {
    ok: true, id: numero, numero, createdAt: now,
    items: items_, pricing, pago: customer.pago, modalidadPago: customer.modalidadPago,
    first10: f10.aplica ? { aplicado: true, descuento: descF10, horas: f10.horas } : { aplicado: false, mensaje: f10.mensaje || '' },
    checkoutUrl,
    adminNotified, customerNotified
  }, 201);
};
