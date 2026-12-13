/*
 * محتوى التطبيق كله هنا.
 * عشان تعدّل كورس أو فيديو أو رقم: غيّر في الملف ده بس، وابني التطبيق من جديد.
 */
window.APP_DATA = {
  whatsapp: '201276061403',            // رقم الواتساب الأساسي من غير +
  phone: '+201276061403',
  email: 'Capitalcenterhse@gmail.com',
  platformUrl: 'https://script.google.com/macros/s/AKfycbwe1W6FyFQ5yKxk-VbsEir_V8ryFEj330U3mZ6xvGyz3YRp9ysY3EAVtEBiyPRLruZW/exec',
  facebook: 'https://web.facebook.com/people/Capital-Center-For-Training-and-Supply/100069883075507/',
  youtube: 'https://www.youtube.com/channel/UCqEHbYN-vLgjTdNwc-fMU8g',
  instagram: 'https://www.instagram.com/capital_center_hse',
  tiktok: 'https://www.tiktok.com/@capitalcenter',

  // topics فاضية = القسم مش هيظهر. duration / nextBatch فاضيين = مش هيظهروا.
  courses: [
    { id: 'risk', en: 'Risk Assessment', ar: 'تقييم المخاطر', badge: 'NASP', trainer: 'محمد سامي', duration: '', nextBatch: '', price: '', inst: { on: false, plan: [] }, keepRec: true, lockLate: false, batches: [],
      topics: ['تحديد مصادر الخطر في موقع العمل', 'حساب درجة الخطورة على مصفوفة 5×5', 'تسلسل ضوابط التحكم واختيار المناسب', 'كتابة وتوثيق تقييم المخاطر'] },
    { id: 'diploma', en: 'Advanced Diploma', ar: 'الدبلومة المتقدمة', badge: 'NASP', trainer: '', duration: '', nextBatch: '', price: '', inst: { on: false, plan: [] }, keepRec: true, lockLate: false, batches: [], topics: [] },
    { id: 'incident', en: 'Incident Investigation', ar: 'التحقيق في الحوادث', badge: 'NASP', trainer: '', duration: '', nextBatch: '', price: '', inst: { on: false, plan: [] }, keepRec: true, lockLate: false, batches: [], topics: [] },
    { id: 'docs', en: 'Documentation', ar: 'التوثيق — شهادة محلية من Capital Center', badge: 'CAPITAL', trainer: '', duration: '', nextBatch: '', price: '', inst: { on: false, plan: [] }, keepRec: true, lockLate: false, batches: [], topics: [] }
  ],

  trainers: [
    { name: 'محمد سامي', bio: 'خبرة +20 سنة في السلامة والصحة المهنية والإدارة البيئية' },
    { name: 'أحمد سامي', bio: 'خبرة +17 سنة في الصحة والسلامة المهنية' },
    { name: 'باسم سامي', bio: 'خبرة +10 سنوات داخل بيئات عمل متنوعة' }
  ],

  // cat: lifting | interview | confined | chem | risk | emergency | equip | basics
  videos: [
    { id: 'BBKhwDAMc9A', t: 'How to Identify Confined Spaces — أول خطر جوه الأماكن المغلقة', d: '7:57', cat: 'confined' },
    { id: 'pdSwvhFdaHc', t: 'Test Your Knowledge on Lifting Operations: 4 أسئلة مهمة', d: '12:11', cat: 'lifting' },
    { id: 'gVkA30psr0g', t: 'How do I calculate the lifting safety factor?', d: '6:23', cat: 'lifting' },
    { id: 'HxXO3-PxNfk', t: 'سؤال لكل HSE: خطر احتماليته عالية وممكن يسبب وفاة…', d: '4:42', cat: 'risk' },
    { id: 'XR1b56fPP8I', t: 'هل كل عامل على السقالة محتاج حزام أمان؟', d: '5:45', cat: 'equip' },
    { id: '5ac2BnEspB4', t: 'How to Inspect Angle Grinders — RPM vs Cutting Disc', d: '14:36', cat: 'equip' },
    { id: 'JYXRDPuMI-o', t: 'شرح مصطلحات السلامة والصحة المهنية الأساسية', d: '12:42', cat: 'basics' },
    { id: 'UrUungNH6sc', t: 'شرح نظري وعملي: Emergency Drill', d: '16:59', cat: 'emergency' },
    { id: 'ab4iovnGgpA', t: 'HSE Interview Questions Part 8 — Compressed Gas Cylinders', d: '10:23', cat: 'interview' },
    { id: 'F5TLbF1-FRY', t: 'Fire drill', d: '1:48', cat: 'emergency' },
    { id: 'auIkssusRiY', t: 'HSE Interview Questions Part 7', d: '10:46', cat: 'interview' },
    { id: 'CmKCdmVqwEg', t: 'يعني إيه HSE؟', d: '6:04', cat: 'basics' },
    { id: 'AVArr5k1eU8', t: 'هل الـ SDS بتغني عن الـ COSHH؟', d: '3:45', cat: 'chem' },
    { id: 'SHGrlmgPLzE', t: 'إجراءات التحكم بتقلل الاحتمالية ولا الشدة ولا الاتنين؟', d: '5:20', cat: 'risk' },
    { id: 'BGkSjBGmXjU', t: 'إزاي تحدد الونش المناسب لعمليات الرفع', d: '8:54', cat: 'lifting' },
    { id: 'NDEhrcn0wcg', t: 'الفرق بين Check و Inspection و Audit', d: '6:59', cat: 'basics' },
    { id: 'NkoXMiB8N5I', t: 'إزاي تطور نفسك في مجال السلامة والصحة المهنية', d: '9:35', cat: 'basics' },
    { id: 'zSrobZuDyYw', t: '4 معلومات عن سياسة HSE', d: '7:44', cat: 'basics' },
    { id: 'CY-A1q7zQ34', t: 'إزاي تفحص حزام الأمان Full Body Harness', d: '11:50', cat: 'equip' },
    { id: '5SpNiByMI8U', t: 'شرح وتدريب عملي: ملصق HMIS للمواد الكيميائية', d: '11:38', cat: 'chem' },
    { id: 'yMfa8q38S_A', t: 'Step-by-Step COSHH Assessment', d: '20:21', cat: 'chem' },
    { id: 'JA-cPpf0I_E', t: 'لقطات من تدريب Risk Assessment', d: '6:35', cat: 'risk' },
    { id: 'x9kyXVce21U', t: 'هل تطبيق معايير السلامة بيعطّل الشغل والإنتاج؟', d: '8:17', cat: 'basics' },
    { id: 'tTUy10c_aDQ', t: 'HSE Interview Questions Part 5', d: '9:28', cat: 'interview' },
    { id: 'A2bvlv5mayY', t: 'تأمين موقع العمل قبل إجازة العيد', d: '8:37', cat: 'basics' },
    { id: 'z2zkKF2umQs', t: 'How to Deliver a Professional TBT', d: '9:13', cat: 'basics' },
    { id: 'ljJBsq6_RP4', t: 'Difference Between Process and Procedure', d: '7:06', cat: 'basics' },
    { id: 'c4Q9QZWb7OU', t: 'Accident Triangle', d: '4:26', cat: 'risk' },
    { id: 'G1eVKrAy2KI', t: 'JSA vs Risk Assessment', d: '8:10', cat: 'risk' }
  ],
  videoCats: [
    { id: 'all', l: 'الكل' }, { id: 'interview', l: 'أسئلة مقابلات' }, { id: 'risk', l: 'تقييم المخاطر' },
    { id: 'lifting', l: 'الرفع' }, { id: 'equip', l: 'المعدات والارتفاعات' }, { id: 'chem', l: 'كيماويات' },
    { id: 'confined', l: 'أماكن مغلقة' }, { id: 'emergency', l: 'الطوارئ' }, { id: 'basics', l: 'أساسيات' }
  ],

  // الخدمات: كل عنصر بسعره (price: 0 = مجاني). بيتعدّل من لوحة التحكم.
  catalog: {
    library: { title: 'المكتبة', desc: 'قوائم فحص ونماذج وسياسات', bundle: { on: false, price: 0 }, items: [
        { id: 'f1', t: 'Checklist فحص السقالات', c: 'قوائم فحص', price: 0, visible: true, url: '' },
        { id: 'f2', t: 'Checklist فحص الصاروخ Angle Grinder', c: 'قوائم فحص', price: 0, visible: true, url: '' },
        { id: 'f3', t: 'Checklist فحص حزام الأمان', c: 'قوائم فحص', price: 0, visible: true, url: '' },
        { id: 'f4', t: 'نموذج تصريح عمل على ارتفاع', c: 'تصاريح العمل', price: 0, visible: true, url: '' },
        { id: 'f5', t: 'نموذج تقييم مخاطر', c: 'نماذج', price: 0, visible: true, url: '' },
        { id: 'f6', t: 'نموذج تقرير حادث', c: 'نماذج', price: 0, visible: true, url: '' },
        { id: 'f7', t: 'سياسة HSE نموذجية', c: 'سياسات', price: 0, visible: true, url: '' }
    ] },
    exams: { title: 'الاختبارات', desc: 'اختبارات وبنوك أسئلة', bundle: { on: false, price: 0 }, items: [] },
    consult: { title: 'الاستشارات', desc: 'جلسات أونلاين مع مدربين المركز', bundle: { on: false, price: 0 }, items: [] },
    cert: { title: 'الشهادات', desc: 'شهادات بـ QR للتحقق', bundle: { on: false, price: 0 }, items: [] }
  },

  questions: [
    { t: 'إيه الفرق بين الـ Check والـ Inspection والـ Audit؟', c: 'أساسيات', video: 'NDEhrcn0wcg' },
    { t: 'هل الـ SDS بتغني عن الـ COSHH في موقع العمل؟', c: 'كيماويات', video: 'AVArr5k1eU8' },
    { t: 'إجراءات التحكم بتقلل الاحتمالية ولا الشدة ولا الاتنين؟', c: 'تقييم المخاطر', video: 'SHGrlmgPLzE' },
    { t: 'إزاي تتعامل مع أسطوانات الغاز المضغوط؟', c: 'مقابلات الجزء 8', video: 'ab4iovnGgpA' },
    { t: 'إزاي تعرف إن المكان مكان مغلق Confined Space؟', c: 'أماكن مغلقة', video: 'BBKhwDAMc9A' },
    { t: 'هل كل عامل على السقالة محتاج حزام أمان؟', c: 'العمل على ارتفاع', video: 'XR1b56fPP8I' },
    { t: 'إيه الفرق بين JSA و Risk Assessment؟', c: 'تقييم المخاطر', video: 'G1eVKrAy2KI' },
    { t: 'إيه الفرق بين Process و Procedure؟', c: 'أساسيات', video: 'ljJBsq6_RP4' }
  ],

  notifications: [
    { t: 'دفعة جديدة من كورس Risk Assessment — احجز على واتساب', fresh: true },
    { t: 'فيديو جديد على خمسينة HSE', fresh: true },
    { t: 'جرّب منصة التقييم واعرف مستواك في 5 أقسام', fresh: false }
  ],

  partners: ['TAQA Petroleum', 'HAIBACON', 'SMART POWER', 'Can'],

  // بيانات الدفع (بتتعدّل من لوحة التحكم)
  payment: { instapay: '', vodafone: '', note: 'التفعيل بيتم من المركز بعد التأكد من التحويل.' },

  // لينك صفحة التحقق من الشهادات
  verifyBase: 'https://hsecapitalcenter-glitch.github.io/capital-hse/verify.html'
};
