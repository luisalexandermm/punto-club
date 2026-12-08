'use strict';
/* GET /api/catalog — productos (con el precio final ya calculado), promociones,
   anuncios (banners, barra superior, dinámicas) y ajustes públicos de la tienda. */
const supabase = require('../lib/supabase');
const { ok, err, allowCors, checkToken } = require('../lib/helpers');
const { productPrice, isLive, productLive } = require('../lib/pricing');
const { precioEnvio, DEPARTAMENTOS, tablaPlazos } = require('../lib/envios');
const navidad = require('../lib/navidad');

module.exports = async (req, res) => {
  allowCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return err(res, 'Método no permitido', 405);

  /* Contador de FIRST 10 en vivo (la tienda lo vuelve a pedir cada minuto) */
  if (req.query && req.query.first10) {
    res.setHeader('Cache-Control', 'no-store');
    if (require('../lib/apertura').cerrada()) return ok(res, { promoApertura: null });
    return ok(res, { promoApertura: await require('../lib/promo-apertura').publico(supabase) });
  }

  /* Antes de la gran apertura no sale ningún producto ni precio: ni en la página ni en la consola.
     El administrador con sesión abierta sí ve todo (botón "Ver tienda" del panel) para revisar. */
  const apertura = require('../lib/apertura').cerrada();
  const previa = !!apertura && checkToken(req.headers['x-admin-token']);
  res.setHeader('Cache-Control', 'no-store');
  if (apertura && !previa) {
    const { data: s } = await supabase.from('settings').select('store_name,tagline,whatsapp').eq('id', 'app').single().then(r => r, () => ({ data: null }));
    return ok(res, {
      settings: { storeName: (s && s.store_name) || 'Punto Club', tagline: s && s.tagline, whatsapp: s && s.whatsapp, apertura },
      products: [], promos: [], coupons: [], announcements: []
    });
  }

  const [{ data: products, error: pe }, { data: promos, error: me }, { data: settings, error: se }, ann, cup] =
    await Promise.all([
      supabase.from('products').select('*').eq('active', true).order('position'),
      supabase.from('promos').select('*').eq('active', true).order('position'),
      supabase.from('settings').select('*').eq('id', 'app').single(),
      // Si todavía no se ejecutó la migración de octubre, la tabla no existe: la tienda sigue funcionando.
      supabase.from('announcements').select('*').eq('active', true).order('position').then(r => r, () => ({ data: [] })),
      // Cupones públicos ("Cupones para ti"). Si falta la migración de fotos, simplemente no hay.
      supabase.from('coupons').select('*').eq('active', true).eq('publico', true).then(r => r, () => ({ data: [] }))
    ]);

  if (pe || me || se) return err(res, 'Error al leer la base de datos', 500);
  const now = new Date();
  const livePromos = (promos || []).filter(p => isLive(p, now));
  // Los zapatos programados no se muestran hasta su fecha de publicación
  const liveProducts = (products || []).filter(p => productLive(p, now));
  const desde = p => new Date(p.publish_at || p.created_at || 0).getTime();

  // "Nuevo": los 4 productos más recientes agregados en los últimos 30 días
  const monthAgo = now.getTime() - 30 * 864e5;
  const newIds = new Set(liveProducts
    .filter(p => desde(p) > monthAgo)
    .sort((a, b) => desde(b) - desde(a))
    .slice(0, 4).map(p => p.id));

  const mapProduct = p => {
    const pr = productPrice(p, livePromos, now);
    return {
      id: p.id, brand: p.brand, name: p.name,
      price: pr.list,
      salePrice: pr.final < pr.list ? pr.final : null,
      promo: pr.promo ? { title: pr.promo.title, pct: pr.promo.pct } : null,
      tag: p.tag, desc: p.description,
      category: p.category || (p.shape === 's-boot' ? 'Botas' : 'Tenis'),
      gender: p.gender || 'Unisex',
      sizes: p.sizes, colors: p.colors,
      image: p.image, shape: p.shape,
      shoeColor: p.shoe_color, bg: p.bg,
      stock: p.stock, featured: p.featured, position: p.position,
      isNew: newIds.has(p.id)
    };
  };

  const pubPromo = p => ({
    id: p.id, title: p.title, description: p.description, badge: p.badge,
    kind: p.kind || 'informativa', discount: p.kind === 'descuento' ? Number(p.discount) || 0 : 0,
    scopeType: p.scope_type || 'todo', scopeValue: p.scope_value || '',
    minSubtotal: Number(p.min_subtotal) || 0, endsAt: p.ends_at || null, conditions: p.conditions || '',
    image: p.image || '', popup: p.popup === true
  });

  // Solo cupones vigentes y con usos disponibles
  const pubCoupons = ((cup && cup.data) || [])
    .filter(c => isLive(c, now) && !(Number(c.max_uses) > 0 && Number(c.uses) >= Number(c.max_uses)))
    .map(c => ({
      code: c.code, description: c.description || '', type: c.type, value: Number(c.value) || 0,
      maxDiscount: Number(c.max_discount) || 0, minSubtotal: Number(c.min_subtotal) || 0,
      endsAt: c.ends_at || null, conditions: c.conditions || '', image: c.image || '', popup: c.popup === true,
      scopeType: c.scope_type || 'todo', scopeValue: c.scope_value || '',
      scopeLabel: c.scope_type && c.scope_type !== 'todo' ? require('../lib/pricing').scopeLabel(c) : ''
    }));

  // Las dinámicas con azar sin número de autorización de Coljuegos nunca se publican.
  const pubAnn = (ann.data || [])
    .filter(a => isLive(a, now) && !(a.kind === 'dinamica' && a.has_chance && !String(a.coljuegos_ref || '').trim()))
    .map(a => ({
      id: a.id, kind: a.kind, title: a.title, subtitle: a.subtitle, buttonText: a.button_text,
      linkType: a.link_type, linkValue: a.link_value, image: a.image, color: a.color,
      conditions: a.conditions, coljuegosRef: a.coljuegos_ref || '', endsAt: a.ends_at || null
    }));

  ok(res, {
    settings: {
      storeName: settings.store_name, tagline: settings.tagline, whatsapp: settings.whatsapp,
      heroHeadline: settings.hero_headline, shippingNote: settings.shipping_note,
      // Envío nacional con tarifa fija; Wompi en pausa (solo transferencia o QR a Nequi / Bre-B)
      envio: precioEnvio(settings.envio_nacional),
      departamentos: DEPARTAMENTOS,
      // Días hábiles estimados por departamento: sin caja (sale de Cali) y con caja (pasa por Quibdó)
      plazos: tablaPlazos(),
      wompi: false,
      mercadopago: require('../lib/mercadopago').mpReady(), // pago en línea con Mercado Pago (Checkout Pro)
      push: require('../lib/push').pushReady() ? require('../lib/push').PUBLIC_KEY : '',
      pagos: require('../lib/cuentas').sanitize(settings.pagos),
      // FIRST 10: { cupos, disponibles, confirmados, reservados, valor, minimo, horas, agotado } o null si está apagada
      promoApertura: await require('../lib/promo-apertura').publico(supabase),
      dobleNavidad: navidad.publico(settings.doble_navidad),
      previa: previa ? apertura : undefined
    },
    products: liveProducts.map(mapProduct),
    promos: livePromos.map(pubPromo),
    coupons: pubCoupons,
    announcements: pubAnn
  });
};
