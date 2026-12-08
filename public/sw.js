/* Service worker de Punto Club (PWA).
   - Páginas y estilos: primero la red (siempre lo más nuevo), con copia por si no hay señal.
   - Imágenes, fuentes y scripts propios: copia local primero.
   - Nunca guarda nada de /api/ (precios, pedidos, panel).
   - No recarga la página por su cuenta: una actualización nunca interrumpe un pago.
   - El panel (/admin) no pasa por aquí: se usa desde el navegador, por fuera de la app.
   ⚠️ Al subir un ?v= en index.html o en las páginas, cámbialo también aquí y sube CACHE. */
const CACHE = 'puntoclub-v61';
const APP_SHELL = [
  '/', '/index.html', '/css/fonts.css', '/css/store.css?v=40', '/css/legal.css?v=3', '/js/negocio.js?v=6', '/js/recibo.js?v=4', '/js/arranque.js?v=3',
  '/js/apertura.js?v=3', '/css/apertura.css?v=2', '/js/tienda.js?v=45', '/js/pwa.js', '/manifest.webmanifest', '/img/punto-club-negro.png', '/img/punto-club-blanco.png', '/img/nequi-qr.png',
  '/img/guirnalda-navidad.png',
  '/img/pc-icon-navidad-180.png', '/img/pc-icon-navidad-192.png', '/img/pc-icon-navidad-512.png', '/img/pc-icon-navidad-maskable-512.png',
  '/img/pc-favicon-navidad-16.png', '/img/pc-favicon-navidad-32.png', '/img/pc-favicon-navidad-48.png', '/img/pc-favicon-navidad-96.png', '/img/pc-favicon-navidad.ico', '/seguimiento.html', '/recibo.html'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP_SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/admin')) return; // el panel siempre va directo a la red

  const fromNetwork = () => fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });

  if (req.mode === 'navigate' || req.destination === 'style' || req.destination === 'script') {
    event.respondWith(fromNetwork().catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('/'))));
    return;
  }
  event.respondWith(caches.match(req).then(cached => cached || fromNetwork()));
});

/* ---------- Avisos de pedidos (web push) ----------
   El servidor manda { title, body, url, tag }. Al tocar el aviso se abre el pedido en "Mis pedidos". */
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data && event.data.text() }; }
  const admin = d.tipo === 'admin';
  event.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'Punto Club', {
      body: d.body || 'Tu pedido tiene novedades.',
      icon: '/img/pc-icon-navidad-192.png',
      badge: '/img/pc-favicon-navidad-96.png',
      tag: d.tag || 'pedido',
      renotify: true,
      silent: false,                       // que suene con el sonido de notificaciones del celular
      requireInteraction: admin,           // el aviso de pedido nuevo se queda hasta que lo toques
      vibrate: admin ? [300, 120, 300, 120, 300] : [200, 80, 200],
      data: { url: d.url || '/#pedidos' }
    }),
    // Si la tienda o el panel están abiertos, se les avisa para que suenen y se actualicen al instante
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => list.forEach(c => c.postMessage({ tipo: 'push', admin, data: d })))
  ]));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/#pedidos', self.location.origin);
  const quiereAdmin = url.pathname.startsWith('/admin');
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    // Reusa una ventana del mismo tipo (panel o tienda); si no hay, abre una nueva
    const open = list.find(c => { const u = new URL(c.url); return u.origin === self.location.origin && u.pathname.startsWith('/admin') === quiereAdmin; });
    if (open) return quiereAdmin ? open.focus() : open.navigate(url.href).then(c => (c || open).focus()).catch(() => open.focus());
    return self.clients.openWindow(url.href);
  }));
});
