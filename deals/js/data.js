/* بيانات المتابعة — محمد الصمادي، جفالي / جيبيكو، المنطقة الغربية، جدة.
   أضف عميلاً أو شخصاً أو مرحلة أو ديلاً تجريبياً هنا بمعرّف id جديد.
   التخزين في الديلات يكون بالمعرّف، فإعادة التسمية من الإعدادات تحدّث كل الديلات.
   عنصر افتراضي محذوف لا يعود وحده؛ «استعادة الافتراضيات» في الإعدادات تعيده.
   ترتيب المراحل أدناه من بريد الشركة (8 ديسمبر 2026) وهو مقدّم على الترتيب القديم.
   الترتيب قابل للتعديل من شاشة الإعدادات. */

const DEFAULT_SETTINGS = {
  holdWarningDays: 3,
  balanceWarningDays: 3,
  stageStallDays: 7,
  notifications: false,
  // رموز البائع الخاصة بي في الستوك (الجديد WR - MJ والقديم WR - MA)
  myCodes: ["WR - MJ", "WR - MA"],
  // مدة الحجز الافتراضية (أيام) لتقدير تاريخ انتهاء الحجز إذا لم يذكر الشيت تاريخ الانتهاء
  reservationDays: 5,
};

const TRACKS = [
  { id: "cash", name: "كاش", lane: "cash" },
  { id: "rajhi", name: "الراجحي", lane: "finance" },
  { id: "nama", name: "نما المتحدة", lane: "finance" },
  { id: "alj", name: "عبداللطيف جميل", lane: "finance" },
  { id: "other", name: "تمويل آخر", lane: "finance" },
];

const PRIORITIES = [
  { id: "high", name: "عالية" },
  { id: "medium", name: "متوسطة" },
  { id: "low", name: "منخفضة" },
];

const ACTORS = [
  { id: "seller", name: "البائع" },
  { id: "supplier", name: "المورد (جفالي)" },
  { id: "financier", name: "الممول" },
  { id: "customer", name: "العميل" },
  { id: "internal", name: "موظف جفالي" },
  { id: "unknown", name: "غير محدد" },
];

const WAITING_PARTIES = [
  { id: "", name: "حسب المرحلة" },
  { id: "customer", name: "العميل" },
  { id: "rajhi", name: "الراجحي" },
  { id: "financier", name: "الممول" },
  { id: "supplier", name: "جفالي" },
  { id: "person", name: "شخص محدد" },
];

const PROBABILITIES = [10, 25, 50, 75, 90];
const TRANSPORT_FEES = { public: 1300, private: 700 };
const PROSPECT_LIMIT = 10;

const DEFAULT_LISTS = {
  customers: [
  ],
  people: [
    { id: "p-mohammad", name: "محمد الصمادي", role: "بائع WR - MA", email: "", builtin: true },
    { id: "p-tamir", name: "تامر خليل مسعود", role: "حجوزات وستوك", email: "", builtin: true },
    { id: "p-mahmoud", name: "محمود عبيدات", role: "مدير", email: "", builtin: true },
    { id: "p-ahmad", name: "أحمد صبحي", role: "مشرف مبيعات WR", email: "", builtin: true },
    { id: "p-bakhsh", name: "عبدالعزيز بخش", role: "إخلاء DPR", email: "", builtin: true },
    { id: "p-fatenah", name: "فاتنة أبو الحمايل", role: "فوترة / كنترولر", email: "", builtin: true },
    { id: "p-eslam", name: "إسلام سعيد", role: "كنترولر — الرياض", email: "", builtin: true },
    { id: "p-hatem", name: "حاتم الشمراني", role: "مشرف الائتمان والتحصيل", email: "", builtin: true },
    { id: "p-anmar", name: "أنمار خوطاني", role: "محاسب ائتمان وتحصيل أول", email: "", builtin: true },
    { id: "p-mali", name: "محمد علي (محمد صديق)", role: "كنترولر أوامر لوجستي — جدة", email: "", builtin: true },
    { id: "p-osman", name: "محمد حسن عثمان", role: "منسق مبيعات ER", email: "", builtin: true },
    { id: "p-mustafa", name: "مصطفى الخباز", role: "استشاري مبيعات", email: "", builtin: true },
    { id: "p-anas", name: "أنس البطاينة", role: "", email: "", builtin: true },
  ],
  financeContacts: [
  ],
  financeCompanies: [
    { id: "fc-rajhi", name: "مصرف الراجحي", note: "Al Rajhi", builtin: true },
    { id: "fc-nama", name: "نما المتحدة للتمويل", note: "Nama United Finance", builtin: true },
    { id: "fc-alj", name: "عبداللطيف جميل للتمويل", note: "Abdul Latif Jameel Finance", builtin: true },
  ],
  stages: [
    { id: "st-hold", code: "0", order: 10, shortName: "حجز", name: "حجز مؤقت", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-tamir", flags: { hold: true }, hint: "تامير خليل مسعود. غالباً 3 أيام. التمديد قد يلزم موافقة محمود عبيدات.", waitHint: "تامير – الحجز", builtin: true },
    { id: "st-paid", code: "1", order: 20, shortName: "دفعة", name: "دفعة العميل وتأكيد الحجز", tracks: ["cash"], actor: "seller", personId: "p-mohammad", flags: {}, hint: "دفعة أولى أو كاملة، والبائع يحوّل الإيصال. اكتمال الدفعة وأوامر التسليم غالباً خلال أسبوع.", waitHint: "العميل – الدفعة", builtin: true },
    { id: "st-fin-po", code: "F1", order: 20, shortName: "أمر شراء", name: "أمر شراء الممول والتفويض", tracks: ["rajhi", "nama", "alj", "other"], actor: "financier", personId: "", flags: {}, hint: "أمر الشراء مع التفويض (مثال راجحي ARBMPO) ويحوَّل لإسلام سعيد.", waitHint: "الممول – أمر الشراء", builtin: true },
    { id: "st-quote", code: "A1", order: 30, shortName: "عرض سعر", name: "عرض سعر وإعادة شراء", tracks: ["rajhi"], actor: "supplier", personId: "", flags: {}, hint: "عرض السعر واتفاقية إعادة الشراء برقم الهيكل.", waitHint: "جفالي – عرض السعر", builtin: true },
    { id: "st-proforma", code: "A3", order: 40, shortName: "أولية", name: "فاتورة أولية وبطاقة جمركية", tracks: ["rajhi"], actor: "supplier", personId: "", flags: {}, hint: "فاتورة أولية + البطاقة الجمركية + أمر شراء الراجحي.", waitHint: "جفالي – الفاتورة الأولية", builtin: true },
    { id: "st-contracts", code: "A4", order: 50, shortName: "عقود", name: "توقيع العقود والدفعة الأولى", tracks: ["rajhi"], actor: "customer", personId: "", flags: {}, hint: "العميل يوقع العقود ويدفع الدفعة الأولى.", waitHint: "العميل – العقود", builtin: true },
    { id: "st-bp", code: "2", order: 60, shortName: "BP/DPR", name: "إنشاء BP وإخلاء DPR", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-bakhsh", flags: {}, hint: "إنشاء حساب العميل وإخلاء DPR بواسطة عبدالعزيز بخش.", waitHint: "بخش – DPR", builtin: true },
    { id: "st-controllers", code: "3", order: 70, shortName: "تفويض", name: "خطاب التفويض للكونترولرز", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-fatenah", flags: { uncertain: true }, hint: "البائع يرسل التفويض ورقم الديل وإثبات الدفع لفاتنة أبو الحمايل وإسلام سعيد. الترتيب مع الائتمان قد يتبدل.", waitHint: "فاتنة / إسلام – المعالجة", builtin: true },
    { id: "st-credit", code: "4", order: 80, shortName: "ائتمان", name: "موافقة الائتمان", tracks: ["cash"], actor: "internal", personId: "p-hatem", flags: { credit: true, uncertain: true }, hint: "فاتنة تطلب الموافقة من حاتم الشمراني حتى يرد Approved.", waitHint: "حاتم – الائتمان", builtin: true },
    { id: "st-anmar", code: "F4", order: 80, shortName: "حد ائتماني", name: "حد ائتماني وموافقة الطلبات", tracks: ["rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-anmar", flags: { credit: true }, hint: "أنمار خوطاني يفتح الحد الائتماني ويعتمد أوامر SAP. سند لأمر إن لزم قبل الفاتورة.", waitHint: "أنمار – الحد الائتماني", builtin: true },
    { id: "st-invoice", code: "5", order: 90, shortName: "فوترة", name: "الفاتورة", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-fatenah", flags: { uncertain: true }, hint: "فاتنة ترد Invoiced. قد يتأخر حتى يصل سند لأمر.", waitHint: "فاتنة – الفاتورة", builtin: true },
    { id: "st-fin-do", code: "F5", order: 100, shortName: "تسليم ممول", name: "أمر تسليم الممول", tracks: ["rajhi", "nama", "alj", "other"], actor: "financier", personId: "", flags: {}, hint: "أمر التسليم من الممول ويجب أن يحمل ختم العميل. ينطبق على الراجحي ونما وعبداللطيف قبل التسليم النهائي.", waitHint: "الممول – أمر التسليم", builtin: true },
    { id: "st-anmar-do", code: "F6", order: 110, shortName: "اعتماد تسليم", name: "اعتماد أمر التسليم", tracks: ["rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-anmar", flags: {}, hint: "أنمار يعتمد أمر التسليم بعد ختم العميل.", waitHint: "أنمار – اعتماد التسليم", builtin: true },
    { id: "st-tamir", code: "6", order: 120, shortName: "موافقة تسليم", name: "موافقة التسليم", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-tamir", flags: { uncertain: true }, hint: "تامير: Please Go Ahead. في مسار التمويل يمكن تقديمها أو تأخيرها.", waitHint: "تامير – موافقة التسليم", builtin: true },
    { id: "st-gdn", code: "7", order: 130, shortName: "GDN", name: "GDN وتجهيز الساحة", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-mali", flags: {}, hint: "محمد علي يطلب من الساحة تنفيذ التسليم حتى يتأكد GDN.", waitHint: "محمد علي – GDN", builtin: true },
    { id: "st-deliver", code: "8", order: 140, shortName: "تسليم", name: "التسليم من الساحة", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "internal", personId: "p-mali", flags: {}, hint: "التسليم ثم إشعار التسليم للعميل.", waitHint: "الساحة – التسليم", builtin: true },
    { id: "st-plates", code: "9", order: 150, shortName: "لوحات", name: "اللوحات ونقل الملكية", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "supplier", personId: "", flags: {}, hint: "بعد التسليم: اللوحات ورسوم نقل الملكية عبر الشؤون الحكومية.", waitHint: "الشؤون الحكومية – اللوحات", builtin: true },
    { id: "st-done", code: "✓", order: 160, shortName: "مكتمل", name: "مكتمل", tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "unknown", personId: "", flags: { closed: true }, hint: "أُغلق الديل بعد نقل الملكية.", waitHint: "", builtin: true },
  ],
  paymentTypes: [
    { id: "pt-down", name: "دفعة أولى", builtin: true },
    { id: "pt-full", name: "دفعة كاملة", builtin: true },
    { id: "pt-deposit", name: "عربون", builtin: true },
    { id: "pt-rajhi", name: "Rajhi PO", builtin: true },
    { id: "pt-nama", name: "أمر شراء نما", builtin: true },
    { id: "pt-alj", name: "PO عبداللطيف جميل", builtin: true },
    { id: "pt-po", name: "أمر شراء الزبون", builtin: true },
    { id: "pt-check", name: "شيك مصدق", builtin: true },
    { id: "pt-cash", name: "كاش", builtin: true },
  ],
  locations: [
    { id: "loc-yard-jed", name: "ساحة جدة", builtin: true },
    { id: "loc-port-jed", name: "ميناء جدة", builtin: true },
    { id: "loc-yard-dmm", name: "ساحة الدمام", builtin: true },
    { id: "loc-ruh", name: "الرياض", builtin: true },
  ],
  ctStatuses: [
    { id: "ct-ok", name: "Available", alert: false, builtin: true },
    { id: "ct-na", name: "Not Available", alert: true, builtin: true },
    { id: "ct-ist", name: "Istmara", alert: false, builtin: true },
  ],
};

/* مستندات المسار. optional لا يُحسب في نسبة الإكمال. transport: public يظهر للنقل العام فقط. */
const DOC_TEMPLATES = [
  { key: "pay_proof", group: "process", label: "إثبات الدفعة / الإيصال", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "auth_letter", group: "process", label: "خطاب التفويض", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "fin_po", group: "process", label: "أمر شراء الممول", tracks: ["rajhi", "nama", "alj", "other"] },
  { key: "quotation", group: "process", label: "عرض سعر (برقم الهيكل)", tracks: ["rajhi"] },
  { key: "repurchase", group: "process", label: "اتفاقية إعادة الشراء", tracks: ["rajhi"] },
  { key: "proforma", group: "process", label: "فاتورة أولية", tracks: ["rajhi"] },
  { key: "contracts", group: "process", label: "العقود الموقعة", tracks: ["rajhi"] },
  { key: "bp_account", group: "process", label: "إنشاء حساب BP", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "dpr_clearance", group: "process", label: "إخلاء DPR", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "pn", group: "process", label: "سند لأمر", optional: true, tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "invoice_pdf", group: "process", label: "فاتورة PDF", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "fin_do", group: "process", label: "أمر تسليم الممول", tracks: ["rajhi", "nama", "alj", "other"] },
  { key: "fin_do_stamp", group: "process", label: "ختم العميل على أمر التسليم", tracks: ["rajhi", "nama", "alj", "other"] },
  { key: "gdn_doc", group: "process", label: "تأكيد GDN", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "delivery_note", group: "process", label: "إشعار التسليم للعميل", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "cr_customer", group: "plates", label: "سجل تجاري — العميل", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "cr_finance", group: "plates", label: "سجل تجاري — جهة التمويل", tracks: ["rajhi", "nama", "alj", "other"] },
  { key: "customs_card", group: "plates", label: "بطاقة جمركية", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "inspection", group: "plates", label: "فحص دوري", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "underride", group: "plates", label: "شهادة حواجز حماية", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "insurance", group: "plates", label: "تأمين على المركبة", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "traffic_customer", group: "plates", label: "خطاب موجه للمرور — العميل", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "traffic_finance", group: "plates", label: "خطاب موجه للمرور — جهة التمويل", tracks: ["rajhi", "nama", "alj", "other"] },
  { key: "transport_gate", group: "plates", label: "خطاب مواصلات بوابة نقل", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
  { key: "transport_license", group: "plates", label: "ترخيص نقل (نقل عام فقط)", tracks: ["cash", "rajhi", "nama", "alj", "other"], transport: "public" },
  { key: "transport_fee", group: "plates", label: "دفع رسوم النقل", tracks: ["cash", "rajhi", "nama", "alj", "other"] },
];

const DOC_GROUPS = [
  { id: "process", name: "مستندات المعاملة" },
  { id: "plates", name: "أوراق إصدار اللوحات" },
];

function cloneData(value) {
  return JSON.parse(JSON.stringify(value));
}

/* بيانات البداية (الزباين والديلات وأرقام الهيكل وجهات التمويل) لا تُنشر في الملفات العامة.
   تأتي من السيرفر بعد تسجيل الدخول بالبريد الإلكتروني وكلمة السر. */
function buildSeedState() {
  return {
    version: 1,
    updatedAt: null,
    hiddenDefaultIds: [],
    settings: cloneData(DEFAULT_SETTINGS),
    lists: cloneData(DEFAULT_LISTS),
    deals: [],
    prospects: [],
  };
}

Object.assign(globalThis, {
  DEFAULT_SETTINGS: DEFAULT_SETTINGS,
  TRACKS: TRACKS,
  PRIORITIES: PRIORITIES,
  ACTORS: ACTORS,
  WAITING_PARTIES: WAITING_PARTIES,
  PROBABILITIES: PROBABILITIES,
  TRANSPORT_FEES: TRANSPORT_FEES,
  PROSPECT_LIMIT: PROSPECT_LIMIT,
  DEFAULT_LISTS: DEFAULT_LISTS,
  DOC_TEMPLATES: DOC_TEMPLATES,
  DOC_GROUPS: DOC_GROUPS,
  buildSeedState: buildSeedState,
});
