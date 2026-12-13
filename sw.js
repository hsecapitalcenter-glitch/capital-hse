// يخلّي التطبيق يشتغل من غير نت على الآيفون والأندرويد (نسخة الويب).
// عند أي تعديل في الملفات غيّر رقم النسخة هنا عشان الموبايلات تاخد الجديد.
const CACHE = 'capital-hse-v2';
const FILES = [
  './', './index.html', './style.css', './app.js', './data.js', './offline.html',
  './logo-full.png', './logo-full-white.png', './mark.png',
  './apple-touch-icon.png', './icon-192.png', './icon-512.png', './manifest.json', './fb.js', './verify.html'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ملفات التطبيق: من النت الأول عشان التحديثات توصل، ولو مفيش نت من النسخة المحفوظة.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
