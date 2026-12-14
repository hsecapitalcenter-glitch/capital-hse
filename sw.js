// يخلّي التطبيق يفتح بسرعة ويشتغل من غير نت (نسخة الويب).
// الملفات بتفتح فوراً من النسخة المحفوظة على الموبايل، والتحديثات بتتجاب من النت في الخلفية
// وتظهر من الفتحة اللي بعدها. لوحة التحكم دايماً بتتجاب من النت الأول.
const CACHE = 'capital-hse-v11';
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
