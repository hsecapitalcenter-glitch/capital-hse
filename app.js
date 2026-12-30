(function () {
  'use strict';
  var D = window.APP_DATA;
  // آخر بيانات اتشافت: الصفحة تفتح بيها على طول بدل ما تنط لما البيانات توصل.
  try { var CC0 = JSON.parse(localStorage.getItem('cc_content') || 'null'); if (CC0) Object.keys(CC0).forEach(function (k) { if (CC0[k] !== undefined && CC0[k] !== null && CC0[k] !== '') D[k] = CC0[k]; }); } catch (e) {}
  var screen = document.getElementById('screen');
  var tabsEl = document.getElementById('tabs');
  var state = {
    vcat: 'all', libTab: 'files', wm: 'mbl', mbl: 20, sf: 5, wh: 'v', din: '0.5', dmm: '', ccw: 13000, cu: 'lb', cdf: '3.5', se: 500, sl: 500, sx: 1, sld: 3, sarms: 2, swires: 2, articles: null, artCats: [], artCat: 'all', mode: 'حضوري', l: 3, s: 4, w: 5, legs: 2, a: 60, swl: 5, lsf: '5', gate: false, gateNext: '', artSeen: {}, rStars: 0,
    user: null, profile: null, score: null, rank: null, certs: null, payments: null,
    notifs: [], daily: undefined, answered: null, board: null, receipt: '', method: 'إنستاباي', busy: false,
    cart: [], enStep: 1, cfilter: 'all', cfiles: {}, crecs: {}, batches: {}, selBatch: null, selPlan: 'full', yt: {}, certCount: (function () { try { var v = localStorage.getItem('cc_certcount'); return v === null ? null : Number(v); } catch (e) { return null; } })()
  };

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { return ''; } }
  function openExt(url) { if (window.Android && Android.openExternal) Android.openExternal(url); else window.open(url, '_blank'); }
  function wa(text) { openExt('https://wa.me/' + D.whatsapp + (text ? '?text=' + encodeURIComponent(text) : '')); }
  function openPlatform() { if (window.Android && Android.openPlatform) Android.openPlatform(D.platformUrl); else window.open(D.platformUrl, '_blank'); }
  function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  function today() { return new Date().toLocaleDateString('en-CA'); }
  function yesterday() { var d = new Date(); d.setDate(d.getDate() - 1); return d.toLocaleDateString('en-CA'); }
  function fb() { return window.FB && window.FB.db ? window.FB : null; }
  function num(p) { return Number(p) || 0; }
  function money(n) { return num(n).toLocaleString('en-US') + ' ج.م'; }
  function owns(key) { return !!(state.profile && state.profile.purchases && state.profile.purchases[key]); }
  function ownsItem(svc, id) { return owns(svc + ':' + id) || owns(svc + ':*'); }
  function cat(svc) { return (D.catalog || {})[svc]; }
  function visibleItems(svc) { var c = cat(svc); return c ? (c.items || []).filter(function (x) { return x.visible !== false; }) : []; }
  function inCart(svc, id) { return state.cart.some(function (c) { return c.svc === svc && c.id === id; }); }
  function saveCart() { store('cc_cart', JSON.stringify(state.cart)); }
  function pendingKey(svc, id) {
    return (state.payments || []).some(function (p) { return p.status === 'pending' && (p.items || []).some(function (x) { return x.svc === svc && (x.id === id || x.id === '*'); }); });
  }
  function chip(text, kind) {
    var c = { free: ['#E3F2E7', '#0E6B3A'], price: ['#FFF1C7', '#7A5600'], own: ['#E7EFE9', '#084523'], cart: ['#084523', '#F2B21B'], wait: ['#FFF7E0', '#7A5600'], off: ['#EEE8DC', '#5A645D'] }[kind];
    return '<span class="tag" style="background:' + c[0] + ';color:' + c[1] + '">' + esc(text) + '</span>';
  }
  function itemChip(svc, it) {
    if (ownsItem(svc, it.id)) return chip('✓ عندك', 'own');
    if (!num(it.price)) return chip('مجاني', 'free');
    if (pendingKey(svc, it.id)) return chip('قيد المراجعة', 'wait');
    if (inCart(svc, it.id) || inCart(svc, '*')) return chip('✓ في السلة', 'cart');
    return chip(money(it.price), 'price');
  }
  function kfmt(n) { n = num(n); return n >= 1000 ? (Math.round(n / 100) / 10) + 'K' : String(n); }
  function enrollKeys() { var c = (state.profile && state.profile.courses) || {}; return Object.keys(c).filter(function (k) { return c[k]; }); }
  function courseById(id) { return (D.courses || []).filter(function (c) { return c.id === id; })[0]; }
  function batchOf(c, bid) { return (c && c.batches || []).filter(function (b) { return b.id === bid; })[0]; }
  function seatsLeft(c, b) {
    if (!b.limit) return Infinity;
    var t = (state.batches[c.id + '__' + b.id] || {}).taken || 0;
    return Math.max(0, num(b.seats) - t);
  }
  function fmtDate(ts) { if (!ts) return ''; var d = ts.toDate ? ts.toDate() : new Date(ts.seconds ? ts.seconds * 1000 : ts); return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); }
  // فتح ملف: الملفات المرفوعة جوه البرنامج بتنزل على طول، ولينكات درايف بتتحول لتنزيل مباشر
  function driveDirect(u) {
    var m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{10,})/.exec(u || '');
    return m ? 'https://drive.google.com/uc?export=download&id=' + m[1] : u;
  }
  function openFile(url) {
    if (!url) { toast('الملف ده هيتضاف قريباً'); return; }
    if (url.indexOf('app:') !== 0) { openExt(driveDirect(url)); return; }
    var F = fb(), fid = url.slice(4);
    if (!F) { toast('محتاج إنترنت'); return; }
    toast('بينزل…');
    F.fs.getDoc(F.fs.doc(F.db, 'files', fid)).then(function (m) {
      if (!m.exists()) throw new Error('missing');
      var meta = m.data();
      return F.fs.getDocs(F.fs.collection(F.db, 'files', fid, 'chunks')).then(function (qs) {
        var parts = qs.docs.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }).map(function (d) { return d.data().d.toUint8Array(); });
        var blob = new Blob(parts, { type: meta.type || 'application/octet-stream' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = meta.name || 'file';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      });
    }).catch(function (e) { console.warn(e); toast('مش قادر أنزّل الملف دلوقتي'); });
  }
  function fail(e) { console.error(e); toast('حصلت مشكلة، جرّب تاني'); }

  var I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/>',
    check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    calc: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    back: '<path d="M9 6l6 6-6 6"/>',
    dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v3M5.5 12h3"/><circle cx="15.5" cy="11" r="1"/><circle cx="17.5" cy="13.5" r="1"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    star: '<path d="M12 2l3 6 6 1-4.5 4.5L18 20l-6-3-6 3 1.5-6.5L3 9l6-1z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
    q: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>'
  };
  function ic(name, color, size) {
    return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[name] + '</svg>';
  }
  function header(title, extra) {
    return '<div class="row" style="gap:10px"><button class="back" data-act="back" aria-label="رجوع">' + ic('back', '#084523', 20) + '</button><h1 class="grow" style="font-size:20px">' + esc(title) + '</h1>' + (extra || '') + '</div>';
  }
  function needLogin(msg) {
    return '<div class="card" style="display:flex;flex-direction:column;gap:10px;align-items:center;text-align:center;padding:22px 16px">' + ic('lock', '#084523', 34) +
      '<b style="font-size:16px">' + esc(msg || 'محتاج تسجّل دخول الأول') + '</b><button class="btn green" data-act="go" data-v="#/login">تسجيل الدخول بجوجل</button></div>';
  }
  function spinner() { return '<p class="mut" style="text-align:center;padding:20px">بيحمّل…</p>'; }
  // مربع الدفع: إنستا باي (زرار يفتح التطبيق + رقم التليفون) ومحفظة إلكترونية (الرقم + نسخ).
  function payBox(title) {
    var P = D.payment || {}, link = String(P.instapayLink || '').trim(), ipPhone = String(P.instapay || '').trim(), wallet = String(P.vodafone || '').trim();
    if (!/^https?:\/\//i.test(link)) link = '';
    if (!link && !ipPhone && !wallet) return '<div class="card"><p class="mut">بيانات التحويل لسه ما اتضافتش. اسأل على واتساب.</p></div>';
    var row = function (label, val, method) {
      return '<div class="row" style="gap:8px"><span class="grow" style="font-size:13px">' + label + '<bdi dir="ltr" style="font-weight:700;font-size:15px">' + esc(val) + '</bdi></span>' +
        '<button class="pick" style="height:38px;padding:0 16px;font-size:12px" data-act="copym" data-v="' + esc(val) + '" data-m="' + method + '">نسخ</button></div>';
    };
    var qr = '';
    try {
      if (link && window.matchMedia && window.matchMedia('(pointer: fine)').matches && window.qrcode) {
        var q = window.qrcode(0, 'M'); q.addData(link); q.make();
        qr = '<div style="text-align:center"><div style="display:inline-block;background:#fff;padding:8px;border-radius:12px">' + q.createSvgTag(4, 0) + '</div><div class="mut" style="font-size:12px">فاتح من اللاب؟ صوّر الكود بموبايلك</div></div>';
      }
    } catch (e) {}
    var box = 'background:#F4EFE4;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:10px';
    var ip = (link || ipPhone) ? '<div style="' + box + '"><b style="font-size:14px">إنستا باي</b>' +
      (link ? '<a class="btn green" data-act="ipgo" href="' + esc(link) + '" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;text-decoration:none">ادفع بإنستا باي ←</a>' : '') +
      (ipPhone ? row('رقم التليفون: ', ipPhone, 'إنستاباي') : '') + qr + '</div>' : '';
    var wl = wallet ? '<div style="' + box + '"><b style="font-size:14px">محفظة إلكترونية</b>' + row('', wallet, 'محفظة إلكترونية') + '</div>' : '';
    return '<div class="card" style="display:flex;flex-direction:column;gap:10px"><b style="font-size:14px;color:#084523">' + title + '</b>' + ip + wl + '</div>';
  }
  // كارت تفعيل الإشعارات على الموبايل/اللاب.
  function pushCard(force) {
    var sup = ('Notification' in window) && ('serviceWorker' in navigator) && ('PushManager' in window);
    if (!sup) return force ? '<div class="card mut" style="font-size:13px;line-height:1.8">الإشعارات مش مدعومة هنا. على الآيفون: ضيف الموقع للشاشة الرئيسية الأول (زرار المشاركة ← Add to Home Screen) وافتحه من الأيقونة.</div>' : '';
    if (Notification.permission === 'granted' && store('cc_push')) return force ? '<div class="card row" style="gap:10px;background:#E9F3EC">' + ic('bell', '#0E6B3A', 22) + '<span class="grow" style="font-size:13px;color:#0E6B3A;font-weight:700">الإشعارات شغالة على الجهاز ده ✓</span></div>' : '';
    if (Notification.permission === 'denied') return force ? '<div class="card mut" style="font-size:13px;line-height:1.8">الإشعارات مقفولة من إعدادات المتصفح. افتحها من إعدادات الموقع عشان يوصلك كل جديد.</div>' : '';
    if (!force && store('cc_push_later') && Date.now() - Number(store('cc_push_later')) < 7 * 864e5) return '';
    return '<div class="card row" style="gap:10px;background:#E9F3EC;border:1.5px solid #0E6B3A">' + ic('bell', '#084523', 26) +
      '<div class="grow"><b style="font-size:14px;color:#084523">فعّل الإشعارات</b><div class="mut" style="font-size:12px">يوصلك كل جديد على موبايلك زي واتساب</div></div>' +
      '<button class="pick" style="height:38px;padding:0 12px;font-size:12px;background:#084523;color:#fff" data-act="pushon">تفعيل</button>' +
      (force ? '' : '<button class="pick" style="height:38px;padding:0 10px;font-size:12px" data-act="pushlater">بعدين</button>') + '</div>';
  }
  function unread() {
    var seen = Number(store('cc_notif_seen') || 0);
    return state.notifs.filter(function (n) { return n.ts > seen; }).length;
  }

  // ---------- data loading ----------
  function loadContent() {
    var F = fb(); if (!F) return;
    if (!state.user) state.guestLoaded = true;
    F.fs.getDoc(F.fs.doc(F.db, 'content', 'main')).then(function (d) {
      if (d.exists()) { var c = d.data(); var js = ''; try { js = JSON.stringify(c); } catch (e) {} var same = false; try { same = js && localStorage.getItem('cc_content') === js; if (js) localStorage.setItem('cc_content', js); } catch (e) {} Object.keys(c).forEach(function (k) { if (c[k] !== undefined && c[k] !== null && c[k] !== '') D[k] = c[k]; }); if (!same) rerender(); }
    }).catch(function (e) { console.warn('content', e); });
    F.fs.getCountFromServer(F.fs.collection(F.db, 'certs')).then(function (c) { var n = c.data().count; if (n !== state.certCount) { state.certCount = n; try { localStorage.setItem('cc_certcount', String(n)); } catch (e) {} rerender(); } }).catch(function () {});
    loadBatches();
    F.fs.getDocs(F.fs.query(F.fs.collection(F.db, 'notifications'), F.fs.orderBy('createdAt', 'desc'), F.fs.limit(20))).then(function (qs) {
      state.notifs = qs.docs.map(function (d) { var x = d.data(); return { t: x.t, ts: x.createdAt && x.createdAt.toMillis ? x.createdAt.toMillis() : 0 }; });
      rerender();
    }).catch(function (e) { console.warn('notifs', e); });
  }

  function loadUser(u) {
    trackVisit(u);
    state.authKnown = true; try { if (u) localStorage.setItem('cc_acct', (u.displayName || 'م').charAt(0)); else localStorage.removeItem('cc_acct'); } catch (e) {}
    state.user = u; state.rateOpen = false; state.rateChecked = false; state.profile = null; state.score = null; state.rank = null; state.certs = null; state.payments = null; state.cfiles = {}; state.crecs = {}; state.answered = null; state.daily = undefined; state.board = undefined;
    if (u) { state.gate = false; if (state.guestLoaded) { state.guestLoaded = false; loadContent(); } }
    var F = fb();
    if (!u || !F) { rerender(); return; }
    try { if (F.enablePush && ('Notification' in window) && Notification.permission === 'granted') F.enablePush(u.uid, false); } catch (e) {}
    F.fs.getDoc(F.fs.doc(F.db, 'users', u.uid)).then(function (d) {
      state.profile = d.exists() ? d.data() : { name: u.displayName || '', email: u.email, _new: true };
      try { localStorage.setItem('cc_acct', (state.profile.name || u.displayName || 'م').charAt(0)); } catch (e) {}
      if (!state.profile.phone && cur() !== 'setup') location.hash = '#/setup';
      else if (state.gateNext) { var nx = state.gateNext; state.gateNext = ''; location.hash = nx; }
      maybeRate();
      rerender();
    }).catch(fail);
    F.fs.getDoc(F.fs.doc(F.db, 'scores', u.uid)).then(function (d) { state.score = d.exists() ? d.data() : { points: 0, streak: 0 }; loadRank(); rerender(); }).catch(function () {});
    F.fs.getDocs(F.fs.query(F.fs.collection(F.db, 'payments'), F.fs.where('uid', '==', u.uid))).then(function (qs) {
      state.payments = qs.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); rerender();
    }).catch(function (e) { console.warn('payments', e); state.payments = []; });
    F.fs.getDocs(F.fs.query(F.fs.collection(F.db, 'certs'), F.fs.where('uid', '==', u.uid))).then(function (qs) {
      state.certs = qs.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); rerender();
    }).catch(function (e) { console.warn('certs', e); state.certs = []; });
  }
  function loadRank() {
    var F = fb(); if (!F || !state.user || !state.score) return;
    F.fs.getCountFromServer(F.fs.query(F.fs.collection(F.db, 'scores'), F.fs.where('points', '>', state.score.points || 0))).then(function (c) {
      state.rank = c.data().count + 1; rerender();
    }).catch(function () {});
  }
  function loadPaidItem(svc, id, cb) {
    var F = fb(); if (!F) return;
    F.fs.getDoc(F.fs.doc(F.db, 'paid', svc, 'items', id)).then(function (d) { cb(d.exists() ? d.data() : null); })
      .catch(function (e) { console.warn(e); toast('مش متاح دلوقتي'); });
  }
  function loadCourseDocs(key) {
    var F = fb(); if (!F || state.cfiles[key] !== undefined) return;
    state.cfiles[key] = null; state.crecs[key] = null;
    F.fs.getDoc(F.fs.doc(F.db, 'coursefiles', key)).then(function (d) { state.cfiles[key] = d.exists() ? d.data() : {}; rerender(); })
      .catch(function () { state.cfiles[key] = { denied: true }; rerender(); });
    F.fs.getDoc(F.fs.doc(F.db, 'courserecs', key)).then(function (d) { state.crecs[key] = d.exists() ? d.data() : {}; rerender(); })
      .catch(function () { state.crecs[key] = { denied: true }; rerender(); });
  }
  function loadBatches() {
    var F = fb(); if (!F) return;
    F.fs.getDocs(F.fs.collection(F.db, 'batches')).then(function (qs) {
      qs.docs.forEach(function (d) { state.batches[d.id] = d.data(); }); rerender();
    }).catch(function () {});
  }
  function loadDaily() {
    var F = fb(); if (!F || state.daily !== undefined) return;
    state.daily = null;
    F.fs.getDoc(F.fs.doc(F.db, 'daily', today())).then(function (d) { state.daily = d.exists() ? d.data() : false; rerender(); }).catch(function () { state.daily = false; rerender(); });
    if (!state.user) { state.board = false; return; }
    F.fs.getDocs(F.fs.query(F.fs.collection(F.db, 'scores'), F.fs.orderBy('points', 'desc'), F.fs.limit(10))).then(function (qs) {
      state.board = qs.docs.map(function (d) { var x = d.data(); x.uid = d.id; return x; }); rerender();
    }).catch(function () { state.board = []; });
    {
      F.fs.getDoc(F.fs.doc(F.db, 'answers', state.user.uid + '_' + today())).then(function (d) { state.answered = d.exists() ? d.data() : false; rerender(); }).catch(function () { state.answered = false; });
    }
  }

  // YouTube: آخر فيديوهات القناة أوتوماتيك (ولو فشل يفضل الليستة الثابتة)
  function catOf(t) {
    var s = t.toLowerCase();
    if (/interview|مقابل/.test(s)) return 'interview';
    if (/permit|تصريح|تصاريح/.test(s)) return 'permit';
    if (/weld|gas|cylinder|لحام|غاز|أسطوان|اسطوان|صمام|لهب/.test(s)) return 'gas';
    if (/lift|رفع|ونش|crane|sling/.test(s)) return 'lifting';
    if (/coshh|sds|hmis|chemical|كيم/.test(s)) return 'chem';
    if (/confined|مغلق/.test(s)) return 'confined';
    if (/drill|emergency|طوارئ|fire|حريق/.test(s)) return 'emergency';
    if (/scaffold|سقال/.test(s)) return 'scaffold';
    if (/harness|grinder|حزام|صاروخ/.test(s)) return 'equip';
    if (/risk|مخاطر|jsa|accident|حوادث/.test(s)) return 'risk';
    return 'basics';
  }
  function loadVideos() {
    var cached = store('cc_yt');
    var ysc = store('cc_ytstats'); try { ysc = ysc && JSON.parse(ysc); } catch (e) { ysc = null; }
    if (cached && ysc && Date.now() - ysc.at < 3 * 3600 * 1000) state.yt = ysc;
    if (cached && state.yt.at) { try { var c = JSON.parse(cached); if (Date.now() - c.at < 3 * 3600 * 1000 && c.list.length) { D.videos = c.list; loadChannels((window.FB && window.FB.apiKey) || D.ytKey); return; } } catch (e) {} }
    if (!window.fetch) return;
    var key = (window.FB && window.FB.apiKey) || D.ytKey;
    var ch = D.youtube.split('/channel/')[1];
    if (!key || !ch) return;
    var ys = store('cc_ytstats'); try { ys = ys && JSON.parse(ys); } catch (e) { ys = null; }
    if (ys && Date.now() - ys.at < 3 * 3600 * 1000) state.yt = ys;
    else fetch('https://www.googleapis.com/youtube/v3/channels?part=statistics&id=' + ch + '&key=' + key)
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (j) { var st = j.items && j.items[0] && j.items[0].statistics; if (st) { state.yt = { subs: st.subscriberCount, videos: st.videoCount, at: Date.now() }; store('cc_ytstats', JSON.stringify(state.yt)); if (cur() === 'home') rerender(); } })
      .catch(function () {});
    fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=UU' + ch.slice(2) + '&key=' + key)
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (j) {
        var old = {}; D.videos.forEach(function (v) { old[v.id] = v; });
        var list = (j.items || []).map(function (it) {
          var sn = it.snippet || {}, id = sn.resourceId && sn.resourceId.videoId;
          if (!id || /private video|deleted video/i.test(sn.title || '')) return null;
          return { id: id, t: sn.title, d: old[id] ? old[id].d : '', cat: old[id] ? old[id].cat : catOf(sn.title || ''), at: sn.publishedAt };
        }).filter(Boolean);
        if (list.length) { D.videos = list; store('cc_yt', JSON.stringify({ at: Date.now(), list: list })); if (cur() === 'videos' || cur() === 'home') rerender(); }
      }).catch(function (e) { console.warn('youtube', e); });
    loadChannels(key);
  }
  // القنوات التانية في شاشة الفيديوهات (خمسينة هي D.videos)
  var YTCH = [
    { k: 'k5', n: 'خمسينة HSE' },
    { k: 'tk', n: 'تركاية سيفتي', id: 'UC2n8wV8u7M01MWodG4xB4Uw' },
    { k: 'bs', n: 'HSE With Bassem', id: 'UC1JMnOD8-IRUWyEBdE2KoFA' }
  ];
  state.ytc = {}; state.ytlogo = {};
  function chUrl(c) { return c.k === 'k5' ? D.youtube : 'https://www.youtube.com/channel/' + c.id; }
  function chList(c) { return c.k === 'k5' ? (D.videos || []) : (state.ytc[c.k] || []); }
  function loadChannels(key) {
    var k5 = (D.youtube || '').split('/channel/')[1];
    var ids = YTCH.map(function (c) { return c.k === 'k5' ? k5 : c.id; }).filter(Boolean);
    try { var lg = JSON.parse(store('cc_ytlogo') || 'null'); if (lg && Date.now() - lg.at < 24 * 3600 * 1000) state.ytlogo = lg.m; else lg = null; } catch (e) { lg = null; }
    if (!lg && key && window.fetch) fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&id=' + ids.join(',') + '&key=' + key)
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (j) { var m = {}; (j.items || []).forEach(function (it) { var t = it.snippet && it.snippet.thumbnails; m[it.id] = t && (t.default || t.medium || {}).url || ''; }); state.ytlogo = m; store('cc_ytlogo', JSON.stringify({ at: Date.now(), m: m })); if (cur() === 'videos') rerender(); })
      .catch(function () {});
    YTCH.forEach(function (c) {
      if (!c.id) return;
      try { var cc = JSON.parse(store('cc_yt_' + c.k) || 'null'); if (cc && cc.list) state.ytc[c.k] = cc.list; if (cc && Date.now() - cc.at < 3 * 3600 * 1000 && cc.list.length) return; } catch (e) {}
      if (!key || !window.fetch) return;
      fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=UU' + c.id.slice(2) + '&key=' + key)
        .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
        .then(function (j) {
          var list = (j.items || []).map(function (it) {
            var sn = it.snippet || {}, id = sn.resourceId && sn.resourceId.videoId;
            if (!id || /private video|deleted video/i.test(sn.title || '')) return null;
            return { id: id, t: sn.title, at: sn.publishedAt };
          }).filter(Boolean);
          if (list.length) { state.ytc[c.k] = list; store('cc_yt_' + c.k, JSON.stringify({ at: Date.now(), list: list })); if (cur() === 'videos') rerender(); }
        }).catch(function (e) { console.warn('youtube', c.k, e); });
    });
  }
  function ago(at) {
    var d = Math.floor((Date.now() - Date.parse(at)) / 864e5);
    if (isNaN(d)) return '';
    if (d <= 0) return 'النهارده'; if (d === 1) return 'امبارح'; if (d === 2) return 'من يومين'; if (d < 7) return 'من ' + d + ' أيام';
    if (d < 14) return 'من أسبوع'; if (d < 30) return 'من ' + Math.floor(d / 7) + ' أسابيع'; if (d < 60) return 'من شهر'; if (d < 365) return 'من ' + Math.floor(d / 30) + ' شهور';
    return 'من أكتر من سنة';
  }
  function vidCard(v) {
    var isNew = v.at && Date.now() - Date.parse(v.at) < 7 * 864e5;
    return '<button data-act="yt" data-v="' + esc(v.id) + '" style="border:0;background:none;padding:0;text-align:right;display:flex;flex-direction:column;gap:5px;min-width:0;cursor:pointer;font:inherit;color:inherit">' +
      '<div style="width:100%;aspect-ratio:16/9;border-radius:10px;background:#DDE7E0 url(https://i.ytimg.com/vi/' + esc(v.id) + '/mqdefault.jpg) center/cover no-repeat;position:relative">' + (isNew ? '<span class="badge" style="position:absolute;top:5px;right:5px">جديد</span>' : '') + '</div>' +
      '<span style="font-size:12px;font-weight:700;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(v.t) + '</span></button>';
  }
  function chHead(c) {
    var list = chList(c), id = c.k === 'k5' ? (D.youtube || '').split('/channel/')[1] : c.id, logo = state.ytlogo[id];
    var av = logo ? '<img src="' + esc(logo) + '" alt="" style="width:40px;height:40px;border-radius:20px;flex:none;object-fit:cover;background:#fff;border:1px solid #DDE7E0">' : '<div style="width:40px;height:40px;border-radius:20px;background:#084523;color:#F2B21B;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none">' + esc(c.n.charAt(0)) + '</div>';
    return '<div class="row" style="gap:10px;align-items:center">' + av + '<div class="grow"><b style="font-size:15px">' + esc(c.n) + '</b>' + (list[0] && list[0].at ? '<div class="mut" style="font-size:12px">آخر فيديو ' + ago(list[0].at) + '</div>' : '') + '</div>' +
      '<button class="btn line" style="width:auto;height:36px;padding:0 12px;font-size:12px" data-act="ext" data-v="' + esc(chUrl(c)) + '">افتح القناة</button></div>';
  }

  // ---------- screens ----------
  var S = {};

  S.home = function () {
    var n = unread();
    var guess = ''; if (!state.authKnown) { try { guess = localStorage.getItem('cc_acct') || ''; } catch (e) {} }
    var acct = (state.user || guess)
      ? '<a class="iconbtn" href="#/me" aria-label="حسابي" style="background:#084523;color:#F2B21B;font-weight:800">' + esc(state.user ? (state.profile && state.profile.name || state.user.displayName || 'م').charAt(0) : guess) + '</a>'
      : '<a class="btn line" href="#/login" style="width:auto;height:44px;padding:0 14px;font-size:13px">دخول</a>';
    var fresh = (D.videos || []).filter(function (v) { return v.at && Date.now() - Date.parse(v.at) < 7 * 864e5; }).length;
    var stats = [
      [String((D.courses || []).filter(function (c) { return c.visible !== false; }).length), 'كورسات'],
      [state.yt.videos ? kfmt(state.yt.videos) : String((D.videos || []).length), 'فيديو'],
      [state.yt.subs ? kfmt(state.yt.subs) : '—', 'مشترك يوتيوب'],
      [String(visibleItems('library').length), 'ملف في المكتبة'],
      [state.certCount === null ? '—' : String(state.certCount), 'شهادة صادرة']
    ];
    return '' +
      '<header class="row" style="gap:10px"><img src="logo-full.png" alt="Capital Center HSE" style="height:46px"><div class="grow"></div>' +
      '<a class="iconbtn" href="#/notifs" aria-label="الإشعارات">' + ic('bell', '#084523') + (n ? '<span class="dot"></span>' : '') + '</a>' + acct + '</header>' +
      '<section class="hero"><div class="en">CAPITAL CENTER OF HSE</div><div class="sub">Training &amp; Consulting Company</div>' +
      '<p>مركز تدريب في السلامة والصحة المهنية من 2018: كورسات، وتقييمات، وملفات تعليمية، واستشارات.</p>' +
      '<div class="row" style="gap:8px"><button class="btn gold" data-act="wa">اسأل على واتساب</button><button class="btn ghost" data-act="platform">ابدأ التقييم</button></div></section>' +
      pushCard() + '<a class="card row" href="#/daily" style="background:#FFF7E0;border:1.5px solid #E3B341">' + ic('q', '#7A5600', 30) + '<div class="grow"><b style="font-size:15px;color:#7A5600">سؤال اليوم</b><div class="mut">جاوب واكسب نقط وادخل ترتيب الشهر</div></div></a>' +
      '<div class="grid3" style="gap:8px">' + stats.map(function (s) { return '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'; }).join('') + '</div>' +
      '<h2>وصول سريع</h2><a class="tile" href="#/articles" style="flex-direction:row;align-items:center;gap:12px;margin-bottom:10px">' + ic('file', '#084523', 26) + '<span class="grow"><b style="display:block">المقالات</b><span>مقالات في السلامة والصحة المهنية</span></span></a>' +
      '<a class="tile" href="games.html" style="flex-direction:row;align-items:center;gap:12px;margin-bottom:10px">' + ic('game', '#084523', 26) + '<span class="grow"><b style="display:block">ألعاب السيفتي 🎮</b><span>8 ألعاب: سقالات، رفع، حريق، أماكن محصورة، ارتفاعات، إسعافات، وأكتر</span></span></a><div class="grid2">' +
      '<a class="tile" href="#/courses">' + ic('book', '#084523', 26) + '<b>الكورسات</b><span>اشترك في الدفعة الجاية</span></a>' +
      '<button class="tile" style="border:0;text-align:right" data-act="platform">' + ic('check', '#084523', 26) + '<b>منصة التقييم</b><span>اختبر مستواك واعرف درجتك</span></button>' +
      '<a class="tile" href="#/videos">' + ic('play', '#084523', 26) + '<b>فيديوهات يوتيوب</b></a>' +
      '<a class="tile" href="#/tools">' + ic('calc', '#084523', 26) + '<b>أدوات السلامة</b><span>المخاطر، Tension، WLL والسقالات</span></a>' +
      '<a class="tile" href="#/library">' + ic('file', '#084523', 26) + '<b>المكتبة</b><span>ملفات مجانية ومدفوعة</span></a>' +
      '<a class="tile" href="#/services">' + ic('star', '#084523', 26) + '<b>الخدمات</b><span>اختبارات، شهادات، استشارات</span></a>' +
      '</div>' +
      '<a class="btn line" href="#/about">عن المركز والتواصل</a>';
  };

  function planText(c) {
    var p = (c.inst && c.inst.plan) || [];
    return p.map(function (x, i) { return 'القسط ' + (i + 1) + ': ' + money(x.amount) + (i === 0 ? ' عند الحجز' : ' بعد ' + num(x.days) + ' يوم'); }).join(' · ');
  }
  function enrolledIn(c) { return enrollKeys().filter(function (k) { return k.split('__')[0] === c.id; })[0]; }

  S.courses = function () {
    var list = (D.courses || []).filter(function (c) { return c.visible !== false; });
    return '<h1>الكورسات</h1>' +
      list.map(function (c, i) {
        var mine = enrolledIn(c);
        var open = (c.batches || []).filter(function (b) { return seatsLeft(c, b) > 0; }).length;
        var t = mine ? chip('مشترك', 'own') : (num(c.price) ? chip(money(c.price), 'price') : chip('السعر قريباً', 'off'));
        return '<a class="card row" href="#/course/' + esc(c.id) + '"><div class="num">' + (i + 1) + '</div><div class="grow"><div class="ltr" style="font-weight:700;font-size:15px">' + esc(c.en) + '</div><div class="mut" style="font-size:11px">' + esc(c.ar) + (open ? ' · ' + open + ' دفعة متاحة' : '') + (c.inst && c.inst.on ? ' · متاح بالتقسيط' : '') + '</div></div>' + t + '</a>';
      }).join('') +
      '<p class="mut">NASP: جهة اعتماد أمريكية للسلامة والصحة المهنية.</p>' +
      '<h2>المدربين</h2>' +
      (D.trainers || []).map(function (t) {
        return '<div class="card row"><div class="avatar">' + esc(t.name.charAt(0)) + '</div><div class="grow"><div style="font-weight:700;font-size:14px">' + esc(t.name) + '</div><div class="mut" style="font-size:11px">' + esc(t.bio) + '</div></div></div>';
      }).join('');
  };

  S.course = function (id) {
    var c = courseById(id) || (D.courses || [])[0];
    if (!c) return header('الكورس') + '<p class="mut">الكورس مش موجود.</p>';
    var mine = enrolledIn(c);
    var batches = c.batches || [];
    if (!state.selBatch || !batchOf(c, state.selBatch) || seatsLeft(c, batchOf(c, state.selBatch)) <= 0) {
      var first = batches.filter(function (b) { return seatsLeft(c, b) > 0; })[0];
      state.selBatch = first ? first.id : null;
    }
    var canInst = c.inst && c.inst.on && (c.inst.plan || []).length > 1;
    if (!canInst) state.selPlan = 'full';
    var body = '';
    if (mine) body = '<div class="okbox"><b>إنت مشترك في الكورس ده ✓</b></div><a class="btn green" href="#/mycourse/' + esc(mine) + '">افتح الكورس</a>';
    else if (!num(c.price)) body = '<div class="card mut">السعر لسه بيتحدد. تقدر تسأل على واتساب.</div>';
    else if (!batches.length) body = '<div class="card mut">مفيش دفعات مفتوحة دلوقتي. اسأل على واتساب عن الدفعة الجاية.</div>';
    else {
      body = '<b style="font-size:14px;color:#084523">اختار الدفعة</b>' + batches.map(function (b) {
        var left = seatsLeft(c, b), full = left <= 0, on = state.selBatch === b.id;
        var seat = full ? chip('اكتملت', 'off') : (b.limit ? chip(left + ' أماكن', 'free') : '');
        return '<button class="card row" style="width:100%;text-align:right;border:2px solid ' + (on ? '#084523' : 'transparent') + ';' + (full ? 'opacity:.6' : '') + '" data-act="selbatch" data-v="' + esc(b.id) + '"' + (full ? ' disabled' : '') + '><span class="grow"><b style="display:block;font-size:14px">' + esc(b.label) + '</b><span class="mut">' + esc([b.mode, b.start ? 'تبدأ ' + b.start : ''].filter(Boolean).join(' · ')) + '</span></span>' + seat + '</button>';
      }).join('');
      if (canInst) {
        body += '<b style="font-size:14px;color:#084523">طريقة الدفع</b><div class="seg"><button data-act="selplan" data-v="full" class="' + (state.selPlan !== 'inst' ? 'on' : '') + '">كامل ' + money(c.price) + '</button><button data-act="selplan" data-v="inst" class="' + (state.selPlan === 'inst' ? 'on' : '') + '">تقسيط</button></div>' +
          (state.selPlan === 'inst' ? '<div class="card mut" style="font-size:12px;line-height:1.8">' + esc(planText(c)) + '</div>' : '');
      }
      body += state.selBatch ? (pendingKey('course', c.id + '__' + state.selBatch) ? '<div class="card" style="background:#FFF7E0">' + chip('طلبك قيد المراجعة', 'wait') + '</div>' : '<button class="btn gold" data-act="addcourse" data-v="' + esc(c.id) + '">اشترك في الدفعة</button>') : '<div class="card mut">كل الدفعات اكتملت.</div>';
    }
    return header('تفاصيل الكورس') +
      '<section class="hero"><div class="row" style="justify-content:space-between"><div class="en" style="font-size:22px">' + esc(c.en) + '</div><span class="badge" style="background:#F2B21B;color:#084523">' + esc(c.badge) + '</span></div>' +
      '<div style="font-size:13px;color:#DDE7E0">' + esc(c.ar) + '</div>' +
      (num(c.price) ? '<div style="font-size:24px;font-weight:800;color:#F2B21B">' + money(c.price) + '</div>' : '') + '</section>' +
      '<div class="card"><div style="font-weight:800;font-size:14px;color:#084523;margin-bottom:4px">الاشتراك بيشمل</div><div style="font-size:13px;line-height:1.9">✓ كل محاضرات الدفعة<br>✓ ملفات الكورس<br>✓ تسجيلات المحاضرات<br>✓ الشهادة بـ QR بعد النجاح</div></div>' +
      (c.topics && c.topics.length ? '<div class="card"><div style="font-weight:800;font-size:14px;color:#084523;margin-bottom:4px">هتتعلم إيه</div><ul class="topics">' + c.topics.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '') +
      (c.trainer ? '<div class="card"><div class="mut">المدرب</div><b>' + esc(c.trainer) + '</b></div>' : '') +
      body + '<button class="btn line" data-act="wa">اسأل على واتساب</button>';
  };

  function courseItem(key, mode) {
    var c = courseById(key.split('__')[0]), b = batchOf(c, key.split('__')[1]) || {};
    if (mode === 'inst') {
      var e = state.profile.courses[key], n = num(e.paid) + 1;
      return { svc: 'course', id: key, t: c.en + ' — ' + (b.label || '') + ' — القسط ' + n + ' من ' + e.of, price: num((c.inst.plan[n - 1] || {}).amount), plan: 'inst', inst: n, of: e.of };
    }
    var inst = state.selPlan === 'inst' && c.inst && c.inst.on && (c.inst.plan || []).length > 1;
    return { svc: 'course', id: key, t: c.en + ' — ' + (b.label || '') + (inst ? ' (القسط 1 من ' + c.inst.plan.length + ')' : ''), price: inst ? num(c.inst.plan[0].amount) : num(c.price), plan: inst ? 'inst' : 'full', inst: 1, of: inst ? c.inst.plan.length : 1 };
  }
  function stepper(n) {
    var dot = function (i, label) {
      var done = n > i, on = n === i;
      return '<span style="width:28px;height:28px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-weight:800;' + (done ? 'background:#0E6B3A;color:#fff' : on ? 'background:#084523;color:#F2B21B' : 'background:#fff;border:2px solid #D6CEBB;color:#5A645D') + '">' + (done ? '✓' : i) + '</span><span style="font-weight:700;color:' + (done ? '#0E6B3A' : on ? '#084523' : '#5A645D') + '">' + label + '</span>';
    };
    return '<div class="row" style="gap:8px;font-size:13px">' + dot(1, 'بياناتك') + '<span class="grow" style="height:3px;border-radius:2px;background:' + (n > 1 ? '#084523' : '#D6CEBB') + '"></span>' + dot(2, 'الدفع') + '</div>';
  }

  S.enroll = function (key, mode) {
    if (!state.user) return header('الاشتراك في الكورس') + needLogin('سجّل دخول عشان تشترك');
    var c = courseById((key || '').split('__')[0]), b = c && batchOf(c, key.split('__')[1]);
    if (!c || !b) return header('الاشتراك في الكورس') + '<div class="card mut">الدفعة دي مش موجودة.</div>';
    if (!state.profile || state.payments === null) return header('الاشتراك في الكورس') + spinner();
    var p = state.profile;
    if (mode !== 'inst' && enrollKeys().indexOf(key) >= 0) return header('الاشتراك في الكورس') + '<div class="okbox"><b>إنت مشترك في الدفعة دي ✓</b></div><a class="btn green" href="#/mycourse/' + esc(key) + '">افتح الكورس</a>';
    if (pendingKey('course', key) && state.enStep !== 3) return header('الاشتراك في الكورس') + '<div class="card" style="background:#FFF7E0;border:1.5px solid #E3B341"><b style="color:#7A5600">طلبك قيد المراجعة</b><p style="font-size:13px;line-height:1.7;margin-top:6px">أول ما المركز يأكد التحويل، الكورس هيظهر في "كورساتي".</p></div>';
    var step = mode === 'inst' ? Math.max(2, state.enStep || 2) : (state.enStep || 1);
    var banner = '<div class="hero" style="padding:10px 14px;font-size:13px"><b class="ltr">' + esc(c.en) + '</b> · ' + esc(b.label) + (b.mode ? ' — ' + esc(b.mode) : '') + '</div>';
    if (step === 3) {
      return header('الاشتراك في الكورس') + stepper(3) +
        '<div class="card" style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;border-top:6px solid #0E6B3A;padding:22px 16px">' + ic('check', '#0E6B3A', 52) +
        '<b style="font-size:18px;color:#0E6B3A">طلب اشتراكك وصل</b><div style="font-size:13px;line-height:1.8">أول ما المركز يأكد التحويل، هتبقى مشترك والكورس هيظهر في "كورساتي".</div></div><a class="btn green" href="#/me">حسابي</a>';
    }
    if (step === 1) {
      return header('الاشتراك في الكورس') + stepper(1) + banner +
        '<label class="f">الاسم رباعي (زي البطاقة) *<input class="f" id="en_name" value="' + esc(p.name || state.user.displayName || '') + '"></label>' +
        '<label class="f">رقم الموبايل *<input class="f" id="en_phone" dir="ltr" inputmode="tel" value="' + esc(p.phone || '') + '" placeholder="01xxxxxxxxx" style="text-align:right"></label>' +
        '<label class="f">الرقم القومي (14 رقم) *<input class="f" id="en_nid" dir="ltr" inputmode="numeric" maxlength="14" value="' + esc(p.nationalId || '') + '" placeholder="xxxxxxxxxxxxxx" style="text-align:right;letter-spacing:1px"></label>' +
        '<label class="f">الإيميل *<input class="f" id="en_email" dir="ltr" inputmode="email" value="' + esc(p.contactEmail || state.user.email || '') + '" style="text-align:right"></label>' +
        '<div class="card mut" style="font-size:12px">بياناتك بتظهر ليك وللمركز بس، والاسم بيتكتب في الشهادة. الرقم القومي بيتحفظ عشان مايتطلبش منك تاني.</div>' +
        '<button class="btn green" data-act="enroll1" data-v="' + esc(key) + '"' + (state.busy ? ' disabled' : '') + '>التالي: الدفع ←</button>';
    }
    var item = courseItem(key, mode);
    var P = D.payment || {}, methods = [];
    if (P.instapay || P.instapayLink) methods.push(['إنستاباي', P.instapay || P.instapayLink]);
    if (P.vodafone) methods.push(['محفظة إلكترونية', P.vodafone]);
    if (methods.length && !methods.some(function (m) { return m[0] === state.method; })) state.method = methods[0][0];
    return header(mode === 'inst' ? 'دفع القسط' : 'الاشتراك في الكورس') + stepper(2) + banner +
      '<div class="card" style="padding:6px 14px;font-size:14px"><div class="row" style="justify-content:space-between;padding:9px 0;border-bottom:1px solid #EEE8DC"><span>الدفع</span><b>' + (item.plan === 'inst' ? 'القسط ' + item.inst + ' من ' + item.of : 'كامل') + '</b></div>' +
      '<div class="row" style="justify-content:space-between;padding:9px 0;font-size:16px"><b style="color:#084523">المطلوب تحويله</b><b style="color:#084523">' + money(item.price) + '</b></div></div>' +
      payBox('حوّل ' + money(item.price) + ' على واحد منهم') +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:14px;color:#084523">ارفع صورة التحويل</b>' +
      '<label style="border:2px dashed #B9B09B;background:#FBF8F1;border-radius:12px;min-height:92px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#5A645D;cursor:pointer;overflow:hidden">' +
      (state.receipt ? '<img src="' + state.receipt + '" alt="صورة التحويل" style="max-height:160px;max-width:100%">' : '<span style="font-size:13px;font-weight:700">اختار صورة من الموبايل</span>') +
      '<input type="file" accept="image/*" id="receipt" style="display:none"></label>' +
      '<label class="f">رقم العملية أو آخر 4 أرقام من الموبايل المحوِّل<input class="f" id="pay_ref" dir="ltr"></label></div>' +
      (mode !== 'inst' ? '<button class="btn line" data-act="enback">← رجوع لبياناتك</button>' : '') +
      '<button class="btn gold" data-act="enroll2" data-v="' + esc(key) + '" data-m="' + (mode || '') + '"' + (state.busy || !methods.length ? ' disabled' : '') + '>' + (state.busy ? 'بيبعت…' : 'تأكيد الاشتراك') + '</button>';
  };

  function enroll1(key) {
    var F = fb(); if (!F) return;
    var v = function (id) { return (document.getElementById(id).value || '').trim(); };
    var d = { name: v('en_name'), phone: v('en_phone'), nationalId: v('en_nid').replace(/\D/g, ''), contactEmail: v('en_email') };
    if (d.name.split(/\s+/).length < 3) { toast('اكتب اسمك ثلاثي أو رباعي'); return; }
    if (!/^[0-9+\s]{10,15}$/.test(d.phone)) { toast('اكتب رقم موبايل صحيح'); return; }
    if (!/^[23]\d{13}$/.test(d.nationalId)) { toast('الرقم القومي لازم يكون 14 رقم'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.contactEmail)) { toast('اكتب إيميل صحيح'); return; }
    state.busy = true; rerender();
    F.fs.setDoc(F.fs.doc(F.db, 'users', state.user.uid), d, { merge: true }).then(function () {
      Object.assign(state.profile, d); state.busy = false; state.enStep = 2; rerender(); screen.scrollTop = 0;
    }).catch(function (e) { state.busy = false; fail(e); rerender(); });
  }
  function enroll2(key, mode) {
    var F = fb(); if (!F) return;
    if (!state.receipt) { toast('ارفع صورة التحويل الأول'); return; }
    var item = courseItem(key, mode), p = state.profile || {};
    var ref = (document.getElementById('pay_ref').value || '').trim();
    state.busy = true; rerender();
    F.fs.addDoc(F.fs.collection(F.db, 'payments'), {
      uid: state.user.uid, email: state.user.email, name: p.name || '', phone: p.phone || '',
      enrollee: { name: p.name || '', phone: p.phone || '', nationalId: p.nationalId || '', email: p.contactEmail || state.user.email },
      items: [item], total: item.price, method: state.method, ref: ref, receipt: state.receipt, status: 'pending', createdAt: F.fs.serverTimestamp()
    }).then(function (r) {
      state.payments = (state.payments || []).concat([{ id: r.id, items: [item], total: item.price, status: 'pending' }]);
      state.receipt = ''; state.busy = false; state.enStep = 3; rerender(); screen.scrollTop = 0;
    }).catch(function (e) { state.busy = false; fail(e); rerender(); });
  }

  S.mycourse = function (key) {
    if (!state.user) return header('كورساتي') + needLogin();
    var e = state.profile && state.profile.courses && state.profile.courses[key];
    var c = courseById((key || '').split('__')[0]);
    if (!e || !c) return header('كورساتي') + (state.profile ? '<div class="card mut">مش لاقي الاشتراك ده.</div>' : spinner());
    var b = batchOf(c, key.split('__')[1]) || {};
    loadCourseDocs(key);
    var f = state.cfiles[key], r = state.crecs[key];
    var instBox = '';
    if (e.plan === 'inst' && num(e.paid) < num(e.of)) {
      var next = ((c.inst && c.inst.plan) || [])[num(e.paid)] || {};
      var late = e.nextDue && (e.nextDue.toMillis ? e.nextDue.toMillis() : 0) < Date.now();
      var waiting = pendingKey('course', key);
      instBox = '<div class="card" style="background:' + (late ? '#FBE6E3' : '#FFF7E0') + ';border:1.5px solid ' + (late ? '#B3261E' : '#E3B341') + ';display:flex;flex-direction:column;gap:6px">' +
        '<b style="color:' + (late ? '#B3261E' : '#7A5600') + '">القسط ' + (num(e.paid) + 1) + ' من ' + e.of + ': ' + money(next.amount) + '</b>' +
        (e.nextDue ? '<span style="font-size:13px">' + (late ? 'كان مستحق ' : 'مستحق قبل ') + fmtDate(e.nextDue) + '</span>' : '') +
        (waiting ? chip('قيد المراجعة', 'wait') : '<button class="btn gold" data-act="payinst" data-v="' + esc(key) + '">ادفع القسط</button>') + '</div>';
    }
    var filesHtml;
    if (f === null || f === undefined) filesHtml = spinner();
    else if (f.denied) filesHtml = '<div class="card mut">الملفات واللينكات مقفولة مؤقتاً لحد ما القسط يتدفع.</div>';
    else filesHtml = (f.zoom ? '<button class="btn green" data-act="ext" data-v="' + esc(f.zoom) + '">ادخل المحاضرة الأونلاين</button>' : '') +
      ((f.files || []).length ? (f.files || []).map(function (x) { return '<button class="card row" style="border:0;width:100%;text-align:right" data-act="file" data-v="' + esc(x.url) + '"><span class="pdf">ملف</span><b class="grow" style="font-size:14px">' + esc(x.t) + '</b>' + ic('dl', '#084523', 18) + '</button>'; }).join('') : '<div class="card mut">لسه مفيش ملفات.</div>');
    var recHtml;
    if (r === null || r === undefined) recHtml = spinner();
    else if (r.denied) recHtml = '<div class="card mut">' + (f && f.denied ? 'التسجيلات مقفولة مؤقتاً لحد ما القسط يتدفع.' : 'التسجيلات اتقفلت بعد نهاية الكورس.') + '</div>';
    else recHtml = (r.items || []).length ? (r.items || []).map(function (x, i) { return '<button class="card row" style="border:0;width:100%;text-align:right" data-act="ext" data-v="' + esc(x.url) + '">' + ic('play', '#084523', 22) + '<b class="grow" style="font-size:14px">' + esc(x.t || 'المحاضرة ' + (i + 1)) + '</b></button>'; }).join('') : '<div class="card mut">التسجيلات بتظهر هنا أول ما تترفع.</div>';
    return header('كورساتي') +
      '<section class="card" style="border-top:5px solid #084523;display:flex;flex-direction:column;gap:4px"><div class="row" style="justify-content:space-between"><b class="ltr" style="font-size:17px">' + esc(c.en) + '</b>' + chip('مشترك', 'own') + '</div><span class="mut">' + esc([b.label, b.mode].filter(Boolean).join(' · ')) + '</span></section>' +
      instBox + '<h2>المحاضرات والملفات</h2>' + filesHtml + '<h2>التسجيلات</h2>' + recHtml;
  };

  S.videos = function (k) {
    var ch = YTCH.filter(function (c) { return c.k === k; })[0];
    if (!ch) {
      return '<h2 style="margin-top:4px">فيديوهات يوتيوب</h2>' + YTCH.map(function (c, i) {
        var list = chList(c).slice(0, 2);
        return '<section class="card" style="display:flex;flex-direction:column;gap:12px">' + chHead(c) +
          (list.length ? '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">' + list.map(vidCard).join('') + '</div>' : '<p class="mut" style="margin:0;font-size:13px">الفيديوهات بتتحمّل…</p>') +
          '<a href="#/videos/' + c.k + '" style="font-size:13px;font-weight:700;color:#0E6B3A;text-decoration:none">كل فيديوهات القناة ←</a></section>';
      }).join('');
    }
    var all = chList(ch).map(function (v) { return v.cat ? v : { id: v.id, t: v.t, at: v.at, d: v.d, cat: catOf(v.t || '') }; });
    var vc = (state.vcatk === ch.k && state.vcat) || 'all';
    var list = all.filter(function (v) { return vc === 'all' || v.cat === vc; });
    return header(ch.n) + chPage(ch, all, list, vc);
  };
  var VCATS_X = [{ id: 'gas', l: 'الغازات واللحام' }, { id: 'permit', l: 'تصاريح العمل' }, { id: 'scaffold', l: 'السقالات' }];
  function chPage(ch, all, list, vc) {
    var cats = D.videoCats.concat(VCATS_X).filter(function (c) { return c.id === 'all' || all.some(function (v) { return v.cat === c.id; }); });
    var logo = state.ytlogo[ch.k === 'k5' ? (D.youtube || '').split('/channel/')[1] : ch.id];
    var av = logo ? '<img src="' + esc(logo) + '" alt="" style="width:52px;height:52px;border-radius:26px;flex:none;object-fit:cover;background:#fff;border:2px solid #fff">' : '<div style="width:52px;height:52px;border-radius:26px;background:#F2B21B;color:#084523;font-weight:800;font-size:20px;display:flex;align-items:center;justify-content:center;flex:none">' + esc(ch.k === 'k5' ? '5' : ch.n.charAt(0)) + '</div>';
    var sub = ch.k === 'k5' ? '<div class="ltr" style="font-size:12px;color:#DDE7E0">Take 5 Minutes to know about HSE</div>' : '<div style="font-size:12px;color:#DDE7E0">' + all.length + ' فيديو</div>';
    return '<section class="hero" style="flex-direction:row;align-items:center;gap:12px;padding:14px 16px">' + av +
      '<div class="grow"><div style="font-size:18px;font-weight:800">' + esc(ch.k === 'k5' ? 'خمسينة - HSE' : ch.n) + '</div>' + sub + '<div style="font-size:11px;color:#F2B21B;font-weight:700">بيتحدث أوتوماتيك من القناة</div></div></section>' +
      (cats.length > 2 ? '<div class="chips">' + cats.map(function (c) { return '<button class="chip' + (vc === c.id ? ' on' : '') + '" data-act="vcat" data-v="' + c.id + '" data-k="' + ch.k + '">' + esc(c.l) + '</button>'; }).join('') + '</div>' : '') +
      (all.length ? (list.length ? '' : '<p class="mut" style="text-align:center">مفيش فيديوهات في القسم ده لسه.</p>') : '<p class="mut" style="text-align:center">الفيديوهات بتتحمّل…</p>') +
      list.map(function (v) {
        var isNew = v.at && Date.now() - Date.parse(v.at) < 7 * 864e5;
        return '<button class="vid" style="border:0;text-align:right;width:100%" data-act="yt" data-v="' + esc(v.id) + '"><div class="thumb" style="background-image:url(https://i.ytimg.com/vi/' + esc(v.id) + '/mqdefault.jpg)">' + (v.d ? '<i>' + esc(v.d) + '</i>' : '') + '</div><div class="t grow">' + (isNew ? '<span class="badge" style="margin-left:6px">جديد</span>' : '') + esc(v.t) + '</div></button>';
      }).join('') +
      '<button class="btn line" data-act="ext" data-v="' + esc(chUrl(ch)) + '">افتح القناة على يوتيوب</button>';
  }

  S.about = function () {
    return header('عن المركز') +
      '<p style="font-size:13px;line-height:1.8">مركز تدريب في السلامة والصحة المهنية والبيئة من 2018. بيقدّم كورسات، وتقييمات، وملفات تعليمية، واستشارات.</p>' +
      '<div class="grid2"><div class="card"><b style="color:#084523">الرؤية</b><div class="mut">المساهمة في بناء عالم عربي أكثر أماناً، تكون فيه السلامة ثقافة راسخة وطريقة عمل.</div></div>' +
      '<div class="card"><b style="color:#084523">الرسالة</b><div class="mut">تطوير كوادر سلامة كفؤة، وتقديم حلول HSE عملية، ودعم المؤسسات في بناء بيئات عمل أكثر أماناً.</div></div></div>' +
      '<div class="chips">' + ['النزاهة', 'التميز', 'الابتكار', 'التعاون'].map(function (v) { return '<span class="chip" style="background:#E7EFE9">' + v + '</span>'; }).join('') + '</div>' +
      '<h2>الخدمات</h2><div class="grid2">' + ['تدريب HSE احترافي', 'استشارات HSE', 'برامج تدريب مخصصة', 'توثيق وأنظمة HSE'].map(function (s) { return '<div class="card" style="font-size:13px;font-weight:700;padding:10px 12px">' + s + '</div>'; }).join('') + '</div>' +
      '<h2>شركاء كابيتال</h2><div class="card" style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:#3B4640;direction:ltr">' + (D.partners || []).map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('') + '</div>' +
      '<h2>تواصل معانا</h2>' +
      '<button class="btn gold" data-act="wa">واتساب <bdi dir="ltr">+' + esc(D.whatsapp) + '</bdi></button>' +
      '<div class="grid2">' +
      '<button class="btn line" style="height:46px;font-size:13px" data-act="ext" data-v="tel:' + esc(D.phone) + '">اتصال مباشر</button>' +
      '<button class="btn line" style="height:46px;font-size:13px" data-act="ext" data-v="mailto:' + esc(D.email) + '">الإيميل</button>' +
      '<button class="btn line" style="height:46px;font-size:13px" data-act="ext" data-v="' + esc(D.facebook) + '">فيسبوك</button>' +
      '<button class="btn line" style="height:46px;font-size:13px" data-act="ext" data-v="' + esc(D.youtube) + '">يوتيوب</button>' +
      '<button class="btn line" style="height:46px;font-size:13px" data-act="ext" data-v="' + esc(D.instagram) + '">انستجرام</button>' +
      '<button class="btn line" style="height:46px;font-size:13px" data-act="ext" data-v="' + esc(D.tiktok) + '">تيك توك</button>' +
      '</div><p class="mut" style="text-align:center">القاهرة، مصر</p>';
  };

  function band(v) {
    if (v >= 20) return { level: 'عالي جداً', bg: '#B3261E', fg: '#fff', action: 'أوقف العمل فوراً، ولا يبدأ إلا بعد ضوابط تنزّل الخطورة.' };
    if (v >= 10) return { level: 'عالي', bg: '#E8702A', fg: '#1B1B1B', action: 'لازم ضوابط إضافية وموافقة الإدارة قبل بدء العمل.' };
    if (v >= 5) return { level: 'متوسط', bg: '#F5CE4E', fg: '#1B1B1B', action: 'العمل مسموح مع ضوابط ومراجعة دورية.' };
    return { level: 'منخفض', bg: '#8CC47A', fg: '#1B1B1B', action: 'مقبول، استمر بالضوابط الحالية.' };
  }
  function picks(key, vals) {
    return vals.map(function (n) { return '<button class="pick' + (state[key] === n ? ' on' : '') + '" data-act="set" data-k="' + key + '" data-v="' + n + '">' + n + '</button>'; }).join('');
  }
  function toolTabs(on) {
    var t = [['risk', '#/tools', 'المخاطر'], ['lift', '#/lifting', 'Tension'], ['wll', '#/wll', 'WLL'], ['scaf', '#/scaffold', 'السقالة المعلقة']];
    return '<div class="seg" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px">' + t.map(function (x) {
      return '<button class="' + (on === x[0] ? 'on' : '') + '" style="height:auto;min-height:42px;padding:4px 2px;font-size:12px;line-height:1.3" data-act="go" data-v="' + x[1] + '">' + x[2] + '</button>';
    }).join('') + '</div>';
  }
  // ---------- حاسبات WLL والسقالة المعلقة ----------
  function fmt(n, d) { n = Number(n) || 0; return n.toLocaleString('en-US', { maximumFractionDigits: d === undefined ? 2 : d }); }
  function numIn(key, unit, step) {
    return '<div class="row" style="gap:8px;border:1.5px solid #D9D2C3;border-radius:12px;padding:0 12px;background:#FBF9F4"><input type="number" inputmode="decimal" step="' + (step || 'any') + '" min="0" data-num="' + key + '" value="' + (state[key] === '' || state[key] === undefined ? '' : esc(String(state[key]))) + '" aria-label="' + esc(unit) + '" style="flex:1;min-width:0;border:0;background:transparent;height:44px;font-size:16px;font-weight:700;font-family:inherit;color:#1B1B1B" dir="ltr"><span class="mut" style="font-size:12px">' + unit + '</span></div>';
  }
  function chips(key, opts) {
    return '<div style="display:grid;grid-template-columns:repeat(' + opts.length + ',minmax(0,1fr));gap:6px">' + opts.map(function (o) {
      return '<button class="pick' + (String(state[key]) === String(o[0]) ? ' on' : '') + '" style="height:auto;min-height:44px;line-height:1.35;font-size:12px;padding:4px 2px" data-act="sets" data-k="' + key + '" data-v="' + esc(String(o[0])) + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  var HITCH = { v: ['Vertical', 1], c: ['Choker', 0.75], b: ['Basket', 2] };
  function hitchPick() { return '<b style="font-size:13px">طريقة الربط</b>' + chips('wh', [['v', 'رأسي<br>×1'], ['c', 'خنق<br>×0.75'], ['b', 'سلة<br>×2']]); }
  function fline(s) { return '<div dir="ltr" style="text-align:right;font-size:13px;margin:2px 0">' + s + '</div>'; }
  function okBox(title, lines, big, extra) {
    return '<div class="result" style="background:#E9F3EC;color:#0E6B3A"><div style="font-size:13px;font-weight:700">' + title + '</div>' + lines.map(fline).join('') +
      '<div style="font-size:30px;font-weight:800;line-height:1.2">' + big + '</div>' + (extra || '') + '</div>';
  }
  function errBox(m) { return '<div class="result" style="background:#FBE6E3;color:#B3261E"><div style="font-size:14px;font-weight:700">' + m + '</div></div>'; }
  var CALC = {};
  CALC.wll = function () {
    var h = HITCH[state.wh] || HITCH.v, hl = h[1] !== 1 ? (h[0] + ': × ' + h[1]) : '';
    if (state.wm === 'mbl') {
      var mbl = Number(state.mbl), sf = Number(state.sf);
      if (!(mbl > 0) || !(sf > 0)) return errBox('اكتب الحمل الكاسر ومعامل الأمان');
      var base = mbl / sf, r = base * h[1];
      return okBox('حمل التشغيل الآمن WLL', ['WLL = MBL ÷ SF', '= ' + fmt(mbl) + ' ÷ ' + fmt(sf) + ' = ' + fmt(base, 3) + ' t'].concat(hl ? [hl + ' = ' + fmt(r, 3) + ' t'] : []), fmt(r, 2) + ' طن');
    }
    if (state.wm === 'dia') {
      var mm = Number(state.dmm), d = mm > 0 ? mm / 25.4 : Number(state.din);
      if (!(d > 0)) return errBox('اختار القطر أو اكتبه بالمللي');
      var b2 = d * d * 8, r2 = b2 * h[1];
      return okBox('حمل التشغيل الآمن WLL', (mm > 0 ? [fmt(mm) + ' mm ÷ 25.4 = ' + fmt(d, 3) + '"'] : []).concat(['WLL = D × D × 8', '= ' + fmt(d, 3) + ' × ' + fmt(d, 3) + ' × 8 = ' + fmt(b2, 3) + ' t']).concat(hl ? [hl + ' = ' + fmt(r2, 3) + ' t'] : []), fmt(r2, 2) + ' طن') +
        '<div class="card" style="background:#FFF7E0;color:#7A5600;font-size:12px;line-height:1.8">حساب تقريبي للويرة الصلب في الموقع. لو معاك شهادة المعدة استخدم "الحمل الكاسر ÷ الأمان" لأنه أدق.</div>';
    }
    var cw = Number(state.ccw), df = Number(state.cdf);
    if (!(cw > 0) || !(df > 0)) return errBox('اكتب حمل الكتالوج ومعامل أمان المصنّع');
    var lb = state.cu === 'kg' ? cw / 0.45359237 : cw;
    var w5 = df >= 5 ? lb : lb * df / 5, r3 = w5 * h[1], kg = r3 * 0.45359237;
    var lines = df >= 5 ? ['معامل المصنّع ' + fmt(df) + ' (5 أو أكتر): مفيش تخفيض'] : ['WLL = ' + fmt(lb, 0) + ' × ' + fmt(df) + ' ÷ 5 = ' + fmt(w5, 0) + ' lbs'];
    if (state.cu === 'kg') lines.unshift(fmt(cw) + ' kg = ' + fmt(lb, 0) + ' lbs');
    if (hl) lines.push(hl + ' = ' + fmt(r3, 0) + ' lbs');
    return okBox('WLL على معامل أمان 5', lines, '<span dir="ltr">' + fmt(r3, 0) + ' lbs</span>', '<div style="font-size:16px;font-weight:700">= ' + fmt(kg, 0) + ' كجم</div>') +
      '<div class="card" style="background:#FFF7E0;color:#7A5600;font-size:12px;line-height:1.8">الجنزير لازم يتخفّض للرقم ده في أعمال الإنشاءات، لأن كل الحبال وملحقاتها لازم معامل أمانها يبقى 5.</div>';
  };
  CALC.scaf = function () {
    var e = Number(state.se) || 0, l = Number(state.sl) || 0, W = e + l, X = Number(state.sx), L = Number(state.sld), arms = Number(state.sarms), wires = Number(state.swires);
    if (!(W > 0)) return errBox('اكتب وزن السقالة والحمولة');
    if (!(X > 0) || !(L > 0)) return errBox('اكتب المسافتين X و L');
    if (!(arms > 0) || !(wires > 0)) return errBox('اكتب عدد الأذرع وعدد الويرات');
    var up = function (n) { return Math.ceil(n / 50) * 50; };
    var cw = W * X / L * 4, per = cw / arms, wire = W / wires * 6;
    return '<div class="result" style="background:#FFF7E0;color:#7A5600"><div style="font-size:13px;font-weight:700">١) الثقل الموازن Counterweight</div>' +
      fline('W = ' + fmt(e) + ' + ' + fmt(l) + ' = ' + fmt(W) + ' kg') + fline('CW = (W × X ÷ L) × 4') + fline('= (' + fmt(W) + ' × ' + fmt(X) + ' ÷ ' + fmt(L) + ') × 4') +
      '<div style="font-size:28px;font-weight:800;line-height:1.2">' + fmt(up(cw), 0) + ' كجم</div><div style="font-size:13px">الرقم الدقيق: ' + fmt(cw, 1) + ' كجم · التقريب لفوق لأقرب 50 كجم للأمان</div>' +
      '<div style="font-size:16px;font-weight:800;margin-top:6px">على كل ذراع: ' + fmt(Math.ceil(up(cw) / arms), 0) + ' كجم</div><div style="font-size:13px">الدقيق: ' + fmt(cw, 1) + ' ÷ ' + fmt(arms) + ' = ' + fmt(per, 1) + ' كجم</div></div>' +
      '<div class="result" style="background:#E9F3EC;color:#0E6B3A"><div style="font-size:13px;font-weight:700">٢) حمولة الويرات</div>' +
      fline('Wire = W ÷ ' + fmt(wires) + ' × 6') + fline('= ' + fmt(W) + ' ÷ ' + fmt(wires) + ' × 6') +
      '<div style="font-size:28px;font-weight:800;line-height:1.2">' + fmt(wire, 0) + ' كجم</div><div style="font-size:15px;font-weight:700">محتاج واير يشيل ' + fmt(wire / 1000, 2) + ' طن</div></div>';
  };
  S.wll = function () {
    var m = state.wm, body;
    var tabs = chips('wm', [['mbl', 'الحمل الكاسر ÷ الأمان'], ['dia', 'قاعدة القطر'], ['chain', 'خفض حمل الجنزير']]);
    if (m === 'mbl') body = '<div class="card" style="border-right:4px solid #084523;border-radius:0 16px 16px 0"><b style="color:#084523">الحمل الكاسر ÷ معامل الأمان</b><div class="mut" dir="ltr" style="text-align:right;font-size:12px">WLL = MBL ÷ SF</div><div class="mut" style="font-size:12px">من بيانات شهادة المعدة</div></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:13px">الحمل الكاسر MBL</b>' + numIn('mbl', 'طن') + '<b style="font-size:13px">معامل الأمان SF</b>' + numIn('sf', ': 1') + '<div class="mut" style="font-size:11px">كل الحبال وملحقاتها لازم معامل أمانها يبقى 5</div>' + hitchPick() + '</div>';
    else if (m === 'dia') body = '<div class="card" style="border-right:4px solid #084523;border-radius:0 16px 16px 0"><b style="color:#084523">قاعدة القطر D² × 8</b><div class="mut" dir="ltr" style="text-align:right;font-size:12px">WLL = D × D × 8</div><div class="mut" style="font-size:12px">للويرة الصلب، القطر بالبوصة والنتيجة بالطن</div></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:13px">القطر بالبوصة</b>' + chips('din', [['0.5', '½"'], ['0.625', '⅝"'], ['0.75', '¾"'], ['1', '1"']]) + '<b style="font-size:13px">أو اكتب القطر بالمللي</b>' + numIn('dmm', 'مم') + hitchPick() + '</div>';
    else body = '<div class="card" style="border-right:4px solid #084523;border-radius:0 16px 16px 0"><b style="color:#084523">خفض حمل الجنزير لمعامل 5</b><div class="mut" dir="ltr" style="text-align:right;font-size:12px">WLL = Catalogue WLL × DF ÷ 5</div><div class="mut" style="font-size:12px">لو المصنّع حاسب على معامل أقل من 5</div></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:13px">WLL المكتوب في الكتالوج</b>' + numIn('ccw', state.cu === 'kg' ? 'كجم' : 'lbs') + chips('cu', [['lb', 'رطل lbs'], ['kg', 'كيلو kg']]) +
      '<b style="font-size:13px">معامل أمان المصنّع DF</b>' + chips('cdf', [['3.5', '3.5'], ['4', '4']]) + numIn('cdf', 'أو اكتبه') + hitchPick() + '</div>';
    return header('أدوات السلامة') + toolTabs('wll') + tabs + body + '<div id="calcout" data-c="wll">' + CALC.wll() + '</div>' +
      '<button class="btn line" data-act="wa-calc" data-v="wll">مشاركة</button>';
  };
  S.scaffold = function () {
    return header('أدوات السلامة') + toolTabs('scaf') +
      '<div class="card" style="border-right:4px solid #084523;border-radius:0 16px 16px 0"><b style="color:#084523">السقالة المعلقة</b><div class="mut" style="font-size:12px">الثقل الموازن وحمولة الويرات</div></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px">' +
      '<b style="font-size:13px">وزن السقالة فاضية</b>' + numIn('se', 'كجم') +
      '<b style="font-size:13px">حمولتها (أفراد + معدات)</b>' + numIn('sl', 'كجم') +
      '<b style="font-size:13px">X: المسافة من نقطة الارتكاز لنقطة التعليق</b>' + numIn('sx', 'متر') +
      '<b style="font-size:13px">L: المسافة من مركز الثقل الموازن لنقطة الارتكاز</b>' + numIn('sld', 'متر') +
      '<div class="grid2"><div><b style="font-size:13px">عدد الأذرع</b>' + numIn('sarms', 'ذراع', '1') + '</div><div><b style="font-size:13px">عدد الويرات</b>' + numIn('swires', 'واير', '1') + '</div></div></div>' +
      '<div id="calcout" data-c="scaf">' + CALC.scaf() + '</div>' +
      '<button class="btn line" data-act="wa-calc" data-v="scaf">مشاركة</button>';
  };
  S.tools = function () {
    var l = state.l, s = state.s, b = band(l * s), cells = '';
    for (var sv = 5; sv >= 1; sv--) for (var lv = 1; lv <= 5; lv++) {
      var cb = band(lv * sv), me = lv === l && sv === s;
      cells += '<div style="background:' + cb.bg + ';color:' + cb.fg + ';' + (me ? 'outline:3px solid #084523;outline-offset:-1px' : '') + '">' + (lv * sv) + '</div>';
    }
    return header('أدوات السلامة') + toolTabs('risk') +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:14px">الاحتمالية (Likelihood)</b><div class="grid5">' + picks('l', [1, 2, 3, 4, 5]) + '</div>' +
      '<div class="mut" style="font-size:11px">1 نادر · 2 غير محتمل · 3 ممكن · 4 محتمل · 5 شبه مؤكد</div>' +
      '<b style="font-size:14px;margin-top:4px">الشدة (Severity)</b><div class="grid5">' + picks('s', [1, 2, 3, 4, 5]) + '</div>' +
      '<div class="mut" style="font-size:11px">1 بسيطة · 2 إسعافات أولية · 3 إصابة مضيعة وقت · 4 إصابة جسيمة · 5 وفاة</div></div>' +
      '<div class="result" style="background:' + b.bg + ';color:' + b.fg + '"><div style="font-size:13px;font-weight:700">درجة الخطورة = ' + l + ' × ' + s + '</div><div style="font-size:44px;font-weight:800;line-height:1.1">' + (l * s) + '</div><div style="font-size:17px;font-weight:800">' + b.level + '</div><div style="font-size:13px;line-height:1.7">' + b.action + '</div></div>' +
      '<div class="matrix" aria-hidden="true">' + cells + '</div>' +
      '<p class="mut" style="font-size:11px">الصفوف من فوق لتحت: الشدة 5 → 1. الأعمدة: الاحتمالية 1 → 5.</p>' +
      '<button class="btn line" data-act="wa-risk">مشاركة</button>';
  };
  CALC.lift = function () {
    var legs = Number(state.legs), n = legs === 4 ? 3 : legs;
    var w = Number(state.w), ang = legs === 1 ? 0 : Number(state.a), swl = Number(state.swl), sf = Number(state.lsf) || 5;
    if (!(w > 0)) return errBox('اكتب وزن الحمولة');
    if (legs !== 1 && !(ang >= 0 && ang < 180)) return errBox('اكتب الزاوية بين الرجلين (من 0 لأقل من 180)');
    if (!(swl > 0)) return errBox('اكتب حمل التشغيل الآمن للحبل SWL');
    var f = 1 / Math.cos((ang / 2) * Math.PI / 180), t = w / n * f, u = Math.round(t / swl * 100);
    var bg = '#8CC47A', fg = '#173404', v = 'مناسب للرفع';
    if (ang > 120) { v = 'زاوية فوق 120° ممنوعة، غيّر طريقة الربط'; bg = '#B3261E'; fg = '#fff'; }
    else if (u > 100) { v = 'الحبل مش مناسب، الشد أكبر من الـ SWL'; bg = '#B3261E'; fg = '#fff'; }
    else if (u > 85) { v = 'قريب من الحد، راجع الاختيار'; bg = '#F5CE4E'; fg = '#412402'; }
    return '<div class="result" style="background:' + bg + ';color:' + fg + '"><div style="font-size:13px;font-weight:700">الشد على كل رجل</div><div style="font-size:36px;font-weight:800;line-height:1.1"><span dir="ltr">' + fmt(t, 2) + ' t</span></div>' +
      '<div style="font-size:13px">معامل الزاوية ' + f.toFixed(3) + ' · استخدام ' + u + '% من الـ SWL</div><div style="font-size:15px;font-weight:800">' + v + '</div>' +
      '<div style="margin-top:8px;border-top:1px solid currentColor;padding-top:8px"><div style="font-size:12px">الحمل الكاسر المطلوب للحبل (1:' + sf + ')</div>' + fline('MBL = SWL × SF = ' + fmt(swl) + ' × ' + sf) +
      '<div style="font-size:20px;font-weight:800">' + fmt(swl * sf, 2) + ' طن</div></div></div>';
  };
  S.lifting = function () {
    return header('أدوات السلامة') + toolTabs('lift') +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px">' +
      '<b style="font-size:13px">وزن الحمولة</b>' + numIn('w', 'طن') +
      '<b style="font-size:13px">عدد أرجل الحبل</b><div class="grid4">' + picks('legs', [1, 2, 3, 4]) + '</div>' +
      (Number(state.legs) === 1 ? '' : '<b style="font-size:13px">الزاوية بين الرجلين</b>' + numIn('a', 'درجة')) +
      '<b style="font-size:13px">حمل التشغيل الآمن للحبل SWL</b>' + numIn('swl', 'طن') +
      '<b style="font-size:13px">معامل الأمان SF</b>' + chips('lsf', [['4', '1:4'], ['5', '1:5'], ['7', '1:7']]) + '</div>' +
      '<div id="calcout" data-c="lift">' + CALC.lift() + '</div>' +
      '<button class="btn line" data-act="wa-calc" data-v="lift">مشاركة</button>' +
      '<p class="mut" style="font-size:11px">الشد = الوزن ÷ (عدد الأرجل × جتا نص الزاوية). الحبل بـ4 أرجل بيتحسب على 3 بس، احتياطاً. الحاسبة للتدريب، وخطة الرفع الفعلية يعتمدها شخص مختص.</p>';
  };


  function catalogList(svc) {
    var c = cat(svc); if (!c) return '<div class="card mut">القسم ده مش موجود.</div>';
    var items = visibleItems(svc);
    var f = state.cfilter;
    var shown = items.filter(function (x) { return f === 'all' || (f === 'free' ? !num(x.price) : num(x.price) > 0); });
    var paidSum = items.reduce(function (s, x) { return s + num(x.price); }, 0);
    var bundle = '';
    if (c.bundle && c.bundle.on && num(c.bundle.price) && paidSum) {
      bundle = owns(svc + ':*') ? '<div class="okbox"><b>إنت مشترك في الباقة الكاملة ✓</b></div>' :
        '<div class="hero" style="flex-direction:row;align-items:center;gap:10px;padding:12px 14px"><div class="grow"><b style="font-size:14px">الباقة كاملة: كل العناصر المدفوعة</b><div style="font-size:12px;color:#CFDCD4">' + (paidSum > num(c.bundle.price) ? '<s>' + money(paidSum) + '</s> بـ ' : '') + '<b style="color:#F2B21B;font-size:15px">' + money(c.bundle.price) + '</b></div></div>' +
        (pendingKey(svc, '*') ? chip('قيد المراجعة', 'wait') : '<button class="btn gold" style="width:auto;height:40px;padding:0 14px;font-size:13px" data-act="bundle" data-v="' + svc + '">' + (inCart(svc, '*') ? '✓ في السلة' : 'أضف للسلة') + '</button>') + '</div>';
    }
    return bundle +
      '<div class="seg">' + [['all', 'الكل'], ['free', 'مجاني'], ['paid', 'مدفوع']].map(function (x) { return '<button data-act="cfilter" data-v="' + x[0] + '" class="' + (f === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (shown.length ? shown.map(function (x) {
        var sel = inCart(svc, x.id);
        return '<button class="card row" style="width:100%;text-align:right;gap:10px;padding:10px 12px;border:2px solid ' + (sel ? '#084523' : 'transparent') + '" data-act="item" data-s="' + svc + '" data-v="' + esc(x.id) + '">' +
          (svc === 'library' ? '<span class="pdf">PDF</span>' : '') + '<span class="grow"><b style="display:block;font-size:14px">' + esc(x.t) + '</b><span class="mut" style="font-size:11px">' + esc(x.c || '') + '</span></span>' + itemChip(svc, x) + '</button>';
      }).join('') : '<div class="card mut">مفيش حاجة هنا لسه.</div>');
  }

  // ---------- المقالات ----------
  function loadArticles(force) {
    var F = fb();
    if (!F || (state.articles && !force) || state.artLoading) return;
    state.artLoading = true;
    Promise.all([
      F.fs.getDocs(F.fs.query(F.fs.collection(F.db, 'articles'), F.fs.where('status', '==', 'published'))),
      F.fs.getDoc(F.fs.doc(F.db, 'content', 'articleCats')).catch(function () { return null; })
    ]).then(function (r) {
      state.articles = r[0].docs.map(function (d) { var x = d.data(); x.id = d.id; return x; })
        .sort(function (a, b) { return ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0); });
      state.artCats = r[1] && r[1].exists() ? (r[1].data().list || []) : [];
      state.artLoading = false; rerender();
    }).catch(function () { state.artLoading = false; state.articles = state.articles || []; rerender(); });
  }
  function artDate(a) { return a.createdAt && a.createdAt.seconds ? new Date(a.createdAt.seconds * 1000).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
  function artPlain(s) { return String(s || '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/^[-•]\s*/gm, '').replace(/\s+/g, ' ').trim(); }
  // تنسيق بسيط وآمن: ## عنوان فرعي، - نقطة، **عريض**
  function artHtml(s) {
    var out = [], list = false;
    String(s || '').split('\n').forEach(function (line) {
      var t = line.trim();
      var inl = function (x) { return esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); };
      if (/^[-•]\s+/.test(t)) { if (!list) { out.push('<ul class="topics">'); list = true; } out.push('<li>' + inl(t.replace(/^[-•]\s+/, '')) + '</li>'); return; }
      if (list) { out.push('</ul>'); list = false; }
      if (/^##\s+/.test(t)) out.push('<h2 style="font-size:17px;color:#084523;margin:14px 0 4px">' + inl(t.replace(/^##\s+/, '')) + '</h2>');
      else if (t) out.push('<p style="margin:0 0 10px;line-height:2">' + inl(t) + '</p>');
    });
    if (list) out.push('</ul>');
    return out.join('');
  }
  S.articles = function () {
    loadArticles();
    var list = state.articles, f = state.artCat || 'all';
    var cats = (state.artCats || []).filter(function (c) { return (list || []).some(function (a) { return a.cat === c; }); });
    var shown = (list || []).filter(function (a) { return f === 'all' || a.cat === f; });
    return header('المقالات') +
      (cats.length ? '<div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px">' + [['all', 'الكل']].concat(cats.map(function (c) { return [c, c]; })).map(function (c) {
        return '<button class="pick' + (f === c[0] ? ' on' : '') + '" style="flex:none;height:38px;padding:0 14px;font-size:13px" data-act="artcat" data-v="' + esc(c[0]) + '">' + esc(c[1]) + '</button>';
      }).join('') + '</div>' : '') +
      (!list ? spinner() : shown.length ? shown.map(function (a) {
        return '<a class="card row" href="#/article/' + esc(a.id) + '" style="gap:12px;align-items:flex-start;text-decoration:none;color:inherit">' +
          (a.cover ? '<img src="' + esc(a.cover) + '" alt="" style="width:88px;height:88px;object-fit:cover;border-radius:12px;flex:none">' : '<div style="width:88px;height:88px;border-radius:12px;background:#E9F3EC;display:flex;align-items:center;justify-content:center;flex:none">' + ic('file', '#084523', 30) + '</div>') +
          '<div class="grow" style="min-width:0"><b style="display:block;font-size:15px;line-height:1.6">' + esc(a.title) + '</b><span class="mut" style="font-size:12px">' + esc([a.cat, artDate(a)].filter(Boolean).join(' · ')) + '</span>' +
          '<div style="font-size:13px;color:#555;line-height:1.7;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(artPlain(a.body).slice(0, 160)) + '</div></div></a>';
      }).join('') : '<div class="card mut">مفيش مقالات هنا لسه.</div>');
  };
  S.article = function (id) {
    loadArticles();
    var a = (state.articles || []).filter(function (x) { return x.id === id; })[0];
    if (!a) return header('المقالات') + (state.articles ? '<div class="card mut">المقال ده مش موجود.</div>' : spinner());
    trackArt(a.id);
    return header('المقالات') +
      (a.cover ? '<img src="' + esc(a.cover) + '" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:16px">' : '') +
      '<div class="card"><h1 style="font-size:20px;line-height:1.6;margin:0 0 4px">' + esc(a.title) + '</h1><span class="mut" style="font-size:12px">' + esc([a.cat, artDate(a)].filter(Boolean).join(' · ')) + '</span>' +
      '<div style="margin-top:12px;font-size:15px">' + artHtml(a.body) + '</div></div>' +
      '<button class="btn line" data-act="artshare" data-v="' + esc(a.id) + '">مشاركة</button>';
  };
  S.library = function () {
    var body = state.libTab === 'files' ? catalogList('library') : (D.questions || []).map(function (q) {
      return '<button class="card" style="border:0;text-align:right;width:100%" data-act="yt" data-v="' + esc(q.video) + '"><b style="display:block;font-size:14px;line-height:1.6">' + esc(q.t) + '</b><span style="font-size:11px;color:#0E6B3A;font-weight:700">' + esc(q.c) + ' · شوف الإجابة في الفيديو</span></button>';
    }).join('');
    return header('المكتبة') +
      '<div class="seg"><button data-act="lib" data-v="files" class="' + (state.libTab === 'files' ? 'on' : '') + '">ملفات تعليمية</button><button data-act="lib" data-v="q" class="' + (state.libTab === 'q' ? 'on' : '') + '">أسئلة المقابلات</button></div>' + body;
  };

  S.svc = function (svc) {
    var c = cat(svc);
    return header(c ? c.title : 'الخدمة') + (c && c.desc ? '<p class="mut">' + esc(c.desc) + '</p>' : '') + catalogList(svc);
  };

  S.services = function () {
    var svcs = ['exams', 'consult', 'cert', 'library'].filter(function (s) { return cat(s); });
    return header('الخدمات') +
      '<a class="card row" href="#/courses"><span class="grow"><b style="font-size:15px">الكورسات</b><span class="mut" style="display:block">اشتراك في الدفعات، كامل أو بالتقسيط</span></span>' + ic('book', '#084523', 24) + '</a>' +
      svcs.map(function (s) {
        var c = cat(s), items = visibleItems(s), free = items.filter(function (x) { return !num(x.price); }).length;
        return '<a class="card row" href="#/' + (s === 'library' ? 'library' : 'svc/' + s) + '"><span class="grow"><b style="font-size:15px">' + esc(c.title) + '</b><span class="mut" style="display:block">' + esc(c.desc || '') + ' · ' + items.length + ' عنصر' + (free ? '، منهم ' + free + ' مجاني' : '') + '</span></span>' + ic('star', '#084523', 22) + '</a>';
      }).join('');
  };

  S.cart = function () {
    var total = state.cart.reduce(function (s, x) { return s + num(x.price); }, 0);
    var top = header('السلة والدفع');
    if (!state.cart.length) return top + '<div class="card mut" style="text-align:center;padding:24px">السلة فاضية.</div><a class="btn line" href="#/services">شوف الخدمات</a>';
    var list = '<div class="card" style="padding:6px 14px">' + state.cart.map(function (x, i) {
      return '<div class="row" style="gap:8px;padding:10px 0;border-bottom:1px solid #EEE8DC"><span class="grow" style="font-size:14px">' + esc(x.t) + '</span><b>' + money(x.price) + '</b><button class="iconbtn" style="width:36px;height:36px;background:#FBE6E3;color:#B3261E;font-weight:800" data-act="rmcart" data-v="' + i + '" aria-label="شيل من السلة">×</button></div>';
    }).join('') + '<div class="row" style="justify-content:space-between;padding:10px 0;font-size:16px"><b style="color:#084523">الإجمالي</b><b style="color:#084523">' + money(total) + '</b></div></div>';
    if (!state.user) return top + list + needLogin('سجّل دخول عشان تكمّل الدفع');
    if (!state.profile) return top + list + spinner();
    var P = D.payment || {}, methods = [];
    if (P.instapay || P.instapayLink) methods.push(['إنستاباي', P.instapay || P.instapayLink]);
    if (P.vodafone) methods.push(['محفظة إلكترونية', P.vodafone]);
    if (methods.length && !methods.some(function (m) { return m[0] === state.method; })) state.method = methods[0][0];
    return top + list +
      payBox('1. حوّل ' + money(total) + ' على واحد منهم') +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:14px;color:#084523">2. ارفع صورة التحويل</b>' +
      '<label style="border:2px dashed #B9B09B;background:#FBF8F1;border-radius:12px;min-height:92px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#5A645D;cursor:pointer;overflow:hidden">' +
      (state.receipt ? '<img src="' + state.receipt + '" alt="صورة التحويل" style="max-height:160px;max-width:100%">' : '<span style="font-size:13px;font-weight:700">اختار صورة من الموبايل</span>') +
      '<input type="file" accept="image/*" id="receipt" style="display:none"></label>' +
      '<label class="f">رقم العملية أو آخر 4 أرقام من الموبايل المحوِّل<input class="f" id="pay_ref" dir="ltr"></label></div>' +
      '<button class="btn gold" data-act="submitcart"' + (state.busy || !methods.length ? ' disabled' : '') + '>' + (state.busy ? 'بيبعت…' : 'ابعت للمراجعة') + '</button>' +
      '<p class="mut" style="text-align:center">' + esc(P.note || '') + '</p>';
  };

  S.login = function () {
    if (state.user) { setTimeout(function () { location.hash = state.profile && state.profile.phone ? '#/me' : '#/setup'; }, 0); return spinner(); }
    return '<div style="background:#084523;margin:-16px -16px 0;padding:44px 24px 30px;display:flex;flex-direction:column;align-items:center;gap:12px;border-radius:0 0 32px 32px">' +
      '<img src="logo-full-white.png" alt="CAPITAL CENTER HSE" style="width:230px"><div style="color:#CFDCD4;font-size:14px">مركز تدريب السلامة والصحة المهنية والبيئة</div></div>' +
      '<h1 style="margin-top:12px">أهلاً بيك</h1>' +
      '<p style="font-size:14px;line-height:1.8;color:#444">سجّل دخولك عشان تحفظ نقطك وشهاداتك، وتشترك في الخدمات.</p>' +
      '<button class="btn" data-act="signin" style="background:#fff;border:1.5px solid #D6CEBB;color:#1B1B1B;height:54px">' +
      '<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>' +
      'الدخول بحساب جوجل</button>' +
      '<a class="btn" href="#/home" style="color:#084523;background:transparent">رجوع للرئيسية</a>' +
      '<div class="card mut" style="font-size:12px">لازم تسجّل دخول علشان تستخدم البرنامج: الكورسات، المكتبة، أدوات السلامة، المقالات، سؤال اليوم والشهادات.</div>';
  };

  var JOBS = ['HSE Officer', 'HSE Engineer', 'HSE Supervisor', 'HSE Manager', 'طالب / خريج', 'أخرى'];
  var GOVS = ['القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الشرقية', 'الدقهلية', 'الغربية', 'المنوفية', 'البحيرة', 'كفر الشيخ', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'مطروح', 'شمال سيناء', 'جنوب سيناء', 'الوادي الجديد', 'خارج مصر'];
  function opts(list, v) { return list.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); }

  S.setup = function () {
    if (!state.user) return needLogin();
    var p = state.profile;
    if (!p) return spinner();
    return '<h1>' + (p._new ? 'كمّل بياناتك' : 'تعديل بياناتي') + '</h1>' +
      '<div class="card row" style="gap:10px"><div class="avatar">' + esc((p.name || 'م').charAt(0)) + '</div><div class="grow"><b>' + esc(state.user.displayName || '') + '</b><div class="mut ltr">' + esc(state.user.email) + '</div></div><span style="font-size:11px;font-weight:800;color:#0E6B3A">متأكد ✓</span></div>' +
      '<label class="f">الاسم بالكامل (زي ما هيتكتب في الشهادة) *<input class="f" id="pf_name" value="' + esc(p.name || state.user.displayName || '') + '" placeholder="الاسم رباعي"></label>' +
      '<label class="f">رقم الموبايل / واتساب *<input class="f" id="pf_phone" dir="ltr" inputmode="tel" value="' + esc(p.phone || '') + '" placeholder="01xxxxxxxxx" style="text-align:right"></label>' +
      '<div class="grid2"><label class="f">الوظيفة<select class="f" id="pf_job">' + opts(JOBS, p.job) + '</select></label><label class="f">المحافظة<select class="f" id="pf_gov">' + opts(GOVS, p.gov) + '</select></label></div>' +
      '<label class="f">الشركة / جهة العمل<input class="f" id="pf_company" value="' + esc(p.company || '') + '" placeholder="اختياري"></label>' +
      '<label class="row" style="gap:10px;font-size:13px;min-height:44px"><input type="checkbox" id="pf_notify" ' + (p.notify === false ? '' : 'checked') + ' style="width:20px;height:20px;accent-color:#084523">عايز أعرف بالدفعات والفيديوهات الجديدة</label>' +
      '<button class="btn green" data-act="saveprofile"' + (state.busy ? ' disabled' : '') + '>' + (p._new ? 'ادخل على حسابي' : 'حفظ') + '</button>';
  };

  S.me = function () {
    if (!state.user) return '<h1>حسابي</h1>' + needLogin('سجّل دخول عشان تشوف كورساتك ونقطك وشهاداتك');
    var p = state.profile || {}, sc = state.score || {};
    var keys = enrollKeys();
    var owned = Object.keys(p.purchases || {}).filter(function (k) { return p.purchases[k] && k.indexOf('course:') !== 0; });
    var pend = (state.payments || []).filter(function (x) { return x.status === 'pending'; });
    return '<div class="row" style="gap:10px"><div class="avatar" style="width:48px;height:48px;font-size:18px">' + esc((p.name || 'م').charAt(0)) + '</div><div class="grow"><b style="font-size:17px">' + esc(p.name || state.user.displayName || '') + '</b><div class="mut">' + esc([p.job, p.gov].filter(Boolean).join(' · ')) + '</div></div>' +
      '<a class="btn line" href="#/setup" style="width:auto;height:40px;padding:0 12px;font-size:12px">تعديل</a></div>' +
      '<div class="grid3" style="gap:8px;text-align:center"><a class="stat" href="#/daily"><b>' + (sc.points || 0) + '</b><span>نقطة</span></a><a class="stat" href="#/daily"><b>' + (state.rank ? '#' + state.rank : '—') + '</b><span>الترتيب</span></a><a class="stat" href="#/daily"><b>' + (sc.streak || 0) + '</b><span>أيام متتالية</span></a></div>' +
      '<h2>كورساتي</h2>' +
      (keys.length ? keys.map(function (k) {
        var c = courseById(k.split('__')[0]) || { en: k }, b = batchOf(c, k.split('__')[1]) || {}, e = p.courses[k];
        var due = e.plan === 'inst' && num(e.paid) < num(e.of);
        return '<a class="card row" href="#/mycourse/' + esc(k) + '"><span class="grow"><b class="ltr" style="display:block;font-size:15px">' + esc(c.en) + '</b><span class="mut">' + esc(b.label || '') + '</span></span>' + (due ? chip('قسط ' + (num(e.paid) + 1) + ' من ' + e.of, 'wait') : chip('مشترك', 'own')) + '</a>';
      }).join('') : '<a class="card mut" href="#/courses">لسه مش مشترك في كورس. شوف الكورسات ←</a>') +
      '<h2>شهاداتي</h2>' +
      (state.certs === null ? spinner() : (state.certs.length ? state.certs.map(function (c) {
        return '<div class="card row" style="gap:12px"><div class="qrbox" data-id="' + esc(c.id) + '" style="width:72px;height:72px;flex:none"></div><div class="grow" style="display:flex;flex-direction:column;gap:4px"><b class="ltr" style="font-size:15px">' + esc(c.course) + '</b><span class="mut" style="font-size:11px">رقم ' + esc(c.id) + ' · ' + esc(c.date || '') + '</span>' +
          '<div class="row" style="gap:6px"><button class="pick" style="height:36px;padding:0 12px;font-size:12px;background:#084523;color:#fff" data-act="ext" data-v="' + esc(D.verifyBase + '?id=' + c.id) + '">عرض</button><button class="pick" style="height:36px;padding:0 12px;font-size:12px" data-act="ext" data-v="' + esc(D.verifyBase + '?id=' + c.id + '&print=1') + '">تحميل PDF</button></div></div></div>';
      }).join('') : '<div class="card mut">الشهادات اللي المركز بيصدرها لك بتظهر هنا.</div>')) +
      '<h2>مشترياتي</h2>' +
      (owned.length ? '<div class="card" style="font-size:13px;line-height:1.9">' + owned.map(function (k) {
        var s = k.split(':')[0], id = k.split(':')[1], c = cat(s) || { title: s };
        var it = id === '*' ? { t: 'الباقة كاملة' } : (c.items || []).filter(function (x) { return x.id === id; })[0] || { t: id };
        return '✓ <a href="#/' + (s === 'library' ? 'library' : 'svc/' + s) + '" style="text-decoration:underline">' + esc(c.title + ' — ' + it.t) + '</a>';
      }).join('<br>') + '</div>' : '') +
      pend.map(function (x) { return '<div class="card row"><span class="grow" style="font-weight:700">طلب بـ ' + money(x.total) + ' (' + (x.items || []).length + ' عناصر)</span>' + chip('قيد المراجعة', 'wait') + '</div>'; }).join('') +
      (!owned.length && !pend.length ? '<a class="card mut" href="#/services">مفيش مشتريات لسه. شوف الخدمات ←</a>' : '') +
      '<div class="grid2"><a class="btn line" style="height:46px;font-size:13px" href="#/notifs">الإشعارات</a><a class="btn line" style="height:46px;font-size:13px" href="#/cart">السلة</a>' +
      '<button class="btn line" style="height:46px;font-size:13px" data-act="platform">نتايجي في المنصة</button><button class="btn line" style="height:46px;font-size:13px" data-act="signout">تسجيل خروج</button></div>';
  };

  S.daily = function () {
    loadDaily();
    var q = state.daily, body;
    if (q === null || q === undefined) body = spinner();
    else if (!q) body = '<div class="card mut" style="text-align:center;padding:20px">مفيش سؤال النهارده. ارجع بكرة!</div>';
    else {
      var ans = state.answered;
      var done = ans && ans.date === today();
      body = '<div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="mut" style="font-size:12px">+10 نقط للإجابة الصح</div><b style="font-size:16px;line-height:1.7">' + esc(q.q) + '</b>' +
        (q.options || []).map(function (o, i) {
          var cls = '', mark = '';
          if (done) {
            if (i === q.correct) { cls = 'background:#E3F2E7;border-color:#1E7A44;color:#0E4A27'; mark = 'صح'; }
            else if (i === ans.choice) { cls = 'background:#FBE6E3;border-color:#B3261E;color:#8A1C15'; mark = 'إجابتك'; }
          }
          return '<button class="card row" style="border:2px solid #E2DACA;width:100%;text-align:right;min-height:50px;opacity:1;justify-content:space-between;' + cls + '" data-act="answer" data-v="' + i + '"' + (done ? ' disabled' : '') + '><span>' + esc(o) + '</span><b style="font-size:12px">' + mark + '</b></button>';
        }).join('') +
        (done && q.explain ? '<div class="okbox" style="background:#E7EFE9">' + esc(q.explain) + '</div>' : '') +
        (!state.user ? '<p class="mut">سجّل دخول عشان إجابتك تتحسب نقط.</p>' : '') + '</div>';
    }
    var board = state.board === false ? '<div class="card mut">سجّل دخول عشان تشوف الترتيب وتدخل المنافسة.</div>' : state.board === null || state.board === undefined ? spinner() :
      (state.board.length ? '<div class="card" style="padding:6px 12px">' + state.board.map(function (r, i) {
        var me = state.user && r.uid === state.user.uid;
        return '<div class="row" style="gap:8px;padding:9px 6px;font-size:14px;border-bottom:1px solid #EEE8DC' + (me ? ';background:#FFF7E0;border-radius:8px' : '') + '"><b style="width:26px;color:#084523">' + (i + 1) + '</b><span class="grow">' + esc(me ? 'إنت' : r.name || 'متدرب') + '</span><b>' + (r.points || 0) + '</b></div>';
      }).join('') + '</div>' : '<div class="card mut">لسه محدش جاوب. كن الأول!</div>');
    var sc = state.score || {};
    return header('سؤال اليوم', state.user ? '<span class="badge" style="font-size:12px;padding:6px 10px">' + (sc.streak || 0) + ' أيام متتالية</span>' : '') + body +
      '<div class="row" style="justify-content:space-between"><h2>الترتيب</h2><span class="mut" style="font-size:11px">' + (state.rank ? 'ترتيبك #' + state.rank : '') + '</span></div>' + board;
  };

  S.notifs = function () {
    var list = state.notifs.length ? state.notifs : D.notifications.map(function (n) { return { t: n.t, ts: 0 }; });
    setTimeout(function () { store('cc_notif_seen', String(Date.now())); }, 500);
    return header('الإشعارات') + pushCard(true) + list.map(function (n) {
      var d = n.ts ? new Date(n.ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) : '';
      return '<div class="card row" style="gap:10px;align-items:flex-start">' + ic('bell', '#084523', 20) + '<div class="grow"><div style="font-size:14px;line-height:1.7">' + esc(n.t) + '</div>' + (d ? '<div class="mut" style="font-size:11px">' + d + '</div>' : '') + '</div></div>';
    }).join('');
  };

  // ---------- actions ----------
  function compress(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1000, w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var q = 0.7, out = c.toDataURL('image/jpeg', q);
        while (out.length > 700000 && q > 0.3) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
        cb(out);
      };
      img.onerror = function () { toast('الصورة مش مقروءة، جرّب صورة تانية'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  function submitCart() {
    var F = fb();
    if (!F || !state.user || !state.cart.length) return;
    if (!state.receipt) { toast('ارفع صورة التحويل الأول'); return; }
    var ref = (document.getElementById('pay_ref').value || '').trim();
    var total = state.cart.reduce(function (s, x) { return s + num(x.price); }, 0);
    state.busy = true; rerender();
    var p = state.profile || {};
    F.fs.addDoc(F.fs.collection(F.db, 'payments'), {
      uid: state.user.uid, email: state.user.email, name: p.name || state.user.displayName || '', phone: p.phone || '',
      items: state.cart, total: total, method: state.method, ref: ref, receipt: state.receipt,
      status: 'pending', createdAt: F.fs.serverTimestamp()
    }).then(function (r) {
      state.payments = (state.payments || []).concat([{ id: r.id, items: state.cart, total: total, status: 'pending' }]);
      state.cart = []; saveCart(); state.receipt = ''; state.busy = false; toast('طلبك اتبعت للمراجعة'); location.hash = '#/me';
    }).catch(function (e) { state.busy = false; fail(e); rerender(); });
  }
  // ---------- الإحصائيات: دخول الأجهزة وفتح ملفات المكتبة ----------
  function devId() { var d = store('cc_dev'); if (!d) { d = Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4); store('cc_dev', d); } return d; }
  function trackVisit(u) {
    var F = fb(); if (!F) return;
    var day = today(), uid = u ? u.uid : '', mark = day + '|' + uid, prev = store('cc_vday') || '';
    if (prev === mark) return;
    var ref = F.fs.doc(F.db, 'visits', day + '_' + devId());
    var p = (prev === day + '|' && uid) ? F.fs.updateDoc(ref, { uid: uid, at: F.fs.serverTimestamp() }) : F.fs.setDoc(ref, { date: day, uid: uid, at: F.fs.serverTimestamp() });
    p.then(function () { store('cc_vday', mark); }).catch(function () {});
    if (uid) F.fs.updateDoc(F.fs.doc(F.db, 'users', uid), { lastSeen: F.fs.serverTimestamp() }).catch(function () {});
  }
  function trackOpen(svc, id) {
    var F = fb(); if (!F || svc !== 'library') return;
    var c = cat(svc), it = c && (c.items || []).filter(function (x) { return x.id === id; })[0];
    F.fs.addDoc(F.fs.collection(F.db, 'opens'), { svc: svc, item: id, title: it ? String(it.t || '') : '', uid: state.user ? state.user.uid : '', date: today(), at: F.fs.serverTimestamp() }).catch(function () {});
  }
  function itemTap(svc, id) {
    var c = cat(svc), it = c && (c.items || []).filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    if (!num(it.price)) { if (it.url) trackOpen(svc, id); openFile(it.url); return; }
    if (ownsItem(svc, id)) {
      loadPaidItem(svc, id, function (d) { if (d && d.url) { trackOpen(svc, id); openFile(d.url); } else if (d && d.note) toast(d.note); else toast('المركز هيتواصل معاك بالتفاصيل'); });
      return;
    }
    if (!state.user) { location.hash = '#/login'; return; }
    if (pendingKey(svc, id)) { toast('الطلب ده قيد المراجعة'); return; }
    if (inCart(svc, '*')) { toast('الباقة الكاملة في السلة وبتشمل ده'); return; }
    if (inCart(svc, id)) state.cart = state.cart.filter(function (x) { return !(x.svc === svc && x.id === id); });
    else state.cart.push({ svc: svc, id: id, t: (c.title + ' — ' + it.t), price: num(it.price) });
    saveCart(); rerender();
  }
  function saveProfile() {
    var F = fb(); if (!F || !state.user) return;
    var v = function (id) { var el = document.getElementById(id); return el ? (el.value || '').trim() : ''; };
    var data = { name: v('pf_name'), phone: v('pf_phone'), job: v('pf_job'), gov: v('pf_gov'), company: v('pf_company'), notify: document.getElementById('pf_notify').checked, email: state.user.email, updatedAt: F.fs.serverTimestamp() };
    if (data.name.length < 3) { toast('اكتب اسمك بالكامل'); return; }
    if (!/^[0-9+\s]{10,15}$/.test(data.phone)) { toast('اكتب رقم موبايل صحيح'); return; }
    var isNew = state.profile && state.profile._new;
    if (isNew) data.createdAt = F.fs.serverTimestamp();
    state.busy = true; rerender();
    F.fs.setDoc(F.fs.doc(F.db, 'users', state.user.uid), data, { merge: true }).then(function () {
      var purchases = state.profile && state.profile.purchases;
      state.profile = Object.assign({}, data, purchases ? { purchases: purchases } : {});
      store('cc_name', data.name);
      if (state.score && state.score.lastDate) F.fs.updateDoc(F.fs.doc(F.db, 'scores', state.user.uid), { name: data.name }).catch(function () {});
      state.busy = false; toast('اتحفظ'); location.hash = '#/me';
    }).catch(function (e) { state.busy = false; fail(e); rerender(); });
  }

  function answer(i) {
    var F = fb(), q = state.daily;
    if (!q) return;
    if (!state.user) { location.hash = '#/login'; return; }
    if (state.answered && state.answered.date === today()) return;
    var date = today(), correct = i === q.correct, sc = state.score || { points: 0, streak: 0 };
    var gain = correct ? 10 : 0;
    var next = { name: (state.profile && state.profile.name) || state.user.displayName || 'متدرب', points: (sc.points || 0) + gain, streak: sc.lastDate === yesterday() ? (sc.streak || 0) + 1 : 1, lastDate: date };
    var b = F.fs.writeBatch(F.db);
    b.set(F.fs.doc(F.db, 'answers', state.user.uid + '_' + date), { uid: state.user.uid, date: date, choice: i, correct: correct, at: F.fs.serverTimestamp() });
    b.set(F.fs.doc(F.db, 'scores', state.user.uid), next);
    b.commit().then(function () {
      state.answered = { date: date, choice: i, correct: correct }; state.score = next; state.board = undefined; state.daily = q;
      toast(correct ? 'إجابة صح! +10 نقط' : 'إجابة غلط، شوف الإجابة الصح');
      loadRank();
      var F2 = fb();
      F2.fs.getDocs(F2.fs.query(F2.fs.collection(F2.db, 'scores'), F2.fs.orderBy('points', 'desc'), F2.fs.limit(10))).then(function (qs) { state.board = qs.docs.map(function (d) { var x = d.data(); x.uid = d.id; return x; }); rerender(); });
      rerender();
    }).catch(fail);
  }

  // ---------- router ----------
  var TABS = [
    { r: 'home', l: 'الرئيسية', i: 'home' },
    { r: 'courses', l: 'الكورسات', i: 'book' },
    { r: 'assess', l: 'التقييم', i: 'check' },
    { r: 'videos', l: 'فيديوهات', i: 'play' },
    { r: 'me', l: 'حسابي', i: 'user' }
  ];
  // ---------- مشاركة البرنامج ----------
  var APP_URL = 'https://capitalcenter-hse.web.app';
  var APP_TXT = 'تطبيق Capital Center HSE للسلامة والصحة المهنية: كورسات، مكتبة ملفات، أدوات سلامة ومقالات. حمّله من هنا:';
  function shareBox(open) {
    var g = document.getElementById('sharebox');
    if (!open) { if (g) g.remove(); return; }
    if (g) return;
    g = document.createElement('div'); g.id = 'sharebox';
    g.innerHTML = '<div data-act="shareclose" style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:62"></div>' +
      '<div role="dialog" aria-modal="true" aria-labelledby="sb_t" style="position:fixed;left:0;right:0;bottom:0;z-index:63;max-width:560px;margin:0 auto;background:#fff;border-radius:24px 24px 0 0;padding:22px 20px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;text-align:center">' +
      '<img src="icon-192.png" alt="" style="width:56px;height:56px;border-radius:14px;margin:0 auto" onerror="this.remove()">' +
      '<b id="sb_t" style="font-size:19px;color:#084523">شارك البرنامج</b>' +
      '<div class="mut" style="font-size:14px">ابعت البرنامج لأصحابك وزمايلك في الشغل</div>' +
      '<div class="row" style="gap:8px;border:1.5px solid #D9D2C3;border-radius:12px;padding:6px 6px 6px 12px;background:#FBF9F4"><span class="grow" dir="ltr" style="text-align:left;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + APP_URL.replace('https://', '') + '</span>' +
      '<button class="pick" style="height:38px;padding:0 14px;font-size:13px;flex:none" data-act="copy" data-v="' + APP_URL + '">نسخ</button></div>' +
      '<button class="btn" data-act="sharedo" style="background:#084523;color:#fff">مشاركة</button>' +
      '<button class="btn" data-act="shareclose" style="background:transparent;color:#084523">إغلاق</button></div>';
    document.body.appendChild(g);
  }
  // ---------- تقييم البرنامج ----------
  var RLBL = ['', 'سيء', 'مقبول', 'كويس', 'كويس جداً', 'ممتاز'];
  function maybeRate() {
    var F = fb(), u = state.user;
    if (!F || !u || !state.profile || !state.profile.phone || state.rateChecked) return;
    if (Number(store('cc_opens') || 0) < 2 || store('cc_rated') === u.uid) return;
    state.rateChecked = true;
    F.fs.getDoc(F.fs.doc(F.db, 'ratings', u.uid)).then(function (d) {
      if (d.exists()) { store('cc_rated', u.uid); return; }
      if (state.user && state.user.uid === u.uid) { state.rateOpen = true; drawRate(); }
    }).catch(function () { state.rateChecked = false; });
  }
  function drawRate() {
    var g = document.getElementById('ratebox'), show = state.rateOpen && state.user;
    if (!show) { if (g) g.remove(); return; }
    if (g) return;
    g = document.createElement('div'); g.id = 'ratebox';
    var st = ''; for (var i = 1; i <= 5; i++) st += '<button data-act="rstar" data-v="' + i + '" aria-label="' + i + ' من 5 نجوم" style="border:0;background:none;font-size:40px;line-height:1;padding:0 3px;cursor:pointer;color:#D9D2C3">★</button>';
    g.innerHTML = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:70"></div>' +
      '<div role="dialog" aria-modal="true" aria-labelledby="r_t" style="position:fixed;z-index:71;left:16px;right:16px;top:50%;transform:translateY(-50%);max-width:440px;margin:0 auto;background:#fff;border-radius:22px;padding:22px 18px;display:flex;flex-direction:column;gap:8px">' +
      '<b id="r_t" style="font-size:19px;color:#084523;text-align:center">قيّم البرنامج</b>' +
      '<div dir="ltr" style="display:flex;justify-content:center" id="r_st">' + st + '</div>' +
      '<div id="r_lbl" style="text-align:center;font-size:13px;color:#7A5600;min-height:20px">اختار عدد النجوم</div>' +
      '<div style="border-top:1px dashed #E0D8C6;margin:4px 0"></div>' +
      '<b style="font-size:15px;color:#084523">رأيك يهمنا</b>' +
      '<textarea id="r_txt" maxlength="1000" placeholder="اكتب رأيك أو اقتراحك (اختياري)" style="min-height:80px;border:1.5px solid #D9D2C3;border-radius:12px;padding:10px;font-family:inherit;font-size:15px;resize:vertical"></textarea>' +
      '<button class="btn" id="r_send" data-act="rsend" style="background:#084523;color:#fff">إرسال التقييم</button></div>';
    document.body.appendChild(g);
  }
  function shareIt(text, url) {
    var d = { title: 'Capital Center HSE', text: text }; if (url) d.url = url;
    if (navigator.share) { navigator.share(d).catch(function () {}); return; }
    var all = text + (url ? '\n' + url : '');
    (navigator.clipboard ? navigator.clipboard.writeText(all) : Promise.reject()).then(function () { toast('اتنسخ، الصقه في أي مكان'); }).catch(function () { toast('مش قادر أشارك من هنا'); });
  }
  function trackArt(id) {
    var F = fb(), u = state.user;
    if (!F || !u || state.artSeen[id]) return;
    state.artSeen[id] = 1;
    var ref = F.fs.doc(F.db, 'artViews', id + '_' + u.uid);
    F.fs.runTransaction(F.db, function (tx) {
      return tx.get(ref).then(function (d) {
        if (d.exists()) tx.update(ref, { n: (d.data().n || 0) + 1, last: F.fs.serverTimestamp() });
        else tx.set(ref, { art: id, uid: u.uid, n: 1, first: F.fs.serverTimestamp(), last: F.fs.serverTimestamp() });
      });
    }).catch(function (e) { console.warn('artview', e); });
  }
  // ---------- لازم تسجيل دخول ----------
  var OPEN = ['home', 'login', 'setup'];
  function isGuest() {
    if (state.user) return false;
    if (!state.authKnown) { try { if (localStorage.getItem('cc_acct')) return false; } catch (e) {} }
    return true;
  }
  function drawGate() {
    var g = document.getElementById('gate'), show = state.gate && isGuest();
    if (!show) { if (g) g.remove(); return; }
    if (g) return;
    g = document.createElement('div'); g.id = 'gate';
    g.innerHTML = '<div data-act="gateclose" style="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:60"></div>' +
      '<div role="dialog" aria-modal="true" aria-labelledby="gate_t" style="position:fixed;left:0;right:0;bottom:0;z-index:61;max-width:560px;margin:0 auto;background:#fff;border-radius:24px 24px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;text-align:center">' +
      '<b id="gate_t" style="font-size:19px;color:#084523">سجّل دخول الأول</b>' +
      '<div class="mut" style="font-size:14px;line-height:1.8">علشان تقدر تستخدم البرنامج وتفتح الكورسات والمكتبة والأدوات والمقالات</div>' +
      '<button class="btn" data-act="signin" style="background:#fff;border:1.5px solid #D6CEBB;color:#1B1B1B;height:54px"><svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> الدخول بحساب جوجل</button>' +
      '<button class="btn" data-act="gateclose" style="background:transparent;color:#084523">مش دلوقتي</button></div>';
    document.body.appendChild(g);
    var b = g.querySelector('[data-act=signin]'); if (b) b.focus();
  }
  document.addEventListener('click', function (e) {
    if (!isGuest()) return;
    var t = e.target.closest('a[href],[data-act]');
    if (!t || t.closest('#gate') || t.closest('#sharebox')) return;
    var act = t.getAttribute('data-act') || '', href = t.getAttribute('href') || '';
    if (act === 'signin' || act === 'back' || act === 'shareapp') return;
    if (!act && (href === '#/login' || href === '#/home' || href === '#/' || href.indexOf('#/') !== 0 && href.indexOf('#') === 0)) return;
    e.preventDefault(); e.stopPropagation();
    state.gate = true;
    state.gateNext = href.indexOf('#/') === 0 ? href : (act === 'go' && v0(t)) || '';
    drawGate();
  }, true);
  function v0(t) { var v = t.getAttribute('data-v') || ''; return v.indexOf('#/') === 0 ? v : ''; }
  function cur() { return (location.hash.replace(/^#\/?/, '') || 'home').split('/')[0]; }
  function route() {
    var parts = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
    var name = parts[0];
    if (name === 'assess') { history.replaceState(null, '', '#/home'); openPlatform(); name = 'home'; }
    if (name === 'profile') name = 'me';
    if (isGuest() && OPEN.indexOf(name) < 0) { state.gate = true; state.gateNext = location.hash; history.replaceState(null, '', '#/home'); name = 'home'; parts = ['home']; }
    var fn = S[name] || S.home;
    screen.innerHTML = fn(parts[1], parts[2]);
    var main = TABS.some(function (t) { return t.r === name; });
    tabsEl.classList.toggle('hidden', !main || name === 'login');
    var cb = document.getElementById('cartbar');
    if (cb) {
      var showBar = state.cart.length && ['library', 'svc', 'services', 'courses', 'course'].indexOf(name) >= 0;
      cb.classList.toggle('hidden', !showBar);
      if (showBar) cb.innerHTML = '<span>' + state.cart.length + ' في السلة · ' + money(state.cart.reduce(function (s2, x) { return s2 + num(x.price); }, 0)) + '</span><span>ادفع ←</span>';
    }
    tabsEl.innerHTML = TABS.map(function (t) { return (t.r === 'me' ? '<a role="button" tabindex="0" style="cursor:pointer" data-act="shareapp" aria-label="مشاركة البرنامج">' + ic('share') + 'مشاركة</a>' : '') + '<a href="#/' + t.r + '" class="' + (t.r === name ? 'on' : '') + '">' + ic(t.i) + t.l + '</a>'; }).join('');
    drawQR(); drawGate(); drawRate();
  }
  function rerender() { var y = screen.scrollTop; route(); screen.scrollTop = y; }
  function drawQR() {
    if (!window.qrcode) return;
    document.querySelectorAll('.qrbox').forEach(function (el) {
      if (el.firstChild) return;
      var qr = window.qrcode(0, 'M'); qr.addData(D.verifyBase + '?id=' + el.getAttribute('data-id')); qr.make();
      el.innerHTML = qr.createSvgTag({ cellSize: 2, margin: 2, scalable: true });
      var svg = el.querySelector('svg'); if (svg) { svg.setAttribute('width', '72'); svg.setAttribute('height', '72'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR code للشهادة'); }
    });
  }

  document.addEventListener('input', function (e) {
    var k = e.target && e.target.getAttribute && e.target.getAttribute('data-num');
    if (!k) return;
    state[k] = e.target.value;
    var o = document.getElementById('calcout');
    if (o && CALC[o.getAttribute('data-c')]) o.innerHTML = CALC[o.getAttribute('data-c')]();
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'receipt' && e.target.files && e.target.files[0]) {
      compress(e.target.files[0], function (url) { state.receipt = url; var ref = document.getElementById('pay_ref'); var keep = ref ? ref.value : ''; rerender(); var r2 = document.getElementById('pay_ref'); if (r2) r2.value = keep; });
    }
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act'), v = el.getAttribute('data-v');
    if (act === 'back') { if (history.length > 1) history.back(); else location.hash = '#/home'; }
    else if (act === 'go') location.hash = v;
    else if (act === 'wa') wa('السلام عليكم، عندي استفسار');
    else if (act === 'platform') openPlatform();
    else if (act === 'ext') openExt(v);
    else if (act === 'file') openFile(v);
    else if (act === 'yt') openExt('https://www.youtube.com/watch?v=' + v);
    else if (act === 'vcat') { state.vcat = v; state.vcatk = el.getAttribute('data-k'); rerender(); }
    else if (act === 'lib') { state.libTab = v; rerender(); }
    else if (act === 'set') { state[el.getAttribute('data-k')] = Number(v); rerender(); }
    else if (act === 'sets') { var sk = el.getAttribute('data-k'); state[sk] = v; if (sk === 'din') state.dmm = ''; rerender(); }
    else if (act === 'artcat') { state.artCat = v; rerender(); }
    else if (act === 'artshare') { var sa = (state.articles || []).filter(function (x) { return x.id === v; })[0]; if (sa) shareIt(sa.title, location.origin + location.pathname + '#/article/' + v); }
    else if (act === 'wa-calc') { var co = document.getElementById('calcout'); if (co) shareIt('نتيجة من أدوات السلامة في تطبيق Capital Center HSE:\n' + co.innerText.replace(/\n{2,}/g, '\n'), location.origin + '/'); }
    else if (act === 'method') { state.method = v; document.querySelectorAll('[data-act=method]').forEach(function (b) { b.classList.toggle('on', b === el); }); }
    else if (act === 'mode') { state.mode = v; document.querySelectorAll('[data-act=mode]').forEach(function (b) { b.classList.toggle('on', b === el); }); }
    else if (act === 'ipgo') { state.method = 'إنستاباي'; }
    else if (act === 'copym') { state.method = el.getAttribute('data-m') || state.method; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast('اتنسخ'); }).catch(function () { toast(v); }); }
    else if (act === 'pushon') {
      var FP = fb();
      if (!FP || !FP.enablePush) { toast('استنى ثانية وجرّب تاني'); return; }
      FP.enablePush(state.user && state.user.uid, true).then(function (r) {
        toast(r === 'granted' ? 'تمام، الإشعارات اتفعّلت ✓' : r === 'denied' ? 'الإشعارات اترفضت من المتصفح' : r === 'unsupported' ? 'الجهاز ده مش بيدعم الإشعارات' : 'حصلت مشكلة، جرّب تاني');
        rerender();
      });
    }
    else if (act === 'pushlater') { store('cc_push_later', String(Date.now())); rerender(); }
    else if (act === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast('اتنسخ'); }).catch(function () { toast(v); }); }
    else if (act === 'signin') {
      if (!fb()) { toast('محتاج إنترنت عشان تسجّل دخول'); return; }
      fb().signIn().catch(function (err) { if (err && err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') fail(err); });
    }
    else if (act === 'rstar') { state.rStars = Number(v); document.querySelectorAll('#r_st [data-act=rstar]').forEach(function (b) { b.style.color = Number(b.getAttribute('data-v')) <= state.rStars ? '#F2B21B' : '#D9D2C3'; }); var rl = document.getElementById('r_lbl'); if (rl) rl.textContent = RLBL[state.rStars]; }
    else if (act === 'rsend') {
      if (!state.rStars) { toast('اختار عدد النجوم الأول'); return; }
      var FR = fb(), ru = state.user; if (!FR || !ru) return;
      el.disabled = true; el.textContent = 'بيبعت…';
      var rt = document.getElementById('r_txt');
      FR.fs.setDoc(FR.fs.doc(FR.db, 'ratings', ru.uid), { uid: ru.uid, stars: state.rStars, text: rt ? rt.value.trim().slice(0, 1000) : '', at: FR.fs.serverTimestamp() }).then(function () {
        store('cc_rated', ru.uid); state.rateOpen = false; drawRate(); toast('شكراً على تقييمك');
      }).catch(function (e) { if (e && e.code === 'permission-denied') { store('cc_rated', ru.uid); state.rateOpen = false; drawRate(); return; } el.disabled = false; el.textContent = 'إرسال التقييم'; fail(e); });
    }
    else if (act === 'shareapp') shareBox(true);
    else if (act === 'shareclose') shareBox(false);
    else if (act === 'sharedo') shareIt(APP_TXT, APP_URL);
    else if (act === 'gateclose') { state.gate = false; state.gateNext = ''; drawGate(); }
    else if (act === 'signout') { fb() && fb().signOut().then(function () { location.hash = '#/home'; }); }
    else if (act === 'saveprofile') saveProfile();
    else if (act === 'item') itemTap(el.getAttribute('data-s'), v);
    else if (act === 'cfilter') { state.cfilter = v; rerender(); }
    else if (act === 'bundle') {
      if (!state.user) { location.hash = '#/login'; return; }
      var bc = cat(v);
      if (inCart(v, '*')) state.cart = state.cart.filter(function (x) { return !(x.svc === v && x.id === '*'); });
      else { state.cart = state.cart.filter(function (x) { return x.svc !== v; }); state.cart.push({ svc: v, id: '*', t: bc.title + ' — الباقة كاملة', price: num(bc.bundle.price) }); }
      saveCart(); rerender();
    }
    else if (act === 'rmcart') { state.cart.splice(Number(v), 1); saveCart(); rerender(); }
    else if (act === 'selbatch') { state.selBatch = v; rerender(); }
    else if (act === 'selplan') { state.selPlan = v; rerender(); }
    else if (act === 'addcourse') { if (!state.user) { location.hash = '#/login'; return; } state.enStep = 1; state.receipt = ''; location.hash = '#/enroll/' + v + '__' + state.selBatch; }
    else if (act === 'payinst') { state.enStep = 2; state.receipt = ''; location.hash = '#/enroll/' + v + '/inst'; }
    else if (act === 'enroll1') enroll1(v);
    else if (act === 'enroll2') enroll2(v, el.getAttribute('data-m'));
    else if (act === 'enback') { state.enStep = 1; rerender(); }
    else if (act === 'submitcart') submitCart();
    else if (act === 'answer') answer(Number(v));
    else if (act === 'book') {
      var n = (document.getElementById('bk_name').value || '').trim();
      var p = (document.getElementById('bk_phone').value || '').trim();
      if (!n || !p) { toast('اكتب اسمك ورقم موبايلك الأول'); return; }
      store('cc_name', n);
      wa('السلام عليكم، عايز أحجز كورس ' + v + '\nالاسم: ' + n + '\nالموبايل: ' + p + '\nالنظام: ' + state.mode);
    }
    else if (act === 'wa-risk') {
      var sc = state.l * state.s;
      shareIt('نتيجة تقييم مخاطر من تطبيق Capital Center HSE:\nالاحتمالية ' + state.l + ' × الشدة ' + state.s + ' = ' + sc + ' (' + band(sc).level + ')', location.origin + '/');
    }
  });

  window.addEventListener('hashchange', route);
  window.appBack = function () { if (document.getElementById('ratebox')) return true; if (document.getElementById('sharebox')) { shareBox(false); return true; } if (document.getElementById('gate')) { state.gate = false; state.gateNext = ''; drawGate(); return true; } if (cur() === 'home') return false; history.back(); return true; };

  function onFb() { loadContent(); loadVideos(); if (window.FB.ready) loadUser(window.FB.user); }
  if (window.FB) onFb(); else window.addEventListener('fb-ready', onFb, { once: true });
  window.addEventListener('fb-auth', function (e) { loadUser(e.detail); });
  if (!window.FB) loadVideos();

  try { if (!sessionStorage.getItem('cc_sess')) { sessionStorage.setItem('cc_sess', '1'); store('cc_opens', String(Number(store('cc_opens') || 0) + 1)); } } catch (e) {}
  try { state.cart = JSON.parse(store('cc_cart') || '[]').filter(function (x) { return x.svc !== 'course'; }); } catch (e) { state.cart = []; }
  route();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) { navigator.serviceWorker.register('sw.js').catch(function () {}); }
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  if (isIOS && !standalone && !store('cc_ios_hint')) {
    setTimeout(function () {
      var h = document.createElement('div'); h.className = 'toast';
      h.style.cssText = 'bottom:auto;top:calc(12px + env(safe-area-inset-top));width:88%;line-height:1.7;text-align:center';
      h.innerHTML = 'ثبّت التطبيق: دوس على زرار <b>المشاركة</b> تحت، وبعدين <b>إضافة إلى الشاشة الرئيسية</b>';
      h.onclick = function () { h.remove(); }; document.body.appendChild(h); store('cc_ios_hint', '1');
      setTimeout(function () { h.remove(); }, 9000);
    }, 2000);
  }
  setTimeout(function () { var sp = document.getElementById('splash'); if (!sp) return; sp.style.opacity = '0'; setTimeout(function () { sp.remove(); }, 400); }, 1300);
})();
