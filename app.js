(function () {
  'use strict';
  var D = window.APP_DATA;
  var screen = document.getElementById('screen');
  var tabsEl = document.getElementById('tabs');
  var state = {
    vcat: 'all', libTab: 'files', mode: 'حضوري', l: 3, s: 4, w: 5, legs: 2, a: 60, swl: 5,
    user: null, profile: null, score: null, rank: null, certs: null, payments: null,
    notifs: [], paid: {}, daily: undefined, answered: null, board: null, receipt: '', method: 'إنستاباي', busy: false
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
  function service(id) { return (D.services || []).filter(function (s) { return s.id === id; })[0]; }
  function owns(id) { return !!(state.profile && state.profile.purchases && state.profile.purchases[id]); }
  function price(s) { return s && s.price ? esc(s.price) + ' ج.م' : 'السعر بيتحدد قريباً'; }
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
  function unread() {
    var seen = Number(store('cc_notif_seen') || 0);
    return state.notifs.filter(function (n) { return n.ts > seen; }).length;
  }

  // ---------- data loading ----------
  function loadContent() {
    var F = fb(); if (!F) return;
    F.fs.getDoc(F.fs.doc(F.db, 'content', 'main')).then(function (d) {
      if (d.exists()) { var c = d.data(); Object.keys(c).forEach(function (k) { if (c[k] !== undefined && c[k] !== null && c[k] !== '') D[k] = c[k]; }); rerender(); }
    }).catch(function (e) { console.warn('content', e); });
    F.fs.getDocs(F.fs.query(F.fs.collection(F.db, 'notifications'), F.fs.orderBy('createdAt', 'desc'), F.fs.limit(20))).then(function (qs) {
      state.notifs = qs.docs.map(function (d) { var x = d.data(); return { t: x.t, ts: x.createdAt && x.createdAt.toMillis ? x.createdAt.toMillis() : 0 }; });
      rerender();
    }).catch(function (e) { console.warn('notifs', e); });
  }

  function loadUser(u) {
    state.user = u; state.profile = null; state.score = null; state.rank = null; state.certs = null; state.payments = null; state.paid = {}; state.answered = null; state.daily = undefined; state.board = undefined;
    var F = fb();
    if (!u || !F) { rerender(); return; }
    F.fs.getDoc(F.fs.doc(F.db, 'users', u.uid)).then(function (d) {
      state.profile = d.exists() ? d.data() : { name: u.displayName || '', email: u.email, _new: true };
      if (!state.profile.phone && cur() !== 'setup') location.hash = '#/setup';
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
  function loadPaid(id) {
    var F = fb(); if (!F || state.paid[id] !== undefined) return;
    state.paid[id] = null;
    F.fs.getDoc(F.fs.doc(F.db, 'paid', id)).then(function (d) { state.paid[id] = d.exists() ? d.data() : { items: [] }; rerender(); })
      .catch(function () { state.paid[id] = { items: [], denied: true }; rerender(); });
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
    if (/lift|رفع|ونش|crane|sling/.test(s)) return 'lifting';
    if (/coshh|sds|hmis|chemical|كيم/.test(s)) return 'chem';
    if (/confined|مغلق/.test(s)) return 'confined';
    if (/drill|emergency|طوارئ|fire|حريق/.test(s)) return 'emergency';
    if (/harness|scaffold|grinder|حزام|سقال|صاروخ/.test(s)) return 'equip';
    if (/risk|مخاطر|jsa|accident|حوادث/.test(s)) return 'risk';
    return 'basics';
  }
  function loadVideos() {
    var cached = store('cc_yt');
    if (cached) { try { var c = JSON.parse(cached); if (Date.now() - c.at < 3 * 3600 * 1000 && c.list.length) { D.videos = c.list; return; } } catch (e) {} }
    if (!window.fetch) return;
    var key = (window.FB && window.FB.apiKey) || D.ytKey;
    var ch = D.youtube.split('/channel/')[1];
    if (!key || !ch) return;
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
  }

  // ---------- screens ----------
  var S = {};

  S.home = function () {
    var n = unread();
    var acct = state.user
      ? '<a class="iconbtn" href="#/me" aria-label="حسابي" style="background:#084523;color:#F2B21B;font-weight:800">' + esc((state.profile && state.profile.name || state.user.displayName || 'م').charAt(0)) + '</a>'
      : '<a class="btn line" href="#/login" style="width:auto;height:44px;padding:0 14px;font-size:13px">دخول</a>';
    var fresh = (D.videos || []).filter(function (v) { return v.at && Date.now() - Date.parse(v.at) < 7 * 864e5; }).length;
    return '' +
      '<header class="row" style="gap:10px"><img src="logo-full.png" alt="Capital Center HSE" style="height:46px"><div class="grow"></div>' +
      '<a class="iconbtn" href="#/notifs" aria-label="الإشعارات">' + ic('bell', '#084523') + (n ? '<span class="dot"></span>' : '') + '</a>' + acct + '</header>' +
      '<section class="hero"><div class="en">CAPITAL CENTER OF HSE</div><div class="sub">Training &amp; Consulting Company</div>' +
      '<p>مركز تدريب في السلامة والصحة المهنية منذ 2018 — كورسات، تقييمات، ملفات تعليمية واستشارات.</p>' +
      '<div class="row" style="gap:8px"><button class="btn gold" data-act="wa">اسأل على واتساب</button><button class="btn ghost" data-act="platform">ابدأ التقييم</button></div></section>' +
      '<a class="card row" href="#/daily" style="background:#FFF7E0;border:1.5px solid #E3B341">' + ic('q', '#7A5600', 30) + '<div class="grow"><b style="font-size:15px;color:#7A5600">سؤال اليوم</b><div class="mut">جاوب واكسب نقط وادخل ترتيب الشهر</div></div>' + ic('back', '#7A5600', 18).replace('M9 6l6 6-6 6', 'M15 6l-6 6 6 6') + '</a>' +
      '<div class="grid4">' + D.stats.map(function (s) { return '<div class="stat"><b>' + esc(s.n) + '</b><span>' + esc(s.l) + '</span></div>'; }).join('') + '</div>' +
      '<h2>وصول سريع</h2><div class="grid2">' +
      '<a class="tile" href="#/courses">' + ic('book', '#084523', 26) + '<b>الكورسات</b><span>دورات معتمدة NASP</span></a>' +
      '<button class="tile" style="border:0;text-align:right" data-act="platform">' + ic('check', '#084523', 26) + '<b>منصة التقييم</b><span>اختبر مستواك واعرف درجتك</span></button>' +
      '<a class="tile" href="#/videos">' + ic('play', '#084523', 26) + '<b>خمسينة HSE</b><span>' + (fresh ? fresh + ' فيديو جديد' : 'فيديوهات الـ5 دقايق') + '</span></a>' +
      '<a class="tile" href="#/tools">' + ic('calc', '#084523', 26) + '<b>أدوات السلامة</b><span>مصفوفة 5×5 وحاسبة الرفع</span></a>' +
      '<a class="tile" href="#/library">' + ic('file', '#084523', 26) + '<b>المكتبة</b><span>ملفات وأسئلة مقابلات</span></a>' +
      '<a class="tile" href="#/services">' + ic('star', '#084523', 26) + '<b>الخدمات المميزة</b><span>اختبارات، شهادات، استشارات</span></a>' +
      '</div>' +
      '<a class="btn line" href="#/about">عن المركز والتواصل</a>';
  };

  S.courses = function () {
    return '<h1>الكورسات</h1>' +
      D.courses.map(function (c, i) {
        return '<a class="card row" href="#/course/' + esc(c.id) + '"><div class="num">' + (i + 1) + '</div><div class="grow"><div class="ltr" style="font-weight:700;font-size:15px">' + esc(c.en) + '</div><div class="mut" style="font-size:11px">' + esc(c.ar) + '</div></div><span class="badge' + (c.badge === 'NASP' ? '' : ' cap') + '">' + esc(c.badge) + '</span></a>';
      }).join('') +
      '<p class="mut">NASP: جهة اعتماد أمريكية للسلامة والصحة المهنية. اضغط على أي كورس للتفاصيل والحجز.</p>' +
      '<h2>المدربين</h2>' +
      D.trainers.map(function (t) {
        return '<div class="card row"><div class="avatar">' + esc(t.name.charAt(0)) + '</div><div class="grow"><div style="font-weight:700;font-size:14px">' + esc(t.name) + '</div><div class="mut" style="font-size:11px">' + esc(t.bio) + '</div></div></div>';
      }).join('') +
      '<button class="btn gold" data-act="wa">احجز مكانك على واتساب</button>';
  };

  S.course = function (id) {
    var c = D.courses.filter(function (x) { return x.id === id; })[0] || D.courses[0];
    var info = [];
    if (c.duration) info.push('المدة: ' + c.duration);
    info.push('حضوري / أونلاين');
    var facts = '';
    if (c.trainer || c.nextBatch) {
      facts = '<div class="grid2">' +
        (c.trainer ? '<div class="card"><div class="mut">المدرب</div><b>' + esc(c.trainer) + '</b></div>' : '') +
        (c.nextBatch ? '<div class="card"><div class="mut">الدفعة الجاية</div><b>' + esc(c.nextBatch) + '</b></div>' : '') + '</div>';
    }
    var p = state.profile || {};
    return header('تفاصيل الكورس') +
      '<section class="hero"><div class="row" style="justify-content:space-between"><div class="en" style="font-size:22px">' + esc(c.en) + '</div><span class="badge" style="background:#F2B21B;color:#084523">' + esc(c.badge) + '</span></div>' +
      '<div style="font-size:13px;color:#DDE7E0">' + esc(c.ar) + '</div>' +
      '<div class="row" style="gap:6px;font-size:12px;font-weight:700;margin-top:4px">' + info.map(function (s) { return '<span style="background:#1F5A3A;padding:4px 10px;border-radius:10px">' + esc(s) + '</span>'; }).join('') + '</div></section>' +
      (c.topics && c.topics.length ? '<div class="card"><div style="font-weight:800;font-size:14px;color:#084523;margin-bottom:4px">هتتعلم إيه</div><ul class="topics">' + c.topics.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '') +
      facts +
      '<div class="card" style="display:flex;flex-direction:column;gap:10px"><div style="font-weight:800;font-size:14px;color:#084523">احجز مكانك</div>' +
      '<label class="f">الاسم<input class="f" id="bk_name" value="' + esc(p.name || store('cc_name')) + '" placeholder="اسمك بالكامل"></label>' +
      '<label class="f">رقم الموبايل<input class="f" id="bk_phone" dir="ltr" inputmode="tel" value="' + esc(p.phone || '') + '" placeholder="01xxxxxxxxx" style="text-align:right"></label>' +
      '<div class="seg">' + ['حضوري', 'أونلاين'].map(function (m) { return '<button data-act="mode" data-v="' + m + '" class="' + (state.mode === m ? 'on' : '') + '">' + m + '</button>'; }).join('') + '</div></div>' +
      '<button class="btn gold" data-act="book" data-v="' + esc(c.en) + '">ابعت الحجز على واتساب</button>' +
      '<p class="mut" style="text-align:center">الرسالة بتتكتب لوحدها بالاسم والكورس والنظام.</p>';
  };

  S.videos = function () {
    var list = D.videos.filter(function (v) { return state.vcat === 'all' || v.cat === state.vcat; });
    return '<section class="hero" style="flex-direction:row;align-items:center;gap:12px;padding:14px 16px"><div style="width:52px;height:52px;border-radius:26px;background:#F2B21B;color:#084523;font-weight:800;font-size:20px;display:flex;align-items:center;justify-content:center;flex:none">5</div>' +
      '<div class="grow"><div style="font-size:18px;font-weight:800">خمسينة - HSE</div><div class="ltr" style="font-size:12px;color:#DDE7E0">Take 5 Minutes to know about HSE</div><div style="font-size:11px;color:#F2B21B;font-weight:700">بيتحدث أوتوماتيك من القناة</div></div></section>' +
      '<div class="chips">' + D.videoCats.map(function (c) { return '<button class="chip' + (state.vcat === c.id ? ' on' : '') + '" data-act="vcat" data-v="' + c.id + '">' + esc(c.l) + '</button>'; }).join('') + '</div>' +
      (list.length ? '' : '<p class="mut" style="text-align:center">مفيش فيديوهات في القسم ده لسه.</p>') +
      list.map(function (v) {
        var isNew = v.at && Date.now() - Date.parse(v.at) < 7 * 864e5;
        return '<button class="vid" style="border:0;text-align:right;width:100%" data-act="yt" data-v="' + esc(v.id) + '"><div class="thumb" style="background-image:url(https://i.ytimg.com/vi/' + esc(v.id) + '/mqdefault.jpg)">' + (v.d ? '<i>' + esc(v.d) + '</i>' : '') + '</div><div class="t grow">' + (isNew ? '<span class="badge" style="margin-left:6px">جديد</span>' : '') + esc(v.t) + '</div></button>';
      }).join('') +
      '<button class="btn line" data-act="ext" data-v="' + esc(D.youtube) + '">افتح القناة على يوتيوب</button>';
  };

  S.about = function () {
    return header('عن المركز') +
      '<p style="font-size:13px;line-height:1.8">منصة تدريب مهنية متخصصة في الصحة والسلامة والبيئة والتطوير المهني، تأسست 2018، بتربط المعرفة بالتطبيق العملي ومواقع بيئة العمل.</p>' +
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
    return '<div class="seg"><button class="' + (on === 'risk' ? 'on' : '') + '" data-act="go" data-v="#/tools">مصفوفة المخاطر</button><button class="' + (on === 'lift' ? 'on' : '') + '" data-act="go" data-v="#/lifting">حاسبة الرفع</button></div>';
  }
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
      '<button class="btn line" data-act="wa-risk">شارك النتيجة على واتساب</button>';
  };
  function liftCalc() {
    var n = state.legs === 4 ? 3 : state.legs;
    var ang = state.legs === 1 ? 0 : state.a;
    var f = 1 / Math.cos((ang / 2) * Math.PI / 180);
    var t = state.w / n * f;
    var u = Math.round(t / state.swl * 100);
    var r = { t: t, f: f, u: u, fg: '#1B1B1B' };
    if (ang > 120) { r.verdict = 'زاوية فوق 120° ممنوعة، غيّر طريقة الربط'; r.bg = '#B3261E'; r.fg = '#fff'; }
    else if (u > 100) { r.verdict = 'الحبل مش مناسب، الشد أكبر من الـ SWL'; r.bg = '#B3261E'; r.fg = '#fff'; }
    else if (u > 85) { r.verdict = 'قريب من الحد، راجع الاختيار'; r.bg = '#F5CE4E'; }
    else { r.verdict = 'مناسب للرفع'; r.bg = '#8CC47A'; }
    return r;
  }
  S.lifting = function () {
    var r = liftCalc();
    return header('أدوات السلامة') + toolTabs('lift') +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px">' +
      '<b style="font-size:13px">وزن الحمولة (طن)</b><div class="grid5">' + picks('w', [1, 2, 5, 10, 20]) + '</div>' +
      '<b style="font-size:13px">عدد أرجل الحبل</b><div class="grid3">' + picks('legs', [1, 2, 4]) + '</div>' +
      (state.legs === 1 ? '' : '<b style="font-size:13px">الزاوية بين الرجلين (درجة)</b><div class="grid5">' + picks('a', [30, 60, 90, 120, 150]) + '</div>') +
      '<b style="font-size:13px">حمل التشغيل الآمن للحبل SWL (طن)</b><div class="grid5">' + picks('swl', [1, 2, 3, 5, 8]) + '</div></div>' +
      '<div class="result" style="background:' + r.bg + ';color:' + r.fg + '"><div style="font-size:13px;font-weight:700">الشد على كل رجل</div><div style="font-size:36px;font-weight:800;line-height:1.1"><span dir="ltr">' + r.t.toFixed(2) + ' t</span></div>' +
      '<div style="font-size:13px">معامل الزاوية ' + r.f.toFixed(3) + ' · استخدام ' + r.u + '% من الـ SWL</div><div style="font-size:15px;font-weight:800">' + r.verdict + '</div></div>' +
      '<p class="mut" style="font-size:11px">الشد = الوزن ÷ (عدد الأرجل × جتا نص الزاوية). الحبل بـ4 أرجل بيتحسب على 3 بس، احتياطاً. الحاسبة للتدريب، وخطة الرفع الفعلية يعتمدها شخص مختص.</p>';
  };

  S.library = function () {
    var body;
    if (state.libTab === 'files') {
      var has = owns('library');
      if (has) loadPaid('library');
      var paid = has && state.paid.library;
      if (has && paid === null) body = spinner();
      else if (has && paid && paid.items && paid.items.length) {
        body = paid.items.map(function (f) {
          return '<div class="card row" style="padding:10px 12px;gap:10px"><span class="pdf">PDF</span><span class="grow"><b style="display:block;font-size:14px">' + esc(f.t) + '</b><span class="mut" style="font-size:11px">' + esc(f.c || '') + '</span></span>' +
            (f.url ? '<button class="iconbtn" style="background:#E7EFE9" data-act="ext" data-v="' + esc(f.url) + '" aria-label="فتح الملف">' + ic('dl', '#084523', 18) + '</button>' : '<span class="soon">قريباً</span>') + '</div>';
        }).join('');
      } else {
        body = (has ? '' : '<a class="card row" href="#/pay/library" style="background:#084523;color:#fff">' + ic('lock', '#F2B21B', 26) + '<div class="grow"><b>الملفات متاحة للمشتركين</b><div style="font-size:12px;color:#CFDCD4">اشترك في باقة المكتبة عشان تنزّل كل الملفات</div></div></a>') +
          D.files.map(function (f) {
            return '<div class="card row" style="padding:10px 12px;gap:10px"><span class="pdf">PDF</span><span class="grow"><b style="display:block;font-size:14px">' + esc(f.t) + '</b><span class="mut" style="font-size:11px">' + esc(f.c) + '</span></span>' + (has ? '<span class="soon">قريباً</span>' : ic('lock', '#5A645D', 18)) + '</div>';
          }).join('');
      }
    } else {
      body = D.questions.map(function (q) {
        return '<button class="card" style="border:0;text-align:right;width:100%" data-act="yt" data-v="' + esc(q.video) + '"><b style="display:block;font-size:14px;line-height:1.6">' + esc(q.t) + '</b><span style="font-size:11px;color:#0E6B3A;font-weight:700">' + esc(q.c) + ' · شوف الإجابة في الفيديو</span></button>';
      }).join('');
    }
    return header('المكتبة') +
      '<div class="seg"><button data-act="lib" data-v="files" class="' + (state.libTab === 'files' ? 'on' : '') + '">ملفات تعليمية</button><button data-act="lib" data-v="q" class="' + (state.libTab === 'q' ? 'on' : '') + '">أسئلة المقابلات</button></div>' + body;
  };

  S.services = function () {
    return header('الخدمات المميزة') +
      '<p class="mut">خدمات مدفوعة بتتفعّل لحسابك بعد تأكيد التحويل.</p>' +
      (D.services || []).filter(function (s) { return s.enabled !== false; }).map(function (s) {
        var st = owns(s.id) ? '<span class="badge cap">مفعّلة</span>' : (pending(s.id) ? '<span class="badge">قيد المراجعة</span>' : '<b style="color:#084523;font-size:13px">' + price(s) + '</b>');
        return '<a class="card" href="#/pay/' + esc(s.id) + '" style="display:flex;flex-direction:column;gap:4px"><div class="row" style="justify-content:space-between"><b style="font-size:15px">' + esc(s.title) + '</b>' + st + '</div><span class="mut">' + esc(s.desc) + '</span></a>';
      }).join('');
  };
  function pending(id) { return (state.payments || []).some(function (p) { return p.service === id && p.status === 'pending'; }); }

  S.pay = function (id) {
    var s = service(id);
    if (!s) return header('الخدمة') + '<p class="mut">الخدمة دي مش موجودة.</p>';
    var top = '<section class="hero" style="gap:6px"><div class="row" style="gap:8px">' + ic('star', '#F2B21B', 20) + '<span style="font-size:12px;color:#F2B21B;font-weight:700">خدمة مميزة</span></div>' +
      '<div style="font-size:18px;font-weight:800">' + esc(s.title) + '</div><div style="font-size:12px;color:#CFDCD4;line-height:1.6">' + esc(s.desc) + '</div>' +
      '<div style="font-size:24px;font-weight:800;color:#F2B21B">' + price(s) + '</div></section>';
    if (!state.user) return header('اشترك في الخدمة') + top + needLogin('سجّل دخول عشان تشترك');
    if (state.payments === null || !state.profile) return header('اشترك في الخدمة') + top + spinner();
    if (owns(id)) {
      loadPaid(id);
      var p = state.paid[id];
      var body = p === null || p === undefined ? spinner() :
        ((p.note ? '<div class="card" style="font-size:14px;line-height:1.8;white-space:pre-line">' + esc(p.note) + '</div>' : '') +
          (p.items || []).map(function (f) { return '<button class="card row" style="border:0;width:100%;text-align:right" data-act="ext" data-v="' + esc(f.url) + '">' + ic('file', '#084523', 22) + '<b class="grow" style="font-size:14px">' + esc(f.t) + '</b>' + ic('dl', '#084523', 18) + '</button>'; }).join('') +
          (!p.note && !(p.items || []).length ? '<div class="card mut">الخدمة مفعّلة لحسابك. المركز هيتواصل معاك بالتفاصيل.</div>' : ''));
      if (id === 'library') body = '<a class="btn green" href="#/library">افتح المكتبة</a>';
      if (id === 'cert') body = '<div class="card mut" style="font-size:13px">الخدمة مفعّلة. المركز هيصدر شهادتك وهتظهر في "حسابي".</div><a class="btn green" href="#/me">شهاداتي</a>';
      return header('اشترك في الخدمة') + top + '<div class="okbox"><b>الخدمة مفعّلة لحسابك ✓</b></div>' + body;
    }
    if (pending(id)) {
      return header('اشترك في الخدمة') + top + '<div class="card" style="background:#FFF7E0;border:1.5px solid #E3B341"><b style="color:#7A5600;font-size:15px">طلبك قيد المراجعة</b><p style="font-size:13px;line-height:1.7;margin-top:6px">وصلتنا صورة التحويل. أول ما المركز يأكد الدفع، الخدمة هتتفتح لك هنا.</p></div>';
    }
    if (!s.price) return header('اشترك في الخدمة') + top + '<div class="card mut">السعر لسه بيتحدد. تقدر تسأل على واتساب.</div><button class="btn gold" data-act="wa">اسأل على واتساب</button>';
    var P = D.payment || {};
    var methods = [];
    if (P.instapay) methods.push(['إنستاباي', P.instapay]);
    if (P.vodafone) methods.push(['فودافون كاش', P.vodafone]);
    return header('اشترك في الخدمة') + top +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:14px;color:#084523">1. حوّل المبلغ على واحد منهم</b>' +
      (methods.length ? methods.map(function (m) {
        return '<div class="row" style="gap:8px;background:#F4EFE4;border-radius:12px;padding:8px 10px"><span class="grow" style="font-size:13px"><b>' + m[0] + ':</b> <bdi dir="ltr">' + esc(m[1]) + '</bdi></span><button class="pick" style="height:38px;padding:0 12px;font-size:12px" data-act="copy" data-v="' + esc(m[1]) + '">نسخ</button></div>';
      }).join('') : '<p class="mut">بيانات التحويل لسه ما اتضافتش. اسأل على واتساب.</p>') +
      '<div class="seg">' + methods.map(function (m) { return '<button data-act="method" data-v="' + m[0] + '" class="' + (state.method === m[0] ? 'on' : '') + '">حوّلت بـ ' + m[0] + '</button>'; }).join('') + '</div></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:14px;color:#084523">2. ارفع صورة التحويل</b>' +
      '<label style="border:2px dashed #B9B09B;background:#FBF8F1;border-radius:12px;min-height:92px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#5A645D;cursor:pointer;overflow:hidden">' +
      (state.receipt ? '<img src="' + state.receipt + '" alt="صورة التحويل" style="max-height:160px;max-width:100%">' : ic('dl', '#5A645D', 26).replace('M12 4v11M7 10l5 5 5-5', 'M12 16V4M7 9l5-5 5 5') + '<span style="font-size:13px;font-weight:700">اختار صورة من الموبايل</span>') +
      '<input type="file" accept="image/*" id="receipt" style="display:none"></label>' +
      '<label class="f">رقم العملية أو آخر 4 أرقام من الموبايل المحوِّل<input class="f" id="pay_ref" dir="ltr"></label></div>' +
      '<button class="btn gold" data-act="submitpay" data-v="' + esc(id) + '"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'بيبعت…' : 'ابعت للمراجعة') + '</button>' +
      '<p class="mut" style="text-align:center">' + esc(P.note || '') + '</p>';
  };

  S.login = function () {
    if (state.user) { setTimeout(function () { location.hash = state.profile && state.profile.phone ? '#/me' : '#/setup'; }, 0); return spinner(); }
    return '<div style="background:#084523;margin:-16px -16px 0;padding:44px 24px 30px;display:flex;flex-direction:column;align-items:center;gap:12px;border-radius:0 0 32px 32px">' +
      '<img src="logo-full-white.png" alt="CAPITAL CENTER HSE" style="width:230px"><div style="color:#CFDCD4;font-size:14px">مركز تدريب السلامة والصحة المهنية والبيئة</div></div>' +
      '<h1 style="margin-top:12px">أهلاً بيك</h1>' +
      '<p style="font-size:14px;line-height:1.8;color:#444">سجّل دخولك عشان تحفظ نقطك وشهاداتك، وتشترك في الخدمات المميزة.</p>' +
      '<button class="btn" data-act="signin" style="background:#fff;border:1.5px solid #D6CEBB;color:#1B1B1B;height:54px">' +
      '<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>' +
      'الدخول بحساب جوجل</button>' +
      '<a class="btn" href="#/home" style="color:#084523;background:transparent">تصفّح من غير تسجيل</a>' +
      '<div class="card mut" style="font-size:12px">من غير تسجيل تقدر تشوف الكورسات والفيديوهات وتستخدم الحاسبات. سؤال اليوم والخدمات المميزة والشهادات محتاجة حساب.</div>';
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
    if (!state.user) return '<h1>حسابي</h1>' + needLogin('سجّل دخول عشان تشوف نقطك وشهاداتك');
    var p = state.profile || {}, sc = state.score || {};
    var mine = (D.services || []).filter(function (s) { return owns(s.id); });
    var pend = (state.payments || []).filter(function (x) { return x.status === 'pending'; });
    return '<div class="row" style="gap:10px"><div class="avatar" style="width:48px;height:48px;font-size:18px">' + esc((p.name || 'م').charAt(0)) + '</div><div class="grow"><b style="font-size:17px">' + esc(p.name || state.user.displayName || '') + '</b><div class="mut">' + esc([p.job, p.gov].filter(Boolean).join(' · ')) + '</div></div>' +
      '<a class="btn line" href="#/setup" style="width:auto;height:40px;padding:0 12px;font-size:12px">تعديل</a></div>' +
      '<div class="grid3" style="gap:8px;text-align:center"><a class="stat" href="#/daily"><b>' + (sc.points || 0) + '</b><span>نقطة</span></a><a class="stat" href="#/daily"><b>' + (state.rank ? '#' + state.rank : '—') + '</b><span>الترتيب</span></a><a class="stat" href="#/daily"><b>' + (sc.streak || 0) + '</b><span>أيام متتالية</span></a></div>' +
      '<h2>شهاداتي</h2>' +
      (state.certs === null ? spinner() : (state.certs.length ? state.certs.map(function (c) {
        return '<div class="card row" style="gap:12px"><div id="qr_' + esc(c.id) + '" class="qrbox" data-id="' + esc(c.id) + '" style="width:72px;height:72px;flex:none"></div><div class="grow" style="display:flex;flex-direction:column;gap:4px"><b class="ltr" style="font-size:15px">' + esc(c.course) + '</b><span class="mut" style="font-size:11px">رقم ' + esc(c.id) + ' · ' + esc(c.date || '') + '</span>' +
          '<div class="row" style="gap:6px"><button class="pick" style="height:36px;padding:0 12px;font-size:12px;background:#084523;color:#fff" data-act="ext" data-v="' + esc(D.verifyBase + '?id=' + c.id) + '">عرض</button><button class="pick" style="height:36px;padding:0 12px;font-size:12px" data-act="ext" data-v="' + esc(D.verifyBase + '?id=' + c.id + '&print=1') + '">تحميل PDF</button></div></div></div>';
      }).join('') : '<div class="card mut">لسه مفيش شهادات. الشهادات اللي المركز بيصدرها لك بتظهر هنا.</div>')) +
      '<h2>خدماتي</h2>' +
      (mine.length ? mine.map(function (s) { return '<a class="card row" href="#/pay/' + esc(s.id) + '"><span class="grow" style="font-weight:700">' + esc(s.title) + '</span><span class="badge cap">مفعّلة</span></a>'; }).join('') : '') +
      pend.map(function (x) { return '<div class="card row"><span class="grow" style="font-weight:700">' + esc(x.serviceTitle || x.service) + '</span><span class="badge">قيد المراجعة</span></div>'; }).join('') +
      (!mine.length && !pend.length ? '<a class="card mut" href="#/services">مفيش خدمات مفعّلة. شوف الخدمات المميزة ←</a>' : '') +
      '<div class="grid2"><a class="btn line" style="height:46px;font-size:13px" href="#/notifs">الإشعارات</a><a class="btn line" style="height:46px;font-size:13px" href="#/services">الخدمات المميزة</a>' +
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
    return header('الإشعارات') + list.map(function (n) {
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

  function submitPay(id) {
    var F = fb(), s = service(id);
    if (!F || !state.user || !s) return;
    var ref = (document.getElementById('pay_ref').value || '').trim();
    if (!state.receipt) { toast('ارفع صورة التحويل الأول'); return; }
    state.busy = true; rerender();
    var p = state.profile || {};
    F.fs.addDoc(F.fs.collection(F.db, 'payments'), {
      uid: state.user.uid, email: state.user.email, name: p.name || state.user.displayName || '', phone: p.phone || '',
      service: id, serviceTitle: s.title, amount: s.price || '', method: state.method, ref: ref, receipt: state.receipt,
      status: 'pending', createdAt: F.fs.serverTimestamp()
    }).then(function (r) {
      state.payments = (state.payments || []).concat([{ id: r.id, service: id, serviceTitle: s.title, status: 'pending' }]);
      state.receipt = ''; state.busy = false; toast('طلبك اتبعت للمراجعة'); rerender();
    }).catch(function (e) { state.busy = false; fail(e); rerender(); });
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
    b.set(F.fs.doc(F.db, 'answers', state.user.uid + '_' + date), { uid: state.user.uid, date: date, choice: i, correct: correct });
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
  function cur() { return (location.hash.replace(/^#\/?/, '') || 'home').split('/')[0]; }
  function route() {
    var parts = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
    var name = parts[0];
    if (name === 'assess') { history.replaceState(null, '', '#/home'); openPlatform(); name = 'home'; }
    if (name === 'profile') name = 'me';
    var fn = S[name] || S.home;
    screen.innerHTML = fn(parts[1]);
    var main = TABS.some(function (t) { return t.r === name; });
    tabsEl.classList.toggle('hidden', !main || name === 'login');
    tabsEl.innerHTML = TABS.map(function (t) { return '<a href="#/' + t.r + '" class="' + (t.r === name ? 'on' : '') + '">' + ic(t.i) + t.l + '</a>'; }).join('');
    drawQR();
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
    else if (act === 'yt') openExt('https://www.youtube.com/watch?v=' + v);
    else if (act === 'vcat') { state.vcat = v; rerender(); }
    else if (act === 'lib') { state.libTab = v; rerender(); }
    else if (act === 'set') { state[el.getAttribute('data-k')] = Number(v); rerender(); }
    else if (act === 'method') { state.method = v; document.querySelectorAll('[data-act=method]').forEach(function (b) { b.classList.toggle('on', b === el); }); }
    else if (act === 'mode') { state.mode = v; document.querySelectorAll('[data-act=mode]').forEach(function (b) { b.classList.toggle('on', b === el); }); }
    else if (act === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast('اتنسخ'); }).catch(function () { toast(v); }); }
    else if (act === 'signin') {
      if (!fb()) { toast('محتاج إنترنت عشان تسجّل دخول'); return; }
      fb().signIn().catch(function (err) { if (err && err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') fail(err); });
    }
    else if (act === 'signout') { fb() && fb().signOut().then(function () { location.hash = '#/home'; }); }
    else if (act === 'saveprofile') saveProfile();
    else if (act === 'submitpay') submitPay(v);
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
      wa('نتيجة تقييم مخاطر من تطبيق Capital Center HSE:\nالاحتمالية ' + state.l + ' × الشدة ' + state.s + ' = ' + sc + ' (' + band(sc).level + ')');
    }
  });

  window.addEventListener('hashchange', route);
  window.appBack = function () { if (cur() === 'home') return false; history.back(); return true; };

  function onFb() { loadContent(); loadVideos(); if (window.FB.ready) loadUser(window.FB.user); }
  if (window.FB) onFb(); else window.addEventListener('fb-ready', onFb, { once: true });
  window.addEventListener('fb-auth', function (e) { loadUser(e.detail); });
  if (!window.FB) loadVideos();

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
