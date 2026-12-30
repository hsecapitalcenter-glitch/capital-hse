// بيبعت الإشعارات للموبايلات واللابات اللي مفعّلة الإشعارات.
// بيشتغل لوحده كل كام دقيقة من GitHub Actions (ملف .github/workflows/push.yml).
const admin = require('firebase-admin');

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.SA)) });
const db = admin.firestore();
const fcm = admin.messaging();
const SITE = 'https://capitalcenter-hse.web.app/';
const cairoToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });

async function tokensFor(to) {
  const col = db.collection('pushTokens');
  const snap = to === 'all' ? await col.get() : await col.where('uid', '==', to).get();
  return snap.docs.map((d) => d.id);
}

async function send(to, title, body, url) {
  const tokens = await tokensFor(to);
  let ok = 0, removed = 0;
  for (let i = 0; i < tokens.length; i += 500) {
    const chunk = tokens.slice(i, i + 500);
    const res = await fcm.sendEachForMulticast({
      tokens: chunk,
      data: { title: String(title || 'Capital Center HSE'), body: String(body || ''), url: String(url || SITE) },
      webpush: { headers: { Urgency: 'high', TTL: '86400' } }
    });
    ok += res.successCount;
    const bad = [];
    res.responses.forEach((r, j) => {
      const code = r.error && r.error.code;
      if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token' || code === 'messaging/invalid-argument') bad.push(chunk[j]);
    });
    await Promise.all(bad.map((t) => db.collection('pushTokens').doc(t).delete()));
    removed += bad.length;
  }
  return { devices: tokens.length, delivered: ok, removed };
}

// 3) قنوات يوتيوب: إشعار لما أي قناة تنزّل فيديو جديد
const YT = [
  { k: 'k5', n: 'خمسينة HSE', id: 'UCqEHbYN-vLgjTdNwc-fMU8g' },
  { k: 'tk', n: 'تركاية سيفتي', id: 'UC2n8wV8u7M01MWodG4xB4Uw' },
  { k: 'bs', n: 'HSE With Bassem', id: 'UC1JMnOD8-IRUWyEBdE2KoFA' }
];
const unesc = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
async function latestVideos(id) {
  const r = await fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + id);
  if (!r.ok) throw new Error('feed ' + r.status);
  const x = await r.text();
  return [...x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => ({
    id: (m[1].match(/<yt:videoId>([^<]+)/) || [])[1],
    t: unesc((m[1].match(/<title>([^<]*)<\/title>/) || [])[1]),
    at: Date.parse((m[1].match(/<published>([^<]+)/) || [])[1] || '') || 0
  })).filter((v) => v.id);
}
async function checkYouTube() {
  const meta = db.collection('meta').doc('push');
  const m = await meta.get();
  const seen = (m.exists && m.data().yt) || {};
  const upd = {}, out = [];
  for (const c of YT) {
    let list;
    try { list = await latestVideos(c.id); } catch (e) { console.error('yt feed', c.k, e.message); continue; }
    if (!list.length) continue;
    const known = seen[c.k] || [];
    if (known.length) list.filter((v) => !known.includes(v.id) && Date.now() - v.at < 3 * 864e5).slice(0, 2).reverse().forEach((v) => out.push([c, v]));
    else console.log('yt first run', c.k, list.length);
    upd[c.k] = [...new Set(list.map((v) => v.id).concat(known))].slice(0, 40);
  }
  if (Object.keys(upd).length) await meta.set({ yt: upd }, { merge: true });
  for (const [c, v] of out) {
    const r = await send('all', c.n + ' نزّلت فيديو جديد', ('«' + v.t + '». ادخل شوفه').slice(0, 150), SITE + '#/videos');
    console.log('yt new', c.k, v.id, r);
  }
}

(async () => {
  // 1) الإشعارات اللي اتكتبت من لوحة التحكم + قبول/رفض الدفع
  const pending = await db.collection('outbox').where('status', '==', 'pending').limit(50).get();
  for (const d of pending.docs) {
    const m = d.data();
    try {
      const r = await send(m.to || 'all', m.title, m.body, m.url);
      await d.ref.update({ status: 'sent', sentAt: admin.firestore.FieldValue.serverTimestamp(), ...r });
      console.log('sent', d.id, m.to, r);
    } catch (e) {
      console.error('failed', d.id, e.message);
      await d.ref.update({ status: 'error', error: String(e.message || e) });
    }
  }
  // 2) سؤال اليوم: إشعار مرة واحدة في اليوم أول ما السؤال يبقى موجود
  const day = cairoToday();
  const q = await db.collection('daily').doc(day).get();
  if (q.exists) {
    const meta = db.collection('meta').doc('push');
    const m = await meta.get();
    if (!m.exists || m.data().dailySent !== day) {
      await meta.set({ dailySent: day }, { merge: true });
      const r = await send('all', 'سؤال اليوم نزل 🎯', String(q.data().q || 'جاوب واكسب نقط').slice(0, 120), SITE + '#/daily');
      console.log('daily', day, r);
    }
  }
  // 3) قنوات يوتيوب
  try { await checkYouTube(); } catch (e) { console.error('youtube', e.message); }
  console.log('done', pending.size, 'outbox items');
})().catch((e) => { console.error(e); process.exit(1); });
