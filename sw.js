// يخلّي التطبيق يفتح بسرعة ويشتغل من غير نت (نسخة الويب).
// الملفات بتفتح فوراً من النسخة المحفوظة على الموبايل، والتحديثات بتتجاب من النت في الخلفية
// وتظهر من الفتحة اللي بعدها. لوحة التحكم دايماً بتتجاب من النت الأول.
const CACHE = 'capital-hse-v12';
const FILES = [
  './', './index.html', './style.css', './app.js', './data.js', './offline.html',
  './logo-full.png', './logo-full-white.png', './mark.png',
  './apple-touch-icon.png', './icon-192.png', './icon-512.png', './manifest.json', './fb.js', './verify.html'
];

// يجيب أحدث نسخة من السيرفر (بيتأكد بسرعة لو الملف اتغيّر من غير ما ينزّله تاني لو زي ما هو).
const fresh = (req) => fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' });

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(FILES.map((f) => fetch(f, { cache: 'reload' }).then((r) => r.ok && c.put(f, r)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// الإشعارات: تظهر على الموبايل/اللاب حتى لو التطبيق مقفول.
self.addEventListener('push', (e) => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = { data: { body: e.data && e.data.text() } }; }
  const d = p.data || p.notification || p;
  e.waitUntil(self.registration.showNotification(d.title || 'Capital Center HSE', {
    body: d.body || '', icon: './icon-192.png', badge: './icon-192.png', dir: 'rtl', lang: 'ar',
    data: { url: d.url || './' }, tag: d.tag || undefined
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.indexOf(self.location.origin) === 0 && 'focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/__/') || url.pathname.startsWith('/.well-known/')) return;

  // لوحة التحكم: من النت الأول عشان الأدمن يشوف آخر نسخة دايماً.
  if (/admin\.(html|js)$/.test(url.pathname)) {
    e.respondWith(fresh(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }

  // باقي الملفات: من النسخة المحفوظة فوراً، وتحديث في الخلفية.
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fresh(e.request)
      .then((res) => { if (res && res.ok) cache.put(e.request, res.clone()); return res; })
      .catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    if (res) return res;
    return (await cache.match('./offline.html')) || Response.error();
  })());
});
