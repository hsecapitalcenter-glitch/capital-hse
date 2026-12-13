import { auth, db, fs, signIn, signOut, isAdmin, ADMIN_EMAIL } from './fb.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';

const DEF = window.APP_DATA;
const $ = (s) => document.querySelector(s);
const main = $('#main');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (m) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); };
const fail = (e) => { console.error(e); toast('حصلت مشكلة: ' + (e && e.code ? e.code : 'جرّب تاني')); };
const today = () => new Date().toLocaleDateString('en-CA');
const CONTENT_KEYS = ['whatsapp', 'phone', 'email', 'stats', 'courses', 'trainers', 'files', 'partners', 'payment', 'services', 'questions'];

let C = {};          // المحتوى الحالي
let users = [];      // المشتركين
let pendingPays = [];
let tab = 'home';

// ---------- الدخول ----------
$('#login').onclick = () => signIn().catch((e) => { if (e.code !== 'auth/popup-closed-by-user') fail(e); });
$('#logout').onclick = () => signOut();
onAuthStateChanged(auth, async (u) => {
  if (!u) { $('#panel').style.display = 'none'; $('#gate').style.display = 'flex'; $('#gatemsg').textContent = 'ادخل بإيميل المركز ' + ADMIN_EMAIL; $('#login').style.display = 'inline-block'; return; }
  if (!isAdmin(u)) { $('#gatemsg').innerHTML = 'الإيميل <b dir="ltr">' + esc(u.email) + '</b> مش مسموح له يدخل لوحة التحكم.'; $('#login').style.display = 'inline-block'; $('#login').textContent = 'ادخل بإيميل تاني'; return; }
  $('#gate').style.display = 'none'; $('#panel').style.display = 'flex'; $('#who').textContent = u.email;
  await loadContent();
  await loadPayments();
  show('home');
});

async function loadContent() {
  const ref = fs.doc(db, 'content', 'main');
  const d = await fs.getDoc(ref);
  C = {};
  CONTENT_KEYS.forEach((k) => { C[k] = JSON.parse(JSON.stringify(DEF[k] ?? null)); });
  if (d.exists()) Object.assign(C, d.data());
  else { await fs.setDoc(ref, C); toast('اتنقل المحتوى الحالي لقاعدة البيانات'); }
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
async function show(t) {
  tab = t;
  document.querySelectorAll('aside [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  main.innerHTML = '<p class="mut">بيحمّل…</p>';
  try { await (V[t] || V.home)(); } catch (e) { fail(e); }
  window.scrollTo(0, 0);
}
$('#zoom').onclick = () => { $('#zoom').style.display = 'none'; };
function zoom(src) { $('#zoom img').src = src; $('#zoom').style.display = 'flex'; }

const svcTitle = (id) => (C.services || []).find((s) => s.id === id)?.title || id;
const V = {};

// ---------- الرئيسية ----------
V.home = async () => {
  await loadUsers();
  const certs = await fs.getCountFromServer(fs.collection(db, 'certs')).then((c) => c.data().count).catch(() => '—');
  main.innerHTML = '<h1>أهلاً، لوحة تحكم المركز</h1>' +
    '<div class="grid"><div class="stat">المشتركين<b>' + users.length + '</b></div><div class="stat">طلبات دفع مستنية<b style="color:#B35C00">' + pendingPays.length + '</b></div><div class="stat">شهادات صادرة<b>' + certs + '</b></div><div class="stat">مشترك في خدمة مدفوعة<b>' + users.filter((u) => u.purchases && Object.values(u.purchases).some(Boolean)).length + '</b></div></div>' +
    '<div class="card"><b>أي تعديل بتعمله هنا بيظهر للناس في التطبيق على طول.</b><span class="mut">ابدأ بـ "الخدمات والأسعار والدفع" عشان تكتب أسعار الخدمات ورقم إنستاباي وفودافون كاش.</span>' +
    '<div class="row"><button class="btn gold" data-go="payments">طلبات الدفع</button><button class="btn line" data-go="services">الأسعار والدفع</button><button class="btn line" data-go="daily">سؤال اليوم</button></div></div>';
  main.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => show(b.dataset.go));
};

// ---------- طلبات الدفع ----------
V.payments = async () => {
  await loadPayments();
  main.innerHTML = '<h1>طلبات الدفع المستنية</h1>' + (pendingPays.length ? '' : '<div class="card mut">مفيش طلبات جديدة.</div>') +
    pendingPays.map((p) => '<div class="card"><div class="row"><div class="grow"><b style="font-size:16px">' + esc(p.name) + '</b><div class="mut" dir="ltr" style="text-align:right">' + esc(p.email) + ' · ' + esc(p.phone) + '</div></div>' +
      '<span class="badge">' + esc(p.serviceTitle || svcTitle(p.service)) + '</span></div>' +
      '<div class="row" style="align-items:flex-start"><img class="receipt" src="' + esc(p.receipt) + '" alt="صورة التحويل" data-zoom><div class="grow" style="display:flex;flex-direction:column;gap:4px">' +
      '<div>المبلغ: <b>' + esc(p.amount || '—') + ' ج.م</b></div><div>الوسيلة: <b>' + esc(p.method) + '</b></div><div>رقم العملية: <b dir="ltr">' + esc(p.ref || '—') + '</b></div>' +
      '<div class="mut">' + (p.createdAt ? new Date(p.createdAt.seconds * 1000).toLocaleString('ar-EG') : '') + '</div>' +
      '<div class="row" style="margin-top:6px"><button class="btn green" data-ok="' + p.id + '">تفعيل الخدمة</button><button class="btn red" data-no="' + p.id + '">رفض</button></div></div></div></div>').join('');
  main.querySelectorAll('[data-zoom]').forEach((i) => i.onclick = () => zoom(i.src));
  main.querySelectorAll('[data-ok]').forEach((b) => b.onclick = () => decide(b.dataset.ok, true, b));
  main.querySelectorAll('[data-no]').forEach((b) => b.onclick = () => decide(b.dataset.no, false, b));
};
async function decide(id, ok, btn) {
  const p = pendingPays.find((x) => x.id === id); if (!p) return;
  btn.disabled = true;
  try {
    const b = fs.writeBatch(db);
    b.update(fs.doc(db, 'payments', id), { status: ok ? 'approved' : 'rejected', decidedAt: fs.serverTimestamp() });
    if (ok) b.set(fs.doc(db, 'users', p.uid), { purchases: { [p.service]: true } }, { merge: true });
    await b.commit();
    toast(ok ? 'اتفعّلت الخدمة لـ ' + p.name : 'اترفض الطلب');
    show('payments');
  } catch (e) { btn.disabled = false; fail(e); }
}

// ---------- المشتركين ----------
V.users = async () => {
  await loadUsers();
  const svcs = C.services || [];
  const draw = (q) => {
    const list = users.filter((u) => !q || [u.name, u.email, u.phone, u.company].join(' ').toLowerCase().includes(q.toLowerCase()));
    $('#ulist').innerHTML = '<table class="tbl"><thead><tr><th scope="col">الاسم</th><th scope="col">الموبايل</th><th scope="col">الإيميل</th><th scope="col">الوظيفة / المحافظة</th>' + svcs.map((s) => '<th scope="col">' + esc(s.title) + '</th>').join('') + '</tr></thead><tbody>' +
      list.map((u) => '<tr><th scope="row" style="color:#1B1B1B">' + esc(u.name) + '<div class="mut">' + esc(u.company || '') + '</div></th><td dir="ltr" style="text-align:right">' + esc(u.phone) + '</td><td dir="ltr" style="text-align:right">' + esc(u.email) + '</td><td>' + esc([u.job, u.gov].filter(Boolean).join(' / ')) + '</td>' +
        svcs.map((s) => '<td><input type="checkbox" aria-label="' + esc(s.title) + ' لـ ' + esc(u.name) + '" data-u="' + u.uid + '" data-s="' + s.id + '" ' + (u.purchases && u.purchases[s.id] ? 'checked' : '') + ' style="width:20px;min-height:20px;accent-color:#084523"></td>').join('') + '</tr>').join('') + '</tbody></table>';
    $('#ulist').querySelectorAll('input[type=checkbox]').forEach((c) => c.onchange = async () => {
      try { await fs.setDoc(fs.doc(db, 'users', c.dataset.u), { purchases: { [c.dataset.s]: c.checked } }, { merge: true }); toast(c.checked ? 'اتفعّلت' : 'اتقفلت'); const u = users.find((x) => x.uid === c.dataset.u); u.purchases = { ...(u.purchases || {}), [c.dataset.s]: c.checked }; }
      catch (e) { c.checked = !c.checked; fail(e); }
    });
  };
  main.innerHTML = '<h1>المشتركين (' + users.length + ')</h1><div class="row"><input id="uq" class="grow" placeholder="ابحث بالاسم أو الموبايل أو الإيميل" aria-label="بحث"><button class="btn line" id="csv">تنزيل Excel (CSV)</button></div>' +
    '<p class="mut">علّم على الخدمة عشان تفعّلها لأي مشترك يدوي، أو شيل العلامة عشان تقفلها.</p><div class="scroll" id="ulist"></div>';
  draw('');
  $('#uq').oninput = (e) => draw(e.target.value.trim());
  $('#csv').onclick = () => {
    const head = ['الاسم', 'الموبايل', 'الإيميل', 'الوظيفة', 'المحافظة', 'الشركة', ...svcs.map((s) => s.title)];
    const rows = users.map((u) => [u.name, u.phone, u.email, u.job, u.gov, u.company, ...svcs.map((s) => (u.purchases && u.purchases[s.id] ? 'مفعّلة' : ''))]);
    const csv = '﻿' + [head, ...rows].map((r) => r.map((x) => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'Capital-HSE-subscribers.csv'; a.click();
  };
};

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
  main.querySelectorAll('[data-rev]').forEach((b) => b.onclick = async () => {
    try { await fs.updateDoc(fs.doc(db, 'certs', b.dataset.rev), { revoked: b.dataset.v === '1' }); toast('اتحفظ'); show('certs'); } catch (e) { fail(e); }
  });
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
    '<h2>الأسئلة (' + list.length + ')</h2>' + list.map((q) => '<div class="card"><div class="row"><b class="grow">' + esc(q.date) + (q.date === today() ? ' <span class="badge">النهارده</span>' : '') + '</b><button class="btn red" data-del="' + q.date + '">حذف</button></div><div>' + esc(q.q) + '</div><div class="mut">الإجابة: ' + esc((q.options || [])[q.correct]) + '</div></div>').join('');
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
};

// ---------- الإشعارات ----------
V.notifs = async () => {
  const qs = await fs.getDocs(fs.query(fs.collection(db, 'notifications'), fs.orderBy('createdAt', 'desc'), fs.limit(50)));
  main.innerHTML = '<h1>الإشعارات</h1><div class="card"><label>إشعار جديد لكل المستخدمين<textarea id="n_t" placeholder="مثال: دفعة جديدة من كورس Risk Assessment يوم ..."></textarea></label><button class="btn gold" id="n_send">إرسال</button>' +
    '<span class="mut">الإشعار بيظهر في جرس التطبيق عند الكل أول ما يفتحوا التطبيق.</span></div>' +
    qs.docs.map((d) => '<div class="card"><div class="row"><span class="grow">' + esc(d.data().t) + '</span><button class="btn red" data-del="' + d.id + '">حذف</button></div><span class="mut">' + (d.data().createdAt ? new Date(d.data().createdAt.seconds * 1000).toLocaleString('ar-EG') : '') + '</span></div>').join('');
  $('#n_send').onclick = async () => { const t = $('#n_t').value.trim(); if (!t) return; try { await fs.addDoc(fs.collection(db, 'notifications'), { t, createdAt: fs.serverTimestamp() }); toast('اتبعت'); show('notifs'); } catch (e) { fail(e); } };
  main.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { try { await fs.deleteDoc(fs.doc(db, 'notifications', b.dataset.del)); show('notifs'); } catch (e) { fail(e); } });
};

// ---------- محرر القوائم ----------
// fields: [{k, l, type?: 'text'|'lines'|'check', dir?}]
function listEditor(id, items, fields, addLabel) {
  const rows = (items || []).map((it, i) => '<div class="item" data-i="' + i + '"><div class="grid">' + fields.map((f) => fieldHtml(f, it[f.k])).join('') + '</div><div class="row"><button class="btn line" data-up type="button">↑</button><button class="btn red" data-rm type="button">حذف</button></div></div>').join('');
  return '<div id="' + id + '" style="display:flex;flex-direction:column;gap:10px">' + rows + '</div><button class="btn line" type="button" data-add="' + id + '">+ ' + addLabel + '</button>';
}
function fieldHtml(f, v) {
  if (f.type === 'check') return '<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-k="' + f.k + '" ' + (v !== false ? 'checked' : '') + ' style="width:20px;min-height:20px;accent-color:#084523">' + f.l + '</label>';
  if (f.type === 'lines') return '<label style="grid-column:1/-1">' + f.l + '<textarea data-k="' + f.k + '" data-lines="1">' + esc((v || []).join('\n')) + '</textarea></label>';
  if (f.type === 'area') return '<label style="grid-column:1/-1">' + f.l + '<textarea data-k="' + f.k + '">' + esc(v || '') + '</textarea></label>';
  return '<label>' + f.l + '<input data-k="' + f.k + '" value="' + esc(v ?? '') + '"' + (f.dir ? ' dir="' + f.dir + '"' : '') + (f.ro ? ' readonly style="background:#F4EFE4"' : '') + '></label>';
}
function readList(id) {
  return [...document.querySelectorAll('#' + id + ' > .item')].map((el) => {
    const o = {};
    el.querySelectorAll('[data-k]').forEach((inp) => {
      if (inp.type === 'checkbox') o[inp.dataset.k] = inp.checked;
      else if (inp.dataset.lines) o[inp.dataset.k] = inp.value.split('\n').map((s) => s.trim()).filter(Boolean);
      else o[inp.dataset.k] = inp.value.trim();
    });
    return o;
  });
}
function wireList(id, fields) {
  const box = document.getElementById(id);
  const add = document.querySelector('[data-add="' + id + '"]');
  const wireItem = (el) => {
    el.querySelector('[data-rm]').onclick = () => el.remove();
    el.querySelector('[data-up]').onclick = () => { if (el.previousElementSibling) box.insertBefore(el, el.previousElementSibling); };
  };
  box.querySelectorAll('.item').forEach(wireItem);
  add.onclick = () => {
    const d = document.createElement('div'); d.className = 'item';
    d.innerHTML = '<div class="grid">' + fields.filter((f) => !f.ro).map((f) => fieldHtml(f, f.type === 'check' ? true : '')).join('') + '</div><div class="row"><button class="btn line" data-up type="button">↑</button><button class="btn red" data-rm type="button">حذف</button></div>';
    box.appendChild(d); wireItem(d);
  };
}

// ---------- الخدمات والأسعار والدفع ----------
const SVC_FIELDS = [{ k: 'id', l: 'الكود (ماتغيّروش)', dir: 'ltr', ro: true }, { k: 'title', l: 'اسم الخدمة' }, { k: 'price', l: 'السعر بالجنيه' }, { k: 'enabled', l: 'ظاهرة في التطبيق', type: 'check' }, { k: 'desc', l: 'الوصف', type: 'area' }];
V.services = async () => {
  const P = C.payment || {};
  main.innerHTML = '<h1>الخدمات والأسعار والدفع</h1>' +
    '<div class="card"><h2>بيانات التحويل</h2><div class="grid"><label>عنوان إنستاباي<input id="p_ip" dir="ltr" value="' + esc(P.instapay) + '" placeholder="name@instapay"></label><label>رقم فودافون كاش<input id="p_vf" dir="ltr" value="' + esc(P.vodafone) + '" placeholder="01xxxxxxxxx"></label></div>' +
    '<label>ملحوظة تحت زرار الدفع<input id="p_note" value="' + esc(P.note) + '"></label></div>' +
    '<div class="card"><h2>الخدمات المدفوعة</h2><span class="mut">السعر الفاضي بيظهر "السعر بيتحدد قريباً" ومش بيسمح بالدفع.</span>' + listEditor('svc', C.services, SVC_FIELDS, 'خدمة جديدة') + '</div>' +
    '<button class="btn green" id="save" style="height:50px">حفظ</button>';
  wireList('svc', SVC_FIELDS);
  document.querySelector('[data-add="svc"]').style.display = 'none';
  $('#save').onclick = async () => {
    C.payment = { instapay: $('#p_ip').value.trim(), vodafone: $('#p_vf').value.trim(), note: $('#p_note').value.trim() };
    C.services = readList('svc');
    try { await saveContent(['payment', 'services']); } catch (e) { fail(e); }
  };
};

// ---------- المكتبة والمحتوى المدفوع ----------
V.library = async () => {
  const get = async (id) => { const d = await fs.getDoc(fs.doc(db, 'paid', id)); return d.exists() ? d.data() : { items: [], note: '' }; };
  const lib = await get('library');
  const titles = C.files || [];
  const libItems = lib.items && lib.items.length ? lib.items : titles.map((f) => ({ t: f.t, c: f.c, url: '' }));
  const others = (C.services || []).filter((s) => s.id !== 'library');
  const paid = {}; for (const s of others) paid[s.id] = await get(s.id);
  const LIB = [{ k: 't', l: 'اسم الملف' }, { k: 'c', l: 'التصنيف' }, { k: 'url', l: 'لينك الملف (جوجل درايف)', dir: 'ltr' }];
  const ITEM = [{ k: 't', l: 'العنوان' }, { k: 'url', l: 'اللينك', dir: 'ltr' }];
  main.innerHTML = '<h1>المكتبة والمحتوى المدفوع</h1>' +
    '<div class="card"><h2>ملفات المكتبة</h2><span class="mut">اسم الملف بيظهر للكل، واللينك بيظهر للمشتركين في باقة المكتبة بس. ارفع الملف على جوجل درايف وخليه "أي حد معاه اللينك" وحط اللينك هنا.</span>' + listEditor('lib', libItems, LIB, 'ملف جديد') + '</div>' +
    others.map((s) => '<div class="card"><h2>' + esc(s.title) + '</h2><span class="mut">ده اللي بيظهر للمتدرب بعد ما الخدمة تتفعّل له.</span><label>رسالة للمشترك<textarea id="note_' + s.id + '">' + esc(paid[s.id].note || '') + '</textarea></label>' + listEditor('items_' + s.id, paid[s.id].items, ITEM, 'لينك جديد') + '</div>').join('') +
    '<button class="btn green" id="save" style="height:50px">حفظ</button>';
  wireList('lib', LIB); others.forEach((s) => wireList('items_' + s.id, ITEM));
  $('#save').onclick = async () => {
    try {
      const items = readList('lib').filter((x) => x.t);
      C.files = items.map((x) => ({ t: x.t, c: x.c }));
      const b = fs.writeBatch(db);
      b.set(fs.doc(db, 'paid', 'library'), { items });
      others.forEach((s) => b.set(fs.doc(db, 'paid', s.id), { note: $('#note_' + s.id).value.trim(), items: readList('items_' + s.id).filter((x) => x.t && x.url) }));
      b.set(fs.doc(db, 'content', 'main'), { files: C.files }, { merge: true });
      await b.commit(); toast('اتحفظ، وظهر للناس');
    } catch (e) { fail(e); }
  };
};

// ---------- الكورسات والمدربين ----------
V.courses = async () => {
  const CF = [{ k: 'id', l: 'كود قصير بالإنجليزي', dir: 'ltr' }, { k: 'en', l: 'الاسم بالإنجليزي', dir: 'ltr' }, { k: 'ar', l: 'الاسم بالعربي' }, { k: 'badge', l: 'الاعتماد (NASP / CAPITAL)', dir: 'ltr' }, { k: 'trainer', l: 'المدرب' }, { k: 'duration', l: 'المدة' }, { k: 'nextBatch', l: 'الدفعة الجاية' }, { k: 'topics', l: 'هتتعلم إيه (كل نقطة في سطر)', type: 'lines' }];
  const TF = [{ k: 'name', l: 'الاسم' }, { k: 'bio', l: 'نبذة' }];
  const SF = [{ k: 'n', l: 'الرقم' }, { k: 'l', l: 'الوصف' }];
  main.innerHTML = '<h1>الكورسات والمدربين</h1><div class="card"><h2>الكورسات</h2>' + listEditor('crs', C.courses, CF, 'كورس جديد') + '</div>' +
    '<div class="card"><h2>المدربين</h2>' + listEditor('trn', C.trainers, TF, 'مدرب جديد') + '</div>' +
    '<div class="card"><h2>أرقام الصفحة الرئيسية</h2>' + listEditor('sts', C.stats, SF, 'رقم جديد') + '</div>' +
    '<button class="btn green" id="save" style="height:50px">حفظ</button>';
  wireList('crs', CF); wireList('trn', TF); wireList('sts', SF);
  $('#save').onclick = async () => {
    const crs = readList('crs').filter((c) => c.en);
    crs.forEach((c, i) => { if (!c.id) c.id = 'c' + (i + 1) + '_' + Date.now().toString(36); });
    C.courses = crs; C.trainers = readList('trn').filter((t) => t.name); C.stats = readList('sts').filter((s) => s.n);
    try { await saveContent(['courses', 'trainers', 'stats']); } catch (e) { fail(e); }
  };
};

// ---------- بيانات التواصل ----------
V.contact = async () => {
  main.innerHTML = '<h1>بيانات التواصل</h1><div class="card"><div class="grid">' +
    '<label>رقم الواتساب (بالصيغة الدولية من غير +)<input id="k_wa" dir="ltr" value="' + esc(C.whatsapp) + '" placeholder="201276061403"></label>' +
    '<label>رقم الاتصال<input id="k_ph" dir="ltr" value="' + esc(C.phone) + '"></label>' +
    '<label>الإيميل<input id="k_em" dir="ltr" value="' + esc(C.email) + '"></label></div>' +
    '<label>الشركاء (كل شريك في سطر)<textarea id="k_pt">' + esc((C.partners || []).join('\n')) + '</textarea></label></div>' +
    '<button class="btn green" id="save" style="height:50px">حفظ</button>';
  $('#save').onclick = async () => {
    C.whatsapp = $('#k_wa').value.replace(/\D/g, ''); C.phone = $('#k_ph').value.trim(); C.email = $('#k_em').value.trim();
    C.partners = $('#k_pt').value.split('\n').map((s) => s.trim()).filter(Boolean);
    try { await saveContent(['whatsapp', 'phone', 'email', 'partners']); } catch (e) { fail(e); }
  };
};
