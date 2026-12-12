/* عروض الأسعار — مولّد عروض أسعار PDF داخل المتصفح بالكامل (بدون أي سيرفر).
   الحفظ: داخل state.quotes (تُزامَن مع الحالة العامة كما هي) + إعدادات في state.settings.quote. */
(function () {
  "use strict";
  const VAT = typeof VAT_RATE === "number" ? VAT_RATE : 0.15;
  const LH_SRC = "img/quote-letterhead.jpg";
  const e = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nl2br = (v) => e(v).replace(/\n/g, "<br>");
  const num = (v) => { if (v === "" || v == null) return null; const n = Number(String(v).replace(/[,٬\s]/g, "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))); return Number.isFinite(n) ? n : null; };
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const fmt = (n) => { if (n === null || n === undefined || n === "") return ""; const v = Number(n); return v.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(r2(v)) ? 0 : 2, maximumFractionDigits: 2 }); };
  const qid = (p) => (typeof uid === "function" ? uid(p) : p + "-" + Math.random().toString(36).slice(2, 10));
  const today = () => (typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "")); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(iso || ""); };

  // ===================== التفقيط (عربي) =====================
  const AR = {
    ones: ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"],
    teens: ["عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"],
    onesF: ["", "واحدة", "اثنتان", "ثلاث", "أربع", "خمس", "ست", "سبع", "ثمان", "تسع"],
    teensF: ["عشر", "إحدى عشرة", "اثنتا عشرة", "ثلاث عشرة", "أربع عشرة", "خمس عشرة", "ست عشرة", "سبع عشرة", "ثماني عشرة", "تسع عشرة"],
    tens: ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"],
    hundreds: ["", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"],
    scales: [null, ["ألف", "ألفان", "آلاف", "ألفاً"], ["مليون", "مليونان", "ملايين", "مليوناً"], ["مليار", "ملياران", "مليارات", "ملياراً"]],
  };
  function arBelow100(n, fem) {
    const ones = fem ? AR.onesF : AR.ones;
    if (n < 10) return ones[n];
    if (n < 20) return fem ? AR.teensF[n - 10] : AR.teens[n - 10];
    const o = n % 10, t = Math.floor(n / 10);
    const one = fem && o === 1 ? "إحدى" : ones[o];
    return o ? one + " و" + AR.tens[t] : AR.tens[t];
  }
  function arBelow1000(n, fem, construct) {
    const h = Math.floor(n / 100), r = n % 100;
    const parts = [];
    if (h) parts.push(construct && !r && h === 2 ? "مائتا" : AR.hundreds[h]);
    if (r) parts.push(arBelow100(r, fem));
    return parts.join(" و");
  }
  function arInt(n, fem) {
    if (n === 0) return "صفر";
    const groups = [];
    let x = n;
    while (x > 0) { groups.push(x % 1000); x = Math.floor(x / 1000); }
    const out = [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const g = groups[i];
      if (!g) continue;
      if (i === 0) { out.push(arBelow1000(g, fem)); continue; }
      const sc = AR.scales[i];
      if (g === 1) out.push(sc[0]);
      else if (g === 2) out.push(sc[1]);
      else if (g <= 10) out.push(arBelow1000(g) + " " + sc[2]);
      else {
        const r = g % 100;
        const base = arBelow1000(g, false, true);
        out.push(base + " " + (r === 0 || r <= 2 ? sc[0] : r <= 10 ? sc[2] : sc[3]));
      }
    }
    return out.join(" و");
  }
  function arCounted(n, forms, fem) {
    // forms: [مفرد, مثنى, جمع, منصوب, صفة مفرد, صفة مثنى, صفة جمع, صفة منصوب]
    if (n === 1) return forms[0] + (forms[4] ? " " + forms[4] : "") + " " + (fem ? "واحدة" : "واحد");
    if (n === 2) return forms[1] + (forms[5] ? " " + forms[5] : "");
    const r = n % 100;
    const words = arInt(n, fem);
    if (r >= 3 && r <= 10) return words + " " + forms[2] + (forms[6] ? " " + forms[6] : "");
    if (r >= 11) return words + " " + forms[3] + (forms[7] ? " " + forms[7] : "");
    return words + " " + forms[0] + (forms[4] ? " " + forms[4] : "");
  }
  function tafqeetAr(amount) {
    const total = Math.round(Math.abs(Number(amount) || 0) * 100);
    const riyals = Math.floor(total / 100), halalas = total % 100;
    const parts = [];
    if (riyals) parts.push(arCounted(riyals, ["ريال", "ريالان", "ريالات", "ريالاً", "سعودي", "سعوديان", "سعودية", "سعودياً"], false));
    if (halalas) parts.push(arCounted(halalas, ["هللة", "هللتان", "هللات", "هللة"], true));
    if (!parts.length) parts.push("صفر ريال سعودي");
    return "فقط " + parts.join(" و") + " لا غير";
  }
  // ===================== Amount in words (English) =====================
  const EN1 = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const EN10 = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  function enBelow1000(n) {
    const h = Math.floor(n / 100), r = n % 100, out = [];
    if (h) out.push(EN1[h] + " Hundred");
    if (r) out.push(r < 20 ? EN1[r] : EN10[Math.floor(r / 10)] + (r % 10 ? "-" + EN1[r % 10] : ""));
    return out.join(" ");
  }
  function enInt(n) {
    if (n === 0) return "Zero";
    const sc = ["", "Thousand", "Million", "Billion"], out = [];
    let i = 0;
    while (n > 0) { const g = n % 1000; if (g) out.unshift(enBelow1000(g) + (sc[i] ? " " + sc[i] : "")); n = Math.floor(n / 1000); i++; }
    return out.join(" ");
  }
  function wordsEn(amount) {
    const total = Math.round(Math.abs(Number(amount) || 0) * 100);
    const riyals = Math.floor(total / 100), halalas = total % 100;
    let s = "Only " + enInt(riyals) + (riyals === 1 ? " Saudi Riyal" : " Saudi Riyals");
    if (halalas) s += " and " + enInt(halalas) + (halalas === 1 ? " Halala" : " Halalas");
    return s;
  }

  // ===================== قوائم جاهزة =====================
  const INCL = [
    { k: "reg", ar: "رسوم التسجيل", en: "Registration fees" },
    { k: "insurance", ar: "التأمين", en: "Insurance" },
    { k: "inspection", ar: "الفحص الدوري", en: "Periodic technical inspection (MVPI)" },
    { k: "plates", ar: "إصدار اللوحات", en: "Issuance of number plates" },
    { k: "initial", ar: "الصيانة الأولية", en: "Initial service" },
    { k: "pdi", ar: "فحص ما قبل التوريد (PDI)", en: "Pre-delivery inspection (PDI)" },
    { k: "prior", ar: "الصيانات المسبقة", en: "Prior servicing / reconditioning" },
    { k: "warranty", ar: "الضمان", en: "Warranty" },
    { k: "delivery", ar: "التوصيل", en: "Delivery to customer site" },
    { k: "guards", ar: "حواجز الحماية", en: "Protective guards (side / rear under-run)" },
    { k: "addon", ar: "الإضافة / البدي", en: "Add-on / body" },
  ];
  const INCL_STATES = [["hide", "لا يظهر"], ["inc", "يشمل"], ["exc", "لا يشمل"]];
  const ADDONS = [
    { k: "ثلاجة", en: "Refrigerated box", li: "للثلاجة", def: "الثلاجة" },
    { k: "قلاب", en: "Tipper body", li: "للقلاب", def: "القلاب" },
    { k: "ستارة", en: "Curtain-side body", li: "للستارة", def: "الستارة" },
    { k: "تانكر محروقات", en: "Fuel tanker", li: "لتانكر المحروقات", def: "تانكر المحروقات" },
    { k: "سطحة", en: "Flatbed", li: "للسطحة", def: "السطحة" },
    { k: "مقطورة", en: "Trailer", li: "للمقطورة", def: "المقطورة" },
    { k: "other", en: "Other", li: "", def: "" },
  ];
  const DESC_SUGGEST = {
    ar: ["رأس مقطورة مرسيدس أكتروس", "رأس مقطورة مرسيدس أكتروس مستعمل", "شاحنة مرسيدس أكسور", "قلاب مرسيدس أروكس", "نصف مقطورة مستعملة – ثلاجة شيرو", "نصف مقطورة ستارة", "نصف مقطورة سطحة", "تانكر محروقات"],
    en: ["Mercedes-Benz Actros tractor head", "Used Mercedes-Benz Actros tractor head", "Mercedes-Benz Axor truck", "Mercedes-Benz Arocs tipper", "Used refrigerated semi-trailer – Schmitz", "Curtain-side semi-trailer", "Flatbed semi-trailer", "Fuel tanker"],
  };

  // مواصفات جاهزة لكل موديل (قابلة للتعديل)
  const MODELS = [
    { k: "mp5-1851", name: "Actros MP5 1851", gen: "MP5", series: "1851", hp: 510, gear: "auto" },
    { k: "mp5-1848", name: "Actros MP5 1848", gen: "MP5", series: "1848", hp: 480, gear: "auto" },
    { k: "mp5-1845", name: "Actros MP5 1845", gen: "MP5", series: "1845", hp: 450, gear: "auto" },
    { k: "mp4-1851", name: "Actros MP4 1851", gen: "MP4", series: "1851", hp: 510, gear: "auto" },
    { k: "mp4-1845", name: "Actros MP4 1845", gen: "MP4", series: "1845", hp: 449, gear: "auto" },
    { k: "mp4-1844", name: "Actros MP4 1844", gen: "MP4", series: "1844", hp: 440, gear: "auto" },
    { k: "mp3-1844", name: "Actros MP3 1844", gen: "MP3", series: "1844", hp: 440, gear: "ps" },
    { k: "mp3-1841", name: "Actros MP3 1841", gen: "MP3", series: "1841", hp: 408, gear: "ps" },
    { k: "axor-1843", name: "Axor 1843", gen: "Axor", series: "1843", hp: 428, gear: "manual" },
    { k: "arocs-4142", name: "Arocs 4142 K 8x4 (قلاب)", gen: "Arocs", series: "4142", hp: 421, gear: "auto", tipper: true },
    { k: "custom", name: "بدون قالب (فارغ)", gen: "", series: "", hp: "", gear: "" },
  ];
  function modelByKey(k) { return MODELS.find((m) => m.k === k) || MODELS[0]; }
  function guessModelKey(text) {
    const t = String(text || "").toUpperCase();
    const s = (t.match(/\b(18\d\d|41\d\d|25\d\d|33\d\d)\b/) || [])[1] || "";
    const gen = /MP3/.test(t) ? "mp3" : /MP4/.test(t) ? "mp4" : /AXOR/.test(t) ? "axor" : /AROCS/.test(t) ? "arocs" : "mp5";
    const hit = MODELS.find((m) => m.k === gen + "-" + s) || MODELS.find((m) => m.k.startsWith(gen) && m.series === s) || MODELS.find((m) => m.series === s);
    return hit ? hit.k : "mp5-1851";
  }
  function gearText(m, lang) {
    if (lang === "en") return m.gear === "manual" ? "Manual gearbox" : m.gear === "ps" ? "Telligent automated gearbox (PowerShift)" : "Automatic gearbox (PowerShift)";
    return m.gear === "manual" ? "جير عادي" : m.gear === "ps" ? "جير تليجنت (باور شفت)" : "جير اوتوماتيك";
  }
  function specDirect(m, lang) {
    if (m.k === "custom") return [{ l: "", v: "" }];
    if (lang === "en") return [
      { l: "Engine", v: "Diesel engine with turbocharger and Telligent electronic management." },
      { l: "Engine power", v: m.hp + " HP" },
      { l: "Cylinders", v: "6 cylinders in-line." },
      { l: "Gearbox", v: gearText(m, lang) + "." },
      { l: "Tyres", v: m.tipper ? "Size 315/80 R22.5 on 9.00×22.5 rims." : "Size 315/70 R22.5 on 9.00×22.5 rims." },
      { l: "Steering", v: "Hydraulic power steering." },
      { l: "Braking system", v: "Disc brakes on front and rear axles with Telligent braking system, ABS and ASR." },
      { l: "Front axle", v: m.tipper ? "2 × 9 tonnes approx. (leaf springs)." : "6 tonnes approx. (leaf suspension)." },
      { l: "Rear axle", v: m.tipper ? "2 × 16 tonnes approx. (leaf springs)." : "12 tonnes approx. (air suspension)." },
    ].concat(m.tipper ? [] : [{ l: "Fifth wheel", v: "2 inch." }]);
    return [
      { l: "طراز المحرك", v: "محرك ديزل مزود بنظام تليجنت الذكي شحن توربيني." },
      { l: "قوة المحرك", v: m.hp + " حصان" },
      { l: "عدد الأسطوانات", v: "6 اسطوانات على شكل I." },
      { l: "علبة التروس", v: gearText(m, lang) },
      { l: "الإطارات", v: m.tipper ? "مقاس 315/80 آر 22.5 مع جنوط مقاس 9.00×22.5." : "مقاس 315/70 آر 22.5 مع جنوط مقاس 9.00×22.5." },
      { l: "المقود (مساعد آلي)", v: "هيدروليكي." },
      { l: "نظام المكابح", v: "أقراص على المحور الأمامي والخلفي بنظام الكبح تليجنت الذكي مع ABS وASR." },
      { l: "قدرة المحور الأمامي", v: m.tipper ? "2 × 9 طن تقريباً. (نظام سست)." : "6 طن تقريباً. (نظام تعليق سست)." },
      { l: "قدرة المحور الخلفي", v: m.tipper ? "2 × 16 طن تقريباً. (نظام سست)." : "12 طن تقريباً. (نظام منافيخ)." },
    ].concat(m.tipper ? [] : [{ l: "مقاس الرحى", v: "2 أنش." }]);
  }
  function specRajhi(m, year, addon) {
    if (m.k === "custom") return [{ l: "", v: "" }];
    const short = (m.gen === "Axor" || m.gen === "Arocs" ? m.gen : "Actros") + " " + m.series;
    const rows = [
      { l: "نوع المركبة", v: addon ? `${short.replace(" ", "")} مع مقطورة – ${addon}` : `أكتروس ${short}` },
      { l: "طرازها", v: `${m.gen} ${m.series}` },
      { l: "الموديل", v: String(year || "") },
      { l: "حجم الماكينة", v: `6 أسطوانات – حصان ${m.hp} HP` },
      { l: "ناقل الحركة", v: m.gear === "manual" ? "جير عادي" : "جير أوتوماتيكي" },
      { l: "مقاس الإطارات", v: "315/70 ار 22.5" },
      { l: "قدرة المحور الخلفي", v: "11230كجم" },
    ];
    if (addon) rows.push({ l: "إضافة", v: addon }, { l: "نوع المركبة", v: `مرسيدس بينز ${m.gen} ${m.series}` }, { l: "وزن المركبة", v: "7.77 طن" }, { l: "حمولة المركبة", v: "18 طن" }, { l: "وزن المركبة شامل الإضافة", v: "14 طن" });
    else rows.push({ l: "نوع المركبة", v: `مرسيدس بينز ${m.series}` }, { l: "وزن المركبة", v: "7770كجم" });
    return rows;
  }

  // ===== المواصفات الإضافية المؤكدة (من window.TRUCK_SPECS_CATALOG) =====
  const OPT_T = {
    en: { title: "Optional Verified Specifications", sub: "Official Mercedes-Benz data. Tick what to add after the basic specifications.", model: "Catalog model", auto: "Auto (matched)", all: "Select all", none: "Clear", src: "Source", srcNote: "Official data sheet from another market – confirm against the actual truck.", match: "Match with chassis", missing: "This model is not in the verified catalog yet. Pick a catalog model above or keep only the basic specifications.", sel: "selected", rajhi: "Al Rajhi quotes are one page: check the preview after adding rows.", nocat: "Verified catalog not loaded.", partial: "Partial data only" },
    ar: { title: "المواصفات الإضافية المؤكدة", sub: "بيانات رسمية من مرسيدس-بنز. حدّد ما تريد إضافته بعد المواصفات الأساسية.", model: "طراز الكتالوج", auto: "تلقائي (مطابق)", all: "تحديد الكل", none: "مسح", src: "المصدر", srcNote: "ورقة بيانات رسمية من سوق آخر – طابقها مع الشاحنة الفعلية.", match: "طابق مع الشاسيه", missing: "هذا الطراز غير موجود في الكتالوج المؤكد بعد. اختر طرازاً من الكتالوج أعلاه أو اكتفِ بالمواصفات الأساسية.", sel: "محدد", rajhi: "عرض الراجحي صفحة واحدة: راجع المعاينة بعد إضافة البنود.", nocat: "كتالوج المواصفات المؤكدة غير محمّل.", partial: "بيانات جزئية فقط" },
    de: { title: "Optionale geprüfte Spezifikationen", sub: "Offizielle Mercedes-Benz-Daten. Wählen Sie, was nach den Basisdaten ergänzt wird.", model: "Katalog-Modell", auto: "Automatisch (zugeordnet)", all: "Alle wählen", none: "Leeren", src: "Quelle", srcNote: "Offizielles Datenblatt aus einem anderen Markt – mit dem tatsächlichen Fahrzeug abgleichen.", match: "Mit Fahrgestell abgleichen", missing: "Dieses Modell ist noch nicht im geprüften Katalog. Wählen Sie oben ein Katalog-Modell oder bleiben Sie bei den Basisdaten.", sel: "gewählt", rajhi: "Al-Rajhi-Angebote sind einseitig: Vorschau nach dem Hinzufügen prüfen.", nocat: "Geprüfter Katalog nicht geladen.", partial: "Nur Teildaten" },
  };
  const OPT_GROUPS = [
    { k: "engine", cats: ["engine"], en: "Engine", ar: "المحرك", de: "Motor" },
    { k: "transmission", cats: ["transmission"], en: "Transmission", ar: "ناقل الحركة", de: "Getriebe" },
    { k: "chassis", cats: ["chassis"], en: "Axles & Chassis", ar: "المحاور والشاسيه", de: "Achsen & Fahrgestell" },
    { k: "brakes", cats: ["brakes"], en: "Brakes", ar: "المكابح", de: "Bremsen" },
    { k: "cab", cats: ["cab"], en: "Cab", ar: "الكابينة", de: "Fahrerhaus" },
    { k: "tanks", cats: ["fuel", "weights", "dimensions"], en: "Tanks, Weights & Dimensions", ar: "الخزانات والأوزان والأبعاد", de: "Tanks, Gewichte & Maße" },
    { k: "safety", cats: ["safety"], en: "Safety", ar: "الأمان", de: "Sicherheit" },
  ];
  function uiLang() {
    let l = "en";
    try { l = (window.I18N && window.I18N.lang) || localStorage.getItem("juffali.lang") || "en"; } catch (x) { /* */ }
    return l === "ar" || l === "de" ? l : "en";
  }
  function specCatalog() { const c = window.TRUCK_SPECS_CATALOG; return c && Array.isArray(c.models) ? c : null; }
  function catModelByKey(k) { const c = specCatalog(); return c ? (c.models.find((m) => m.modelKey === k) || null) : null; }
  function matchCatalogText(text) {
    const c = specCatalog();
    const t = String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!c || !t) return null;
    const exact = c.models.find((m) => (m.appliesToTruckModels || []).some((n) => String(n).toLowerCase().trim() === t));
    if (exact) return exact;
    const fam = (t.match(/actros|arocs|axor|atego/) || [])[0];
    const numM = t.match(/\b(\d{3,4})\b/);
    if (!fam || !numM) return null;
    const gen = (t.match(/mp[345]/) || [])[0] || "";
    let best = null, bs = 0;
    c.models.forEach((m) => {
      const n = String(m.name || "").toLowerCase();
      if (n.indexOf(fam) < 0 || n.indexOf(numM[1]) < 0) return;
      let sc = 1;
      const mg = (n.match(/mp[345]/) || [])[0] || "";
      if (gen && mg === gen) sc += 2; else if (gen && mg && mg !== gen) sc -= 1;
      if (sc > bs) { bs = sc; best = m; }
    });
    return best;
  }
  function activeCatModel(doc) {
    const c = specCatalog();
    if (!c) return null;
    if (doc.optModel) return catModelByKey(doc.optModel);
    let typed = false;
    for (let i = 0; i < (doc.lines || []).length; i++) { const tx = String(doc.lines[i].model || "").trim(); if (!tx) continue; typed = true; const hit = matchCatalogText(tx); if (hit) return hit; }
    if (typed) return null; // موديل مكتوب غير موجود في الكتالوج المؤكد
    return c.models.find((m) => (m.appliesToPresetKeys || []).indexOf(doc.specPreset) >= 0) || null;
  }
  // الصفوف المضافة للعرض فقط: لا تغيّر specRows الأساسية أبداً
  function optRows(doc, lang) {
    const m = activeCatModel(doc);
    const sel = doc.optSpecs || [];
    if (!m || !sel.length) return [];
    const en = lang === "en";
    return (m.optionalSpecs || []).filter((s) => sel.indexOf(s.id) >= 0).map((s) => ({ l: en ? s.label_en : s.label_ar, v: en ? s.text_en : s.text_ar }));
  }
  function optSpecsPanel(d) {
    const UL = uiLang(), T = OPT_T[UL];
    const c = specCatalog();
    if (!c) return `<section class="q-panel q-opt" data-i18n-skip="1"><h2>${e(T.title)}</h2><p class="muted">${e(T.nocat)}</p></section>`;
    const m = activeCatModel(d);
    const sel = d.optSpecs || [];
    const modelSel = `<label class="field"><span>${e(T.model)}</span><select data-qa-change="opt-model"><option value="">${e(T.auto)}${!d.optModel && m ? " — " + e(m.name) : ""}</option>${c.models.map((x) => opt(x.modelKey, x.name, d.optModel)).join("")}</select></label>`;
    let body = "";
    if (!m) body = `<p class="q-opt-missing">${e(T.missing)}</p>`;
    else {
      const specs = m.optionalSpecs || [];
      const nSel = specs.filter((s) => sel.indexOf(s.id) >= 0).length;
      const src = (m.sources || []).map((s) => `<a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.title)}</a>`).join("<br>");
      const groups = OPT_GROUPS.map((g) => {
        const items = specs.filter((s) => g.cats.indexOf(s.category) >= 0);
        if (!items.length) return "";
        return `<div class="q-opt-group"><h3>${e(g[UL])}</h3>${items.map((s) => `<label class="q-opt-item"><input type="checkbox" data-qa-change="opt-spec" data-id="${e(s.id)}" ${sel.indexOf(s.id) >= 0 ? "checked" : ""}><span class="q-opt-txt"><b>${e(s["label_" + UL] || s.label_en)}</b>${s.varies_by_vehicle ? ` <em class="q-opt-badge">${e(T.match)}</em>` : ""}<small>${e(UL === "ar" ? s.text_ar : s.text_en)}</small></span></label>`).join("")}</div>`;
      }).join("");
      body = `<div class="q-opt-src"><b>${e(T.src)}:</b> ${src}<br><small class="muted">${e(T.srcNote)}${m.coverage && String(m.coverage).indexOf("partial") === 0 ? " · " + e(T.partial) : ""}</small>${m.note ? `<br><small class="muted">${e(m.note)}</small>` : ""}</div>
        <div class="inline q-opt-actions"><button class="btn small" type="button" data-qa="opt-all">${e(T.all)}</button><button class="btn small" type="button" data-qa="opt-none">${e(T.none)}</button><small class="muted">${nSel} / ${specs.length} ${e(T.sel)}</small></div>${groups}`;
    }
    return `<section class="q-panel q-opt" data-i18n-skip="1"><h2>${e(T.title)}</h2><p class="muted">${e(T.sub)}${isRajhi(d) ? " " + e(T.rajhi) : ""}</p>${modelSel}${body}</section>`;
  }

  // نصوص افتراضية
  const TXT = {
    ar: {
      intro: "بالإشارة الى رغبتكم بشراء شاحنات مرسيدس بنز، يسرنا أن نتقدم بعرض السعر التالي:",
      validity: "اسبوع من تاريخ العرض والشاحنة عرضه لأسبقية البيع دون التزام.",
      delivery: "اسبوعان من تاريخ التعميد واستلام كامل المبلغ.",
      payment: "100 % مع خطاب أمر الشراء",
      rajhiNote: "مدة العرض 5 أيام عمل",
    },
    en: {
      intro: "Further to your interest in purchasing used Mercedes-Benz trucks, we are pleased to submit our best offer as follows:",
      validity: "One week from the quotation date; the trucks are offered subject to prior sale without obligation.",
      delivery: "Two weeks from the purchase order and receipt of the full amount.",
      payment: "100% with the purchase order letter.",
      rajhiNote: "",
    },
  };
  const DEFAULT_SIGNERS = [
    { nameAr: "محمد الصمادي", titleAr: "مستشار المبيعات", deptAr: "قسم الشاحنات المستخدمة", regionAr: "مبيعات الغربية والجنوبية", phone: "0559059015", nameEn: "Mohammad Alsmadi", titleEn: "Sales Consultant", deptEn: "Used Trucks Department", regionEn: "Western & Southern Region" },
    { nameAr: "م. أحمد صبحي", titleAr: "مسؤول المبيعات الإقليمي", deptAr: "قسم الشاحنات المستخدمة", regionAr: "مبيعات الغربية والجنوبية", phone: "0501791919", nameEn: "Eng. Ahmed Sobhi", titleEn: "Regional Sales Manager", deptEn: "Used Trucks Department", regionEn: "Western & Southern Region" },
  ];

  // ===================== الإعدادات والتخزين =====================
  function hasState() { return typeof state !== "undefined" && state; }
  function settings() {
    const base = { signers: clone(DEFAULT_SIGNERS), rajhiName: "محمد الصمادي", rajhiPhone: "0559059015", lastNumber: "" };
    if (!hasState()) return base;
    if (!state.settings) state.settings = {};
    const cur = state.settings.quote || {};
    const merged = Object.assign(base, cur);
    merged.signers = [0, 1].map((i) => Object.assign({}, DEFAULT_SIGNERS[i], (cur.signers || [])[i] || {}));
    return merged;
  }
  function quotes() { return hasState() && Array.isArray(state.quotes) ? state.quotes : []; }
  function saveAll(silent) {
    if (!hasState()) return;
    if (typeof persist === "function") persist({ silent: true });
    if (!silent) paint();
  }
  function bumpNumber(n) {
    const s = String(n || "").trim();
    const m = /^(.*?)(\d+)$/.exec(s);
    if (!m) return s;
    const next = String(Number(m[2]) + 1).padStart(m[2].length, "0");
    return m[1] + next;
  }
  function suggestNumber() {
    const st = settings();
    const all = [];
    quotes().forEach((q) => (q.docs || []).forEach((d) => { if (d.number) all.push(String(d.number)); }));
    if (st.lastNumber) all.push(String(st.lastNumber));
    let best = "";
    let bestVal = -1;
    all.forEach((n) => { const m = /(\d+)$/.exec(n); if (m && Number(m[1]) > bestVal) { bestVal = Number(m[1]); best = n; } });
    return best ? bumpNumber(best) : "";
  }

  // ===================== النموذج =====================
  function blankLine(lang) {
    return { id: qid("ql"), desc: "", descAuto: true, model: "", year: "", price: "", vat: "", vatManual: false, qty: 1, mileage: "", colour: "" };
  }
  function blankDoc(type, lang, number) {
    const isR = type !== "direct";
    const L = isR ? "ar" : lang;
    const st = settings();
    const m = modelByKey("mp5-1851");
    const incl = {};
    INCL.forEach((i) => { incl[i.k] = "hide"; });
    const doc = {
      id: qid("qd"), type: type, number: number || "", date: today(),
      bank: "مصرف الراجحي", customer: "", customerId: "", attention: "", financier: "",
      showTitle: false, itemLabel: "", headline: "", intro: TXT[L].intro,
      specPreset: m.k, specRows: [], specAuto: true, optSpecs: [], optModel: "",
      addon: { kind: "ثلاجة", other: "", price: "", vat: "", vatManual: false },
      lines: [blankLine(L)], vins: [], regFee: "",
      incl: incl, inclCustom: [], incFormat: "bullets", excFormat: "bullets", incCustomText: null, excCustomText: null,
      mileageNote: "", notes: "", validity: TXT[L].validity, delivery: TXT[L].delivery, payment: TXT[L].payment,
      show: { words: true, validity: true, delivery: true, payment: true, closing: true, signer2: true },
      rajhiNote: TXT.ar.rajhiNote, nameLine: st.rajhiName, phoneLine: st.rajhiPhone,
    };
    if (type !== "direct") { doc.show.validity = false; doc.show.delivery = false; doc.show.payment = false; doc.show.words = false; }
    applySpec(doc, L);
    return doc;
  }
  function blankQuote() {
    return { id: qid("qt"), lang: "ar", createdAt: new Date().toISOString(), updatedAt: "", docs: [blankDoc("direct", "ar", suggestNumber())] };
  }
  function isRajhi(doc) { return doc.type === "rajhi" || doc.type === "rajhi-addon"; }
  function docLang(q, doc) { return isRajhi(doc) ? "ar" : (q.lang === "en" ? "en" : "ar"); }
  function addonName(doc) { const a = doc.addon || {}; return a.kind === "other" ? (a.other || "الإضافة") : a.kind; }
  function addonMeta(doc) {
    const a = ADDONS.find((x) => x.k === (doc.addon || {}).kind) || ADDONS[ADDONS.length - 1];
    if (a.k === "other") { const n = addonName(doc); return { li: "لـ" + n, def: n, en: n }; }
    return a;
  }
  function applySpec(doc, lang) {
    const m = modelByKey(doc.specPreset);
    const year = (doc.lines[0] && doc.lines[0].year) || "";
    doc.specRows = isRajhi(doc) ? specRajhi(m, year, doc.type === "rajhi-addon" ? addonName(doc) : "") : specDirect(m, lang);
    doc.specAuto = true;
  }
  function lineCalc(line) {
    const price = num(line.price);
    const qty = num(line.qty) || 0;
    const vat = line.vatManual && num(line.vat) !== null ? num(line.vat) : (price === null ? null : r2(price * VAT));
    const unitTotal = price === null ? null : r2(price + (vat || 0));
    return { price: price, vat: vat, unitTotal: unitTotal, qty: qty, total: unitTotal === null ? null : r2(unitTotal * qty) };
  }
  function addonCalc(doc) {
    const a = doc.addon || {};
    const price = num(a.price);
    const vat = a.vatManual && num(a.vat) !== null ? num(a.vat) : (price === null ? null : r2(price * VAT));
    return { price: price, vat: vat, total: price === null ? null : r2(price + (vat || 0)) };
  }
  function docTotals(doc) {
    let before = 0, vat = 0, total = 0, qty = 0;
    const reg = num(doc.regFee) || 0;
    const ad = doc.type === "rajhi-addon" ? addonCalc(doc) : { price: 0, vat: 0, total: 0 };
    doc.lines.forEach((l) => {
      const c = lineCalc(l);
      qty += c.qty;
      before += ((c.price || 0) + (ad.price || 0)) * c.qty;
      vat += ((c.vat || 0) + (ad.vat || 0)) * c.qty;
    });
    total = before + vat + reg * qty;
    return { before: r2(before), vat: r2(vat), reg: r2(reg * qty), regUnit: reg, total: r2(total), qty: qty, addon: ad };
  }
  function quoteTotal(q) { return (q.docs || []).reduce((s, d) => s + docTotals(d).total, 0); }
  function autoDesc(line, lang, doc) {
    const m = modelByKey(doc.specPreset);
    const yr = line.year ? (lang === "en" ? ` model ${line.year}` : ` موديل ${line.year}`) : "";
    if (lang === "en") return `Mercedes-Benz ${m.k === "custom" ? (line.model || "truck") : m.gen === "Arocs" ? "Arocs tipper" : m.gen === "Axor" ? "Axor tractor head" : "Actros tractor head"}${yr}`;
    return `${m.gen === "Arocs" ? "قلاب مرسيدس أروكس" : m.gen === "Axor" ? "رأس مقطورة مرسيدس أكسور" : "رأس مقطورة مرسيدس أكتروس"}${yr}`;
  }
  function lineDesc(line, lang, doc) { return line.descAuto || !String(line.desc || "").trim() ? autoDesc(line, lang, doc) : line.desc; }
  function autoHeadline(doc, lang) {
    const t = docTotals(doc);
    const m = modelByKey(doc.specPreset);
    const years = [...new Set(doc.lines.map((l) => String(l.year || "").trim()).filter(Boolean))].sort();
    const ys = years.join(" - ");
    if (lang === "en") {
      const what = m.k === "custom" ? "Mercedes-Benz trucks" : `Mercedes-Benz ${m.gen === "Arocs" ? "Arocs tipper" : m.gen === "Axor" ? "Axor tractor head" : "Actros tractor head"}${t.qty === 1 ? "" : "s"}, ${m.gen === "Arocs" || m.gen === "Axor" ? "" : `type -${m.series}- (${m.gen})`}`;
      return `Quantity (${t.qty}) used ${what.replace(/,\s*$/, "")}${ys ? `, model year ${ys}` : ""}:`;
    }
    const noun = t.qty >= 3 && t.qty <= 10 ? "شاحنات" : "شاحنة";
    const what = m.k === "custom" ? "مرسيدس بنز" : m.gen === "Arocs" ? "مرسيدس بنز قلاب أروكس" : m.gen === "Axor" ? `مرسيدس بنز رأس تريلا أكسور طراز ${m.series}` : `مرسيدس بنز رأس تريلا أكتروس طرازات -${m.series}- (${m.gen})`;
    return `الكمية عدد (${t.qty}) ${noun} ${what}${ys ? ` موديل ${ys}` : ""}:`;
  }
  function inclLists(doc, lang) {
    const inc = [], exc = [];
    INCL.forEach((i) => { const s = (doc.incl || {})[i.k]; if (s === "inc") inc.push(i[lang]); if (s === "exc") exc.push(i[lang]); });
    (doc.inclCustom || []).forEach((c) => { const label = String(c.label || "").trim(); if (!label) return; if (c.state === "inc") inc.push(label); if (c.state === "exc") exc.push(label); });
    return { inc: inc, exc: exc };
  }
  function joinList(list, lang) {
    if (list.length <= 1) return list.join("");
    if (lang === "en") return list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
    return list.slice(0, -1).join(" و") + " و" + list[list.length - 1];
  }
  function excludingShort(doc, lang) {
    const keys = ["reg", "insurance", "inspection", "plates"];
    const list = INCL.filter((i) => keys.includes(i.k) && (doc.incl || {})[i.k] === "exc").map((i) => lang === "en" ? i.en.replace(/ \(.*\)$/, "").toLowerCase() : i.ar);
    if (!list.length) return "";
    return lang === "en" ? `(excluding ${joinList(list, "en")})` : `(لا يشمل ${joinList(list, "ar")})`;
  }

  // ===== صيغة «يشمل / لا يشمل»: نقاط / جنب بعض / عبارة، مع تعديل يدوي =====
  const INCF_T = {
    en: { inc: "Includes", exc: "Does not include", fmt: "Format", bullets: "Bullet points", inline: "Side by side", sentence: "Written sentence", word: "Wording (editable – shown in the quote)", reset: "Reset to auto", auto: "Auto (follows the ticked items)", custom: "Custom wording", head: "Includes / Does not include – format & wording" },
    ar: { inc: "يشمل", exc: "لا يشمل", fmt: "الصيغة", bullets: "نقاط", inline: "جنب بعض", sentence: "عبارة مصاغة", word: "الصياغة (قابلة للتعديل – تظهر في العرض)", reset: "إعادة للتلقائي", auto: "تلقائي (يتبع البنود المحددة)", custom: "صياغة مخصصة", head: "يشمل / لا يشمل – الصيغة والصياغة" },
    de: { inc: "Enthält", exc: "Enthält nicht", fmt: "Format", bullets: "Aufzählung", inline: "Nebeneinander", sentence: "Satz", word: "Wortlaut (editierbar – erscheint im Angebot)", reset: "Auf Auto zurücksetzen", auto: "Automatisch (folgt den gewählten Punkten)", custom: "Eigener Wortlaut", head: "Enthält / Enthält nicht – Format & Wortlaut" },
  };
  function inclFormat(doc, which) { const f = doc[which + "Format"]; return f === "inline" || f === "sentence" ? f : "bullets"; }
  function inclCustomText(doc, which) { const v = doc[which + "CustomText"]; return typeof v === "string" ? v : null; }
  function lowerFirst(s) { return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }
  function inclSentence(items, which, lang) {
    if (!items.length) return "";
    if (lang === "en") {
      const li = items.map((x) => lowerFirst(String(x).replace(/ \(.*\)$/, "")));
      const j = li.length === 1 ? li[0] : li.slice(0, -1).join(", ") + (which === "exc" ? " or " : " and ") + li[li.length - 1];
      return (which === "exc" ? "Does not include " : "Includes ") + j + ".";
    }
    if (which === "exc") return "لا يشمل " + items.join(" ولا ") + ".";
    return "يشمل " + joinList(items, "ar") + ".";
  }
  function inclAutoText(items, which, fmt, lang) {
    if (!items.length) return "";
    if (fmt === "inline") return items.join(" · ");
    if (fmt === "sentence") return inclSentence(items, which, lang);
    return items.join("\n");
  }
  function inclPanel(d) {
    const UL = uiLang(), T = INCF_T[UL], L = docLang(Q.draft, d), lists = inclLists(d, L), P = "docs." + Q.docIdx;
    const side = (which) => {
      const items = lists[which], fmt = inclFormat(d, which), cu = inclCustomText(d, which);
      const val = cu !== null ? cu : inclAutoText(items, which, fmt, L);
      return `<div class="q-incfmt-side"><h3>${e(T[which])}</h3>
        <label class="field"><span>${e(T.fmt)}</span><select data-qa-change="${which}-format">${["bullets", "inline", "sentence"].map((f) => opt(f, T[f], fmt)).join("")}</select></label>
        <label class="field"><span>${e(T.word)}</span><textarea rows="3" dir="${L === "en" ? "ltr" : "rtl"}" data-qf="${P}.${which}CustomText" data-incauto="${which}">${e(val)}</textarea></label>
        <div class="inline"><button class="btn small" type="button" data-qa="${which}-reset">${e(T.reset)}</button><small class="muted" data-incstate="${which}">${e(cu !== null ? T.custom : T.auto)}</small></div></div>`;
    };
    return `<div class="q-incfmt" data-i18n-skip="1"><h3 class="q-incfmt-h">${e(T.head)}</h3><div class="q-incfmt-grid">${side("inc")}${side("exc")}</div></div>`;
  }
  // يُحدّث مربعات النص التلقائية دون المساس بما كتبه المستخدم
  function syncInclTexts(d, L) {
    const lists = inclLists(d, L), T = INCF_T[uiLang()];
    ["inc", "exc"].forEach((w) => {
      const ta = document.querySelector(`[data-incauto="${w}"]`);
      const st = document.querySelector(`[data-incstate="${w}"]`);
      const cu = inclCustomText(d, w);
      if (st) st.textContent = cu !== null ? T.custom : T.auto;
      if (ta && cu === null && document.activeElement !== ta) ta.value = inclAutoText(lists[w], w, inclFormat(d, w), L);
    });
  }

  // ===================== بناء مستند الطباعة (كتل تُقسّم على صفحات) =====================
  function B(html, opts) { return Object.assign({ html: html }, opts || {}); }
  function sigBlock(doc, lang) {
    const st = settings();
    const s = st.signers;
    const one = (x) => lang === "en"
      ? `<div class="qd-sig"><div class="qd-sig-space"></div><b>${e(x.nameEn)}</b><span>${e(x.titleEn)}</span><span>${e(x.deptEn)}</span><span>${e(x.regionEn)}</span><span>Mobile: <bdi>${e(x.phone)}</bdi></span></div>`
      : `<div class="qd-sig"><div class="qd-sig-space"></div><b>${e(x.nameAr)}</b><span>${e(x.titleAr)}</span><span>${e(x.deptAr)}</span><span>${e(x.regionAr)}</span><span>جوال: <bdi>${e(x.phone)}</bdi></span></div>`;
    return `<div class="qd-sigs">${one(s[0])}${doc.show.signer2 ? one(s[1]) : "<div></div>"}</div>`;
  }
  function vinTableHtml(rows, lang, rajhi, startIdx) {
    const anyMil = rows.some((v) => v.mileage), anyCol = rows.some((v) => v.colour), anyYear = rows.some((v) => v.year);
    if (rajhi) {
      const head = `<tr><th>#</th><th>رقم الهيكل</th><th>الممشى/كم</th><th>اللون</th></tr>`;
      const body = rows.map((v, i) => `<tr><td class="c">${startIdx + i + 1}</td><td class="vin">${e(v.vin)}</td><td class="c">${e(fmtMileage(v.mileage))}</td><td class="c">${e(v.colour || "")}</td></tr>`).join("");
      return `<table class="qd-t qd-vins"><thead>${head}</thead><tbody>${body}</tbody></table>`;
    }
    const h = lang === "en"
      ? `<tr><th>#</th><th>Chassis No. (VIN)</th><th>Make</th>${anyYear ? "<th>Model</th>" : ""}${anyMil ? "<th>Mileage (km)</th>" : ""}${anyCol ? "<th>Colour</th>" : ""}</tr>`
      : `<tr><th>#</th><th>رقم الهيكل</th><th>الصنع</th>${anyYear ? "<th>الموديل</th>" : ""}${anyMil ? "<th>الممشى/كم</th>" : ""}${anyCol ? "<th>اللون</th>" : ""}</tr>`;
    const body = rows.map((v, i) => `<tr><td class="c">${startIdx + i + 1}</td><td class="vin">${e(v.vin)}</td><td class="c">${e(v.make || "MB")}</td>${anyYear ? `<td class="c">${e(v.year || "")}</td>` : ""}${anyMil ? `<td class="c">${e(fmtMileage(v.mileage))}</td>` : ""}${anyCol ? `<td class="c">${e(v.colour || "")}</td>` : ""}</tr>`).join("");
    return `<table class="qd-t qd-vins"><thead>${h}</thead><tbody>${body}</tbody></table>`;
  }
  function fmtMileage(v) { const n = num(v); return n === null ? String(v || "") : fmt(n); }
  function vinBlocks(doc, lang, rajhi) {
    const vins = (doc.vins || []).filter((v) => String(v.vin || "").trim());
    if (!vins.length) return [];
    const head = rajhi ? "أرقام هياكل الشاحنات:" : (lang === "en" ? "Chassis numbers:" : "أرقام الهياكل:");
    const out = [B(`<h3 class="qd-h${rajhi ? " qd-h-plain" : ""}">${rajhi ? "" : "<i>•</i> "}${e(head)}</h3>`, { keep: true })];
    // عمودان متجاوران عند كثرة الهياكل (مثل النماذج)
    const per = vins.length > 5 ? 2 : 1;
    if (per === 1) { out.push(B(vinTableHtml(vins, lang, rajhi, 0), { split: true })); return out; }
    const half = Math.ceil(vins.length / 2);
    const chunk = 12; // صفوف لكل كتلة حتى يمكن الانتقال لصفحة جديدة بشكل نظيف
    for (let s = 0; s < half; s += chunk) {
      const a = vins.slice(s, Math.min(s + chunk, half));
      const b = vins.slice(half + s, Math.min(half + s + chunk, vins.length));
      out.push(B(`<div class="qd-vin2">${vinTableHtml(a, lang, rajhi, s)}${b.length ? vinTableHtml(b, lang, rajhi, half + s) : "<div></div>"}</div>`));
    }
    return out;
  }
  function inclBlocks(doc, lang) {
    const lists = inclLists(doc, lang);
    const out = [];
    [["inc", lang === "en" ? "Price includes:" : "السعر شامل:"], ["exc", lang === "en" ? "Prices exclude:" : "الأسعار غير شاملة:"]].forEach(([which, title]) => {
      const items = lists[which], fmt = inclFormat(doc, which), cu = inclCustomText(doc, which);
      const text = cu !== null ? cu : inclAutoText(items, which, fmt, lang);
      if (!String(text).trim()) return;
      if (fmt === "sentence") { out.push(B(`<p class="qd-p qd-incl-s">${nl2br(text)}</p>`)); return; }
      if (fmt === "inline") { out.push(B(`<h3 class="qd-h"><u>${e(title)}</u></h3><p class="qd-p">${nl2br(text)}</p>`)); return; }
      const lines = String(text).split(/\n+/).map((x) => x.replace(/^\s*[•\-–*·]\s*/, "").trim()).filter(Boolean);
      out.push(B(`<h3 class="qd-h"><u>${e(title)}</u></h3><ul class="qd-ul">${lines.map((x) => `<li>${e(x)}</li>`).join("")}</ul>`));
    });
    return out;
  }
  function termBlocks(doc, lang) {
    const out = [];
    const t = (show, title, text) => { if (show && String(text || "").trim()) out.push(B(`<h3 class="qd-h"><u>${e(title)}</u></h3><p class="qd-p">${nl2br(text)}</p>`)); };
    t(doc.show.validity, lang === "en" ? "Offer validity:" : "صلاحية العرض:", doc.validity);
    t(doc.show.delivery, lang === "en" ? "Delivery period and place:" : "مدة ومكان التسليم:", doc.delivery);
    t(doc.show.payment, lang === "en" ? "Payment terms:" : "طريقة الدفع:", doc.payment);
    t(true, lang === "en" ? "Notes:" : "ملاحظات:", doc.notes);
    return out;
  }
  function buildDirect(q, doc) {
    const lang = docLang(q, doc);
    const en = lang === "en";
    const blocks = [];
    const t = docTotals(doc);
    const meta = en
      ? `<div class="qd-meta"><div>Quotation No.: <b>${e(doc.number)}</b></div><div>Date: <b>${e(dmy(doc.date))}</b></div></div>`
      : `<div class="qd-meta"><div>رقم العرض: <b>${e(doc.number)}</b></div><div><b>${e(dmy(doc.date))}</b></div></div>`;
    blocks.push(B(meta + (doc.showTitle ? `<h1 class="qd-title">${en ? "QUOTATION" : "عرض سعر"}</h1>` : "")));
    const addr = [];
    const row = (who, name, tail) => `<div class="qd-addr"><span class="qd-addr-who">${e(who)}</span><span class="qd-addr-name">${e(name)}</span><span class="qd-addr-tail">${e(tail)}</span></div>`;
    if (doc.financier) addr.push(en ? row("M/s.", doc.financier, "") : row("السادة /", doc.financier, "المحترمين"));
    addr.push(en ? row("M/s.", doc.customer || "", "") : row("السادة /", doc.customer || "", "المحترمين"));
    if (doc.attention) addr.push(en ? row("Attn.:", "Mr. " + doc.attention, "") : row("عناية السيد /", doc.attention, "المحترم"));
    blocks.push(B(`<div class="qd-addrs">${addr.join("")}</div>`));
    blocks.push(B(`<p class="qd-p qd-greet"><b>${en ? "Dear Sirs," : "بعد التحية ..."}</b></p><p class="qd-p">${nl2br(doc.intro)}</p>`));
    if (doc.itemLabel) blocks.push(B(`<p class="qd-p"><b><u>${e(doc.itemLabel)}</u></b></p>`, { keep: true }));
    blocks.push(B(`<p class="qd-headline"><i>❖</i> <b><u>${e(doc.headline || autoHeadline(doc, lang))}</u></b></p>`, { keep: true }));
    const spec = (doc.specRows || []).concat(optRows(doc, lang)).filter((r) => String(r.l || "").trim() || String(r.v || "").trim());
    if (spec.length) blocks.push(B(`<table class="qd-spec">${spec.map((r) => `<tr><th>${e(r.l)}</th><td class="qd-colon">:</td><td>${e(r.v)}</td></tr>`).join("")}</table>`, { split: true }));
    // جدول الأسعار
    const anyMil = doc.lines.some((l) => String(l.mileage || "").trim());
    const cols = en
      ? ["Description", "Unit price (SAR)", "VAT 15%", "Unit price incl. VAT"].concat(anyMil ? ["Avg. mileage (km)"] : []).concat(["Qty", "Total (SAR) incl. VAT"])
      : ["النوع", "السعر الافرادي (ريال)", "ضريبة القيمة المضافة 15%", "الإجمالي الافرادي شامل الضريبة"].concat(anyMil ? ["متوسط الممشى/كم"] : []).concat(["العدد", "المجموع (ريال) شامل الضريبة"]);
    const ncol = cols.length;
    const rows = doc.lines.map((l) => {
      const c = lineCalc(l);
      const desc = lineDesc(l, lang, doc);
      return `<tr><td class="qd-desc">${nl2br(desc)}</td><td class="c">${e(fmt(c.price))}</td><td class="c">${e(fmt(c.vat))}</td><td class="c">${e(fmt(c.unitTotal))}</td>${anyMil ? `<td class="c">${nl2br(String(l.mileage || "").replace(/\s*[-–]\s*/, en ? "\nto\n" : "\nالى\n"))}</td>` : ""}<td class="c">${e(String(c.qty))}</td><td class="c"><b>${e(fmt(c.total))}</b></td></tr>`;
    });
    if (t.reg) rows.push(`<tr><td class="qd-desc">${en ? "Registration fees" : "رسوم التسجيل"}</td><td colspan="${ncol - 2}" class="c">${e(fmt(t.regUnit))} × ${t.qty}</td><td class="c"><b>${e(fmt(t.reg))}</b></td></tr>`);
    const foot = [];
    foot.push(`<tr class="qd-sum"><td colspan="${ncol - 1}">${en ? "Total price incl. VAT in Saudi Riyals" : "السعر الاجمالي شامل الضريبة بالريال السعودي"}</td><td class="c"><b>${e(fmt(t.total))}</b></td></tr>`);
    if (doc.show.words) foot.push(`<tr class="qd-words"><td colspan="${ncol}">${e(en ? wordsEn(t.total) : tafqeetAr(t.total))} ${e(excludingShort(doc, lang))}</td></tr>`);
    blocks.push(B(`<h3 class="qd-h"><u>${en ? "Prices:" : "الأسعـار:"}</u></h3>`, { keep: true }));
    blocks.push(B(`<table class="qd-t qd-prices"><thead><tr>${cols.map((c) => `<th>${e(c)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}${foot.join("")}</tbody></table>`, { split: true }));
    if (String(doc.mileageNote || "").trim()) blocks.push(B(`<p class="qd-p qd-note">${en ? "Note:" : "ملاحظة:"} ${e(doc.mileageNote)}</p>`));
    vinBlocks(doc, lang, false).forEach((b) => blocks.push(b));
    inclBlocks(doc, lang).forEach((b) => blocks.push(b));
    termBlocks(doc, lang).forEach((b) => blocks.push(b));
    if (doc.show.closing) blocks.push(B(`<div class="qd-closing"><p>${en ? "Thank you for your cooperation." : "شاكرين لكم حسن تعاونكم معنا ..."}</p><p>${en ? "Best regards," : "وتقبلوا تحياتنا ..."}</p></div>${sigBlock(doc, lang)}`, { tail: true }));
    else blocks.push(B(sigBlock(doc, lang), { tail: true }));
    return { lang: lang, blocks: blocks };
  }
  function kv(rows) { return `<table class="qd-t qd-kv"><tbody>${rows.map((r) => `<tr><th>${e(r[0])}</th><td class="c">${e(r[1])}</td></tr>`).join("")}</tbody></table>`; }
  function buildRajhi(q, doc) {
    const blocks = [];
    const t = docTotals(doc);
    blocks.push(B(`<div class="qd-rq"><h1 class="qd-rtitle">Quotation</h1><div class="qd-rdate" dir="ltr">${e(dmy(doc.date))}</div></div>`));
    blocks.push(B(`<div class="qd-rto"><p><b>المكرمون ${e(doc.bank || "مصرف الراجحي")}</b></p><p><b>المكرمون ${e(doc.customer || "")}</b></p><p><b>تحية طيبة وبعد:</b></p></div>`));
    blocks.push(B(`<h3 class="qd-h qd-h-plain"><i>❖</i> المواصفات:</h3>`, { keep: true }));
    const spec = (doc.specRows || []).concat(optRows(doc, "ar")).filter((r) => String(r.l || "").trim() || String(r.v || "").trim());
    blocks.push(B(`<table class="qd-t qd-rspec"><tbody>${spec.map((r) => `<tr><th>${e(r.l)}</th><td>${e(r.v)}</td></tr>`).join("")}</tbody></table>`, { split: true }));
    vinBlocks(doc, "ar", true).forEach((b) => blocks.push(b));
    const many = doc.lines.length > 1;
    // أقسام السعر كلها في كتلة واحدة حتى لا ينتقل قسم وحده للصفحة التالية ويترك فراغاً
    let priceHtml = "";
    doc.lines.forEach((l, idx) => {
      const c = lineCalc(l);
      const label = many ? ` — ${lineDesc(l, "ar", doc)}` : "";
      const reg = num(doc.regFee) || 0;
      const regTxt = reg ? fmt(reg) : "صفر";
      if (doc.type === "rajhi-addon") {
        const a = t.addon, m = addonMeta(doc);
        const unitBefore = r2((c.price || 0) + (a.price || 0));
        const unitVat = r2((c.vat || 0) + (a.vat || 0));
        const unitIncl = r2(unitBefore + unitVat + reg);
        priceHtml += `<div class="qd-psec"><h3 class="qd-h qd-h-plain"><i>❖</i> السعر للشاحنات${e(label)} :</h3>${kv([["السعر الفردي لرأس الشاحنة", fmt(c.price)], ["ضريبة القيمة المضافة 15% لرأس الشاحنة", fmt(c.vat)], ["السعر الفردي لرأس الشاحنة شامل الضريبة", fmt(c.unitTotal)]])}</div>`;
        priceHtml += `<div class="qd-psec"><h3 class="qd-h qd-h-plain"><i>❖</i> السعر للإضافة :</h3>${kv([["السعر الفردي " + m.li, fmt(a.price)], ["ضريبة القيمة المضافة 15% " + m.li, fmt(a.vat)], ["السعر الفردي " + m.li + " شامل الضريبة", fmt(a.total)]])}</div>`;
        priceHtml += `<div class="qd-psec"><h3 class="qd-h qd-h-plain"><i>❖</i> السعر الإجمالي :</h3>${kv([["السعر الفردي للشاحنة شامل " + m.def, fmt(unitBefore)], ["ضريبة القيمة المضافة 15%", fmt(unitVat)], ["رسوم التسجيل", regTxt], ["السعر الافرادي للشاحنة مع " + m.def + " شامل الضريبة", fmt(unitIncl)], [`السعر الإجمالي للشاحنة مع الإضافة لعدد ${c.qty} شامل الضريبة`, fmt(r2(unitIncl * c.qty))]])}</div>`;
      } else {
        const unitIncl = r2((c.unitTotal || 0) + reg);
        priceHtml += `<div class="qd-psec"><h3 class="qd-h qd-h-plain">السعر${e(label)}:</h3>${kv([["السعر الفردي للمركبة", fmt(c.price)], ["ضريبة القيمة المضافة 15%", fmt(c.vat)], ["السعر الافرادي شامل الضريبة", fmt(c.unitTotal)], ["رسوم التسجيل", regTxt], [`السعر الإجمالي لعدد ${c.qty}`, fmt(r2(unitIncl * c.qty))]])}</div>`;
      }
      if (many && idx === doc.lines.length - 1) priceHtml += `<div class="qd-psec">${kv([[`الإجمالي الكلي لعدد ${t.qty} شامل الضريبة`, fmt(t.total)]])}</div>`;
    });
    if (priceHtml) blocks.push(B(priceHtml));
    inclBlocks(doc, "ar").forEach((b) => blocks.push(b));
    termBlocks(doc, "ar").forEach((b) => blocks.push(b));
    blocks.push(B(`<div class="qd-rfoot"><p><b>ملاحظة إضافية :</b> ${e(doc.rajhiNote || "")}</p><p><b>الاسم :</b> ${e(doc.nameLine || "")}</p>${doc.phoneLine ? `<p><b>رقم الجوال :</b> <bdi>${e(doc.phoneLine)}</bdi></p>` : ""}<div class="qd-sign-space"></div></div>`, { tail: true }));
    return { lang: "ar", blocks: blocks, cls: "qpage-rajhi" };
  }
  function buildDoc(q, doc) { return isRajhi(doc) ? buildRajhi(q, doc) : buildDirect(q, doc); }

  // ===================== التقسيم على صفحات A4 =====================
  function newPage(host, lang, cls) {
    const page = document.createElement("section");
    page.className = "qpage" + (cls ? " " + cls : "");
    page.setAttribute("dir", lang === "en" ? "ltr" : "rtl");
    page.setAttribute("lang", lang);
    page.innerHTML = `<img class="qlh" src="${LH_SRC}" alt=""><div class="qbody"></div>`;
    host.appendChild(page);
    return page.querySelector(".qbody");
  }
  const over = (body) => body.scrollHeight > body.clientHeight + 1;
  function splitTable(body, el, host, lang) {
    // ينقل صفوف الجدول للصفحة التالية مع تكرار رأس الجدول
    const table = el.querySelector("table") || el;
    const rows = Array.from(table.tBodies[0] ? table.tBodies[0].rows : []);
    if (rows.length < 2) return null;
    const moved = [];
    while (over(body) && rows.length > 1) {
      const r = rows.pop();
      moved.unshift(r);
      r.remove();
    }
    if (!moved.length) return null;
    if (over(body)) { moved.forEach((r) => table.tBodies[0].appendChild(r)); return null; }
    const copy = el.cloneNode(true);
    const ct = copy.querySelector("table") || copy;
    Array.from(ct.tBodies[0].rows).forEach((r) => r.remove());
    moved.forEach((r) => ct.tBodies[0].appendChild(r));
    return copy;
  }
  function renderPages(host, q) {
    host.innerHTML = "";
    (q.docs || []).forEach((doc) => {
      const built = buildDoc(q, doc);
      let body = newPage(host, built.lang, built.cls);
      const queue = built.blocks.slice();
      while (queue.length) {
        const blk = queue.shift();
        const wrap = document.createElement("div");
        wrap.className = "qblk" + (blk.tail ? " qblk-tail" : "");
        if (blk.keep) wrap.dataset.keep = "1";
        wrap.innerHTML = blk.html;
        body.appendChild(wrap);
        if (!over(body)) continue;
        if (blk.split) {
          const rest = splitTable(body, wrap, host, built.lang);
          if (rest) {
            body = newPage(host, built.lang, built.cls);
            body.appendChild(rest);
            // قد يكون الباقي أطول من صفحة كاملة
            while (over(body)) {
              const more = splitTable(body, rest, host, built.lang);
              if (!more) break;
              body = newPage(host, built.lang, built.cls);
              body.appendChild(more);
            }
            continue;
          }
        }
        if (body.children.length > 1) {
          wrap.remove();
          // اربط العنوان مع ما بعده
          const carry = [];
          while (body.lastElementChild && body.lastElementChild.dataset.keep === "1" && body.children.length > 1) { const k = body.lastElementChild; k.remove(); carry.unshift(k); }
          body = newPage(host, built.lang, built.cls);
          carry.forEach((c) => body.appendChild(c));
          body.appendChild(wrap);
          if (over(body) && blk.split) {
            let cur = wrap;
            while (over(body)) { const more = splitTable(body, cur, host, built.lang); if (!more) break; body = newPage(host, built.lang, built.cls); body.appendChild(more); cur = more; }
          }
        }
      }
    });
    return host.querySelectorAll(".qpage").length;
  }

  // ===================== الواجهة =====================
  const Q = { view: "list", draft: null, docIdx: 0, previewTimer: null, pasteOpen: false, stockOpen: false, stockQ: "", stockSel: {}, settingsOpen: false, editingId: null, dirty: false };
  function cur() { return Q.draft && Q.draft.docs[Q.docIdx]; }
  function opt(v, label, sel) { return `<option value="${e(v)}"${String(v) === String(sel) ? " selected" : ""}>${e(label)}</option>`; }
  const TYPE_LABELS = { "rajhi": "الراجحي بدون إضافة", "rajhi-addon": "الراجحي مع إضافة", "direct": "عرض مباشر للزبون" };

  // ===== قائمة العروض المحفوظة: عدد الشاحنات + الطراز + الموديل (أنماط ونصوص داخلية) =====
  const QL_T = {
    ar: { count: "عدد الشاحنات", type: "الطراز", year: "الموديل", one: "شاحنة واحدة", two: "شاحنتان", few: "شاحنات", many: "شاحنة", trailer: "مقطورة", sep: "، ", none: "—", docs: "مستندات" },
    en: { count: "Trucks", type: "Type / model", year: "Model year", one: "1 truck", many: "trucks", trailer: "trailer", sep: ", ", none: "—", docs: "documents" },
    de: { count: "Lkw", type: "Typ / Modell", year: "Modelljahr", one: "1 Lkw", many: "Lkw", trailer: "Anhänger", sep: ", ", none: "—", docs: "Dokumente" },
  };
  const QL_CSS = '<style id="ql-meta-css">'
    + '.ql-meta{display:flex;flex-wrap:wrap;gap:4px 5px;margin-top:6px;max-width:100%;font-weight:400}'
    + '.ql-chip{display:inline-flex;align-items:baseline;gap:4px;max-width:none;padding:2px 8px;border-radius:999px;border:1px solid var(--line,rgba(152,143,134,.38));background:rgba(255,255,255,.04);font-size:.76rem;line-height:1.45;white-space:nowrap;color:inherit}'
    + '.ql-chip small{color:var(--muted,#9ca3af);font-size:.72rem}'
    + '.ql-chip b{font-weight:700}'
    + '.ql-chip.ql-count{border-color:rgba(238,114,3,.6);background:rgba(238,114,3,.14)}'
    + '.ql-chip.ql-count b{color:#ffb866}'
    + '.ql-chip.ql-empty b{color:var(--muted,#9ca3af);font-weight:400}'
    + '.q-list td.ql-main{min-width:230px}'
    + '@media (max-width:700px){.ql-meta{flex-direction:column;align-items:flex-start;max-width:250px}.ql-chip{max-width:250px;white-space:normal}.ql-chip b{overflow-wrap:break-word;word-break:normal}}'
    + '</style>';
  const qlStr = (v) => String(v == null ? "" : v).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\s+/g, " ").trim();
  function qlUniq(arr) { const seen = new Set(), out = []; arr.forEach((x) => { const k = String(x).toLowerCase(); if (x && !seen.has(k)) { seen.add(k); out.push(x); } }); return out; }
  function qlVins(d) { return [...new Set((Array.isArray(d.vins) ? d.vins : []).map((v) => qlStr(v && v.vin).toUpperCase()).filter(Boolean))]; }
  function qlLines(d) { return Array.isArray(d.lines) ? d.lines.filter((l) => l && typeof l === "object") : []; }
  function qlLineQty(l) { const n = num(l.qty); if (n !== null) return n > 0 ? n : 0; return 1; } // كمية فارغة = وحدة واحدة (الافتراضي)
  function qlDocCount(d) {
    const ls = qlLines(d);
    const sum = ls.reduce((s, l) => s + qlLineQty(l), 0);
    if (sum > 0) return sum;
    const vc = qlVins(d).length;
    if (vc) return vc;
    return ls.length ? 0 : 1;
  }
  function qlDocSig(d) {
    return [qlStr(d.type), qlLines(d).map((l) => [qlStr(l.model), qlStr(l.year), qlLineQty(l), qlStr(l.price), qlStr(l.descAuto ? "" : l.desc)].join("|")).join(";")].join("#");
  }
  // مستندات العرض: إذا تكرر نفس المستند (نفس الهياكل، أو نفس البنود تماماً) يُحسب مرة واحدة
  function qlDocs(q) {
    const docs = (Array.isArray(q && q.docs) ? q.docs : []).filter((d) => d && typeof d === "object");
    const kept = [];
    docs.forEach((d) => {
      const vs = qlVins(d), sk = qlDocSig(d);
      const dup = kept.some((k) => {
        if (k.sk === sk) return true;
        if (!vs.length || !k.vs.length) return false;
        const small = vs.length <= k.vs.length ? vs : k.vs, big = new Set(vs.length <= k.vs.length ? k.vs : vs);
        return small.every((v) => big.has(v));
      });
      if (!dup) kept.push({ d: d, vs: vs, sk: sk });
    });
    return kept.length ? kept.map((k) => k.d) : docs.slice(0, 1);
  }
  const QL_FAM = [
    [/actros|أاكتروس|أكتروس|اكتروس/i, "Actros"], [/arocs|أروكس|اروكس/i, "Arocs"], [/axor|أكسور|اكسور/i, "Axor"], [/atego|أتيجو|اتيجو/i, "Atego"],
  ];
  const QL_TRAILER = /مقطور|trailer|auflieger|sattelanh/i;
  function qlFromText(text) {
    const t = qlStr(text);
    if (!t) return "";
    if (QL_TRAILER.test(t)) {
      const short = t.replace(/\s*مستعملة?\s*/g, " ").replace(/\s+/g, " ").trim();
      return short.length > 42 ? short.slice(0, 40).trim() + "…" : short;
    }
    const fam = (QL_FAM.find((f) => f[0].test(t)) || [])[1];
    if (!fam) return "";
    const gen = (t.match(/\bMP\s?([345])\b/i) || [])[1];
    const series = (t.match(/\b([1-4]\d{3})\b/) || [])[1];
    const cfg = (t.match(/\b\d{4}\s+(LS|L|K|S)\b/) || [])[1];
    return [fam, gen ? "MP" + gen : "", series || "", cfg || ""].filter(Boolean).join(" ");
  }
  function qlPresetName(d) {
    const m = MODELS.find((x) => x.k === d.specPreset);
    return m && m.k !== "custom" ? qlStr(m.name).replace(/\s*\([^)]*\)\s*/g, " ").trim() : "";
  }
  function qlSpecVal(d, labels) {
    const rows = Array.isArray(d.specRows) ? d.specRows : [];
    const hit = rows.find((r) => r && labels.indexOf(qlStr(r.l).replace(/[:：]/g, "")) >= 0 && qlStr(r.v));
    return hit ? qlStr(hit.v) : "";
  }
  function qlDocModels(d) {
    const out = [];
    const ls = qlLines(d);
    ls.forEach((l) => {
      let m = qlStr(l.model).replace(/\s*\((?:قلاب|tipper|Kipper)\)\s*/gi, " ").trim();
      const desc = qlStr(l.descAuto ? "" : l.desc);
      if (!m) m = qlFromText(desc);
      if (!m && !QL_TRAILER.test(desc)) m = qlPresetName(d) || qlFromText(qlSpecVal(d, ["طرازها", "نوع المركبة", "Type"]));
      if (m) out.push(m);
    });
    if (!ls.length) { const m = qlPresetName(d); if (m) out.push(m); }
    return out;
  }
  function qlYearsIn(text) { return (qlStr(text).match(/\b(19[89]\d|20[0-4]\d)\b/g) || []); }
  function qlDocYears(d) {
    const out = [];
    qlLines(d).forEach((l) => { const y = qlYearsIn(l.year); if (y.length) out.push(...y); else if (qlStr(l.year)) out.push(qlStr(l.year)); });
    if (!out.length) (Array.isArray(d.vins) ? d.vins : []).forEach((v) => { if (v && qlStr(v.vin)) out.push(...qlYearsIn(v.year)); });
    if (!out.length) out.push(...qlYearsIn(qlSpecVal(d, ["الموديل", "سنة الصنع", "Model", "Model year"])));
    return out;
  }
  function qlCountText(n, L) {
    const T = QL_T[L];
    if (L === "ar") {
      if (n === 1) return T.one;
      if (n === 2) return T.two;
      const r = n % 100;
      return n + " " + (r >= 3 && r <= 10 ? T.few : T.many);
    }
    return n === 1 ? T.one : n + " " + T.many;
  }
  function qlModelsText(models, L) {
    const u = qlUniq(models);
    if (!u.length) return "";
    if (u.length <= 2) return u.join(QL_T[L].sep);
    return u[0] + " +" + (u.length - 1);
  }
  function qlYearsText(years, L) {
    const u = qlUniq(years).sort();
    if (!u.length) return "";
    if (u.length === 1) return u[0];
    if (u.length === 2) return u.join(QL_T[L].sep);
    return /^\d{4}$/.test(u[0]) && /^\d{4}$/.test(u[u.length - 1]) ? u[0] + "–" + u[u.length - 1] : u.slice(0, 2).join(QL_T[L].sep) + " +" + (u.length - 2);
  }
  function qlSummary(q, L) {
    const docs = qlDocs(q);
    const count = docs.reduce((s, d) => s + qlDocCount(d), 0);
    const models = [], years = [];
    docs.forEach((d) => { models.push(...qlDocModels(d)); years.push(...qlDocYears(d)); });
    return { count: count, countText: count > 0 ? qlCountText(count, L) : QL_T[L].none, models: qlModelsText(models, L), years: qlYearsText(years, L) };
  }
  function qlMetaHtml(q) {
    const L = uiLang(), T = QL_T[L];
    let s;
    try { s = qlSummary(q, L); } catch (x) { s = { count: 0, countText: T.none, models: "", years: "" }; }
    const chip = (cls, label, val, attr) => '<span class="ql-chip ' + cls + (val ? "" : " ql-empty") + '" ' + attr + '="' + e(val) + '"><small>' + e(label) + ':</small><b title="' + e(val || T.none) + '">' + e(val || T.none) + "</b></span>";
    return '<div class="ql-meta" data-i18n-skip="1" dir="' + (L === "ar" ? "rtl" : "ltr") + '">' + chip("ql-count", T.count, s.count > 0 ? s.countText : "", "data-ql-count") + chip("ql-type", T.type, s.models, "data-ql-type") + chip("ql-year", T.year, s.years, "data-ql-year") + "</div>";
  }

  function listHtml() {
    const qs = quotes().slice().sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
    const rows = qs.map((q) => {
      const d0 = q.docs[0] || {};
      return `<tr>
        <td class="ql-main"><b>${e((q.docs || []).map((d) => d.number).filter(Boolean).join(" + ") || "—")}</b>${qlMetaHtml(q)}</td>
        <td>${e(d0.customer || "—")}</td>
        <td>${e([...new Set((q.docs || []).map((d) => TYPE_LABELS[d.type]))].join(" + "))}${(q.docs || []).length > 1 ? ` <span class="pill" data-i18n-skip="1">${q.docs.length} ${e(QL_T[uiLang()].docs)}</span>` : ""}</td>
        <td>${q.lang === "en" ? "English" : "عربي"}</td>
        <td class="num">${e(dmy(d0.date))}</td>
        <td class="num">${e(fmt(quoteTotal(q)))}</td>
        <td class="q-actions"><button class="btn" type="button" data-qa="open" data-id="${e(q.id)}">تعديل</button><button class="btn" type="button" data-qa="dup" data-id="${e(q.id)}">نسخة</button><button class="btn" type="button" data-qa="pdf-saved" data-id="${e(q.id)}">PDF</button><button class="btn danger" type="button" data-qa="del" data-id="${e(q.id)}">حذف</button></td>
      </tr>`;
    }).join("");
    return `${QL_CSS}<div class="page-head"><div><h1>عروض الأسعار</h1><p>إنشاء عرض سعر PDF بترويسة الجفالي — يعمل داخل المتصفح بالكامل. السجل يُحفظ ويتزامن مع بقية بيانات الموقع.</p></div>
      <div class="inline"><button class="btn primary" type="button" data-qa="new">عرض سعر جديد</button><button class="btn" type="button" data-qa="settings">إعدادات العروض (التوقيعات)</button></div></div>
      ${Q.settingsOpen ? settingsPanel() : ""}
      <div class="table-wrap"><table class="q-list"><thead><tr><th>رقم العرض</th><th>العميل</th><th>النوع</th><th>اللغة</th><th>التاريخ</th><th>الإجمالي شامل الضريبة</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="7" class="empty">لا توجد عروض محفوظة بعد.</td></tr>`}</tbody></table></div>`;
  }
  function settingsPanel() {
    const st = settings();
    const f = (i, key, label, dir) => `<label class="field"><span>${e(label)}</span><input data-qs="${i}.${key}" value="${e(st.signers[i][key])}"${dir ? ` dir="${dir}"` : ""}></label>`;
    const signer = (i, title) => `<fieldset class="q-fs"><legend>${e(title)}</legend><div class="grid">
      ${f(i, "nameAr", "الاسم (عربي)")}${f(i, "nameEn", "Name (English)", "ltr")}
      ${f(i, "titleAr", "المسمى (عربي)")}${f(i, "titleEn", "Title (English)", "ltr")}
      ${f(i, "deptAr", "القسم (عربي)")}${f(i, "deptEn", "Department (English)", "ltr")}
      ${f(i, "regionAr", "المنطقة (عربي)")}${f(i, "regionEn", "Region (English)", "ltr")}
      ${f(i, "phone", "الجوال", "ltr")}</div></fieldset>`;
    return `<section class="q-panel"><h2>إعدادات عروض الأسعار</h2>
      ${signer(0, "التوقيع الأول (يمين)")}${signer(1, "التوقيع الثاني (يسار)")}
      <div class="grid"><label class="field"><span>سطر «الاسم» في عروض الراجحي</span><input data-qs="rajhiName" value="${e(st.rajhiName)}"></label>
      <label class="field"><span>جوال عروض الراجحي</span><input data-qs="rajhiPhone" value="${e(st.rajhiPhone)}" dir="ltr"></label>
      <label class="field"><span>آخر رقم عرض مستخدم (للاقتراح التلقائي)</span><input data-qs="lastNumber" value="${e(st.lastNumber)}" dir="ltr"></label></div>
      <p class="muted">لا تُطبع أي تواقيع أو أختام ممسوحة — تُترك مساحة للتوقيع والختم يدوياً.</p></section>`;
  }
  function field(path, label, value, extra) {
    const x = extra || {};
    const input = x.textarea
      ? `<textarea data-qf="${path}" rows="${x.rows || 2}"${x.dir ? ` dir="${x.dir}"` : ""} placeholder="${e(x.ph || "")}">${e(value)}</textarea>`
      : `<input data-qf="${path}" value="${e(value)}"${x.type ? ` type="${x.type}"` : ""}${x.dir ? ` dir="${x.dir}"` : ""}${x.list ? ` list="${x.list}"` : ""}${x.inputmode ? ` inputmode="${x.inputmode}"` : ""} placeholder="${e(x.ph || "")}">`;
    return `<label class="field${x.span ? " span-2" : ""}"><span>${e(label)}</span>${input}</label>`;
  }
  function chk(path, label, value) { return `<label class="checkline"><input type="checkbox" data-qf="${path}" ${value ? "checked" : ""}> ${e(label)}</label>`; }
  function editorHtml() {
    const q = Q.draft;
    const d = cur();
    const L = docLang(q, d);
    const anyR = q.docs.some(isRajhi);
    const P = `docs.${Q.docIdx}`;
    const tabs = q.docs.map((doc, i) => `<button type="button" class="${i === Q.docIdx ? "active" : ""}" data-qa="doc" data-i="${i}">مستند ${i + 1}: ${e(doc.number || "بدون رقم")} · ${e(TYPE_LABELS[doc.type])}</button>`).join("");
    const customers = (hasState() && state.lists && state.lists.customers || []).map((c) => `<option value="${e(c.name)}"></option>`).join("");
    const deals = hasState() ? (state.deals || []).map((dl) => opt(dl.id, (typeof customerName === "function" ? customerName(state.lists, dl.customerId) : dl.id) + " — " + (dl.trucks || []).length + " شاحنة", "")).join("") : "";
    const t = docTotals(d);
    const lines = d.lines.map((l, i) => {
      const c = lineCalc(l);
      return `<div class="q-line">
        <div class="q-line-head"><b>بند ${i + 1}</b>${d.lines.length > 1 ? `<button class="btn danger small" type="button" data-qa="line-del" data-i="${i}">حذف</button>` : ""}</div>
        <div class="grid q-grid4">
          <label class="field span-2"><span>الوصف / النوع ${l.descAuto ? "<small class='muted'>(تلقائي)</small>" : ""}</span><textarea data-qf="${P}.lines.${i}.desc" data-desc="1" rows="2" list="q-desc" placeholder="${e(autoDesc(l, L, d))}">${e(l.descAuto ? "" : l.desc)}</textarea></label>
          ${field(`${P}.lines.${i}.model`, "الموديل/الطراز", l.model, { list: "q-models" })}
          ${field(`${P}.lines.${i}.year`, "سنة الصنع", l.year, { inputmode: "numeric" })}
          ${field(`${P}.lines.${i}.price`, "سعر الوحدة قبل الضريبة", l.price, { inputmode: "decimal" })}
          <label class="field"><span>الضريبة 15% ${l.vatManual ? "<small class='muted'>(يدوية)</small>" : ""}</span><span class="vat-input-row"><input data-qf="${P}.lines.${i}.vat" data-vatfor="line" value="${e(l.vatManual ? l.vat : (c.vat === null ? "" : c.vat))}" inputmode="decimal"><button class="btn small" type="button" data-qa="line-vat-reset" data-i="${i}">احسب 15%</button></span></label>
          ${field(`${P}.lines.${i}.qty`, "الكمية", l.qty, { inputmode: "numeric" })}
          ${field(`${P}.lines.${i}.mileage`, "الممشى (مثال 400,000 - 500,000)", l.mileage)}
          ${field(`${P}.lines.${i}.colour`, "اللون", l.colour)}
        </div>
        <p class="q-line-sum" data-linesum="${i}">الوحدة شامل الضريبة: <b>${e(fmt(c.unitTotal) || "—")}</b> · المجموع: <b>${e(fmt(c.total) || "—")}</b></p>
      </div>`;
    }).join("");
    const specRows = d.specRows.map((r, i) => `<div class="q-spec-row"><input data-qf="${P}.specRows.${i}.l" data-spec="1" value="${e(r.l)}" placeholder="البند"><input data-qf="${P}.specRows.${i}.v" data-spec="1" value="${e(r.v)}" placeholder="القيمة"><button class="btn small" type="button" data-qa="spec-del" data-i="${i}">×</button></div>`).join("");
    const vins = d.vins.map((v, i) => `<tr><td>${i + 1}</td><td><input data-qf="${P}.vins.${i}.vin" value="${e(v.vin)}" dir="ltr" class="q-vin"></td><td><input data-qf="${P}.vins.${i}.year" value="${e(v.year)}" class="q-sm"></td><td><input data-qf="${P}.vins.${i}.mileage" value="${e(v.mileage)}" class="q-sm"></td><td><input data-qf="${P}.vins.${i}.colour" value="${e(v.colour)}" class="q-sm"></td><td><input data-qf="${P}.vins.${i}.make" value="${e(v.make || "MB")}" class="q-xs"></td><td><button class="btn small" type="button" data-qa="vin-del" data-i="${i}">×</button></td></tr>`).join("");
    const incl = INCL.map((it) => `<div class="q-incl-row"><span>${e(it.ar)}<small class="muted"> · ${e(it.en)}</small></span><div class="q-seg">${INCL_STATES.map(([v, lab]) => `<label><input type="radio" name="incl-${Q.docIdx}-${it.k}" data-qf="${P}.incl.${it.k}" value="${v}" ${(d.incl[it.k] || "hide") === v ? "checked" : ""}><span>${lab}</span></label>`).join("")}</div></div>`).join("")
      + d.inclCustom.map((c, i) => `<div class="q-incl-row"><input data-qf="${P}.inclCustom.${i}.label" value="${e(c.label)}" placeholder="بند مخصص"><div class="q-seg">${INCL_STATES.map(([v, lab]) => `<label><input type="radio" name="inclc-${Q.docIdx}-${i}" data-qf="${P}.inclCustom.${i}.state" value="${v}" ${(c.state || "hide") === v ? "checked" : ""}><span>${lab}</span></label>`).join("")}<button class="btn small" type="button" data-qa="inclc-del" data-i="${i}">×</button></div></div>`).join("");
    const stockRows = Q.stockOpen ? stockPickerHtml() : "";
    return `<div class="page-head"><div><h1>عرض سعر</h1><p>عدّل البيانات على اليمين وشاهد المعاينة مباشرة. «تصدير PDF» يفتح نافذة الطباعة — اختر «حفظ كـ PDF».</p></div>
      <div class="inline"><button class="btn" type="button" data-qa="back">رجوع للسجل</button><button class="btn" type="button" data-qa="save">حفظ</button><button class="btn primary" type="button" data-qa="pdf">تصدير PDF</button></div></div>
      <datalist id="q-customers">${customers}</datalist>
      <datalist id="q-desc">${DESC_SUGGEST[L].map((x) => `<option value="${e(x)}"></option>`).join("")}</datalist>
      <datalist id="q-models">${MODELS.filter((m) => m.k !== "custom").map((m) => `<option value="${e(m.name)}"></option>`).join("")}</datalist>
      <div class="q-wrap">
      <div class="q-form" id="q-form">
        <section class="q-panel">
          <div class="grid">
            <label class="field"><span>لغة العرض</span><select data-qa-change="lang" ${anyR ? "disabled" : ""}>${opt("ar", "عربي", q.lang)}${opt("en", "English", q.lang)}</select>${anyR ? `<small class="muted">عروض الراجحي بالعربي فقط.</small>` : ""}</label>
            <label class="field"><span>نوع المستند</span><select data-qa-change="type">${Object.keys(TYPE_LABELS).map((k) => opt(k, TYPE_LABELS[k], d.type)).join("")}</select></label>
          </div>
          <div class="seg q-doc-tabs">${tabs}<button type="button" data-qa="doc-add">+ مستند آخر في نفس الملف</button>${q.docs.length > 1 ? `<button type="button" data-qa="doc-del">حذف هذا المستند</button>` : ""}</div>
        </section>
        <section class="q-panel"><h2>بيانات العرض</h2><div class="grid">
          <label class="field"><span>رقم العرض</span><span class="vat-input-row"><input data-qf="${P}.number" value="${e(d.number)}" dir="ltr"><button class="btn small" type="button" data-qa="num-suggest">اقتراح</button></span></label>
          ${field(`${P}.date`, "التاريخ", d.date, { type: "date" })}
          ${isRajhi(d) ? field(`${P}.bank`, "المكرمون (البنك)", d.bank) : ""}
          ${field(`${P}.customer`, isRajhi(d) ? "المكرمون (العميل)" : "السادة / (اسم الشركة)", d.customer, { list: "q-customers" })}
          ${isRajhi(d) ? "" : field(`${P}.financier`, "جهة تمويل (اختياري، مثل شركة نما للتمويل)", d.financier)}
          ${isRajhi(d) ? "" : field(`${P}.attention`, "عناية السيد (اختياري)", d.attention)}
          <label class="field"><span>تعبئة من ديل</span><select data-qa-change="from-deal"><option value="">— اختر ديل —</option>${deals}</select></label>
          ${isRajhi(d) ? "" : chk(`${P}.showTitle`, "إظهار عنوان «عرض سعر» في الأعلى", d.showTitle)}
        </div></section>
        ${d.type === "rajhi-addon" ? `<section class="q-panel"><h2>الإضافة</h2><div class="grid">
          <label class="field"><span>نوع الإضافة</span><select data-qa-change="addon-kind">${ADDONS.map((a) => opt(a.k, a.k === "other" ? "أخرى…" : a.k, d.addon.kind)).join("")}</select></label>
          ${d.addon.kind === "other" ? field(`${P}.addon.other`, "اسم الإضافة", d.addon.other) : ""}
          ${field(`${P}.addon.price`, "سعر الإضافة للوحدة قبل الضريبة", d.addon.price, { inputmode: "decimal" })}
          <label class="field"><span>ضريبة الإضافة 15%</span><span class="vat-input-row"><input data-qf="${P}.addon.vat" data-vatfor="addon" value="${e(d.addon.vatManual ? d.addon.vat : (t.addon.vat === null ? "" : t.addon.vat))}" inputmode="decimal"><button class="btn small" type="button" data-qa="addon-vat-reset">احسب 15%</button></span></label>
        </div></section>` : ""}
        ${isRajhi(d) ? "" : `<section class="q-panel"><h2>المقدمة والعنوان</h2><div class="grid">
          ${field(`${P}.intro`, "نص المقدمة", d.intro, { textarea: true, span: true })}
          ${field(`${P}.itemLabel`, "رقم البند (اختياري، مثل: البند 1:)", d.itemLabel)}
          ${field(`${P}.headline`, "عنوان الكمية (فارغ = تلقائي)", d.headline, { textarea: true, span: true, ph: autoHeadline(d, L) })}
        </div></section>`}
        <section class="q-panel"><h2>البنود والأسعار</h2>${lines}<button class="btn" type="button" data-qa="line-add">+ بند آخر (موديل/سنة أخرى)</button>
          <div class="grid">${field(`${P}.regFee`, "رسوم التسجيل للوحدة (اتركه فارغاً = صفر)", d.regFee, { inputmode: "decimal" })}${isRajhi(d) ? "" : field(`${P}.mileageNote`, "ملاحظة الممشى (اختياري)", d.mileageNote, { ph: L === "en" ? "Trucks mileage ranges between 400 and 500 thousand km." : "الممشى للشاحنات يتراوح بين 400 الى 500 ألف كيلو متر للشاحنة." })}</div>
          <div class="q-totals" id="q-totals">${totalsHtml(d, L)}</div>
        </section>
        <section class="q-panel"><h2>المواصفات</h2>
          <div class="inline"><label class="field"><span>قالب الموديل</span><select data-qa-change="spec-preset">${MODELS.map((m) => opt(m.k, m.name, d.specPreset)).join("")}</select></label><button class="btn" type="button" data-qa="spec-apply">تعبئة المواصفات من القالب</button>${d.specAuto ? "" : `<small class="muted">تم تعديل المواصفات يدوياً.</small>`}</div>
          <div class="q-spec">${specRows}</div><button class="btn small" type="button" data-qa="spec-add">+ سطر مواصفات</button>
        </section>
        ${optSpecsPanel(d)}
        <section class="q-panel"><h2>أرقام الهياكل (${d.vins.length})</h2>
          ${t.qty && d.vins.length && t.qty !== d.vins.length ? `<p class="errors">عدد الهياكل (${d.vins.length}) لا يساوي الكمية (${t.qty}).</p>` : ""}
          <div class="inline"><button class="btn" type="button" data-qa="paste-toggle">لصق عدة هياكل</button><button class="btn" type="button" data-qa="stock-toggle">اختيار من الستوك</button><button class="btn small" type="button" data-qa="vin-add">+ هيكل</button>${d.vins.length ? `<button class="btn small" type="button" data-qa="vin-clear">مسح الكل</button>` : ""}</div>
          ${Q.pasteOpen ? `<div class="q-paste"><textarea id="q-paste" rows="5" dir="ltr" placeholder="الصق الهياكل — سطر لكل هيكل. يمكن إضافة السنة والممشى واللون في نفس السطر (مفصولة بمسافة أو Tab أو فاصلة)."></textarea><button class="btn primary" type="button" data-qa="paste-add">إضافة</button></div>` : ""}
          ${stockRows}
          ${d.vins.length ? `<div class="table-wrap"><table class="q-vintable"><thead><tr><th>#</th><th>رقم الهيكل</th><th>السنة</th><th>الممشى</th><th>اللون</th><th>الصنع</th><th></th></tr></thead><tbody>${vins}</tbody></table></div>` : ""}
        </section>
        <section class="q-panel"><h2>يشمل / لا يشمل</h2><p class="muted">اختر لكل بند: يشمل، لا يشمل، أو لا يظهر في العرض. يُطبع قسم «السعر شامل» و/أو «الأسعار غير شاملة» حسب اختيارك.</p>
          <div class="q-incl">${incl}</div><button class="btn small" type="button" data-qa="inclc-add">+ بند مخصص</button>${inclPanel(d)}</section>
        <section class="q-panel"><h2>الشروط والملاحظات</h2><div class="grid">
          ${isRajhi(d) ? field(`${P}.rajhiNote`, "ملاحظة إضافية", d.rajhiNote) + field(`${P}.nameLine`, "الاسم", d.nameLine) + field(`${P}.phoneLine`, "رقم الجوال", d.phoneLine, { dir: "ltr" }) : ""}
          ${field(`${P}.validity`, "صلاحية العرض", d.validity, { textarea: true, span: true })}${chk(`${P}.show.validity`, "إظهار صلاحية العرض", d.show.validity)}
          ${field(`${P}.delivery`, "مدة ومكان التسليم", d.delivery, { textarea: true, span: true })}${chk(`${P}.show.delivery`, "إظهار مدة التسليم", d.show.delivery)}
          ${field(`${P}.payment`, "طريقة الدفع", d.payment, { textarea: true, span: true })}${chk(`${P}.show.payment`, "إظهار طريقة الدفع", d.show.payment)}
          ${field(`${P}.notes`, "ملاحظات إضافية", d.notes, { textarea: true, span: true })}
          ${isRajhi(d) ? "" : chk(`${P}.show.words`, "إظهار المبلغ كتابةً", d.show.words) + chk(`${P}.show.closing`, "إظهار عبارة الختام", d.show.closing) + chk(`${P}.show.signer2`, "إظهار التوقيع الثاني", d.show.signer2)}
        </div></section>
      </div>
      <div class="q-preview-col"><div class="q-preview-bar"><b>المعاينة</b><span class="muted" id="q-pagecount"></span><button class="btn small" type="button" data-qa="refresh">تحديث</button></div><div class="q-preview" id="q-preview"></div></div>
      </div>`;
  }
  function totalsHtml(d, L) {
    const t = docTotals(d);
    return `<div>الإجمالي قبل الضريبة: <b>${e(fmt(t.before))}</b></div><div>ضريبة القيمة المضافة 15%: <b>${e(fmt(t.vat))}</b></div>${t.reg ? `<div>رسوم التسجيل: <b>${e(fmt(t.reg))}</b></div>` : ""}<div class="q-grand">الإجمالي شامل الضريبة (${t.qty} وحدة): <b>${e(fmt(t.total))} ر.س</b></div><div class="muted q-words">${e(L === "en" ? wordsEn(t.total) : tafqeetAr(t.total))}</div>`;
  }
  function stockPickerHtml() {
    const S = window.StockUI && window.StockUI.state;
    const rows = (S && S.data && S.data.rows) || [];
    if (!rows.length) return `<div class="q-stock"><p class="muted">لا توجد لقطة ستوك محملة. افتح تبويب الستوك مرة أو ارفع الشيت ثم ارجع.</p><button class="btn small" type="button" data-qa="stock-load">تحميل الستوك</button></div>`;
    const qv = Q.stockQ.trim().toLowerCase();
    const list = rows.filter((r) => !qv || [r.vin, r.model, r.year, r.color, r.customer, r.stockNo].join(" ").toLowerCase().includes(qv)).slice(0, 80);
    return `<div class="q-stock"><input id="q-stock-q" value="${e(Q.stockQ)}" placeholder="بحث بالهيكل أو الموديل أو السنة أو العميل" dir="auto">
      <div class="table-wrap q-stock-list"><table><thead><tr><th></th><th>الهيكل</th><th>الموديل</th><th>السنة</th><th>الممشى</th><th>اللون</th><th>الحالة</th></tr></thead><tbody>${list.map((r) => `<tr><td><input type="checkbox" data-qstock="${e(r.vin)}" ${Q.stockSel[r.vin] ? "checked" : ""}></td><td dir="ltr">${e(r.vin)}</td><td>${e(r.model)}</td><td>${e(r.year)}</td><td>${e(r.mileage)}</td><td>${e(r.color)}</td><td>${e(r.status || "")}</td></tr>`).join("")}</tbody></table></div>
      <button class="btn primary small" type="button" data-qa="stock-add">إضافة المحدد (${Object.keys(Q.stockSel).filter((k) => Q.stockSel[k]).length})</button></div>`;
  }
  function html() {
    return `<div id="quotes-root">${Q.view === "edit" && Q.draft ? editorHtml() : listHtml()}</div>`;
  }
  function paint() {
    const root = document.getElementById("quotes-root");
    if (!root) return;
    const form = document.getElementById("q-form");
    const scroll = form ? window.scrollY : 0;
    root.outerHTML = html();
    if (Q.view === "edit") { schedulePreview(0); window.scrollTo(0, scroll); }
  }
  function schedulePreview(delay) {
    clearTimeout(Q.previewTimer);
    Q.previewTimer = setTimeout(renderPreview, delay == null ? 350 : delay);
  }
  function renderPreview() {
    const host = document.getElementById("q-preview");
    if (!host || !Q.draft) return;
    const n = renderPages(host, Q.draft);
    const pc = document.getElementById("q-pagecount");
    if (pc) pc.textContent = n + (n === 1 ? " صفحة" : " صفحات");
  }
  function onOpen() { if (Q.view === "edit") schedulePreview(0); }

  // ===================== التحرير =====================
  function setPath(obj, path, value) {
    const parts = path.split(".");
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
    o[parts[parts.length - 1]] = value;
  }
  function getPath(obj, path) { return path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj); }
  function refreshLive() {
    const d = cur();
    const L = docLang(Q.draft, d);
    syncInclTexts(d, L);
    const tt = document.getElementById("q-totals");
    if (tt) tt.innerHTML = totalsHtml(d, L);
    d.lines.forEach((l, i) => {
      const c = lineCalc(l);
      const el = document.querySelector(`[data-linesum="${i}"]`);
      if (el) el.innerHTML = `الوحدة شامل الضريبة: <b>${e(fmt(c.unitTotal) || "—")}</b> · المجموع: <b>${e(fmt(c.total) || "—")}</b>`;
      const v = document.querySelector(`[data-qf="docs.${Q.docIdx}.lines.${i}.vat"]`);
      if (v && !l.vatManual && document.activeElement !== v) v.value = c.vat === null ? "" : c.vat;
    });
    if (d.type === "rajhi-addon" && !d.addon.vatManual) {
      const v = document.querySelector(`[data-qf="docs.${Q.docIdx}.addon.vat"]`);
      const a = addonCalc(d);
      if (v && document.activeElement !== v) v.value = a.vat === null ? "" : a.vat;
    }
    Q.dirty = true;
    schedulePreview();
  }
  function onInputEv(ev) {
    const t = ev.target;
    if (!t.closest || !t.closest("#quotes-root")) return;
    if (t.id === "q-stock-q") { Q.stockQ = t.value; const box = t.closest(".q-stock"); const pos = t.selectionStart; box.outerHTML = stockPickerHtml(); const n = document.getElementById("q-stock-q"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* */ } } return; }
    if (t.dataset.qs) {
      if (!hasState()) return;
      const st = settings();
      const [a, b] = t.dataset.qs.split(".");
      if (b) st.signers[Number(a)][b] = t.value; else st[a] = t.value.trim();
      state.settings.quote = st;
      clearTimeout(Q.setT); Q.setT = setTimeout(() => saveAll(true), 600);
      if (Q.view === "edit") schedulePreview();
      return;
    }
    if (!t.dataset.qf || !Q.draft) return;
    if (t.type === "radio" || t.type === "checkbox") return;
    const path = t.dataset.qf;
    setPath(Q.draft, path, t.value);
    const d = cur();
    if (t.dataset.desc) { const li = Number(path.split(".")[3]); d.lines[li].descAuto = !t.value.trim(); if (!t.value.trim()) d.lines[li].desc = ""; }
    if (t.dataset.spec) d.specAuto = false;
    if (t.dataset.vatfor === "line") { const li = Number(path.split(".")[3]); d.lines[li].vatManual = t.value.trim() !== ""; }
    if (t.dataset.vatfor === "addon") d.addon.vatManual = t.value.trim() !== "";
    if (/\.lines\.0\.year$/.test(path) && d.specAuto && isRajhi(d)) { applySpec(d, "ar"); const sp = document.querySelector(".q-spec"); if (sp) { /* تحديث هادئ لقيمة الموديل */ const idx = d.specRows.findIndex((r) => r.l === "الموديل"); const inp = document.querySelector(`[data-qf="docs.${Q.docIdx}.specRows.${idx}.v"]`); if (inp) inp.value = d.specRows[idx].v; } }
    refreshLive();
  }
  function onChangeEv(ev) {
    const t = ev.target;
    if (!t.closest || !t.closest("#quotes-root")) return;
    if (t.dataset.qstock !== undefined) { Q.stockSel[t.dataset.qstock] = t.checked; const b = document.querySelector('[data-qa="stock-add"]'); if (b) b.textContent = `إضافة المحدد (${Object.keys(Q.stockSel).filter((k) => Q.stockSel[k]).length})`; return; }
    const act = t.dataset.qaChange;
    const d = cur();
    if (act === "lang") { switchLang(t.value); paint(); return; }
    if (act === "inc-format" || act === "exc-format") { const w = act.slice(0, 3); d[w + "Format"] = t.value; Q.dirty = true; syncInclTexts(d, docLang(Q.draft, d)); schedulePreview(0); return; }
    if (act === "opt-model") { d.optModel = t.value; d.optSpecs = []; paint(); return; }
    if (act === "opt-spec") { const id = t.dataset.id; const s = d.optSpecs || (d.optSpecs = []); const ix = s.indexOf(id); if (t.checked && ix < 0) s.push(id); if (!t.checked && ix >= 0) s.splice(ix, 1); Q.dirty = true; schedulePreview(0); const m0 = activeCatModel(d); const cn = t.closest(".q-opt"); const sm = cn && cn.querySelector(".q-opt-actions small"); if (sm && m0) sm.textContent = m0.optionalSpecs.filter((x) => s.indexOf(x.id) >= 0).length + " / " + m0.optionalSpecs.length + " " + OPT_T[uiLang()].sel; return; }
    if (act === "type") { changeType(d, t.value); paint(); return; }
    if (act === "addon-kind") { d.addon.kind = t.value; if (d.specAuto) applySpec(d, "ar"); paint(); return; }
    if (act === "spec-preset") { d.specPreset = t.value; applySpec(d, docLang(Q.draft, d)); d.lines.forEach((l) => { if (!l.model) l.model = modelByKey(t.value).k === "custom" ? "" : modelByKey(t.value).name; }); paint(); return; }
    if (act === "from-deal") { if (t.value) fillFromDeal(d, t.value); paint(); return; }
    if (t.dataset.qf && (t.type === "radio" || t.type === "checkbox")) {
      if (t.type === "radio" && !t.checked) return;
      setPath(Q.draft, t.dataset.qf, t.type === "checkbox" ? t.checked : t.value);
      refreshLive();
      return;
    }
    if (t.dataset.qf && t.dataset.qf.endsWith(".customer") && hasState()) {
      const c = (state.lists.customers || []).find((x) => x.name === t.value.trim());
      d.customerId = c ? c.id : "";
    }
  }
  function switchLang(lang) {
    const q = Q.draft;
    if (q.docs.some(isRajhi)) lang = "ar";
    const from = q.lang === "en" ? "en" : "ar";
    q.lang = lang;
    if (from === lang) return;
    q.docs.forEach((d) => {
      if (isRajhi(d)) return;
      ["intro", "validity", "delivery", "payment"].forEach((k) => { if (!String(d[k] || "").trim() || d[k] === TXT[from][k]) d[k] = TXT[lang][k]; });
      if (d.specAuto) applySpec(d, lang);
      const map = { ar: DESC_SUGGEST.ar, en: DESC_SUGGEST.en };
      d.lines.forEach((l) => { const i = map[from].indexOf(l.desc); if (i >= 0) l.desc = map[lang][i]; });
    });
  }
  function changeType(d, type) {
    const was = d.type;
    d.type = type;
    if (isRajhi(d)) {
      if (Q.draft && Q.draft.lang === "en") switchLang("ar");
      d.show.validity = false; d.show.delivery = false; d.show.payment = false;
      if (!d.nameLine) d.nameLine = settings().rajhiName;
    } else if (was !== "direct") {
      d.show.validity = true; d.show.delivery = true; d.show.payment = true; d.show.words = true;
    }
    if (d.specAuto || (isRajhi(d) !== (was !== "direct"))) applySpec(d, docLang(Q.draft || { lang: "ar" }, d));
  }
  function fillFromDeal(d, dealId) {
    if (!hasState()) return;
    const deal = (state.deals || []).find((x) => x.id === dealId);
    if (!deal) return;
    d.customer = typeof customerName === "function" ? customerName(state.lists, deal.customerId) : d.customer;
    d.customerId = deal.customerId || "";
    const trucks = deal.trucks || [];
    const groups = new Map();
    trucks.forEach((tr) => {
      const key = (tr.model || "") + "|" + (tr.year || "");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(tr);
    });
    const dealPrice = typeof dealPriceBefore === "function" ? dealPriceBefore(deal) : num(deal.price);
    const perTruck = dealPrice && trucks.length ? r2(dealPrice / trucks.length) : "";
    d.lines = Array.from(groups.values()).map((g) => {
      const l = blankLine();
      l.model = g[0].model || ""; l.year = g[0].year || ""; l.qty = g.length;
      const tp = num(g[0].price);
      l.price = tp !== null ? tp : perTruck;
      l.colour = [...new Set(g.map((x) => x.color).filter(Boolean))].join(" / ");
      return l;
    });
    if (!d.lines.length) d.lines = [blankLine()];
    d.vins = trucks.filter((tr) => tr.vin).map((tr) => ({ vin: tr.vin, year: tr.year || "", mileage: "", colour: tr.color || "", make: "MB" }));
    enrichFromStock(d);
    d.specPreset = guessModelKey(trucks.map((x) => x.model).join(" "));
    applySpec(d, docLang(Q.draft, d));
    if (typeof toast === "function") toast("تمت التعبئة من الديل");
  }
  function stockRows() { const S = window.StockUI && window.StockUI.state; return (S && S.data && S.data.rows) || []; }
  function enrichFromStock(d) {
    const rows = stockRows();
    if (!rows.length) return;
    const map = new Map(rows.map((r) => [String(r.vin).toUpperCase(), r]));
    d.vins.forEach((v) => {
      const r = map.get(String(v.vin).toUpperCase());
      if (!r) return;
      if (!v.year) v.year = r.year || "";
      if (!v.mileage) v.mileage = r.mileage || "";
      if (!v.colour) v.colour = r.color || "";
    });
  }
  function parsePaste(text) {
    const out = [];
    String(text || "").split(/\r?\n/).forEach((line) => {
      const m = line.toUpperCase().match(/[A-HJ-NPR-Z0-9]{17}/);
      if (!m) return;
      const vin = m[0];
      let rest = line.replace(new RegExp(m[0], "i"), " ");
      const yr = rest.match(/\b(19[89]\d|20[0-4]\d)\b/);
      if (yr) rest = rest.replace(yr[0], " ");
      const mil = rest.match(/\b\d{1,3}(?:[,٬]\d{3})+\b|\b\d{4,7}\b/);
      if (mil) rest = rest.replace(mil[0], " ");
      const colour = rest.replace(/[\t,;|]+/g, " ").replace(/\b(MB|كم|km)\b/gi, " ").replace(/\s+/g, " ").trim();
      out.push({ vin: vin, year: yr ? yr[0] : "", mileage: mil ? mil[0] : "", colour: colour, make: "MB" });
    });
    return out;
  }
  async function onClickEv(ev) {
    const el = ev.target.closest && ev.target.closest("[data-qa]");
    if (!el || !el.closest("#quotes-root")) return;
    const a = el.dataset.qa;
    const d = cur();
    const i = Number(el.dataset.i);
    if (a === "opt-all" || a === "opt-none") { const m0 = d && activeCatModel(d); if (m0) { d.optSpecs = a === "opt-all" ? m0.optionalSpecs.map((x) => x.id) : []; Q.dirty = true; paint(); } return; }
    if (a === "inc-reset" || a === "exc-reset") { const w = a.slice(0, 3); d[w + "CustomText"] = null; Q.dirty = true; syncInclTexts(d, docLang(Q.draft, d)); schedulePreview(0); return; }
    if (a === "new") { Q.draft = blankQuote(); Q.docIdx = 0; Q.view = "edit"; Q.editingId = null; paint(); window.scrollTo(0, 0); return; }
    if (a === "settings") { Q.settingsOpen = !Q.settingsOpen; paint(); return; }
    if (a === "open" || a === "dup") {
      const src = quotes().find((x) => x.id === el.dataset.id);
      if (!src) return;
      Q.draft = clone(src);
      if (a === "dup") {
        Q.draft.id = qid("qt"); Q.draft.createdAt = new Date().toISOString(); Q.draft.updatedAt = "";
        let n = suggestNumber();
        Q.draft.docs.forEach((doc) => { doc.id = qid("qd"); doc.number = n; doc.date = today(); n = bumpNumber(n); });
      }
      Q.editingId = a === "open" ? src.id : null;
      Q.docIdx = 0; Q.view = "edit"; paint(); window.scrollTo(0, 0); return;
    }
    if (a === "del") {
      const ok = typeof askConfirm === "function" ? await askConfirm("حذف عرض السعر", "سيُحذف هذا العرض من السجل.") : window.confirm("حذف عرض السعر؟");
      if (!ok) return;
      state.quotes = quotes().filter((x) => x.id !== el.dataset.id);
      saveAll();
      return;
    }
    if (a === "pdf-saved") { const src = quotes().find((x) => x.id === el.dataset.id); if (src) exportPdf(src); return; }
    if (!Q.draft) return;
    if (a === "back") { Q.view = "list"; Q.draft = null; paint(); return; }
    if (a === "save") { saveDraft(); return; }
    if (a === "pdf") { saveDraft(true); exportPdf(Q.draft); return; }
    if (a === "refresh") { renderPreview(); return; }
    if (a === "doc") { Q.docIdx = i; paint(); return; }
    if (a === "doc-add") {
      const last = Q.draft.docs[Q.draft.docs.length - 1];
      const nd = blankDoc("direct", Q.draft.lang, bumpNumber(last.number) || suggestNumber());
      nd.customer = last.customer; nd.customerId = last.customerId; nd.financier = last.financier; nd.attention = last.attention; nd.date = last.date;
      if (Q.draft.docs.some(isRajhi)) { nd.type = last.type; changeType(nd, last.type); }
      Q.draft.docs.push(nd); Q.docIdx = Q.draft.docs.length - 1; paint(); return;
    }
    if (a === "doc-del") { Q.draft.docs.splice(Q.docIdx, 1); Q.docIdx = 0; paint(); return; }
    if (a === "num-suggest") { d.number = suggestNumber() || d.number; paint(); return; }
    if (a === "line-add") { const l = blankLine(); const p = d.lines[d.lines.length - 1]; if (p) { l.model = p.model; l.price = ""; } d.lines.push(l); paint(); return; }
    if (a === "line-del") { d.lines.splice(i, 1); paint(); return; }
    if (a === "line-vat-reset") { d.lines[i].vat = ""; d.lines[i].vatManual = false; paint(); return; }
    if (a === "addon-vat-reset") { d.addon.vat = ""; d.addon.vatManual = false; paint(); return; }
    if (a === "spec-apply") { applySpec(d, docLang(Q.draft, d)); paint(); return; }
    if (a === "spec-add") { d.specRows.push({ l: "", v: "" }); d.specAuto = false; paint(); return; }
    if (a === "spec-del") { d.specRows.splice(i, 1); d.specAuto = false; paint(); return; }
    if (a === "vin-add") { d.vins.push({ vin: "", year: (d.lines[0] || {}).year || "", mileage: "", colour: "", make: "MB" }); paint(); return; }
    if (a === "vin-del") { d.vins.splice(i, 1); paint(); return; }
    if (a === "vin-clear") { d.vins = []; paint(); return; }
    if (a === "paste-toggle") { Q.pasteOpen = !Q.pasteOpen; paint(); return; }
    if (a === "paste-add") {
      const ta = document.getElementById("q-paste");
      const add = parsePaste(ta ? ta.value : "");
      const have = new Set(d.vins.map((v) => v.vin));
      add.forEach((v) => { if (!have.has(v.vin)) { d.vins.push(v); have.add(v.vin); } });
      enrichFromStock(d);
      Q.pasteOpen = false;
      if (typeof toast === "function") toast(`أضيف ${add.length} هيكل`);
      paint(); return;
    }
    if (a === "stock-toggle") { Q.stockOpen = !Q.stockOpen; if (Q.stockOpen && !stockRows().length && window.StockUI && window.StockUI.load) { await window.StockUI.load(); } paint(); return; }
    if (a === "stock-load") { if (window.StockUI && window.StockUI.load) await window.StockUI.load(); paint(); return; }
    if (a === "stock-add") {
      const rows = stockRows().filter((r) => Q.stockSel[r.vin]);
      const have = new Set(d.vins.map((v) => v.vin));
      rows.forEach((r) => { if (!have.has(r.vin)) d.vins.push({ vin: r.vin, year: r.year || "", mileage: r.mileage || "", colour: r.color || "", make: "MB" }); });
      const onlyBlank = d.lines.length === 1 && !d.lines[0].price && !d.lines[0].year;
      if (onlyBlank && rows.length) {
        const g = new Map();
        rows.forEach((r) => { const k = (r.model || "") + "|" + (r.year || ""); if (!g.has(k)) g.set(k, []); g.get(k).push(r); });
        d.lines = Array.from(g.values()).map((list) => { const l = blankLine(); l.model = list[0].model || ""; l.year = list[0].year || ""; l.qty = list.length; l.colour = [...new Set(list.map((x) => x.color).filter(Boolean))].join(" / "); return l; });
        d.specPreset = guessModelKey(rows.map((r) => r.model).join(" "));
        applySpec(d, docLang(Q.draft, d));
      }
      Q.stockSel = {}; Q.stockOpen = false; paint(); return;
    }
    if (a === "inclc-add") { d.inclCustom.push({ id: qid("qi"), label: "", state: "exc" }); paint(); return; }
    if (a === "inclc-del") { d.inclCustom.splice(i, 1); paint(); return; }
  }
  function saveDraft(silent) {
    if (!hasState() || !Q.draft) return;
    const q = Q.draft;
    q.updatedAt = new Date().toISOString();
    if (!Array.isArray(state.quotes)) state.quotes = [];
    const idx = state.quotes.findIndex((x) => x.id === q.id);
    const copy = clone(q);
    if (idx >= 0) state.quotes[idx] = copy; else state.quotes.unshift(copy);
    const st = settings();
    const nums = q.docs.map((dd) => dd.number).filter(Boolean);
    if (nums.length) st.lastNumber = nums[nums.length - 1];
    state.settings.quote = st;
    Q.editingId = q.id;
    Q.dirty = false;
    if (typeof persist === "function") persist({ silent: true });
    if (!silent && typeof toast === "function") toast("تم حفظ عرض السعر");
  }
  function pdfFilename(q) {
    const d = q.docs[0] || {};
    const cust = String(d.customer || "").replace(/&/g, "and").replace(/[\\/:*?"<>|]+/g, " ").trim().replace(/\s+/g, "-").slice(0, 60);
    return `Quotation-${String(d.number || "draft").replace(/[\\/:*?"<>|\s]+/g, "-")}${cust ? "-" + cust : ""}`;
  }
  function exportPdf(q) {
    let host = document.getElementById("quote-print");
    if (!host) { host = document.createElement("div"); host.id = "quote-print"; document.body.appendChild(host); }
    document.body.classList.add("print-quote-build");
    renderPages(host, q);
    const imgs = Array.from(host.querySelectorAll("img"));
    const ready = Promise.all(imgs.map((im) => im.complete ? Promise.resolve() : new Promise((res) => { im.onload = im.onerror = res; })));
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return Promise.all([ready, fontsReady]).then(() => {
      renderPages(host, q); // إعادة القياس بعد تحميل الخطوط
      document.body.classList.remove("print-quote-build");
      const old = document.title;
      document.title = pdfFilename(q);
      document.body.classList.add("print-quote");
      const done = () => { document.title = old; document.body.classList.remove("print-quote"); window.removeEventListener("afterprint", done); };
      window.addEventListener("afterprint", done);
      window.print();
      setTimeout(done, 1500);
    });
  }
  let bound = false;
  function bind() {
    if (bound) return;
    bound = true;
    document.addEventListener("click", onClickEv);
    document.addEventListener("input", onInputEv);
    document.addEventListener("change", onChangeEv);
  }
  bind();

  window.QuotesUI = {
    html: html, onOpen: onOpen, paint: paint,
    // للاختبار والاستخدام البرمجي
    _test: { tafqeetAr: tafqeetAr, wordsEn: wordsEn, blankQuote: blankQuote, blankDoc: blankDoc, blankLine: blankLine, optRows: optRows, activeCatModel: activeCatModel, applySpec: applySpec, docTotals: docTotals, renderPages: renderPages, exportPdf: exportPdf, pdfFilename: pdfFilename, parsePaste: parsePaste,
      setDraft: (q) => { Q.draft = q; Q.docIdx = 0; Q.view = "edit"; paint(); }, getDraft: () => Q.draft, changeType: changeType, switchLang: switchLang },
  };
})();
