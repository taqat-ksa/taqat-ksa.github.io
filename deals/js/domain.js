/* منطق المتابعة بدون واجهة: المراحل، التنبيهات، التقارير، التصدير. */

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function uid(prefix) {
  const cryptoObj = globalThis.crypto;
  const rnd = cryptoObj && cryptoObj.randomUUID ? cryptoObj.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2));
  return prefix ? prefix + "-" + String(rnd).replace(/-/g, "").slice(0, 10) : String(rnd);
}

function todayISO(date) {
  const d = date ? new Date(date) : new Date();
  const z = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
}

function addDays(iso, days) {
  const base = String(iso || todayISO()).slice(0, 10);
  const d = new Date(base + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(fromISO, toISO) {
  if (!fromISO || !toISO) return null;
  const a = Date.parse(String(fromISO).slice(0, 10) + "T00:00:00Z");
  const b = Date.parse(String(toISO).slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86400000);
}

function numOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// السعر قبل الضريبة المعتمد للديل: مجموع أسعار الشاحنات إن وُجدت، وإلا سعر الديل.
function dealPriceBefore(deal) {
  const trucks = ((deal && deal.trucks) || []).filter(truckHasVatData);
  if (trucks.length) {
    let before = 0;
    trucks.forEach((truck) => { before += truckVatBreakdown(truck).before || 0; });
    return round2(before);
  }
  return numOrNull(deal && deal.price);
}
function balanceOf(deal) {
  const price = dealPriceBefore(deal);
  if (price === null) return null;
  const paid = numOrNull(deal.amountPaid) || 0;
  return Math.round((price - paid) * 100) / 100;
}

function isFinanceTrack(track) {
  return track && track !== "cash";
}

function trackMeta(track) {
  return TRACKS.find((t) => t.id === track) || { id: track || "", name: track || "—", lane: "finance" };
}

function laneOf(track) {
  return track === "cash" ? "cash" : "finance";
}

function byId(list, id) {
  if (!list || !id) return null;
  return list.find((item) => item.id === id) || null;
}

function listName(list, id, fallback) {
  const item = byId(list, id);
  return item ? item.name : (id ? (fallback || "محذوف") : "—");
}

function stageById(lists, id) {
  return byId(lists.stages, id);
}

function trackStages(lists, track) {
  return (lists.stages || []).filter((stage) => (stage.tracks || []).includes(track));
}

function stageFlags(stage) {
  return Object.assign({ hold: false, credit: false, closed: false, uncertain: false }, (stage && stage.flags) || {});
}

function stageShortLabel(lists, stageId) {
  const stage = stageById(lists, stageId);
  if (!stage) return "—";
  return (stage.shortName && String(stage.shortName).trim()) || stage.name || "—";
}

function stageProgress(lists, deal) {
  const stages = trackStages(lists, deal.track || "cash").slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const index = stages.findIndex((stage) => stage.id === deal.stageId);
  if (index === -1 || !stages.length) return { position: 0, total: stages.length, text: "" };
  return { position: index + 1, total: stages.length, text: (index + 1) + "/" + stages.length };
}

function stageCompact(lists, deal) {
  const progress = stageProgress(lists, deal);
  return { label: stageShortLabel(lists, deal.stageId), progress: progress.text, position: progress.position, total: progress.total };
}

function isHoldStage(lists, stageId) {
  const stage = stageById(lists, stageId);
  return !!(stage && stageFlags(stage).hold);
}

function isClosed(deal, lists) {
  const stage = stageById(lists, deal.stageId);
  return !!(stage && stageFlags(stage).closed);
}

function daysInStage(deal, today) {
  if (!deal || !deal.stageEnteredAt) return 0;
  const n = daysBetween(deal.stageEnteredAt, today || todayISO());
  return n === null ? 0 : Math.max(0, n);
}

function actorLabel(stage, lists) {
  if (!stage) return "—";
  if (stage.actor === "internal") {
    const person = byId(lists.people, stage.personId);
    return person ? person.name : "داخل جفالي";
  }
  const actor = ACTORS.find((a) => a.id === stage.actor);
  return actor ? actor.name : "غير محدد";
}

function financeShort(deal, lists) {
  const company = byId(lists.financeCompanies, deal.financeCompanyId);
  if (company) return company.name;
  if (deal.track === "rajhi") return "الراجحي";
  if (deal.track === "nama") return "نما";
  if (deal.track === "alj") return "عبداللطيف جميل";
  return "الممول";
}

function waitingLabel(deal, lists) {
  if (!deal) return "—";
  if (deal.waitingParty) {
    let name = "—";
    if (deal.waitingParty === "customer") name = "العميل";
    else if (deal.waitingParty === "rajhi") name = "الراجحي";
    else if (deal.waitingParty === "financier") name = financeShort(deal, lists);
    else if (deal.waitingParty === "supplier") name = "جفالي";
    else if (deal.waitingParty === "person") name = listName(lists.people, deal.waitingPersonId, "شخص");
    const note = deal.waitingNote ? " – " + deal.waitingNote : "";
    return "بانتظار " + name + note;
  }
  const stage = stageById(lists, deal.stageId);
  if (!stage) return "—";
  if (stage.id === "st-fin-do") return "بانتظار " + financeShort(deal, lists) + " – أمر التسليم";
  if (stage.waitHint) return "بانتظار " + stage.waitHint;
  return "بانتظار " + actorLabel(stage, lists);
}

function hasPayment(deal) {
  if ((numOrNull(deal.amountPaid) || 0) > 0) return true;
  return ["pt-rajhi", "pt-po", "pt-check", "pt-alj", "pt-nama", "pt-full", "pt-cash"].includes(deal.paymentTypeId);
}

function ctAlertTrucks(deal, lists) {
  return (deal.trucks || []).filter((truck) => {
    const status = byId(lists.ctStatuses, truck.ctStatusId);
    return !!(status && status.alert);
  });
}

function neighbors(deal, lists) {
  const stages = trackStages(lists, deal.track);
  const index = stages.findIndex((stage) => stage.id === deal.stageId);
  if (index === -1) return { prev: null, next: stages[0] || null, index: -1, total: stages.length, stages: stages };
  return {
    prev: stages[index - 1] || null,
    next: stages[index + 1] || null,
    index: index,
    total: stages.length,
    stages: stages,
  };
}

function blankDeal(partial) {
  const now = new Date().toISOString();
  const base = {
    id: "",
    customerId: "",
    contact: "",
    trucks: [],
    track: "cash",
    paymentTypeId: "",
    financeCompanyId: "",
    financeContactId: "",
    transport: "",
    price: "",
    vat: "",
    vatManual: false,
    amountPaid: "",
    paymentDate: "",
    balanceDueDate: "",
    expectedInvoiceDate: "",
    holdStart: "",
    holdExpiry: "",
    holdExtension: "",
    stageId: "st-hold",
    stageEnteredAt: now,
    stageHistory: [],
    stageToConfirm: false,
    priority: "medium",
    responsibleId: "p-mohammad",
    waitingParty: "",
    waitingPersonId: "",
    waitingNote: "",
    notes: "",
    reminderDate: "",
    checks: {},
    customChecks: [],
    activity: [],
    needsReview: false,
    seeded: false,
    createdAt: now,
    updatedAt: now,
  };
  return Object.assign(base, partial || {});
}

function blankProspect(partial) {
  const now = new Date().toISOString();
  return Object.assign({
    id: "",
    customerId: "",
    contact: "",
    trucks: [],
    expectedValue: "",
    probability: 25,
    closeMonth: "",
    source: "",
    lastContact: "",
    nextFollowUp: "",
    notes: "",
    status: "active",
    archived: false,
    needsReview: false,
    createdAt: now,
    updatedAt: now,
  }, partial || {});
}

function blankTruck(partial) {
  return Object.assign({
    id: uid("tr"),
    vin: "",
    stockNo: "",
    model: "",
    year: "",
    color: "",
    locationId: "loc-yard-jed",
    ctStatusId: "ct-ok",
    details: "",
    truckType: "",
  }, partial || {});
}

/* ضريبة كل شاحنة: truck.vat فارغ → 15% من سعر الشاحنة؛ truck.vatManual → قيمة يدوية. */
function truckVatBreakdown(truck) {
  return dealLevelVat(truck ? { price: truck.price, vat: truck.vat, vatManual: truck.vatManual } : null);
}

function normalizeDeal(deal) {
  const next = blankDeal(deal);
  next.trucks = Array.isArray(deal.trucks) ? deal.trucks.map((truck) => blankTruck(truck)) : [];
  if (!Array.isArray(deal.stageHistory)) next.stageHistory = next.stageId ? [{ stageId: next.stageId, at: next.stageEnteredAt }] : [];
  else next.stageHistory = deal.stageHistory;
  next.checks = deal.checks && typeof deal.checks === "object" ? deal.checks : {};
  next.customChecks = Array.isArray(deal.customChecks) ? deal.customChecks : [];
  next.activity = Array.isArray(deal.activity) ? deal.activity : [];
  return next;
}

function normalizeProspect(prospect) {
  const next = blankProspect(prospect);
  next.trucks = Array.isArray(prospect.trucks) ? prospect.trucks.map((truck) => Object.assign({ id: uid("pt"), model: "", qty: "", year: "" }, truck)) : [];
  return next;
}

function mergeById(current, defaults, hidden) {
  const result = Array.isArray(current) ? current.slice() : [];
  const ids = new Set(result.map((item) => item.id));
  defaults.forEach((item) => {
    if (!ids.has(item.id) && !hidden.has(item.id)) result.push(clone(item));
  });
  return result;
}

function mergeStages(current, defaults, hidden) {
  const result = Array.isArray(current) ? current.slice() : [];
  const ids = new Set(result.map((item) => item.id));
  defaults.forEach((item) => {
    if (ids.has(item.id) || hidden.has(item.id)) return;
    const copy = clone(item);
    const index = result.findIndex((stage) => (stage.order ?? 1e9) > copy.order);
    if (index === -1) result.push(copy);
    else result.splice(index, 0, copy);
  });
  return result.map((stage) => {
    const flags = Object.assign({ hold: false, credit: false, closed: false, uncertain: false }, stage.flags || {});
    const tracks = Array.isArray(stage.tracks) && stage.tracks.length ? stage.tracks : ["cash", "rajhi", "nama", "alj", "other"];
    return Object.assign({}, stage, { flags: flags, tracks: tracks, actor: stage.actor || "internal" });
  });
}

// رموز البائع الخاصة بصاحب الموقع: قابلة للتعديل من الإعدادات. الافتراضي WR - MJ (الرمز الجديد) و WR - MA (القديم، لتبقى اللقطات والسجل القديمان محسوبين له).
const DEFAULT_MY_CODES = ["WR - MJ", "WR - MA"];
function myCodeTokens(code) {
  return String(code || "").toUpperCase().split(/[^A-Z0-9\u0600-\u06FF]+/).filter(Boolean).sort().join("|");
}
function normalizeMyCodes(list) {
  const out = [];
  const seen = new Set();
  (Array.isArray(list) ? list : String(list || "").split(/[,،\n]+/)).forEach((c) => {
    const v = String(c || "").replace(/\s+/g, " ").trim();
    const k = myCodeTokens(v);
    if (v && k && !seen.has(k)) { seen.add(k); out.push(v); }
  });
  return out;
}
function myCodes(state_) {
  const st = (state_ || (typeof state !== "undefined" ? state : null));
  const list = normalizeMyCodes(st && st.settings && st.settings.myCodes);
  // حساب زميل: لا نستخدم رموز صاحب الموقع الافتراضية أبداً، بل رمز البائع الخاص به.
  if (typeof window !== "undefined" && window.MU && !window.MU.isOwner()) {
    const isDefault = list.length === DEFAULT_MY_CODES.length && list.every((c, i) => c === DEFAULT_MY_CODES[i]);
    if (!list.length || isDefault) { const own = window.MU.sellerCode(); return own ? [own] : ["—"]; }
    return list;
  }
  return list.length ? list : DEFAULT_MY_CODES.slice();
}
// الرمز المعروض في العناوين وأسماء الملفات: أول رمز في القائمة
function myCodeLabel(state_) { return myCodes(state_)[0]; }
// هل رمز البائع من رموزي؟ يتجاهل المسافات والشرطات وحالة الأحرف وترتيب الأجزاء (WR-MJ، MJ WR)
function isMySalesCode(sp, state_, extra) {
  const key = myCodeTokens(sp);
  if (!key) return false;
  const codes = myCodes(state_).concat(extra ? [extra] : []);
  return codes.some((c) => myCodeTokens(c) === key);
}

function upgrade(input) {
  let changed = false;
  const source = input && typeof input === "object" ? input : {};
  const hidden = new Set(Array.isArray(source.hiddenDefaultIds) ? source.hiddenDefaultIds : []);
  const lists = {};
  Object.keys(DEFAULT_LISTS).forEach((key) => {
    const before = Array.isArray(source.lists && source.lists[key]) ? source.lists[key].length : 0;
    lists[key] = key === "stages"
      ? mergeStages(source.lists && source.lists[key], DEFAULT_LISTS[key], hidden)
      : mergeById(source.lists && source.lists[key], DEFAULT_LISTS[key], hidden);
    if (lists[key].length !== before) changed = true;
  });
  if (!source.lists) changed = true;
  // الاسم المختصر للمرحلة في التقارير: يُملأ من الافتراضي إن لم يكن موجوداً.
  (lists.stages || []).forEach((stage) => {
    if (stage.shortName === undefined || stage.shortName === null) {
      const def = (DEFAULT_LISTS.stages || []).find((item) => item.id === stage.id);
      stage.shortName = def && def.shortName ? def.shortName : "";
      if (stage.shortName) changed = true;
    }
  });
  const deals = Array.isArray(source.deals) ? source.deals.map(normalizeDeal) : [];
  const prospects = Array.isArray(source.prospects) ? source.prospects.map(normalizeProspect) : [];
  if (!Array.isArray(source.deals) || !Array.isArray(source.prospects)) changed = true;
  const settings = Object.assign({}, DEFAULT_SETTINGS, source.settings || {});
  return {
    changed: changed,
    state: {
      version: 1,
      updatedAt: source.updatedAt || null,
      hiddenDefaultIds: Array.from(hidden),
      settings: settings,
      lists: lists,
      deals: deals,
      prospects: prospects,
      // عروض الأسعار (تُحفظ ضمن الحالة المتزامنة كما هي — السيرفر يقبل أي مفاتيح إضافية)
      quotes: Array.isArray(source.quotes) ? source.quotes : [],
    },
  };
}

function freshState() {
  return upgrade({
    version: 1,
    hiddenDefaultIds: [],
    settings: clone(DEFAULT_SETTINGS),
    lists: clone(DEFAULT_LISTS),
    deals: [],
    prospects: [],
  }).state;
}

function customerName(lists, id) {
  return listName(lists.customers, id, "عميل محذوف");
}

function applicableDocs(deal) {
  const track = deal.track || "cash";
  return DOC_TEMPLATES.filter((doc) => {
    if (doc.tracks && !doc.tracks.includes(track)) return false;
    if (doc.transport && doc.transport !== deal.transport) return false;
    return true;
  });
}

function docLabel(doc, deal) {
  if (doc.key !== "transport_fee") return doc.label + (doc.optional ? " (اختياري)" : "");
  if (deal.transport === "public") return "دفع رسوم النقل (1,300 ر.س — نقل عام)";
  if (deal.transport === "private") return "دفع رسوم النقل (700 ر.س — نقل خاص)";
  return "دفع رسوم النقل (عام 1,300 / خاص 700)";
}

function docProgress(deal) {
  const docs = applicableDocs(deal).filter((doc) => !doc.optional);
  const done = docs.filter((doc) => deal.checks && deal.checks[doc.key]).length;
  return { done: done, total: docs.length };
}

function activeProspects(prospects) {
  return (prospects || []).filter((prospect) => prospect.status === "active" && !prospect.archived);
}

function dealMatches(deal, lists, query) {
  const hay = [
    customerName(lists, deal.customerId),
    deal.contact,
    deal.notes,
    deal.waitingNote,
    listName(lists.people, deal.responsibleId, ""),
    ...(deal.trucks || []).flatMap((truck) => [truck.vin, truck.stockNo, truck.model, truck.year, truck.details]),
  ].join(" ").toLowerCase();
  return hay.includes(String(query).trim().toLowerCase());
}

function visibleDeals(deals, lists, filters, today) {
  const q = filters || {};
  const rows = (deals || []).filter((deal) => {
    if (!q.showClosed && isClosed(deal, lists)) return false;
    if (q.track === "cash" && deal.track !== "cash") return false;
    if (q.track === "finance" && !isFinanceTrack(deal.track)) return false;
    if (q.track && q.track !== "cash" && q.track !== "finance" && deal.track !== q.track) return false;
    if (q.stage && deal.stageId !== q.stage) return false;
    if (q.priority && deal.priority !== q.priority) return false;
    if (q.responsible && deal.responsibleId !== q.responsible) return false;
    if (q.needsReview && !deal.needsReview && !deal.stageToConfirm) return false;
    if (q.search && !dealMatches(deal, lists, q.search)) return false;
    return true;
  });
  const dir = q.sortDir === "asc" ? 1 : -1;
  const priorityRank = { high: 0, medium: 1, low: 2 };
  rows.sort((a, b) => {
    let av;
    let bv;
    switch (q.sort) {
      case "priority":
        av = priorityRank[a.priority] ?? 9;
        bv = priorityRank[b.priority] ?? 9;
        break;
      case "customer":
        av = customerName(lists, a.customerId);
        bv = customerName(lists, b.customerId);
        break;
      case "balance":
        av = balanceOf(a);
        bv = balanceOf(b);
        av = av === null ? -1 : av;
        bv = bv === null ? -1 : bv;
        break;
      case "days":
        av = daysInStage(a, today);
        bv = daysInStage(b, today);
        break;
      case "hold":
        av = a.holdExpiry || "9999";
        bv = b.holdExpiry || "9999";
        break;
      default:
        av = a.updatedAt || "";
        bv = b.updatedAt || "";
    }
    if (av < bv) return -1 * dir;
    if (av > bv) return 1 * dir;
    return 0;
  });
  return rows;
}

function dealAlerts(deal, lists, settings, today) {
  const alerts = [];
  const day = today || todayISO();
  const closed = isClosed(deal, lists);
  if (!closed && deal.holdExpiry && isHoldStage(lists, deal.stageId)) {
    const left = daysBetween(day, deal.holdExpiry);
    if (left !== null && left < 0 && !hasPayment(deal)) {
      alerts.push({ type: "hold_expired", severity: "high", title: "حجز منتهٍ بلا دفعة" });
    } else if (left !== null && left >= 0 && left <= settings.holdWarningDays) {
      alerts.push({ type: "hold_soon", severity: left <= 1 ? "high" : "medium", title: left === 0 ? "الحجز ينتهي اليوم" : "الحجز قارب على الانتهاء" });
    }
  }
  if (!closed && deal.balanceDueDate) {
    const bal = balanceOf(deal);
    const outstanding = bal === null ? true : bal > 0;
    const left = daysBetween(day, deal.balanceDueDate);
    if (outstanding && left !== null && left < 0) alerts.push({ type: "balance_overdue", severity: "high", title: "دفعة كاملة متأخرة" });
    else if (outstanding && left !== null && left <= settings.balanceWarningDays) alerts.push({ type: "balance_due", severity: left === 0 ? "high" : "medium", title: left === 0 ? "دفعة مستحقة اليوم" : "دفعة كاملة قريبة" });
  }
  if (!closed && !deal.stageToConfirm && !isHoldStage(lists, deal.stageId)) {
    const stayed = daysInStage(deal, day);
    if (stayed >= settings.stageStallDays) {
      alerts.push({ type: "stalled", severity: stayed >= settings.stageStallDays * 2 ? "high" : "medium", title: "واقف في المرحلة", days: stayed });
    }
  }
  const ct = ctAlertTrucks(deal, lists);
  if (!closed && ct.length) alerts.push({ type: "ct", severity: "high", title: "C.T Not Available", trucks: ct });
  const stage = stageById(lists, deal.stageId);
  if (!closed && stage && stageFlags(stage).credit) alerts.push({ type: "credit", severity: "medium", title: "بانتظار الائتمان" });
  if (!closed && deal.reminderDate && daysBetween(day, deal.reminderDate) !== null && daysBetween(day, deal.reminderDate) <= 0) {
    alerts.push({ type: "reminder", severity: "medium", title: "تذكير اليوم" });
  }
  if (deal.stageToConfirm) alerts.push({ type: "confirm_stage", severity: "medium", title: "المرحلة تحتاج تأكيدك" });
  return alerts;
}

function prospectAlerts(prospect, today) {
  if (!prospect || prospect.status !== "active" || prospect.archived || !prospect.nextFollowUp) return [];
  const left = daysBetween(today || todayISO(), prospect.nextFollowUp);
  if (left === null || left > 0) return [];
  return [{ type: "followup", severity: left < 0 ? "high" : "medium", title: left < 0 ? "متابعة متأخرة" : "متابعة اليوم" }];
}

function buildActions(state, today) {
  const day = today || todayISO();
  const lists = state.lists;
  const settings = state.settings;
  const actions = [];
  state.deals.forEach((deal) => {
    if (isClosed(deal, lists)) return;
    const name = customerName(lists, deal.customerId);
    const alerts = dealAlerts(deal, lists, settings, day);
    const wait = waitingLabel(deal, lists);
    const ct = alerts.find((alert) => alert.type === "ct");
    const ctNote = ct ? " · C.T Not Available" : "";
    const holdExpired = alerts.find((alert) => alert.type === "hold_expired");
    const holdSoon = alerts.find((alert) => alert.type === "hold_soon");
    const overdue = alerts.find((alert) => alert.type === "balance_overdue");
    const due = alerts.find((alert) => alert.type === "balance_due");
    const stalled = alerts.find((alert) => alert.type === "stalled");
    const confirm = alerts.find((alert) => alert.type === "confirm_stage");
    const reminder = alerts.find((alert) => alert.type === "reminder");
    if (holdExpired) {
      actions.push({ id: deal.id + ":hold", severity: "high", kind: "hold", dealId: deal.id, title: "حجز " + name + " منتهٍ بلا دفعة", detail: wait + ctNote, extend: true, markPaid: true });
    } else if (overdue) {
      actions.push({ id: deal.id + ":overdue", severity: "high", kind: "payment", dealId: deal.id, title: "دفعة " + name + " متأخرة", detail: "الاستحقاق " + deal.balanceDueDate + " · " + wait + ctNote });
    } else if (due) {
      actions.push({ id: deal.id + ":due", severity: due.severity, kind: "payment", dealId: deal.id, title: due.title + " — " + name, detail: "الاستحقاق " + deal.balanceDueDate + " · " + wait + ctNote });
    } else if (holdSoon) {
      actions.push({ id: deal.id + ":holdsoon", severity: holdSoon.severity, kind: "hold", dealId: deal.id, title: holdSoon.title + " — " + name, detail: "ينتهي " + deal.holdExpiry + (hasPayment(deal) ? "" : " بلا دفعة") + ctNote, extend: true, markPaid: !hasPayment(deal) });
    } else if (reminder) {
      actions.push({ id: deal.id + ":reminder", severity: "medium", kind: "reminder", dealId: deal.id, title: "تذكير — " + name, detail: deal.reminderDate + " · " + wait + ctNote });
    } else if (stalled) {
      actions.push({ id: deal.id + ":stall", severity: stalled.severity, kind: "stalled", dealId: deal.id, title: name + " واقف " + daysInStage(deal, day) + " يوماً", detail: (stageById(lists, deal.stageId) || {}).name + " · " + wait + ctNote });
    } else if (confirm) {
      actions.push({ id: deal.id + ":confirm", severity: "medium", kind: "confirm", dealId: deal.id, title: "أكّد مرحلة " + name, detail: "وُضع بعد تأكيد الحجز لأن المرحلة الداخلية غير مسجلة" + ctNote });
    } else if (ct) {
      actions.push({ id: deal.id + ":ct", severity: "high", kind: "ct", dealId: deal.id, title: "C.T Not Available — " + name, detail: ct.trucks.map((truck) => truck.vin || truck.model || "شاحنة").join("، ") });
    }
  });
  activeProspects(state.prospects).forEach((prospect) => {
    const alerts = prospectAlerts(prospect, day);
    if (!alerts.length) return;
    actions.push({
      id: prospect.id + ":follow",
      severity: alerts[0].severity,
      kind: "prospect",
      prospectId: prospect.id,
      title: alerts[0].title + " — " + customerName(lists, prospect.customerId),
      detail: "المتابعة " + prospect.nextFollowUp,
    });
  });
  const rank = { high: 0, medium: 1, low: 2 };
  actions.sort((a, b) => rank[a.severity] - rank[b.severity]);
  return actions;
}

function summarize(state, today) {
  const day = today || todayISO();
  const active = state.deals.filter((deal) => !isClosed(deal, state.lists));
  const confirmed = active.filter((deal) => !isHoldStage(state.lists, deal.stageId));
  let value = 0;
  let paid = 0;
  let balance = 0;
  let hasBalance = false;
  confirmed.forEach((deal) => {
    const price = dealPriceBefore(deal);
    const amount = numOrNull(deal.amountPaid);
    const bal = balanceOf(deal);
    if (price !== null) value += price;
    if (amount !== null) paid += amount;
    if (bal !== null) {
      balance += bal;
      hasBalance = true;
    }
  });
  const prospects = activeProspects(state.prospects);
  let weighted = 0;
  let monthRaw = 0;
  let nextRaw = 0;
  let monthWeighted = 0;
  let nextWeighted = 0;
  const month = day.slice(0, 7);
  const nextMonthDate = new Date(day + "T00:00:00Z");
  nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
  const nextMonth = nextMonthDate.toISOString().slice(0, 7);
  prospects.forEach((prospect) => {
    const expected = numOrNull(prospect.expectedValue) || 0;
    const weight = expected * (Number(prospect.probability) || 0) / 100;
    weighted += weight;
    if (prospect.closeMonth === month) {
      monthRaw += expected;
      monthWeighted += weight;
    }
    if (prospect.closeMonth === nextMonth) {
      nextRaw += expected;
      nextWeighted += weight;
    }
  });
  return {
    activeDeals: active.length,
    activeTrucks: active.reduce((sum, deal) => sum + (deal.trucks || []).length, 0),
    confirmedCount: confirmed.length,
    confirmedValue: value,
    confirmedPaid: paid,
    confirmedBalance: hasBalance ? balance : 0,
    prospectCount: prospects.length,
    prospectLimit: PROSPECT_LIMIT,
    weighted: weighted,
    month: month,
    nextMonth: nextMonth,
    monthRaw: monthRaw,
    nextRaw: nextRaw,
    monthWeighted: monthWeighted,
    nextWeighted: nextWeighted,
    actions: buildActions(state, day).length,
  };
}

function monthLabel(ym) {
  if (!ym) return "—";
  const [year, month] = ym.split("-");
  const d = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
  return I18N.dtf("-u-nu-latn", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

function priorityName(id) {
  const item = PRIORITIES.find((priority) => priority.id === id);
  return item ? item.name : id || "—";
}

function reportModel(state, today) {
  const day = today || todayISO();
  const lists = state.lists;
  const kpis = summarize(state, day);
  const deals = state.deals
    .filter((deal) => !isClosed(deal, lists) && !isHoldStage(lists, deal.stageId))
    .slice()
    .sort((a, b) => {
      const as = stageById(lists, a.stageId);
      const bs = stageById(lists, b.stageId);
      return ((as && as.order) || 0) - ((bs && bs.order) || 0);
    });
  const dealRows = deals.map((deal) => ({
    customer: customerName(lists, deal.customerId),
    track: trackMeta(deal.track).name,
    stage: (stageById(lists, deal.stageId) || {}).name || "—",
    price: dealPriceBefore(deal),
    paid: numOrNull(deal.amountPaid),
    balance: balanceOf(deal),
    expectedInvoice: deal.expectedInvoiceDate || "",
    waiting: waitingLabel(deal, lists),
    days: daysInStage(deal, day),
    priority: priorityName(deal.priority),
  }));
  const prospects = activeProspects(state.prospects).map((prospect) => {
    const expected = numOrNull(prospect.expectedValue);
    const probability = Number(prospect.probability) || 0;
    return {
      customer: customerName(lists, prospect.customerId),
      probability: probability,
      value: expected,
      weighted: expected === null ? null : Math.round(expected * probability) / 100,
      closeMonth: prospect.closeMonth || "",
      followUp: prospect.nextFollowUp || "",
      status: "نشط",
      source: prospect.source || "",
    };
  });
  const blockers = buildActions(state, day).filter((action) => action.severity === "high" || action.kind === "stalled" || action.kind === "payment" || action.kind === "hold");
  const byOrder = (a, b) => (((stageById(lists, a.stageId)) || {}).order || 0) - (((stageById(lists, b.stageId)) || {}).order || 0);
  const allDealRows = state.deals.slice().sort(byOrder).map((deal) => ({
    deal: deal,
    customer: customerName(lists, deal.customerId),
    track: trackMeta(deal.track).name,
    stage: stageShortLabel(lists, deal.stageId),
    price: dealPriceBefore(deal),
    paid: numOrNull(deal.amountPaid),
    balance: balanceOf(deal),
    expectedInvoice: deal.expectedInvoiceDate || "",
    waiting: waitingLabel(deal, lists),
    days: daysInStage(deal, day),
  }));
  const stageSummary = (lists.stages || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0)).map((stage) => {
    const group = state.deals.filter((deal) => deal.stageId === stage.id);
    return {
      stageId: stage.id,
      label: stageShortLabel(lists, stage.id),
      count: group.length,
      trucks: group.reduce((sum, deal) => sum + (deal.trucks || []).length, 0),
      price: group.reduce((sum, deal) => sum + (dealPriceBefore(deal) || 0), 0),
      balance: group.reduce((sum, deal) => sum + (balanceOf(deal) || 0), 0),
    };
  }).filter((row) => row.count > 0);
  const monthMap = new Map();
  const probMap = new Map();
  prospects.forEach((row) => {
    const mk = row.closeMonth || "";
    if (!monthMap.has(mk)) monthMap.set(mk, { label: mk ? monthLabel(mk) : "غير محدد", count: 0, value: 0, weighted: 0 });
    const m = monthMap.get(mk);
    m.count += 1; m.value += row.value || 0; m.weighted += row.weighted || 0;
    const pk = row.probability;
    if (!probMap.has(pk)) probMap.set(pk, { probability: pk, count: 0, value: 0, weighted: 0 });
    const q = probMap.get(pk);
    q.count += 1; q.value += row.value || 0; q.weighted += row.weighted || 0;
  });
  const forecastMonths = Array.from(monthMap.keys()).sort().map((key) => Object.assign({ key: key }, monthMap.get(key)));
  const forecastProbabilities = Array.from(probMap.values()).sort((a, b) => a.probability - b.probability);
  return { day: day, kpis: kpis, dealRows: dealRows, prospects: prospects, blockers: blockers, allDealRows: allDealRows, stageSummary: stageSummary, forecastMonths: forecastMonths, forecastProbabilities: forecastProbabilities };
}

function exportDealTable(deals, lists, today) {
  const header = ["#", "العميل", "المسار", "المرحلة", "الأولوية", "المسؤول", "جهة اتصال الراجحي", "السعر قبل الضريبة", "ضريبة القيمة المضافة 15%", "الإجمالي شامل الضريبة", "المدفوع", "المتبقي", "انتهاء الحجز", "أيام في المرحلة", "التذكير التالي", "ملاحظات"];
  const rows = [header];
  deals.forEach((deal, index) => {
    const contact = byId(lists.financeContacts, deal.financeContactId);
    rows.push([
      index + 1,
      customerName(lists, deal.customerId),
      trackMeta(deal.track).name,
      (stageById(lists, deal.stageId) || {}).name || "",
      priorityName(deal.priority),
      listName(lists.people, deal.responsibleId, ""),
      contact ? contact.name : "",
      dealPriceBefore(deal) === null ? "" : dealPriceBefore(deal),
      (() => { const v = vatBreakdown(deal); return v.vat === null ? "" : v.vat; })(),
      (() => { const v = vatBreakdown(deal); return v.total === null ? "" : v.total; })(),
      numOrNull(deal.amountPaid) === null ? "" : numOrNull(deal.amountPaid),
      balanceOf(deal) === null ? "" : balanceOf(deal),
      deal.holdExpiry || "",
      daysInStage(deal, today),
      deal.reminderDate || "",
      deal.notes || "",
    ]);
  });
  return rows;
}

function exportTruckTable(deals, lists) {
  const header = ["#", "العميل", "المرحلة", "رقم الهيكل", "رقم الستوك", "الموديل", "السنة", "الموقع", "C.T"];
  const rows = [header];
  deals.forEach((deal, index) => {
    (deal.trucks || []).forEach((truck) => {
      rows.push([
        index + 1,
        customerName(lists, deal.customerId),
        (stageById(lists, deal.stageId) || {}).name || "",
        truck.vin || "",
        truck.stockNo || "",
        truck.model || "",
        truck.year || "",
        listName(lists.locations, truck.locationId, ""),
        listName(lists.ctStatuses, truck.ctStatusId, ""),
      ]);
    });
  });
  return rows;
}

function reportSheets(model) {
  const k = model.kpis;
  const summary = [
    ["البند", "القيمة"],
    ["التاريخ", model.day],
    ["ديلات مؤكدة نشطة", k.confirmedCount],
    ["قيمة الديلات المؤكدة", k.confirmedValue],
    ["المدفوع", k.confirmedPaid],
    ["المتبقي", k.confirmedBalance],
    ["عملاء محتملون نشطون", k.prospectCount],
    ["خط أنابيب مرجّح", Math.round(k.weighted)],
    ["متوقع هذا الشهر", k.monthRaw],
    ["مرجّح هذا الشهر", Math.round(k.monthWeighted)],
    ["متوقع الشهر القادم", k.nextRaw],
    ["مرجّح الشهر القادم", Math.round(k.nextWeighted)],
    ["مهام عاجلة", k.actions],
  ];
  const deals = [["العميل", "المسار", "المرحلة", "السعر", "المدفوع", "المتبقي", "توقع الفاتورة", "بانتظار", "أيام في المرحلة", "الأولوية"]];
  model.dealRows.forEach((row) => {
    deals.push([row.customer, row.track, row.stage, row.price === null ? "" : row.price, row.paid === null ? "" : row.paid, row.balance === null ? "" : row.balance, row.expectedInvoice, row.waiting, row.days, row.priority]);
  });
  const prospects = [["العميل", "الاحتمال %", "القيمة", "القيمة المرجحة", "شهر الإغلاق", "المتابعة", "المصدر", "الحالة"]];
  model.prospects.forEach((row) => {
    prospects.push([row.customer, row.probability, row.value === null ? "" : row.value, row.weighted === null ? "" : row.weighted, row.closeMonth, row.followUp, row.source, row.status]);
  });
  return { summary: summary, deals: deals, prospects: prospects };
}

function dealFromProspect(prospect, lists) {
  const now = new Date().toISOString();
  const trucks = (prospect.trucks || []).map((truck) => blankTruck({
    model: truck.model || "",
    year: truck.year || "",
    details: truck.qty ? "الكمية: " + truck.qty : "",
  }));
  if (!trucks.length) trucks.push(blankTruck());
  return blankDeal({
    id: uid("deal"),
    customerId: prospect.customerId,
    contact: prospect.contact || "",
    trucks: trucks,
    price: prospect.expectedValue === "" || prospect.expectedValue === undefined ? "" : prospect.expectedValue,
    notes: prospect.notes || "",
    stageId: "st-hold",
    stageEnteredAt: now,
    stageHistory: [{ stageId: "st-hold", at: now }],
    needsReview: true,
    activity: [{ id: uid("log"), at: now, text: "تم التحويل من العملاء المحتملين" + (prospect.source ? " (المصدر: " + prospect.source + ")" : "") }],
    createdAt: now,
    updatedAt: now,
  });
}

function countUses(state, listKey, id) {
  const deals = state.deals || [];
  const prospects = state.prospects || [];
  if (listKey === "customers") {
    return deals.filter((deal) => deal.customerId === id).length + prospects.filter((prospect) => prospect.customerId === id).length;
  }
  if (listKey === "people") {
    return deals.filter((deal) => deal.responsibleId === id || deal.waitingPersonId === id).length
      + (state.lists.stages || []).filter((stage) => stage.personId === id).length;
  }
  if (listKey === "financeContacts") return deals.filter((deal) => deal.financeContactId === id).length;
  if (listKey === "financeCompanies") return deals.filter((deal) => deal.financeCompanyId === id).length;
  if (listKey === "stages") return deals.filter((deal) => deal.stageId === id).length;
  if (listKey === "paymentTypes") return deals.filter((deal) => deal.paymentTypeId === id).length;
  if (listKey === "locations") return deals.reduce((sum, deal) => sum + (deal.trucks || []).filter((truck) => truck.locationId === id).length, 0);
  if (listKey === "ctStatuses") return deals.reduce((sum, deal) => sum + (deal.trucks || []).filter((truck) => truck.ctStatusId === id).length, 0);
  return 0;
}

function moveDealStage(deal, stageId, at) {
  if (!deal || deal.stageId === stageId) return deal;
  const now = at || new Date().toISOString();
  const history = Array.isArray(deal.stageHistory) ? deal.stageHistory.slice() : [];
  const last = history[history.length - 1];
  if (last && !last.leftAt) last.leftAt = now;
  history.push({ stageId: stageId, at: now });
  deal.stageHistory = history;
  deal.stageId = stageId;
  deal.stageEnteredAt = now;
  deal.stageToConfirm = false;
  deal.updatedAt = now;
  if (!Array.isArray(deal.activity)) deal.activity = [];
  return deal;
}

/* ===== ضريبة القيمة المضافة (السعودية 15%) =====
   الأسعار المحفوظة (deal.price) تعني «قبل الضريبة». الضريبة تُخزَّن كمبلغ في deal.vat:
   - deal.vat فارغ/غير موجود → تُحسب تلقائياً 15% من السعر.
   - deal.vatManual = true → قيمة أدخلها المستخدم يدوياً وتبقى كما هي. */
const VAT_RATE = 0.15;
function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
function truckHasVatData(truck) {
  return !!truck && (numOrNull(truck.price) !== null || (!!truck.vatManual && numOrNull(truck.vat) !== null));
}
// الضريبة على مستوى الديل فقط (حقل السعر + حقل الضريبة في النموذج)، بدون جمع الشاحنات.
function dealLevelVat(deal) {
  const before = numOrNull(deal && deal.price);
  const manual = !!(deal && deal.vatManual) && numOrNull(deal.vat) !== null;
  if (before === null && !manual) return { before: null, vat: null, total: null, manual: false };
  const base = before === null ? 0 : before;
  const vat = manual ? numOrNull(deal.vat) : round2(base * VAT_RATE);
  return { before: before, vat: round2(vat), total: round2(base + vat), manual: manual };
}
function vatBreakdown(deal) {
  const trucks = ((deal && deal.trucks) || []).filter(truckHasVatData);
  if (trucks.length) {
    let before = 0, vat = 0, manual = false;
    trucks.forEach((truck) => {
      const b = truckVatBreakdown(truck);
      before += b.before || 0;
      vat += b.vat || 0;
      if (b.manual) manual = true;
    });
    return { before: round2(before), vat: round2(vat), total: round2(before + vat), manual: manual, fromTrucks: true };
  }
  const before = numOrNull(deal && deal.price);
  const manual = !!(deal && deal.vatManual) && numOrNull(deal.vat) !== null;
  if (before === null && !manual) return { before: null, vat: null, total: null, manual: false };
  const base = before === null ? 0 : before;
  const vat = manual ? numOrNull(deal.vat) : round2(base * VAT_RATE);
  return { before: before, vat: round2(vat), total: round2(base + vat), manual: manual };
}
function vatTotals(deals) {
  let before = 0, vat = 0, total = 0, any = false;
  (deals || []).forEach((deal) => {
    const b = vatBreakdown(deal);
    if (b.before === null && b.vat === null) return;
    any = true;
    before += b.before || 0;
    vat += b.vat || 0;
    total += b.total || 0;
  });
  return { before: round2(before), vat: round2(vat), total: round2(total), any: any };
}

/* ===== قوائم جاهزة لنوع الشاحنة والموديل ===== */
const TRUCK_TYPES = [
  "رأس تريلا (Tractor Head)",
  "شاحنة (Rigid/Cargo)",
  "قلاب (Tipper)",
  "خلاطة (Mixer)",
  "صهريج (Tanker)",
  "دينا (Light Truck)",
  "شاحنة تبريد (Refrigerated)",
  "فان / باص (Van/Bus)",
  "مقطورة (Trailer)",
];
const TRUCK_MODELS = [
  // Mercedes-Benz Actros
  "Mercedes-Benz Actros 1836", "Mercedes-Benz Actros 1840", "Mercedes-Benz Actros 1841", "Mercedes-Benz Actros 1843",
  "Mercedes-Benz Actros 1844", "Mercedes-Benz Actros 1845", "Mercedes-Benz Actros 1846", "Mercedes-Benz Actros 1848",
  "Mercedes-Benz Actros 1851", "Mercedes-Benz Actros 2541", "Mercedes-Benz Actros 2640", "Mercedes-Benz Actros 2641",
  "Mercedes-Benz Actros 2643", "Mercedes-Benz Actros 2644", "Mercedes-Benz Actros 3340", "Mercedes-Benz Actros 3341",
  "Mercedes-Benz Actros 3344", "Mercedes-Benz Actros MP4", "Mercedes-Benz Actros MP5",
  // Arocs
  "Mercedes-Benz Arocs 3340", "Mercedes-Benz Arocs 4140", "Mercedes-Benz Arocs 4142", "Mercedes-Benz Arocs 4145", "Mercedes-Benz Arocs 4542",
  // Axor
  "Mercedes-Benz Axor 1833", "Mercedes-Benz Axor 1840", "Mercedes-Benz Axor 1843", "Mercedes-Benz Axor 2540", "Mercedes-Benz Axor 3340",
  // Atego
  "Mercedes-Benz Atego 918", "Mercedes-Benz Atego 1218", "Mercedes-Benz Atego 1223", "Mercedes-Benz Atego 1518",
  "Mercedes-Benz Atego 1623", "Mercedes-Benz Atego 1624", "Mercedes-Benz Atego 1824",
  // أخرى
  "Mercedes-Benz Unimog", "Mercedes-Benz Econic", "Mercedes-Benz Zetros",
  "FUSO Canter", "FUSO Fighter",
  // قيم موجودة في شيت الستوك وديلات الموقع
  "MP5 ACTROS", "MP4 ACTROS", "MB 2040", "MB 3340", "MB 3341 - 6x4", "MB 3350 - 6x4", "MB 4061 - 6x6",
  "MB Arocs 4140-K", "MB Arocs 4542-K", "Atego 918 L", "Mercedes-Benz Sprinter", "Mercedes-Benz Vito", "MAN TGS",
];
// ربط الموديلات بنوع الشاحنة عندما يكون واضحاً (غير ذلك تُعرض كل الموديلات).
const TRUCK_TYPE_MODEL_HINTS = {
  "قلاب (Tipper)": ["Arocs", "Axor"],
  "خلاطة (Mixer)": ["Arocs", "Axor", "Actros"],
  "صهريج (Tanker)": ["Actros", "Arocs", "Axor"],
  "دينا (Light Truck)": ["Atego", "Canter", "Fighter"],
  "فان / باص (Van/Bus)": ["Sprinter", "Vito", "Viano"],
};
const TRUCK_OTHER = "__other__";
function truckModelOptions(type, extra) {
  const all = [...new Set(TRUCK_MODELS.concat(extra || []).map((m) => String(m || "").trim()).filter(Boolean))];
  const hints = TRUCK_TYPE_MODEL_HINTS[type];
  const list = hints ? all.filter((m) => hints.some((h) => m.toLowerCase().includes(h.toLowerCase()))) : all;
  return (list.length ? list : all).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}
