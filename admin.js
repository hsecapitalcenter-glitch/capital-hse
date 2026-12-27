import { auth, db, fs, signIn, signOut, isAdmin, ADMIN_EMAIL, driveToken } from './fb.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';

const DEF = window.APP_DATA;
const $ = (s) => document.querySelector(s);
const main = $('#main');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (m) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); };
const fail = (e) => { console.error(e); toast('حصلت مشكلة: ' + (e && (e.code || e.message) ? (e.code || e.message) : 'جرّب تاني')); };
const today = () => new Date().toLocaleDateString('en-CA');
const num = (n) => Number(n) || 0;
const money = (n) => num(n).toLocaleString('en-US') + ' ج.م';
const uid6 = () => Math.random().toString(36).slice(2, 8);
const CONTENT_KEYS = ['whatsapp', 'phone', 'email', 'courses', 'trainers', 'catalog', 'partners', 'payment', 'questions'];
const SVCS = { library: 'المكتبة', exams: 'الاختبارات', consult: 'الاستشارات', cert: 'الشهادات' };

let C = {};
let users = [];
let pendingPays = [];

// ---------- الدخول ----------
$('#login').onclick = () => signIn().catch((e) => { if (e.code !== 'auth/popup-closed-by-user') fail(e); });
$('#logout').onclick = () => signOut();
onAuthStateChanged(auth, async (u) => {
  if (!u) { $('#panel').style.display = 'none'; $('#gate').style.display = 'flex'; $('#gatemsg').textContent = 'ادخل بإيميل المركز ' + ADMIN_EMAIL; $('#login').style.display = 'inline-block'; return; }
  if (!isAdmin(u)) { $('#gatemsg').innerHTML = 'الإيميل <b dir="ltr">' + esc(u.email) + '</b> مش مسموح له يدخل لوحة التحكم.'; $('#login').style.display = 'inline-block'; $('#login').textContent = 'ادخل بإيميل تاني'; return; }
  $('#gate').style.display = 'none'; $('#panel').style.display = 'flex'; $('#who').textContent = u.email;
  try { await loadContent(); await loadPayments(); } catch (e) { fail(e); }
  show('home');
});

async function loadContent() {
  const ref = fs.doc(db, 'content', 'main');
  const d = await fs.getDoc(ref);
  C = {};
  CONTENT_KEYS.forEach((k) => { C[k] = JSON.parse(JSON.stringify(DEF[k] ?? null)); });
  if (d.exists()) {
    const x = d.data();
    Object.assign(C, x);
    if (!x.catalog) { C.catalog = JSON.parse(JSON.stringify(DEF.catalog)); await fs.setDoc(ref, { catalog: C.catalog }, { merge: true }); }
    C.courses = (C.courses || []).map((c) => ({ price: '', inst: { on: false, plan: [] }, keepRec: true, lockLate: false, batches: [], ...c }));
  } else { await fs.setDoc(ref, C); toast('اتنقل المحتوى الحالي لقاعدة البيانات'); }
}
async function saveContent(keys, msg) {
  const patch = {}; keys.forEach((k) => { patch[k] = C[k]; });
  await fs.setDoc(fs.doc(db, 'content', 'main'), patch, { merge: true });
  toast(msg || 'اتحفظ، وظهر للناس');
}
async function loadPayments() {
  const qs = await fs.getDocs(fs.query(fs.collection(db, 'payments'), fs.where('status', '==', 'pending')));
  pendingPays = qs.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  $('#pcount').textContent = pendingPays.length;
}
async function loadUsers() {
  const qs = await fs.getDocs(fs.collection(db, 'users'));
  users = qs.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

document.querySelectorAll('aside [data-tab]').forEach((b) => b.onclick = () => show(b.dataset.tab));
async function show(t, arg) {
  document.querySelectorAll('aside [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  main.innerHTML = '<p class="mut">بيحمّل…</p>';
  try { await (V[t] || V.home)(arg); } catch (e) { fail(e); }
  window.scrollTo(0, 0);
}
$('#zoom').onclick = () => { $('#zoom').style.display = 'none'; };
const zoom = (src) => { $('#zoom img').src = src; $('#zoom').style.display = 'flex'; };
const courseById = (id) => (C.courses || []).find((c) => c.id === id);
const itemTitle = (svc, id) => {
  if (svc === 'course') { const [cid, bid] = id.split('__'); const c = courseById(cid); const b = (c?.batches || []).find((x) => x.id === bid); return (c ? c.en : cid) + (b ? ' — ' + b.label : ''); }
  if (id === '*') return (C.catalog?.[svc]?.title || svc) + ' — الباقة كاملة';
  const it = (C.catalog?.[svc]?.items || []).find((x) => x.id === id);
  return (C.catalog?.[svc]?.title || svc) + ' — ' + (it ? it.t : id);
};
const V = {};

// ---------- الرئيسية ----------
V.home = async () => {
  await loadUsers();
  const certs = await fs.getCountFromServer(fs.collection(db, 'certs')).then((c) => c.data().count).catch(() => '—');
  const enrolled = users.filter((u) => Object.values(u.courses || {}).some(Boolean)).length;
  main.innerHTML = '<h1>أهلاً، لوحة تحكم المركز</h1>' +
    '<div class="grid"><div class="stat">المشتركين في التطبيق<b>' + users.length + '</b></div><div class="stat">طلبات دفع مستنية<b style="color:#B35C00">' + pendingPays.length + '</b></div><div class="stat">مشترك في كورس<b>' + enrolled + '</b></div><div class="stat">شهادات صادرة<b>' + certs + '</b></div></div>' +
    '<div class="card"><b>أي تعديل بتعمله هنا بيظهر للناس في التطبيق على طول.</b><span class="mut">أرقام الصفحة الرئيسية في التطبيق بتتحدث لوحدها: الكورسات والملفات من هنا، والفيديوهات والمشتركين من يوتيوب، والشهادات من اللي بتصدره.</span>' +
    '<div class="row"><button class="btn gold" data-go="payments">طلبات الدفع</button><button class="btn line" data-go="pricing">المحتوى والأسعار</button><button class="btn line" data-go="courses">الكورسات</button></div></div>';
  main.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => show(b.dataset.go));
};

// ---------- طلبات الدفع ----------
V.payments = async () => {
  await loadPayments();
  main.innerHTML = '<h1>طلبات الدفع المستنية</h1>' + (pendingPays.length ? '' : '<div class="card mut">مفيش طلبات جديدة.</div>') +
    pendingPays.map((p) => {
      const items = p.items || [{ svc: p.service, id: '*', t: p.serviceTitle, price: p.amount }];
      return '<div class="card"><div class="row"><div class="grow"><b style="font-size:16px">' + esc(p.name) + '</b><div class="mut" dir="ltr" style="text-align:right">' + esc(p.email) + ' · ' + esc(p.phone) + '</div></div><b style="font-size:18px;color:#084523">' + money(p.total ?? p.amount) + '</b></div>' +
        '<div class="row" style="align-items:flex-start"><img class="receipt" src="' + esc(p.receipt) + '" alt="صورة التحويل" data-zoom><div class="grow" style="display:flex;flex-direction:column;gap:4px">' +
        items.map((x) => '<div>• ' + esc(x.t || itemTitle(x.svc, x.id)) + ' — <b>' + money(x.price) + '</b></div>').join('') +
        (p.enrollee ? '<div class="item" style="padding:8px 10px;font-size:13px">بيانات المشترك: <b>' + esc(p.enrollee.name) + '</b> · <span dir="ltr">' + esc(p.enrollee.phone) + '</span> · الرقم القومي: <b dir="ltr">' + esc(p.enrollee.nationalId) + '</b> · <span dir="ltr">' + esc(p.enrollee.email) + '</span></div>' : '') +
        '<div class="mut">الوسيلة: ' + esc(p.method) + ' · رقم العملية: <span dir="ltr">' + esc(p.ref || '—') + '</span> · ' + (p.createdAt ? new Date(p.createdAt.seconds * 1000).toLocaleString('ar-EG') : '') + '</div>' +
        '<div class="row" style="margin-top:6px"><button class="btn green" data-ok="' + p.id + '">تفعيل كل اللي في الطلب</button><button class="btn red" data-no="' + p.id + '">رفض</button></div></div></div></div>';
    }).join('');
  main.querySelectorAll('[data-zoom]').forEach((i) => i.onclick = () => zoom(i.src));
  main.querySelectorAll('[data-ok]').forEach((b) => b.onclick = () => decide(b.dataset.ok, true, b));
  main.querySelectorAll('[data-no]').forEach((b) => b.onclick = () => decide(b.dataset.no, false, b));
};

// تفعيل عناصر لمشترك (بيستخدمه الدفع والتفعيل اليدوي)
async function grant(uid, items) {
  const uref = fs.doc(db, 'users', uid);
  const u = (await fs.getDoc(uref)).data() || {};
  const purchases = {}, courses = {}, seats = {};
  for (const it of items) {
    if (it.svc === 'course') {
      const key = it.id, c = courseById(key.split('__')[0]);
      purchases['course:' + key] = true;
      let e = (u.courses || {})[key];
      const isNew = !e;
      if (isNew || num(it.inst) <= 1) e = { plan: it.plan || 'full', paid: 1, of: num(it.of) || 1, startAt: (e && e.startAt) || Date.now() };
      else e = { ...e, paid: Math.max(num(e.paid), num(it.inst)) };
      if (e.plan === 'inst' && e.paid < e.of) {
        const days = num(c?.inst?.plan?.[e.paid]?.days);
        e.nextDue = fs.Timestamp.fromMillis(num(e.startAt) + days * 864e5);
      } else e.nextDue = null;
      courses[key] = e;
      if (isNew) seats[key] = 1;
    } else purchases[it.svc + ':' + it.id] = true;
  }
  const b = fs.writeBatch(db);
  b.set(uref, { purchases, courses }, { merge: true });
  for (const key of Object.keys(seats)) {
    const bd = await fs.getDoc(fs.doc(db, 'batches', key));
    b.set(fs.doc(db, 'batches', key), { taken: num(bd.exists() ? bd.data().taken : 0) + 1 }, { merge: true });
  }
  return b;
}
async function decide(id, ok, btn) {
  const p = pendingPays.find((x) => x.id === id); if (!p) return;
  btn.disabled = true;
  try {
    const items = p.items || [{ svc: p.service, id: '*' }];
    const b = ok ? await grant(p.uid, items) : fs.writeBatch(db);
    b.update(fs.doc(db, 'payments', id), { status: ok ? 'approved' : 'rejected', decidedAt: fs.serverTimestamp() });
    b.set(fs.doc(fs.collection(db, 'outbox')), { to: p.uid, title: ok ? 'طلبك اتفعّل ✅' : 'طلب الدفع اترفض', body: ok ? 'اتفعّل اللي طلبته في Capital Center HSE. افتح التطبيق وابدأ.' : 'راجع التحويل أو كلمنا على واتساب.', url: 'https://capitalcenter-hse.web.app/#/me', status: 'pending', createdAt: fs.serverTimestamp() });
    await b.commit();
    toast(ok ? 'اتفعّل كل اللي في الطلب لـ ' + p.name : 'اترفض الطلب');
    show('payments');
  } catch (e) { btn.disabled = false; fail(e); }
}

// ---------- المشتركين ----------
V.users = async () => {
  await loadUsers();
  const draw = (q) => {
    const list = users.filter((u) => !q || [u.name, u.email, u.phone, u.company].join(' ').toLowerCase().includes(q.toLowerCase()));
    $('#ulist').innerHTML = '<table class="tbl"><thead><tr><th scope="col">الاسم</th><th scope="col">الموبايل</th><th scope="col">الإيميل</th><th scope="col">الرقم القومي</th><th scope="col">الوظيفة / المحافظة</th><th scope="col">المفعّل له</th><th scope="col">آخر دخول</th><th scope="col">إجراء</th></tr></thead><tbody>' +
      list.map((u) => {
        const n = Object.keys(u.purchases || {}).filter((k) => u.purchases[k]).length;
        return '<tr><th scope="row" style="color:#1B1B1B">' + esc(u.name) + '<div class="mut">' + esc(u.company || '') + '</div></th><td dir="ltr" style="text-align:right">' + esc(u.phone) + '</td><td dir="ltr" style="text-align:right">' + esc(u.email) + '</td><td dir="ltr" style="text-align:right">' + esc(u.nationalId || '') + '</td><td>' + esc([u.job, u.gov].filter(Boolean).join(' / ')) + '</td><td>' + n + ' عنصر</td><td>' + esc(u.lastSeen?.seconds ? new Date(u.lastSeen.seconds * 1000).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—') + '</td><td><button class="btn line" data-u="' + u.uid + '">تفعيل / إدارة</button></td></tr>';
      }).join('') + '</tbody></table>';
    $('#ulist').querySelectorAll('[data-u]').forEach((b) => b.onclick = () => show('activate', b.dataset.u));
  };
  main.innerHTML = '<h1>المشتركين (' + users.length + ')</h1><div class="row"><input id="uq" class="grow" placeholder="ابحث بالاسم أو الموبايل أو الإيميل" aria-label="بحث"><button class="btn line" id="csv">تنزيل Excel (CSV)</button></div><div class="scroll" id="ulist"></div>';
  draw('');
  $('#uq').oninput = (e) => draw(e.target.value.trim());
  $('#csv').onclick = () => {
    const head = ['الاسم', 'الموبايل', 'الإيميل', 'الرقم القومي', 'الوظيفة', 'المحافظة', 'الشركة', 'المفعّل له', 'آخر دخول'];
    const rows = users.map((u) => [u.name, u.phone, u.email, (u.nationalId ? '="' + u.nationalId + '"' : ''), u.job, u.gov, u.company, Object.keys(u.purchases || {}).filter((k) => u.purchases[k]).map((k) => { const [s, ...r] = k.split(':'); return itemTitle(s, r.join(':')); }).join(' | '), (u.lastSeen?.seconds ? new Date(u.lastSeen.seconds * 1000).toLocaleString('ar-EG') : '')]);
    const csv = '﻿' + [head, ...rows].map((r) => r.map((x) => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'Capital-HSE-subscribers.csv'; a.click();
  };
};

V.activate = async (uid) => {
  const d = await fs.getDoc(fs.doc(db, 'users', uid));
  const u = { uid, ...(d.data() || {}) };
  const P = u.purchases || {};
  let tab = 'library';
  const render = () => {
    let body;
    if (tab === 'course') {
      body = (C.courses || []).flatMap((c) => (c.batches || []).map((b) => {
        const key = c.id + '__' + b.id, on = !!P['course:' + key];
        const e = (u.courses || {})[key];
        return '<label class="row" style="padding:8px 0;border-bottom:1px solid #EEE8DC"><input type="checkbox" data-k="course:' + key + '" ' + (on ? 'checked' : '') + ' style="width:20px;min-height:20px;accent-color:#084523"><span class="grow">' + esc(c.en + ' — ' + b.label) + '</span>' + (e && e.plan === 'inst' ? '<span class="badge">قسط ' + e.paid + ' من ' + e.of + '</span>' : '') + '</label>';
      })).join('') || '<p class="mut">مفيش دفعات. ضيف دفعات من "الكورسات".</p>';
    } else {
      const cat = C.catalog?.[tab] || { items: [] };
      const paid = (cat.items || []).filter((x) => num(x.price) > 0);
      body = '<label class="row" style="padding:8px 0;border-bottom:1px solid #EEE8DC;font-weight:800;color:#084523"><input type="checkbox" data-k="' + tab + ':*" ' + (P[tab + ':*'] ? 'checked' : '') + ' style="width:20px;min-height:20px;accent-color:#084523">الباقة كاملة (كل العناصر المدفوعة في ' + esc(cat.title || SVCS[tab]) + ')</label>' +
        (paid.length ? paid.map((x) => '<label class="row" style="padding:8px 0;border-bottom:1px solid #EEE8DC"><input type="checkbox" data-k="' + tab + ':' + x.id + '" ' + (P[tab + ':' + x.id] ? 'checked' : '') + ' style="width:20px;min-height:20px;accent-color:#084523"><span class="grow">' + esc(x.t) + '</span><span class="badge" style="background:#FFF1C7;color:#7A5600">' + money(x.price) + '</span></label>').join('') : '<p class="mut">مفيش عناصر مدفوعة هنا. العناصر المجانية مش محتاجة تفعيل.</p>');
    }
    main.innerHTML = '<div class="row"><button class="btn line" id="back">← المشتركين</button></div><h1>تفعيل لـ ' + esc(u.name || u.email) + '</h1><div class="mut" dir="ltr" style="text-align:right">' + esc(u.email) + ' · ' + esc(u.phone || '') + '</div>' +
      '<div class="row">' + [...Object.keys(SVCS), 'course'].map((s) => '<button class="btn ' + (s === tab ? 'green' : 'line') + '" data-t="' + s + '">' + (s === 'course' ? 'الكورسات' : SVCS[s]) + '</button>').join('') + '</div>' +
      '<div class="card">' + body + '</div><div class="row"><button class="btn green" id="save" style="height:48px">حفظ التفعيل</button><span class="mut">التفعيل اليدوي للكورس بيتسجّل "مدفوع بالكامل".</span></div>';
    $('#back').onclick = () => show('users');
    main.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { collect(); tab = b.dataset.t; render(); });
    $('#save').onclick = save;
  };
  const collect = () => main.querySelectorAll('input[data-k]').forEach((i) => { P[i.dataset.k] = i.checked; });
  const save = async () => {
    collect();
    try {
      const add = Object.keys(P).filter((k) => P[k] && k.startsWith('course:') && !(u.courses || {})[k.slice(7)]).map((k) => ({ svc: 'course', id: k.slice(7), plan: 'full', inst: 1, of: 1 }));
      const b = add.length ? await grant(uid, add) : fs.writeBatch(db);
      const courses = {};
      Object.keys(P).filter((k) => k.startsWith('course:') && !P[k]).forEach((k) => { courses[k.slice(7)] = null; });
      b.set(fs.doc(db, 'users', uid), { purchases: P, ...(Object.keys(courses).length ? { courses } : {}) }, { merge: true });
      await b.commit(); toast('اتحفظ التفعيل');
      const d2 = await fs.getDoc(fs.doc(db, 'users', uid)); Object.assign(u, d2.data());
    } catch (e) { fail(e); }
  };
  render();
};

// ---------- المحتوى والأسعار ----------
V.pricing = async (svcArg) => {
  const svc = svcArg || 'library';
  const cat = C.catalog[svc] || (C.catalog[svc] = { title: SVCS[svc], desc: '', bundle: { on: false, price: 0 }, items: [] });
  const urls = {};
  await Promise.all((cat.items || []).filter((x) => num(x.price) > 0).map(async (x) => { const d = await fs.getDoc(fs.doc(db, 'paid', svc, 'items', x.id)); urls[x.id] = d.exists() ? d.data().url || '' : ''; }));
  const row = (x) => '<tr data-id="' + esc(x.id) + '"><td><input data-f="t" value="' + esc(x.t) + '" aria-label="الاسم" style="width:100%"></td><td><input data-f="c" value="' + esc(x.c || '') + '" aria-label="التصنيف" style="width:100%"></td>' +
    '<td><select data-f="type" aria-label="مجاني أو مدفوع"><option value="free"' + (num(x.price) ? '' : ' selected') + '>مجاني</option><option value="paid"' + (num(x.price) ? ' selected' : '') + '>مدفوع</option></select></td>' +
    '<td><input data-f="price" type="number" min="0" value="' + (num(x.price) || '') + '" aria-label="السعر" style="width:90px"></td>' +
    '<td>' + (() => { const u = num(x.price) ? urls[x.id] || '' : x.url || ''; return u.startsWith('app:') ? '<input data-f="url" type="hidden" value="' + esc(u) + '"><span class="badge">ملف مرفوع على البرنامج ✓</span>' : '<input data-f="url" dir="ltr" value="' + esc(u) + '" aria-label="اللينك" placeholder="الصق لينك أو ارفع ملف" style="width:100%">'; })() + '</td>' +
    '<td><input data-f="visible" type="checkbox" ' + (x.visible === false ? '' : 'checked') + ' aria-label="ظاهر" style="width:20px;min-height:20px;accent-color:#084523"></td><td><button class="btn red" data-rm style="height:36px">حذف</button></td></tr>';
  main.innerHTML = '<h1>المحتوى والأسعار</h1><div class="row">' + Object.keys(SVCS).map((s) => '<button class="btn ' + (s === svc ? 'green' : 'line') + '" data-svc="' + s + '">' + SVCS[s] + '</button>').join('') + '</div>' +
    '<div class="card"><div class="grid"><label>اسم القسم<input id="p_title" value="' + esc(cat.title) + '"></label><label>وصف قصير<input id="p_desc" value="' + esc(cat.desc || '') + '"></label></div>' +
    '<div class="row"><label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="b_on" ' + (cat.bundle?.on ? 'checked' : '') + ' style="width:20px;min-height:20px;accent-color:#084523">الباقة كاملة (كل العناصر المدفوعة)</label><label style="flex-direction:row;align-items:center;gap:8px">سعر الباقة<input id="b_price" type="number" min="0" value="' + (num(cat.bundle?.price) || '') + '" style="width:110px"> ج.م</label><span class="mut" id="sum"></span></div></div>' +
    '<div class="scroll"><table class="tbl"><thead><tr><th scope="col" style="width:24%">الاسم</th><th scope="col" style="width:14%">التصنيف / الوصف</th><th scope="col" style="width:11%">النوع</th><th scope="col" style="width:10%">السعر</th><th scope="col" style="width:27%">الملف أو اللينك</th><th scope="col" style="width:6%">ظاهر</th><th scope="col" style="width:8%"><br></th></tr></thead><tbody id="rows">' + (cat.items || []).map(row).join('') + '</tbody></table></div>' +
    '<div class="row"><button class="btn line" id="add">+ عنصر جديد</button><button class="btn line" id="up">ارفع ملف من الجهاز (لحد 10 ميجا)</button><input type="file" id="upfile" style="display:none"><span id="upst" class="mut"></span></div>' +
    '<div class="row"><button class="btn green" id="save" style="height:50px">حفظ</button><span class="mut">المجاني بيتنزّل لأي حد. المدفوع لينكه بيظهر بس للي اشتراه أو اشترك في الباقة.</span></div>';
  main.querySelectorAll('[data-svc]').forEach((b) => b.onclick = () => show('pricing', b.dataset.svc));
  const wire = () => {
    main.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { b.closest('tr').remove(); sum(); });
    main.querySelectorAll('#rows select, #rows input').forEach((i) => i.oninput = sum);
  };
  const sum = () => { let s = 0; main.querySelectorAll('#rows tr').forEach((tr) => { if (tr.querySelector('[data-f=type]').value === 'paid') s += num(tr.querySelector('[data-f=price]').value); }); $('#sum').textContent = 'مجموع العناصر المدفوعة لوحدها: ' + money(s); };
  wire(); sum();
  const addRow = (x) => { const t = document.createElement('tbody'); t.innerHTML = row(x); $('#rows').appendChild(t.firstChild); wire(); sum(); };
  $('#add').onclick = () => addRow({ id: 'i' + uid6(), t: '', c: '', price: 0, visible: true, url: '' });
  $('#up').onclick = () => $('#upfile').click();
  $('#upfile').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const nid = 'i' + uid6();
    try { const r = await appUpload(f, { svc, item: nid }, (p) => { $('#upst').textContent = 'بيترفع ' + p + '%'; }); $('#upst').textContent = 'اترفع ✓ — كمّل بيانات السطر الجديد ودوس حفظ'; addRow({ id: nid, t: f.name.replace(/\.[^.]+$/, ''), c: '', price: 0, visible: true, url: r.url }); }
    catch (err) { $('#upst').textContent = ''; fail(err); }
    e.target.value = '';
  };
  $('#save').onclick = async () => {
    const items = []; const paidUrls = {}; let bad = '';
    main.querySelectorAll('#rows tr').forEach((tr) => {
      const g = (f) => tr.querySelector('[data-f=' + f + ']');
      const t = g('t').value.trim(); if (!t) return;
      const paid = g('type').value === 'paid', price = paid ? num(g('price').value) : 0, url = g('url').value.trim();
      if (paid && !price) bad = t;
      items.push({ id: tr.dataset.id, t, c: g('c').value.trim(), price, visible: g('visible').checked, url: paid ? '' : url });
      if (paid) paidUrls[tr.dataset.id] = url;
    });
    if (bad) { toast('اكتب سعر لـ "' + bad + '" أو خليه مجاني'); return; }
    const old = (cat.items || []).map((x) => x.id);
    C.catalog[svc] = { title: $('#p_title').value.trim() || SVCS[svc], desc: $('#p_desc').value.trim(), bundle: { on: $('#b_on').checked, price: num($('#b_price').value) }, items };
    try {
      const b = fs.writeBatch(db);
      b.set(fs.doc(db, 'content', 'main'), { catalog: C.catalog }, { merge: true });
      Object.keys(paidUrls).forEach((id) => b.set(fs.doc(db, 'paid', svc, 'items', id), { url: paidUrls[id] }));
      items.forEach((x) => { const u = x.url || paidUrls[x.id] || ''; if (u.startsWith('app:')) b.set(fs.doc(db, 'files', u.slice(4)), { free: !num(x.price), svc, item: x.id }, { merge: true }); });
      old.filter((id) => !items.some((x) => x.id === id)).forEach((id) => b.delete(fs.doc(db, 'paid', svc, 'items', id)));
      await b.commit(); toast('اتحفظ، وظهر للناس');
    } catch (e) { fail(e); }
  };
};

// ---------- الكورسات ----------
V.courses = async () => {
  const card = (c) => '<div class="card" data-c="' + esc(c.id) + '">' +
    '<div class="row"><h2 class="grow" dir="ltr" style="text-align:right">' + esc(c.en || 'كورس جديد') + '</h2><label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" data-f="visible" ' + (c.visible === false ? '' : 'checked') + ' style="width:20px;min-height:20px;accent-color:#084523">ظاهر</label><button class="btn red" data-rmc>حذف الكورس</button></div>' +
    '<div class="grid"><label>الاسم بالإنجليزي<input data-f="en" dir="ltr" value="' + esc(c.en) + '"></label><label>الاسم بالعربي<input data-f="ar" value="' + esc(c.ar) + '"></label><label>الاعتماد<input data-f="badge" dir="ltr" value="' + esc(c.badge) + '"></label><label>المدرب<input data-f="trainer" value="' + esc(c.trainer || '') + '"></label><label>سعر الكورس كامل (ج.م)<input data-f="price" type="number" min="0" value="' + (num(c.price) || '') + '"></label></div>' +
    '<label>هتتعلم إيه (كل نقطة في سطر)<textarea data-f="topics">' + esc((c.topics || []).join('\n')) + '</textarea></label>' +
    '<div class="item"><label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-f="inst" ' + (c.inst?.on ? 'checked' : '') + ' style="width:20px;min-height:20px;accent-color:#084523">متاح بالتقسيط</label>' +
    '<div data-plan style="display:flex;flex-direction:column;gap:6px">' + ((c.inst?.plan || []).length ? c.inst.plan : [{ amount: '', days: 0 }, { amount: '', days: 30 }]).map((p, i) => planRow(p, i)).join('') + '</div>' +
    '<div class="row"><button class="btn line" data-addp type="button">+ قسط</button><span class="mut">القسط الأول بيتدفع عند الحجز. كل قسط بعده بيستحق بعد عدد الأيام ده من تاريخ الحجز.</span></div></div>' +
    '<div class="grid"><label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-f="keepRec" ' + (c.keepRec === false ? '' : 'checked') + ' style="width:20px;min-height:20px;accent-color:#084523">التسجيلات تفضل مفتوحة بعد نهاية الكورس</label>' +
    '<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-f="lockLate" ' + (c.lockLate ? 'checked' : '') + ' style="width:20px;min-height:20px;accent-color:#084523">اقفل الملفات والتسجيلات لو القسط اتأخر</label></div>' +
    '<b style="color:#084523">الدفعات</b><div class="scroll"><table class="tbl"><thead><tr><th scope="col" style="width:26%">اسم الدفعة</th><th scope="col" style="width:12%">النوع</th><th scope="col" style="width:16%">تبدأ</th><th scope="col" style="width:16%">تنتهي</th><th scope="col" style="width:10%">تحديد عدد</th><th scope="col" style="width:10%">الأماكن</th><th scope="col" style="width:10%"><br></th></tr></thead><tbody data-batches>' + (c.batches || []).map(batchRow).join('') + '</tbody></table></div>' +
    '<button class="btn line" data-addb type="button" style="align-self:flex-start">+ دفعة جديدة</button></div>';
  function planRow(p, i) { return '<div class="row" data-p><b style="width:70px">القسط ' + (i + 1) + '</b><input data-pa type="number" min="0" value="' + (num(p.amount) || '') + '" placeholder="المبلغ" aria-label="مبلغ القسط" style="width:110px">' + (i === 0 ? '<span class="mut">عند الحجز</span><input data-pd type="hidden" value="0">' : 'بعد<input data-pd type="number" min="0" value="' + num(p.days) + '" aria-label="عدد الأيام" style="width:80px">يوم من الحجز<button class="btn red" data-rmp type="button" style="height:34px">×</button>') + '</div>'; }
  function batchRow(b) { return '<tr data-b="' + esc(b.id) + '"><td><input data-bf="label" value="' + esc(b.label) + '" placeholder="مثال: دفعة يناير — حضوري" aria-label="اسم الدفعة" style="width:100%"></td><td><select data-bf="mode" aria-label="النوع"><option' + (b.mode === 'حضوري' ? ' selected' : '') + '>حضوري</option><option' + (b.mode === 'أونلاين' ? ' selected' : '') + '>أونلاين</option></select></td><td><input data-bf="start" type="date" value="' + esc(b.start || '') + '" aria-label="تاريخ البداية"></td><td><input data-bf="end" type="date" value="' + esc(b.end || '') + '" aria-label="تاريخ النهاية"></td><td><input data-bf="limit" type="checkbox" ' + (b.limit ? 'checked' : '') + ' aria-label="تحديد عدد" style="width:20px;min-height:20px;accent-color:#084523"></td><td><input data-bf="seats" type="number" min="0" value="' + (num(b.seats) || '') + '" aria-label="عدد الأماكن" style="width:80px"></td><td><button class="btn red" data-rmb type="button" style="height:36px">حذف</button></td></tr>'; }
  main.innerHTML = '<h1>الكورسات</h1><p class="mut">السعر، التقسيط، الدفعات وعدد الأماكن. ملفات وتسجيلات كل دفعة من "ملفات الدفعات".</p><div id="clist" style="display:flex;flex-direction:column;gap:14px">' + (C.courses || []).map(card).join('') + '</div>' +
    '<div class="row"><button class="btn line" id="addc">+ كورس جديد</button><button class="btn green" id="save" style="height:50px">حفظ</button></div>';
  const wire = () => {
    main.querySelectorAll('[data-rmc]').forEach((b) => b.onclick = () => { if (confirmDel(b)) b.closest('[data-c]').remove(); });
    main.querySelectorAll('[data-addp]').forEach((b) => b.onclick = () => { const box = b.closest('.item').querySelector('[data-plan]'); const d = document.createElement('div'); d.innerHTML = planRow({ amount: '', days: 30 * box.children.length }, box.children.length); box.appendChild(d.firstChild); wire(); });
    main.querySelectorAll('[data-rmp]').forEach((b) => b.onclick = () => { const box = b.closest('[data-plan]'); b.closest('[data-p]').remove(); [...box.children].forEach((r, i) => { r.querySelector('b').textContent = 'القسط ' + (i + 1); }); });
    main.querySelectorAll('[data-addb]').forEach((b) => b.onclick = () => { const t = document.createElement('tbody'); t.innerHTML = batchRow({ id: 'b' + uid6(), label: '', mode: 'حضوري' }); b.closest('[data-c]').querySelector('[data-batches]').appendChild(t.firstChild); wire(); });
    main.querySelectorAll('[data-rmb]').forEach((b) => b.onclick = () => b.closest('tr').remove());
  };
  const confirmDel = (b) => { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.textContent = 'دوس تاني للتأكيد'; return false; };
  wire();
  $('#addc').onclick = () => { const d = document.createElement('div'); d.innerHTML = card({ id: 'c' + uid6(), en: '', ar: '', badge: 'NASP', batches: [], topics: [] }); $('#clist').appendChild(d.firstChild); wire(); };
  $('#save').onclick = async () => {
    const out = [];
    main.querySelectorAll('[data-c]').forEach((el) => {
      const g = (f) => el.querySelector('[data-f=' + f + ']');
      const en = g('en').value.trim(); if (!en) return;
      const plan = [...el.querySelectorAll('[data-p]')].map((r) => ({ amount: num(r.querySelector('[data-pa]').value), days: num(r.querySelector('[data-pd]').value) }));
      const batches = [...el.querySelectorAll('[data-b]')].map((tr) => { const q = (f) => tr.querySelector('[data-bf=' + f + ']'); return { id: tr.dataset.b, label: q('label').value.trim() || 'دفعة', mode: q('mode').value, start: q('start').value, end: q('end').value, limit: q('limit').checked, seats: num(q('seats').value) }; });
      const old = courseById(el.dataset.c) || {};
      out.push({ ...old, id: el.dataset.c, en, ar: g('ar').value.trim(), badge: g('badge').value.trim(), trainer: g('trainer').value.trim(), price: num(g('price').value), topics: g('topics').value.split('\n').map((s) => s.trim()).filter(Boolean), visible: g('visible').checked, inst: { on: g('inst').checked, plan }, keepRec: g('keepRec').checked, lockLate: g('lockLate').checked, batches });
    });
    const bad = out.find((c) => c.inst.on && c.inst.plan.length > 1 && c.inst.plan.reduce((s, p) => s + p.amount, 0) <= 0);
    if (bad) { toast('اكتب مبالغ الأقساط لكورس ' + bad.en); return; }
    C.courses = out;
    try {
      const b = fs.writeBatch(db);
      b.set(fs.doc(db, 'content', 'main'), { courses: C.courses }, { merge: true });
      out.forEach((c) => {
        b.set(fs.doc(db, 'courseCfg', c.id), { keepRec: c.keepRec, lockLate: c.lockLate });
        c.batches.forEach((bt) => b.set(fs.doc(db, 'batches', c.id + '__' + bt.id), { label: bt.label, endAt: fs.Timestamp.fromMillis(bt.end ? Date.parse(bt.end + 'T23:59:59') : Date.now() + 365 * 864e5) }, { merge: true }));
      });
      await b.commit(); toast('اتحفظ، وظهر للناس');
    } catch (e) { fail(e); }
  };
};

// ---------- ملفات الدفعات (لينك المحاضرات، الملفات، التسجيلات) ----------
V.materials = async (keyArg) => {
  const keys = (C.courses || []).flatMap((c) => (c.batches || []).map((b) => [c.id + '__' + b.id, c.en + ' — ' + b.label]));
  if (!keys.length) { main.innerHTML = '<h1>ملفات الدفعات</h1><div class="card mut">ضيف دفعات من "الكورسات" الأول.</div>'; return; }
  const key = keyArg || keys[0][0];
  const fd = await fs.getDoc(fs.doc(db, 'coursefiles', key)); const rd = await fs.getDoc(fs.doc(db, 'courserecs', key));
  const F = fd.exists() ? fd.data() : { zoom: '', files: [] }; const R = rd.exists() ? rd.data() : { items: [] };
  F.files = F.files || []; R.items = R.items || [];
  const list = (arr, kind) => arr.map((x, i) => '<div class="row" style="padding:6px 0;border-bottom:1px solid #EEE8DC"><span class="grow">' + esc(x.t) + '</span><a href="' + esc(x.url) + '" target="_blank">فتح</a><button class="btn red" style="height:34px" data-del="' + kind + ':' + i + '">حذف</button></div>').join('') || '<p class="mut">لسه مفيش.</p>';
  main.innerHTML = '<h1>ملفات الدفعات</h1><label>الدفعة<select id="m_key">' + keys.map((k) => '<option value="' + k[0] + '"' + (k[0] === key ? ' selected' : '') + '>' + esc(k[1]) + '</option>').join('') + '</select></label>' +
    '<div class="card"><label>لينك المحاضرات الأونلاين (زووم / ميت)<input id="m_zoom" dir="ltr" value="' + esc(F.zoom || '') + '" placeholder="https://zoom.us/..."></label><button class="btn green" id="m_zsave" style="align-self:flex-start">حفظ اللينك</button></div>' +
    ['files', 'recs'].map((kind) => '<div class="card"><h2>' + (kind === 'files' ? 'ملفات الكورس' : 'التسجيلات') + '</h2>' +
      (kind === 'recs' ? '<button class="btn gold" id="m_drive" style="align-self:flex-start"' + (driveReady ? ' disabled' : '') + '>' + (driveReady ? 'درايف مربوط ✓' : 'اربط جوجل درايف الأول (مرة واحدة)') + '</button>' : '') +
      '<label class="drop" data-drop="' + kind + '" style="border:2px dashed #B9B09B;background:#FBF8F1;border-radius:12px;min-height:90px;display:flex;align-items:center;justify-content:center;color:#5A645D;font-weight:700;cursor:pointer;text-align:center;padding:10px">اسحب ' + (kind === 'files' ? 'الملف' : 'الفيديو') + ' هنا، أو دوس واختار من الجهاز<input type="file" data-in="' + kind + '" ' + (kind === 'recs' ? 'accept="video/*"' : '') + ' style="display:none"></label><div class="mut" data-st="' + kind + '"></div>' +
      '<div class="row"><input class="grow" data-ln="' + kind + '" dir="ltr" placeholder="أو الصق لينك"><input data-lt="' + kind + '" placeholder="الاسم"><button class="btn line" data-addln="' + kind + '">إضافة</button></div>' +
      '<div>' + list(kind === 'files' ? F.files : R.items, kind) + '</div></div>').join('') +
    '<p class="mut">الملفات (لحد 10 ميجا) بتترفع جوه البرنامج والمتدرب بينزّلها على طول. التسجيلات بتترفع على جوجل درايف بتاع المركز، وكلهم بيظهروا لمشتركين الدفعة دي بس.</p>';
  $('#m_key').onchange = (e) => show('materials', e.target.value);
  $('#m_zsave').onclick = async () => { try { await fs.setDoc(fs.doc(db, 'coursefiles', key), { zoom: $('#m_zoom').value.trim(), files: F.files }, { merge: true }); toast('اتحفظ'); } catch (e) { fail(e); } };
  const persist = async (kind) => {
    if (kind === 'files') await fs.setDoc(fs.doc(db, 'coursefiles', key), { zoom: $('#m_zoom').value.trim(), files: F.files }, { merge: true });
    else await fs.setDoc(fs.doc(db, 'courserecs', key), { items: R.items });
  };
  const addItem = async (kind, t, url) => { (kind === 'files' ? F.files : R.items).push({ t, url, at: Date.now() }); await persist(kind); toast('اتضاف، وظهر للمشتركين'); show('materials', key); };
  const upload = async (kind, f) => {
    const st = main.querySelector('[data-st=' + kind + ']');
    if (kind === 'recs' && !driveReady) { toast('دوس "اربط جوجل درايف" الأول'); return; }
    try {
      const prog = (p) => { st.textContent = 'بيترفع ' + p + '%'; };
      const r = kind === 'files' ? await appUpload(f, { course: key }, prog) : await driveUpload(f, prog);
      await addItem(kind, f.name.replace(/\.[^.]+$/, ''), r.url);
    } catch (e) { st.textContent = ''; fail(e); }
  };
  if ($('#m_drive')) $('#m_drive').onclick = (e) => connectDrive(e.currentTarget);
  main.querySelectorAll('[data-in]').forEach((i) => i.onchange = (e) => { const f = e.target.files[0]; if (f) upload(i.dataset.in, f); });
  main.querySelectorAll('[data-drop]').forEach((d) => {
    d.ondragover = (e) => { e.preventDefault(); d.style.background = '#E7EFE9'; };
    d.ondragleave = () => { d.style.background = '#FBF8F1'; };
    d.ondrop = (e) => { e.preventDefault(); d.style.background = '#FBF8F1'; const f = e.dataTransfer.files[0]; if (f) upload(d.dataset.drop, f); };
  });
  main.querySelectorAll('[data-addln]').forEach((b) => b.onclick = () => { const k = b.dataset.addln; const url = main.querySelector('[data-ln=' + k + ']').value.trim(); const t = main.querySelector('[data-lt=' + k + ']').value.trim() || (k === 'files' ? 'ملف' : 'تسجيل'); if (!/^https?:\/\//.test(url)) { toast('الصق لينك صحيح'); return; } addItem(k, t, url).catch(fail); });
  main.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { const [k, i] = b.dataset.del.split(':'); (k === 'files' ? F.files : R.items).splice(Number(i), 1); try { await persist(k); show('materials', key); } catch (e) { fail(e); } });
};

// رفع ملف جوه البرنامج نفسه (لحد 10 ميجا)، والمتدرب بينزّله على طول
const MAX_APP = 10 * 1024 * 1024;
async function appUpload(file, meta, onProgress) {
  if (file.size > MAX_APP) throw new Error('الملف أكبر من 10 ميجا. صغّره أو حطه لينك');
  const fid = 'f' + Date.now().toString(36) + uid6();
  const buf = new Uint8Array(await file.arrayBuffer());
  const CH = 900 * 1024, n = Math.max(1, Math.ceil(buf.length / CH));
  await fs.setDoc(fs.doc(db, 'files', fid), { name: file.name, type: file.type || '', size: file.size, chunks: n, free: false, ...meta, createdAt: fs.serverTimestamp() });
  for (let i = 0; i < n; i++) {
    await fs.setDoc(fs.doc(db, 'files', fid, 'chunks', String(i).padStart(3, '0')), { d: fs.Bytes.fromUint8Array(buf.subarray(i * CH, (i + 1) * CH)) });
    onProgress(Math.round((i + 1) / n * 100));
  }
  return { fid, url: 'app:' + fid };
}

// ربط درايف (للفيديوهات): لازم يتعمل من ضغطة زرار مباشرة عشان المتصفح مايمنعش النافذة
let driveReady = false;
async function connectDrive(btn) {
  try { await driveToken(); driveReady = true; if (btn) { btn.textContent = 'درايف مربوط ✓'; btn.disabled = true; } toast('درايف اتربط'); }
  catch (e) { fail(e); }
}

// رفع ملف على جوجل درايف بتاع المركز، والملف بيتعمل "أي حد معاه اللينك يقدر يشوفه"
async function driveFolder(tok) {
  const m = await fs.getDoc(fs.doc(db, 'meta', 'drive'));
  if (m.exists() && m.data().folder) return m.data().folder;
  const r = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Capital HSE App Files', mimeType: 'application/vnd.google-apps.folder' }) });
  if (!r.ok) throw new Error('Drive ' + r.status + ' — اتأكد إن Google Drive API متفعّلة');
  const id = (await r.json()).id;
  await fs.setDoc(fs.doc(db, 'meta', 'drive'), { folder: id });
  return id;
}
async function driveUpload(file, onProgress) {
  const tok = await driveToken();
  const folder = await driveFolder(tok);
  const init = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': file.type || 'application/octet-stream', 'X-Upload-Content-Length': String(file.size) },
    body: JSON.stringify({ name: file.name, parents: [folder] })
  });
  if (!init.ok) throw new Error('Drive ' + init.status + ' — اتأكد إن Google Drive API متفعّلة');
  const loc = init.headers.get('Location');
  const id = await new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('PUT', loc);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
    x.onload = () => { if (x.status >= 200 && x.status < 300) res(JSON.parse(x.responseText).id); else rej(new Error('Drive upload ' + x.status)); };
    x.onerror = () => rej(new Error('النت فصل أثناء الرفع'));
    x.send(file);
  });
  await fetch('https://www.googleapis.com/drive/v3/files/' + id + '/permissions', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'anyone' }) });
  return { id, url: 'https://drive.google.com/file/d/' + id + '/preview' };
}

// ---------- الشهادات ----------
V.certs = async () => {
  await loadUsers();
  const qs = await fs.getDocs(fs.collection(db, 'certs'));
  const certs = qs.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.id.localeCompare(a.id));
  const base = DEF.verifyBase;
  main.innerHTML = '<h1>الشهادات</h1><div class="card"><h2>إصدار شهادة جديدة</h2>' +
    '<label>المتدرب<select id="c_user"><option value="">— اختار من المشتركين أو اكتب الاسم تحت —</option>' + users.map((u) => '<option value="' + u.uid + '">' + esc(u.name) + ' — ' + esc(u.email) + '</option>').join('') + '</select></label>' +
    '<label>الاسم زي ما هيتكتب على الشهادة<input id="c_name"></label>' +
    '<div class="grid"><label>الكورس<select id="c_course">' + (C.courses || []).map((c) => '<option data-badge="' + esc(c.badge) + '">' + esc(c.en) + '</option>').join('') + '</select></label>' +
    '<label>الاعتماد<input id="c_acc" value="' + esc((C.courses || [])[0]?.badge || '') + '"></label><label>تاريخ الإصدار<input id="c_date" type="date" value="' + today() + '"></label></div>' +
    '<button class="btn green" id="c_issue">أصدر الشهادة</button><div id="c_done"></div></div>' +
    '<h2>الشهادات الصادرة (' + certs.length + ')</h2><div class="scroll"><table class="tbl"><thead><tr><th scope="col">الرقم</th><th scope="col">الاسم</th><th scope="col">الكورس</th><th scope="col">التاريخ</th><th scope="col">إجراء</th></tr></thead><tbody>' +
    certs.map((c) => '<tr><th scope="row" dir="ltr" style="text-align:right;color:#1B1B1B">' + esc(c.id) + '</th><td>' + esc(c.name) + '</td><td dir="ltr" style="text-align:right">' + esc(c.course) + '</td><td>' + esc(c.date) + (c.revoked ? ' <span class="badge" style="background:#FBE6E3;color:#B3261E">ملغية</span>' : '') + '</td>' +
      '<td><div class="row"><a class="btn line" style="display:inline-flex;align-items:center;text-decoration:none" target="_blank" href="' + esc(base + '?id=' + c.id) + '">عرض</a><button class="btn red" data-rev="' + esc(c.id) + '" data-v="' + (c.revoked ? '0' : '1') + '">' + (c.revoked ? 'إرجاع' : 'إلغاء') + '</button></div></td></tr>').join('') + '</tbody></table></div>';
  $('#c_user').onchange = (e) => { const u = users.find((x) => x.uid === e.target.value); if (u) $('#c_name').value = u.name || ''; };
  $('#c_course').onchange = (e) => { $('#c_acc').value = e.target.selectedOptions[0].dataset.badge || ''; };
  main.querySelectorAll('[data-rev]').forEach((b) => b.onclick = async () => { try { await fs.updateDoc(fs.doc(db, 'certs', b.dataset.rev), { revoked: b.dataset.v === '1' }); toast('اتحفظ'); show('certs'); } catch (e) { fail(e); } });
  $('#c_issue').onclick = async () => {
    const name = $('#c_name').value.trim(); if (name.length < 3) { toast('اكتب اسم المتدرب'); return; }
    const uid = $('#c_user').value || null; const u = users.find((x) => x.uid === uid);
    $('#c_issue').disabled = true;
    try {
      const year = $('#c_date').value.slice(0, 4) || String(new Date().getFullYear());
      const id = await fs.runTransaction(db, async (tx) => {
        const cref = fs.doc(db, 'meta', 'certCounter');
        const cs = await tx.get(cref);
        const n = (cs.exists() ? cs.data().n : 0) + 1;
        const cid = 'CC-' + year + '-' + String(n).padStart(4, '0');
        tx.set(cref, { n });
        tx.set(fs.doc(db, 'certs', cid), { name, course: $('#c_course').value, accreditation: $('#c_acc').value.trim(), date: $('#c_date').value, uid, email: u ? u.email : '', createdAt: fs.serverTimestamp() });
        return cid;
      });
      $('#c_done').innerHTML = '<div class="item"><b>اتصدرت الشهادة رقم <span dir="ltr">' + id + '</span></b><a target="_blank" href="' + esc(base + '?id=' + id) + '">افتح صفحة التحقق</a>' + (uid ? '<span class="mut">هتظهر للمتدرب في "حسابي".</span>' : '<span class="mut">مش مربوطة بحساب. ابعت اللينك للمتدرب.</span>') + '</div>';
      toast('اتصدرت'); setTimeout(() => show('certs'), 2500);
    } catch (e) { fail(e); } finally { $('#c_issue').disabled = false; }
  };
};

// ---------- سؤال اليوم ----------
V.daily = async () => {
  const qs = await fs.getDocs(fs.collection(db, 'daily'));
  const list = qs.docs.map((d) => ({ date: d.id, ...d.data() })).sort((a, b) => b.date.localeCompare(a.date));
  main.innerHTML = '<h1>سؤال اليوم</h1><div class="card"><h2>إضافة سؤال</h2>' +
    '<div class="grid"><label>التاريخ<input type="date" id="d_date" value="' + today() + '"></label></div>' +
    '<label>السؤال<textarea id="d_q"></textarea></label>' +
    [0, 1, 2, 3].map((i) => '<div class="row"><input type="radio" name="d_ok" value="' + i + '" ' + (i === 0 ? 'checked' : '') + ' aria-label="الإجابة الصح هي الاختيار ' + (i + 1) + '" style="width:20px;min-height:20px;accent-color:#084523"><input class="grow" id="d_o' + i + '" placeholder="الاختيار ' + (i + 1) + (i > 1 ? ' (اختياري)' : '') + '"></div>').join('') +
    '<p class="mut">علّم الدايرة اللي جنب الإجابة الصح.</p><label>توضيح الإجابة (بيظهر بعد ما يجاوب)<textarea id="d_ex"></textarea></label>' +
    '<button class="btn green" id="d_save">حفظ السؤال</button></div>' +
    '<div class="card" id="ans"></div><h2>الأسئلة (' + list.length + ')</h2>' + list.map((q) => '<div class="card"><div class="row"><b class="grow">' + esc(q.date) + (q.date === today() ? ' <span class="badge">النهارده</span>' : '') + '</b><button class="btn red" data-del="' + q.date + '">حذف</button></div><div>' + esc(q.q) + '</div><div class="mut">الإجابة: ' + esc((q.options || [])[q.correct]) + '</div></div>').join('');
  $('#d_save').onclick = async () => {
    const q = $('#d_q').value.trim();
    const raw = [0, 1, 2, 3].map((i) => $('#d_o' + i).value.trim());
    const ok = Number(document.querySelector('input[name=d_ok]:checked').value);
    if (!q || !raw[0] || !raw[1]) { toast('اكتب السؤال واختيارين على الأقل'); return; }
    if (!raw[ok]) { toast('الإجابة الصح المعلّمة فاضية'); return; }
    const options = []; let correct = 0;
    raw.forEach((o, i) => { if (o) { if (i === ok) correct = options.length; options.push(o); } });
    try { await fs.setDoc(fs.doc(db, 'daily', $('#d_date').value), { q, options, correct, explain: $('#d_ex').value.trim() }); toast('اتحفظ'); show('daily'); } catch (e) { fail(e); }
  };
  main.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { try { await fs.deleteDoc(fs.doc(db, 'daily', b.dataset.del)); show('daily'); } catch (e) { fail(e); } });
  // مين جاوب على السؤال وصح ولا غلط
  const drawAns = async (day) => {
    const box = $('#ans'); if (!box) return;
    box.innerHTML = '<p class="mut">بيحمّل الإجابات…</p>';
    try {
      if (!users.length) await loadUsers();
      const q = list.find((x) => x.date === day);
      const as = (await fs.getDocs(fs.query(fs.collection(db, 'answers'), fs.where('date', '==', day)))).docs.map((d) => d.data());
      const um = {}; users.forEach((u) => { um[u.uid] = u; });
      as.sort((a, b) => ((a.at && a.at.seconds) || 0) - ((b.at && b.at.seconds) || 0));
      const ok = as.filter((a) => a.correct).length;
      const tm = (a) => (a.at && a.at.seconds ? new Date(a.at.seconds * 1000).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) : '');
      const opt = (a) => (q && q.options ? (q.options[a.choice] ?? '') : 'اختيار ' + (num(a.choice) + 1));
      const dates = list.map((x) => x.date); if (!dates.includes(day)) dates.unshift(day);
      box.innerHTML = '<div class="row"><h2 class="grow" style="margin:0">مين جاوب</h2><select id="a_day" aria-label="اختار اليوم">' + dates.map((d) => '<option' + (d === day ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></div>' +
        (q ? '<div class="mut">' + esc(q.q) + '</div>' : '') +
        '<div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge">جاوب: ' + as.length + '</span><span class="badge" style="background:#E3F1E7;color:#0E6B3A">✓ صح: ' + ok + '</span><span class="badge" style="background:#FBE6E3;color:#B3261E">✗ غلط: ' + (as.length - ok) + '</span>' + (as.length ? '<button class="btn line" id="a_csv">تنزيل Excel (CSV)</button>' : '') + '</div>' +
        (as.length
          ? '<div class="scroll"><table class="tbl"><thead><tr><th scope="col">الاسم</th><th scope="col">الموبايل</th><th scope="col">إجابته</th><th scope="col">النتيجة</th><th scope="col">الساعة</th></tr></thead><tbody>' +
            as.map((a) => { const u = um[a.uid] || {}; return '<tr><th scope="row" style="color:#1B1B1B">' + esc(u.name || '—') + '</th><td dir="ltr" style="text-align:right">' + esc(u.phone || '') + '</td><td>' + esc(opt(a)) + '</td><td>' + (a.correct ? '<span style="color:#0E6B3A;font-weight:800">✓ صح</span>' : '<span style="color:#B3261E;font-weight:800">✗ غلط</span>') + '</td><td>' + esc(tm(a)) + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<p class="mut">لسه محدش جاوب على سؤال اليوم ده.</p>');
      $('#a_day').onchange = (e) => drawAns(e.target.value);
      if ($('#a_csv')) $('#a_csv').onclick = () => {
        const head = ['الاسم', 'الموبايل', 'الإيميل', 'إجابته', 'النتيجة', 'الساعة'];
        const rows = as.map((a) => { const u = um[a.uid] || {}; return [u.name, u.phone, u.email, opt(a), a.correct ? 'صح' : 'غلط', tm(a)]; });
        const csv = '\ufeff' + [head, ...rows].map((r) => r.map((x) => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
        const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); l.download = 'daily-answers-' + day + '.csv'; l.click();
      };
    } catch (e) { console.error(e); box.innerHTML = '<p class="mut">مقدرتش أجيب الإجابات. اتأكد إن قواعد الحماية الجديدة اتنشرت.</p>'; }
  };
  drawAns(today());
};

// ---------- الإشعارات ----------
V.notifs = async () => {
  const qs = await fs.getDocs(fs.query(fs.collection(db, 'notifications'), fs.orderBy('createdAt', 'desc'), fs.limit(50)));
  main.innerHTML = '<h1>الإشعارات</h1><div class="card"><label>إشعار جديد لكل المستخدمين<textarea id="n_t" placeholder="مثال: دفعة جديدة من كورس Risk Assessment يوم ..."></textarea></label><button class="btn gold" id="n_send">إرسال</button>' +
    '<span class="mut">الإشعار بيظهر في جرس التطبيق، وبيوصل كإشعار على موبايل/لاب كل اللي مفعّلين الإشعارات خلال دقايق.</span></div>' +
    qs.docs.map((d) => '<div class="card"><div class="row"><span class="grow">' + esc(d.data().t) + '</span><button class="btn red" data-del="' + d.id + '">حذف</button></div><span class="mut">' + (d.data().createdAt ? new Date(d.data().createdAt.seconds * 1000).toLocaleString('ar-EG') : '') + '</span></div>').join('');
  $('#n_send').onclick = async () => { const t = $('#n_t').value.trim(); if (!t) return; try { await fs.addDoc(fs.collection(db, 'notifications'), { t, createdAt: fs.serverTimestamp() }); await fs.addDoc(fs.collection(db, 'outbox'), { to: 'all', title: 'Capital Center HSE', body: t, url: 'https://capitalcenter-hse.web.app/#/notifs', status: 'pending', createdAt: fs.serverTimestamp() }); toast('اتبعت'); show('notifs'); } catch (e) { fail(e); } };
  main.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { try { await fs.deleteDoc(fs.doc(db, 'notifications', b.dataset.del)); show('notifs'); } catch (e) { fail(e); } });
};

// ---------- الإحصائيات ----------
const backDay = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA'); };
const fmtAt = (t) => (t && t.seconds ? new Date(t.seconds * 1000).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const dlCsv = (name, head, rows) => {
  const csv = '﻿' + [head, ...rows].map((r) => r.map((x) => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
  const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); l.download = name; l.click();
};
V.stats = async () => {
  if (!users.length) await loadUsers();
  const um = {}; users.forEach((u) => { um[u.uid] = u; });
  const cnt = async (q) => (await fs.getCountFromServer(q)).data().count;
  const vis = fs.collection(db, 'visits');
  const [cT, cW, cM, cA] = await Promise.all([
    cnt(fs.query(vis, fs.where('date', '==', today()))), cnt(fs.query(vis, fs.where('date', '>=', backDay(6)))),
    cnt(fs.query(vis, fs.where('date', '>=', backDay(29)))), cnt(vis)
  ]);
  const lib = (C.catalog?.library?.items || []).filter((x) => x && x.id);
  const counts = await Promise.all(lib.map((it) => cnt(fs.query(fs.collection(db, 'opens'), fs.where('item', '==', it.id)))));
  const files = lib.map((it, i) => ({ ...it, n: counts[i] })).sort((a, b) => b.n - a.n);
  const box = (l, v) => '<div class="card" style="text-align:center;padding:14px"><div class="mut">' + l + '</div><div style="font-size:26px;font-weight:800;color:#084523">' + v.toLocaleString('en-US') + '</div></div>';
  main.innerHTML = '<h1>الإحصائيات</h1>' +
    '<h2 style="margin-bottom:4px">عدد الأجهزة اللي دخلت البرنامج</h2><span class="mut">كل جهاز بيتحسب مرة واحدة في اليوم</span>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px">' + box('النهارده', cT) + box('آخر 7 أيام', cW) + box('آخر 30 يوم', cM) + box('الإجمالي', cA) + '</div>' +
    '<div class="card" style="margin-top:6px">المسجلين بحساب: <b>' + users.length + '</b></div>' +
    '<div class="card" id="vday"></div>' +
    '<h2>ملفات المكتبة</h2><div class="card scroll" style="padding:0"><table class="tbl"><thead><tr><th scope="col">الملف</th><th scope="col">مرات الفتح</th><th scope="col">مين فتحه</th></tr></thead><tbody>' +
    (files.length ? files.map((f) => '<tr><th scope="row" style="color:#1B1B1B">' + esc(f.t) + (num(f.price) ? ' <span class="badge">مدفوع</span>' : '') + '</th><td><b>' + f.n + '</b></td><td>' + (f.n ? '<button class="btn line" data-open="' + esc(f.id) + '">عرض الأسامي</button>' : '<span class="mut">—</span>') + '</td></tr><tr id="o_' + esc(f.id) + '" style="display:none"><td colspan="3"></td></tr>').join('') : '<tr><td colspan="3" class="mut">مفيش ملفات في المكتبة.</td></tr>') +
    '</tbody></table></div>';
  const drawDay = async (day) => {
    const el = $('#vday'); el.innerHTML = '<p class="mut">بيحمّل…</p>';
    const vs = (await fs.getDocs(fs.query(vis, fs.where('date', '==', day)))).docs.map((d) => d.data());
    const named = vs.filter((v) => v.uid).sort((a, b) => (b.at?.seconds || 0) - (a.at?.seconds || 0));
    const guests = vs.length - named.length;
    const days = []; for (let i = 0; i < 30; i++) days.push(backDay(i));
    el.innerHTML = '<div class="row"><h2 class="grow" style="margin:0">اللي دخلوا يوم</h2><select id="v_day" aria-label="اختار اليوم">' + days.map((d) => '<option' + (d === day ? ' selected' : '') + '>' + d + '</option>').join('') + '</select>' + (named.length ? '<button class="btn line" id="v_csv">تنزيل Excel (CSV)</button>' : '') + '</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge">الإجمالي: ' + vs.length + '</span><span class="badge">بحساب: ' + named.length + '</span><span class="badge" style="background:#F4EFE4;color:#5E5E5E">زوار من غير حساب: ' + guests + '</span></div>' +
      (named.length ? '<div class="scroll"><table class="tbl"><thead><tr><th scope="col">الاسم</th><th scope="col">الموبايل</th><th scope="col">الوقت</th></tr></thead><tbody>' +
        named.map((v) => { const u = um[v.uid] || {}; return '<tr><th scope="row" style="color:#1B1B1B">' + esc(u.name || u.email || '—') + '</th><td dir="ltr" style="text-align:right">' + esc(u.phone || '') + '</td><td>' + esc(fmtAt(v.at)) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<p class="mut">محدش دخل بحساب في اليوم ده.</p>');
    $('#v_day').onchange = (e) => drawDay(e.target.value);
    if ($('#v_csv')) $('#v_csv').onclick = () => dlCsv('visits-' + day + '.csv', ['الاسم', 'الموبايل', 'الإيميل', 'الوقت'], named.map((v) => { const u = um[v.uid] || {}; return [u.name, u.phone, u.email, fmtAt(v.at)]; }));
  };
  drawDay(today());
  main.querySelectorAll('[data-open]').forEach((b) => b.onclick = async () => {
    const row = $('#o_' + CSS.escape(b.dataset.open)), cell = row.firstElementChild;
    if (row.style.display !== 'none') { row.style.display = 'none'; b.textContent = 'عرض الأسامي'; return; }
    row.style.display = ''; b.textContent = 'إخفاء'; cell.innerHTML = '<span class="mut">بيحمّل…</span>';
    try {
      const os = (await fs.getDocs(fs.query(fs.collection(db, 'opens'), fs.where('item', '==', b.dataset.open)))).docs.map((d) => d.data()).sort((x, y) => (y.at?.seconds || 0) - (x.at?.seconds || 0));
      const named = os.filter((o) => o.uid), guests = os.length - named.length;
      cell.innerHTML = '<div style="display:flex;flex-direction:column;gap:4px">' + named.map((o) => { const u = um[o.uid] || {}; return '<div class="row" style="gap:10px"><b class="grow">' + esc(u.name || u.email || '—') + '</b><span dir="ltr">' + esc(u.phone || '') + '</span><span class="mut">' + esc(fmtAt(o.at)) + '</span></div>'; }).join('') +
        (guests ? '<div class="mut">زوار من غير حساب × ' + guests + '</div>' : '') + '</div>';
    } catch (e) { cell.innerHTML = '<span class="mut">مقدرتش أجيب الأسامي. اتأكد إن قواعد الحماية الجديدة اتنشرت.</span>'; }
  });
};

// ---------- المقالات ----------
const artCover = (file) => new Promise((res, rej) => {
  const img = new Image(); const url = URL.createObjectURL(file);
  img.onload = () => { const max = 900, k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.7)); };
  img.onerror = () => rej(new Error('الصورة مش مقروءة'));
  img.src = url;
});
V.articles = async (editId) => {
  const catsRef = fs.doc(db, 'content', 'articleCats');
  const cd = await fs.getDoc(catsRef); let cats = cd.exists() ? (cd.data().list || []) : [];
  const qs = await fs.getDocs(fs.collection(db, 'articles'));
  const list = qs.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  if (!users.length) await loadUsers();
  const um = {}; users.forEach((u) => { um[u.uid] = u; });
  const vmap = {}; (await fs.getDocs(fs.collection(db, 'artViews'))).docs.forEach((d) => { const x = d.data(); (vmap[x.art] = vmap[x.art] || []).push(x); });
  const ed = editId ? list.find((a) => a.id === editId) || null : null;
  let cover = ed?.cover || '';
  main.innerHTML = '<h1>المقالات</h1>' +
    '<div class="card"><h2 style="margin:0">الأقسام</h2><div class="row" style="gap:6px;flex-wrap:wrap" id="catlist">' + (cats.length ? cats.map((c, i) => '<span class="badge" style="font-size:13px;padding:4px 10px">' + esc(c) + ' <button style="border:0;background:none;color:#B3261E;font-weight:800;cursor:pointer" data-delcat="' + i + '" aria-label="امسح القسم ' + esc(c) + '">×</button></span>').join('') : '<span class="mut">لسه مفيش أقسام. ضيف أول قسم.</span>') + '</div>' +
    '<div class="row"><input id="c_new" class="grow" placeholder="اسم قسم جديد" aria-label="اسم قسم جديد"><button class="btn line" id="c_add">إضافة قسم</button></div></div>' +
    '<div class="card" id="aform"><h2 style="margin:0">' + (ed ? 'تعديل مقال' : 'مقال جديد') + '</h2>' +
    '<label>العنوان<input id="a_t" value="' + esc(ed?.title || '') + '" placeholder="مثال: إزاي تختار معدات الوقاية المناسبة"></label>' +
    '<label>القسم<select id="a_cat"><option value="">بدون قسم</option>' + cats.map((c) => '<option' + (ed?.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label>' +
    '<div><div class="mut" style="margin-bottom:4px">صورة الغلاف (اختياري)</div><div class="row"><img id="a_prev" alt="" style="width:90px;height:60px;object-fit:cover;border-radius:8px;' + (cover ? '' : 'display:none') + '" src="' + esc(cover) + '"><label class="btn line" style="cursor:pointer">اختار صورة<input type="file" id="a_img" accept="image/*" style="display:none"></label><button class="btn line" id="a_rmimg" style="' + (cover ? '' : 'display:none') + '">شيل الصورة</button></div></div>' +
    '<div><div class="mut" style="margin-bottom:4px">نص المقال</div><div class="row" style="gap:6px;margin-bottom:6px"><button class="btn line" data-fmt="b"><b>B</b> عريض</button><button class="btn line" data-fmt="h">عنوان فرعي</button><button class="btn line" data-fmt="l">• قائمة نقط</button></div>' +
    '<textarea id="a_body" style="min-height:260px;line-height:1.9" placeholder="اكتب المقال هنا…">' + esc(ed?.body || '') + '</textarea>' +
    '<span class="mut" style="font-size:12px">## في أول السطر = عنوان فرعي · - في أول السطر = نقطة · **كلام** = عريض</span></div>' +
    '<div class="row" style="gap:16px;flex-wrap:wrap"><label class="row" style="gap:6px"><input type="radio" name="a_st" value="draft"' + (ed?.status === 'draft' ? ' checked' : '') + '> مسودة</label><label class="row" style="gap:6px"><input type="radio" name="a_st" value="published"' + (ed?.status === 'draft' ? '' : ' checked') + '> منشور</label>' +
    '<label class="row" style="gap:6px"><input type="checkbox" id="a_push"' + (ed ? '' : ' checked') + '> ابعت إشعار للناس</label></div>' +
    '<div class="row"><button class="btn green" id="a_save">حفظ</button>' + (ed ? '<button class="btn line" id="a_new">مقال جديد</button>' : '') + '</div></div>' +
    '<h2>المقالات (' + list.length + ')</h2>' +
    (list.length ? list.map((a) => '<div class="card row" style="gap:12px">' + (a.cover ? '<img src="' + esc(a.cover) + '" alt="" style="width:70px;height:50px;object-fit:cover;border-radius:8px">' : '') + '<div class="grow"><b>' + esc(a.title) + '</b><div class="mut">' + esc([a.cat, a.createdAt?.seconds ? new Date(a.createdAt.seconds * 1000).toLocaleDateString('ar-EG') : ''].filter(Boolean).join(' · ')) + '</div></div>' + (a.status === 'draft' ? '<span class="badge" style="background:#F4EFE4;color:#5E5E5E">مسودة</span>' : '<span class="badge">منشور</span>') + '<span class="badge" style="background:#E9F3EC;color:#084523">' + (vmap[a.id] || []).length + ' شخص · ' + (vmap[a.id] || []).reduce((t, x) => t + (x.n || 0), 0) + ' مرة</span>' + ((vmap[a.id] || []).length ? '<button class="btn line" data-views="' + a.id + '">عرض الأسامي</button>' : '') + '<button class="btn line" data-edit="' + a.id + '">تعديل</button><button class="btn red" data-delart="' + a.id + '">حذف</button></div><div class="card" id="av_' + a.id + '" style="display:none"></div>').join('') : '<div class="card mut">لسه مفيش مقالات.</div>');
  const saveCats = async () => { await fs.setDoc(catsRef, { list: cats }); };
  $('#c_add').onclick = async () => { const v = $('#c_new').value.trim(); if (!v) return; if (cats.includes(v)) { toast('القسم ده موجود'); return; } cats.push(v); try { await saveCats(); toast('اتضاف القسم'); show('articles', editId); } catch (e) { fail(e); } };
  main.querySelectorAll('[data-delcat]').forEach((b) => b.onclick = async () => { const c = cats[+b.dataset.delcat]; if (!confirm('تمسح قسم "' + c + '"؟ المقالات اللي فيه هتفضل موجودة من غير قسم.')) return; cats.splice(+b.dataset.delcat, 1); try { await saveCats(); show('articles', editId); } catch (e) { fail(e); } });
  const ta = $('#a_body');
  main.querySelectorAll('[data-fmt]').forEach((b) => b.onclick = () => {
    const s0 = ta.selectionStart, s1 = ta.selectionEnd, sel = ta.value.slice(s0, s1), f = b.dataset.fmt;
    let ins;
    if (f === 'b') ins = '**' + (sel || 'كلام عريض') + '**';
    else { const pre = f === 'h' ? '## ' : '- '; ins = (s0 && ta.value[s0 - 1] !== '\n' ? '\n' : '') + (sel || (f === 'h' ? 'عنوان فرعي' : 'نقطة')).split('\n').map((x) => pre + x.replace(/^(##\s+|-\s+)/, '')).join('\n'); }
    ta.setRangeText(ins, s0, s1, 'end'); ta.focus();
  });
  $('#a_img').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { cover = await artCover(f); $('#a_prev').src = cover; $('#a_prev').style.display = ''; $('#a_rmimg').style.display = ''; } catch (err) { fail(err); } };
  $('#a_rmimg').onclick = () => { cover = ''; $('#a_prev').style.display = 'none'; $('#a_rmimg').style.display = 'none'; };
  if ($('#a_new')) $('#a_new').onclick = () => show('articles');
  $('#a_save').onclick = async () => {
    const title = $('#a_t').value.trim(), body = ta.value.trim();
    if (!title || !body) { toast('اكتب العنوان ونص المقال'); return; }
    const status = main.querySelector('input[name=a_st]:checked').value;
    const data = { title, body, cat: $('#a_cat').value, cover, status, updatedAt: fs.serverTimestamp() };
    try {
      let id = ed?.id;
      if (ed) await fs.updateDoc(fs.doc(db, 'articles', id), data);
      else { data.createdAt = fs.serverTimestamp(); id = (await fs.addDoc(fs.collection(db, 'articles'), data)).id; }
      if (status === 'published' && $('#a_push').checked) {
        const plain = body.replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/^[-•]\s*/gm, '').replace(/\s+/g, ' ').trim();
        await fs.addDoc(fs.collection(db, 'outbox'), { to: 'all', title: 'مقال جديد: ' + title.slice(0, 80), body: plain.slice(0, 120), url: 'https://capitalcenter-hse.web.app/#/article/' + id, status: 'pending', createdAt: fs.serverTimestamp() });
      }
      toast(status === 'published' ? 'اتنشر المقال' : 'اتحفظ كمسودة');
      show('articles');
    } catch (e) { fail(e); }
  };
  main.querySelectorAll('[data-views]').forEach((b) => b.onclick = () => {
    const box = $('#av_' + CSS.escape(b.dataset.views));
    if (box.style.display !== 'none') { box.style.display = 'none'; b.textContent = 'عرض الأسامي'; return; }
    const vs = (vmap[b.dataset.views] || []).slice().sort((x, y) => (y.last?.seconds || 0) - (x.last?.seconds || 0));
    box.innerHTML = '<div style="display:flex;flex-direction:column;gap:4px">' + vs.map((x) => { const u = um[x.uid] || {}; return '<div class="row" style="gap:10px"><b class="grow">' + esc(u.name || u.email || '—') + '</b><span dir="ltr">' + esc(u.phone || '') + '</span><span class="mut">' + esc(fmtAt(x.last)) + '</span><span class="badge">' + (x.n || 1) + ' مرة</span></div>'; }).join('') + '</div>';
    box.style.display = ''; b.textContent = 'إخفاء';
  });
  main.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => { show('articles', b.dataset.edit); });
  main.querySelectorAll('[data-delart]').forEach((b) => b.onclick = async () => { if (!confirm('تمسح المقال ده نهائياً؟')) return; try { await fs.deleteDoc(fs.doc(db, 'articles', b.dataset.delart)); show('articles'); } catch (e) { fail(e); } });
};

// ---------- التقييمات ----------
V.ratings = async () => {
  if (!users.length) await loadUsers();
  const um = {}; users.forEach((u) => { um[u.uid] = u; });
  const rs = (await fs.getDocs(fs.collection(db, 'ratings'))).docs.map((d) => d.data()).sort((a, b) => (b.at?.seconds || 0) - (a.at?.seconds || 0));
  const avg = rs.length ? rs.reduce((s, r) => s + (r.stars || 0), 0) / rs.length : 0;
  const stars = (n) => '<span style="color:#BA7517;letter-spacing:1px;white-space:nowrap">' + '★'.repeat(n) + '<span style="color:#D9D2C3">' + '★'.repeat(5 - n) + '</span></span>';
  const box = (l, v) => '<div class="card" style="text-align:center;padding:14px"><div class="mut">' + l + '</div><div style="font-size:26px;font-weight:800;color:#084523">' + v + '</div></div>';
  let f = 0;
  const draw = () => {
    const shown = rs.filter((r) => !f || r.stars === f);
    main.innerHTML = '<h1>التقييمات</h1>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">' + box('متوسط التقييم', rs.length ? avg.toFixed(1) + ' ★' : '—') + box('عدد اللي قيّموا', rs.length) + '</div>' +
      '<div class="card">' + [5, 4, 3, 2, 1].map((n) => { const c = rs.filter((r) => r.stars === n).length, p = rs.length ? Math.round(c / rs.length * 100) : 0;
        return '<div class="row" style="gap:10px">' + stars(n) + '<div class="grow" style="height:10px;background:#F0EBE0;border-radius:6px;overflow:hidden"><div style="height:100%;width:' + p + '%;background:#E3B341"></div></div><span style="min-width:60px">' + c + ' (' + p + '%)</span></div>'; }).join('') + '</div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap"><span class="mut">عرض:</span>' + [0, 5, 4, 3, 2, 1].map((n) => '<button class="btn ' + (f === n ? 'green' : 'line') + '" data-rf="' + n + '">' + (n ? n + ' ★' : 'الكل') + '</button>').join('') +
      '<div class="grow"></div>' + (shown.length ? '<button class="btn line" id="r_csv">تنزيل Excel (CSV)</button>' : '') + '</div>' +
      '<div class="card scroll" style="padding:0"><table class="tbl"><thead><tr><th scope="col">الاسم</th><th scope="col">الموبايل</th><th scope="col">النجوم</th><th scope="col">الرأي</th><th scope="col">التاريخ</th></tr></thead><tbody>' +
      (shown.length ? shown.map((r) => { const u = um[r.uid] || {}; return '<tr><th scope="row" style="color:#1B1B1B">' + esc(u.name || u.email || '—') + '</th><td dir="ltr" style="text-align:right">' + esc(u.phone || '') + '</td><td>' + stars(r.stars || 0) + '</td><td style="white-space:pre-wrap;min-width:180px">' + (r.text ? esc(r.text) : '<span class="mut">—</span>') + '</td><td>' + esc(fmtAt(r.at)) + '</td></tr>'; }).join('')
        : '<tr><td colspan="5" class="mut">لسه محدش قيّم.</td></tr>') + '</tbody></table></div>';
    main.querySelectorAll('[data-rf]').forEach((b) => b.onclick = () => { f = +b.dataset.rf; draw(); });
    if ($('#r_csv')) $('#r_csv').onclick = () => dlCsv('ratings.csv', ['الاسم', 'الموبايل', 'الإيميل', 'النجوم', 'الرأي', 'التاريخ'], shown.map((r) => { const u = um[r.uid] || {}; return [u.name, u.phone, u.email, r.stars, r.text, fmtAt(r.at)]; }));
  };
  draw();
};

// ---------- اللعبة ----------
const GAME_LV = { tf1: 'مواسير · ابني أول سقالة', tf2: 'مواسير · أرض مايلة وارتفاع 6 م', tf3: 'مواسير · إنت المفتش', tfb: 'مواسير · 👑 الزعيم', cl1: 'كاب لوك · اعرف القطع وابني', cl2: 'كاب لوك · اقفل الكاسات صح', cl3: 'كاب لوك · إنت المفتش', clb: 'كاب لوك · 👑 الزعيم', rl1: 'رنج لوك · اعرف القطع وابني', rl2: 'رنج لوك · اخبط الخوابير صح', rl3: 'رنج لوك · إنت المفتش', rlb: 'رنج لوك · 👑 الزعيم', lr1: 'رفع · اربط الحمل وارفعه', lr2: 'رفع · مركز ثقل مخفي', lr3: 'رفع · مفتش عُدّة الرفع', lrb: 'رفع · 👑 رفعة الليل', lc1: 'كرين · جهّز الكرين', lc2: 'كرين · جدول الأحمال', lc3: 'كرين · مفتش الكرين', lcb: 'كرين · 👑 رفعة بكرينين', lo1: 'تنفيذ · المنطقة المحظورة', lo2: 'تنفيذ · إشارات الإيد', lo3: 'تنفيذ · قرارات وقت الرفعة', lob: 'تنفيذ · 👑 رفعة في عاصفة', fe1: 'حريق · الطفايات · اختار الطفاية الصح', fe2: 'حريق · الطفايات · طريقة PASS', fe3: 'حريق · الطفايات · إنت المفتش: الطفايات', feb: 'حريق · الطفايات · 👑 حريق المخزن', fv1: 'حريق · الإخلاء · جرس الإنذار ضرب', fv2: 'حريق · الإخلاء · طريق الهروب', fv3: 'حريق · الإخلاء · فاير وردن', fvb: 'حريق · الإخلاء · 👑 إخلاء برج', fh1: 'حريق · الشغل الساخن · تصريح الشغل الساخن', fh2: 'حريق · الشغل الساخن · فاير ووتش', fh3: 'حريق · الشغل الساخن · إنت المفتش: منطقة اللحام', fhb: 'حريق · الشغل الساخن · 👑 لحام جنب خزان', cp1: 'محصور · تصريح الدخول · جهّز تصريح الدخول', cp2: 'محصور · تصريح الدخول · العزل · LOTO', cp3: 'محصور · تصريح الدخول · إنت المفتش: قبل الدخول', cpb: 'محصور · تصريح الدخول · 👑 دخول خزان كيماويات', cg1: 'محصور · قياس الغازات · اقرا جهاز الغاز', cg2: 'محصور · قياس الغازات · حدود الغازات وطريقة القياس', cg3: 'محصور · قياس الغازات · المراقبة المستمرة', cgb: 'محصور · قياس الغازات · 👑 بيارة صرف', cr1: 'محصور · الستاند باي والإنقاذ · مهام الستاند باي', cr2: 'محصور · الستاند باي والإنقاذ · العامل مبيردّش', cr3: 'محصور · الستاند باي والإنقاذ · خطة الإنقاذ', crb: 'محصور · الستاند باي والإنقاذ · 👑 إنقاذ في الخزان', wh1: 'ارتفاع · الحزام ونقطة التعليق · إنت المفتش: الحزام', wh2: 'ارتفاع · الحزام ونقطة التعليق · البس الحزام صح', wh3: 'ارتفاع · الحزام ونقطة التعليق · نقطة التعليق', whb: 'ارتفاع · الحزام ونقطة التعليق · 👑 شغل على برج', wc1: 'ارتفاع · حسبة مسافة الأمان · الحسبة الأساسية', wc2: 'ارتفاع · حسبة مسافة الأمان · لانيارد ولا SRL؟', wc3: 'ارتفاع · حسبة مسافة الأمان · السقوط المتأرجح والسقوط الحر', wcb: 'ارتفاع · حسبة مسافة الأمان · 👑 ارتفاع واطي', wl1: 'ارتفاع · السلالم والحواف · السلم الصح', wl2: 'ارتفاع · السلالم والحواف · إنت المفتش: السلالم', wl3: 'ارتفاع · السلالم والحواف · حماية الحواف والفتحات', wlb: 'ارتفاع · السلالم والحواف · 👑 سطح المصنع', hs1: 'مخاطر · موقع إنشائي · جولة تفتيش: الموقع', hs2: 'مخاطر · موقع إنشائي · جولة تفتيش: المبنى والسقالة', hs3: 'مخاطر · موقع إنشائي · Unsafe Act ولا Unsafe Condition؟', hsb: 'مخاطر · موقع إنشائي · 👑 تفتيش المدير', hw1: 'مخاطر · ورشة ومخزن · جولة تفتيش: الورشة', hw2: 'مخاطر · ورشة ومخزن · جولة تفتيش: المخزن', hw3: 'مخاطر · ورشة ومخزن · Unsafe Act ولا Unsafe Condition؟', hwb: 'مخاطر · ورشة ومخزن · 👑 تفتيش المدير', he1: 'مخاطر · كهربا ومعدات · جولة تفتيش: غرفة الكهربا', he2: 'مخاطر · كهربا ومعدات · جولة تفتيش: خط الإنتاج', he3: 'مخاطر · كهربا ومعدات · Unsafe Act ولا Unsafe Condition؟', heb: 'مخاطر · كهربا ومعدات · 👑 تفتيش المدير', ac1: 'إسعاف · الإنعاش · DRSABCD', ac2: 'إسعاف · الإنعاش · الضغطات بإيدك', ac3: 'إسعاف · الإنعاش · جهاز الصدمات AED', acb: 'إسعاف · الإنعاش · 👑 توقف قلب في الموقع', ab1: 'إسعاف · النزيف والحروق · وقّف النزيف', ab2: 'إسعاف · النزيف والحروق · الحروق', ab3: 'إسعاف · النزيف والحروق · الكسور والعين', abb: 'إسعاف · النزيف والحروق · 👑 انفجار في الورشة', am1: 'إسعاف · حالات الموقع · الصعق الكهربائي', am2: 'إسعاف · حالات الموقع · الإجهاد الحراري وضربة الشمس', am3: 'إسعاف · حالات الموقع · الشرقة', amb: 'إسعاف · حالات الموقع · 👑 يوم صعب في الموقع', ps1: 'وقاية · لبّس العامل · لبّس العامل', ps2: 'وقاية · لبّس العامل · المواصفات', ps3: 'وقاية · لبّس العامل · سرعة التجهيز', psb: 'وقاية · لبّس العامل · 👑 وردية الصبح', pi1: 'وقاية · فحص المعدات · إنت المفتش: العمال', pi2: 'وقاية · فحص المعدات · صالح ولا يتغيّر؟', pi3: 'وقاية · فحص المعدات · الكمامات والفلاتر', pib: 'وقاية · فحص المعدات · 👑 تفتيش مفاجئ', pg1: 'وقاية · علامات السلامة · اعرف العلامة من شكلها', pg2: 'وقاية · علامات السلامة · معنى العلامة', pg3: 'وقاية · علامات السلامة · حط العلامة مكانها', pgb: 'وقاية · علامات السلامة · 👑 علامات بالجملة' };
V.game = async () => {
  if (!users.length) await loadUsers();
  const um = {}; users.forEach((u) => { um[u.uid] = u; });
  const gs = (await fs.getDocs(fs.collection(db, 'gameStats'))).docs.map((d) => d.data()).sort((a, b) => (b.last?.seconds || 0) - (a.last?.seconds || 0));
  const tot = (k) => gs.reduce((s, g) => s + (g[k] || 0), 0);
  const done = tot('done'), nlv = Object.keys(GAME_LV).length;
  const pct = (c, a) => a ? Math.round(c / a * 100) + '%' : '—';
  const box = (l, v) => '<div class="card" style="text-align:center;padding:14px"><div class="mut">' + l + '</div><div style="font-size:26px;font-weight:800;color:#084523">' + v + '</div></div>';
  const stars = (n) => '<span style="color:#BA7517;white-space:nowrap">' + '★'.repeat(n) + '<span style="color:#D9D2C3">' + '★'.repeat(3 - n) + '</span></span>';
  main.innerHTML = '<h1>اللعبة</h1>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">' + box('لاعب', gs.length) + box('مرة لعب', tot('plays')) + box('متوسط النجوم لكل ليفل', done ? (tot('stars') / done).toFixed(1) + ' ★' : '—') + box('مرة خسارة', tot('losses')) + box('صح من أول مرة', pct(tot('qc'), tot('qa'))) + '</div>' +
    '<div class="row"><div class="grow mut">دوس على اسم أي لاعب عشان تشوف تفاصيل كل ليفل.</div>' + (gs.length ? '<button class="btn line" id="g_csv">تنزيل Excel (CSV)</button>' : '') + '</div>' +
    '<div class="card scroll" style="padding:0"><table class="tbl"><thead><tr><th scope="col">اللاعب</th><th scope="col">الموبايل</th><th scope="col">ليفلات خلّصها</th><th scope="col">نجوم</th><th scope="col">صح من أول مرة</th><th scope="col">لعب</th><th scope="col">كسب</th><th scope="col">خسر</th><th scope="col">آخر مرة</th></tr></thead><tbody>' +
    (gs.length ? gs.map((g) => { const u = um[g.uid] || {};
      return '<tr><th scope="row"><button class="btn line" style="padding:4px 10px" data-g="' + esc(g.uid) + '">' + esc(u.name || u.email || '—') + '</button></th><td dir="ltr" style="text-align:right">' + esc(u.phone || '') + '</td><td>' + (g.done || 0) + ' من ' + nlv + '</td><td style="color:#BA7517"><b>' + (g.stars || 0) + ' ★</b></td><td>' + pct(g.qc || 0, g.qa || 0) + (g.qa ? ' <span class="mut">(' + (g.qc || 0) + ' من ' + g.qa + ')</span>' : '') + '</td><td>' + (g.plays || 0) + '</td><td>' + (g.wins || 0) + '</td><td>' + (g.losses || 0) + '</td><td>' + esc(fmtAt(g.last)) + '</td></tr>' +
        '<tr id="gd_' + esc(g.uid) + '" style="display:none"><td colspan="9"></td></tr>'; }).join('')
      : '<tr><td colspan="9" class="mut">لسه محدش لعب.</td></tr>') + '</tbody></table></div>';
  main.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => {
    const row = $('#gd_' + CSS.escape(b.dataset.g)), cell = row.firstElementChild;
    if (row.style.display !== 'none') { row.style.display = 'none'; return; }
    const g = gs.find((x) => x.uid === b.dataset.g) || {}, lv = g.lv || {};
    const ids = Object.keys(GAME_LV).filter((k) => lv[k]);
    cell.innerHTML = ids.length ? '<table class="tbl" style="background:#FBF9F4"><thead><tr><th scope="col">الليفل</th><th scope="col">أحسن نجوم</th><th scope="col">صح من أول مرة</th><th scope="col">لعب</th><th scope="col">كسب</th><th scope="col">خسر</th></tr></thead><tbody>' +
      ids.map((k) => '<tr><th scope="row" style="color:#1B1B1B">' + GAME_LV[k] + '</th><td>' + stars(lv[k].b || 0) + '</td><td>' + pct(lv[k].qc || 0, lv[k].qa || 0) + '</td><td>' + (lv[k].p || 0) + '</td><td>' + (lv[k].w || 0) + '</td><td>' + (lv[k].l || 0) + '</td></tr>').join('') + '</tbody></table>' : '<span class="mut">مفيش تفاصيل.</span>';
    row.style.display = '';
  });
  if ($('#g_csv')) $('#g_csv').onclick = () => {
    const rows = [];
    gs.forEach((g) => { const u = um[g.uid] || {}; Object.keys(GAME_LV).forEach((k) => { const e = (g.lv || {})[k]; if (e) rows.push([u.name, u.phone, u.email, GAME_LV[k], e.b || 0, pct(e.qc || 0, e.qa || 0), e.p || 0, e.w || 0, e.l || 0, fmtAt(g.last)]); }); });
    dlCsv('game.csv', ['الاسم', 'الموبايل', 'الإيميل', 'الليفل', 'أحسن نجوم', 'صح من أول مرة', 'لعب', 'كسب', 'خسر', 'آخر مرة لعب'], rows);
  };
};

// ---------- التواصل والدفع والمدربين ----------
V.contact = async () => {
  const P = C.payment || {};
  main.innerHTML = '<h1>التواصل والدفع والمدربين</h1>' +
    '<div class="card"><h2>بيانات التحويل</h2><div class="grid"><label>رقم تليفون إنستا باي<input id="p_ip" dir="ltr" value="' + esc(P.instapay) + '" placeholder="01xxxxxxxxx"></label><label>رقم المحفظة الإلكترونية<input id="p_vf" dir="ltr" value="' + esc(P.vodafone) + '" placeholder="01xxxxxxxxx"></label></div><label>لينك إنستا باي (زرار "ادفع بإنستا باي" بيفتحه على طول)<input id="p_link" dir="ltr" value="' + esc(P.instapayLink || '') + '" placeholder="https://ipn.eg/S/..."></label><label>ملحوظة تحت زرار الدفع<input id="p_note" value="' + esc(P.note) + '"></label></div>' +
    '<div class="card"><h2>التواصل</h2><div class="grid"><label>رقم الواتساب (بالصيغة الدولية من غير +)<input id="k_wa" dir="ltr" value="' + esc(C.whatsapp) + '" placeholder="201276061403"></label><label>رقم الاتصال<input id="k_ph" dir="ltr" value="' + esc(C.phone) + '"></label><label>الإيميل<input id="k_em" dir="ltr" value="' + esc(C.email) + '"></label></div>' +
    '<label>الشركاء (كل شريك في سطر)<textarea id="k_pt">' + esc((C.partners || []).join('\n')) + '</textarea></label></div>' +
    '<div class="card"><h2>المدربين (كل مدرب في سطر: الاسم | النبذة)</h2><textarea id="k_tr" style="min-height:110px">' + esc((C.trainers || []).map((t) => t.name + ' | ' + t.bio).join('\n')) + '</textarea></div>' +
    '<button class="btn green" id="save" style="height:50px">حفظ</button>';
  $('#save').onclick = async () => {
    C.payment = { instapay: $('#p_ip').value.trim(), vodafone: $('#p_vf').value.trim(), instapayLink: $('#p_link').value.trim(), note: $('#p_note').value.trim() };
    C.whatsapp = $('#k_wa').value.replace(/\D/g, ''); C.phone = $('#k_ph').value.trim(); C.email = $('#k_em').value.trim();
    C.partners = $('#k_pt').value.split('\n').map((s) => s.trim()).filter(Boolean);
    C.trainers = $('#k_tr').value.split('\n').map((l) => l.split('|')).filter((x) => x[0].trim()).map((x) => ({ name: x[0].trim(), bio: (x[1] || '').trim() }));
    try { await saveContent(['payment', 'whatsapp', 'phone', 'email', 'partners', 'trainers']); } catch (e) { fail(e); }
  };
};
