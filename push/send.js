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
  console.log('done', pending.size, 'outbox items');
})().catch((e) => { console.error(e); process.exit(1); });
