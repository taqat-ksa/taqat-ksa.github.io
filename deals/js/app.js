/* واجهة متابعة الديلات. تعمل من المتصفح مباشرة، وتزامن مع السيرفر بعد تسجيل الدخول باسم المستخدم وكلمة السر. */

/* خادم المزامنة (مخفي). الواجهة نفسها مستضافة على GitHub Pages. */
const SYNC_API = "https://juffali-deals-me.netlify.app/.netlify/functions/state";

const CACHE_KEY = "juffali.me.cache.v1";
const SESSION_KEY = "juffali.me.session";
const MIN_PASSWORD = 4;
const MSG_BAD_LOGIN = "اسم المستخدم أو كلمة السر غير صحيحة";
const NOTIFY_KEY = "juffali.me.notified";

const ui = {
  gate: "app",
  screen: "home",
  search: "",
  track: "",
  stage: "",
  priority: "",
  responsible: "",
  needsReview: false,
  showClosed: false,
  sort: "updated",
  view: "board",
  exportFiltered: false,
  sync: "local",
  syncError: "",
  panel: null,
  alertsOpen: false,
  syncOpen: false,
  conflict: null,
  conflictOpen: false,
  confirm: null,
  settingsTab: "customers",
  formErrors: [],
  adding: null,
  loginError: "",
  authMode: "loading",
  resetToken: "",
  resetDone: false,
  forgotSent: false,
};

let state = null;
let draft = null;
let snapshot = "";
let syncMeta = { lastSyncedAt: null, etag: null, pending: false, seededUnmodified: false };
let editGen = 0;
let loadError = null;
let pushTimer = null;

const MONEY = new Intl.NumberFormat("ar-SA-u-nu-latn", { maximumFractionDigits: 2 });
const DTF = new Intl.DateTimeFormat("ar-SA-u-nu-latn", { day: "numeric", month: "short", year: "numeric" });
const DTTF = new Intl.DateTimeFormat("ar-SA-u-nu-latn", { dateStyle: "medium", timeStyle: "short" });

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
function money(value) {
  if (value === null || value === undefined || value === "" || Number.isNaN(Number(value))) return "—";
  return MONEY.format(Number(value)) + " ر.س";
}
function formatDate(iso) {
  if (!iso) return "—";
  const raw = String(iso);
  const date = raw.length <= 10 ? new Date(raw.slice(0, 10) + "T00:00:00") : new Date(raw);
  if (Number.isNaN(date.getTime())) return "—";
  return DTF.format(date);
}
function formatWhen(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return formatDate(iso);
  return DTTF.format(date);
}
function daysLabel(n) {
  if (n <= 0) return "اليوم";
  if (n === 1) return "يوم واحد";
  if (n === 2) return "يومان";
  if (n <= 10) return n + " أيام";
  return n + " يوماً";
}
function truckSummary(deal) {
  const trucks = deal.trucks || [];
  if (!trucks.length) return "بدون شاحنات";
  const models = [...new Set(trucks.map((truck) => truck.model).filter(Boolean))];
  const model = models.length === 1 ? models[0] : (models.length ? "أنواع متعددة" : "");
  const noun = trucks.length === 1 ? "شاحنة" : "شاحنات";
  return trucks.length + " " + noun + (model ? " · " + model : "");
}
function filters() {
  return {
    search: ui.search,
    track: ui.track,
    stage: ui.stage,
    priority: ui.priority,
    responsible: ui.responsible,
    needsReview: ui.needsReview,
    showClosed: ui.showClosed,
    sort: ui.sort,
    sortDir: ui.sort === "customer" || ui.sort === "hold" ? "asc" : "desc",
  };
}
function shownDeals() {
  return visibleDeals(state.deals, state.lists, filters(), todayISO());
}
function sessionToken() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.token) return "";
    if (parsed.expiresAt && Date.now() > Number(parsed.expiresAt)) { localStorage.removeItem(SESSION_KEY); return ""; }
    return parsed.token;
  } catch (error) { return ""; }
}
function saveSession(token, expiresAt) {
  if (!token) return;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token: token, expiresAt: expiresAt || null }));
}
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem("juffali.me.passcode");
}
async function authRequest(query, body, token) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const headers = { "content-type": "application/json" };
    if (token) headers["x-session-token"] = token;
    const res = await fetch(SYNC_API + query, { method: "POST", headers: headers, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal, cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data: data };
  } finally { clearTimeout(timer); }
}
async function fetchAuthStatus() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(SYNC_API + "?status=1", { method: "GET", signal: ctrl.signal, cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || typeof data.configured !== "boolean") return null;
    return data.configured;
  } catch (error) { return null; }
  finally { clearTimeout(timer); }
}
function sessionEnded() {
  if (!sessionToken() && ui.gate === "login") return;
  clearSession();
  if (ui.gate === "app") { ui.gate = "login"; ui.loginError = "انتهت الجلسة. سجّل الدخول مرة أخرى."; }
  showGate();
}

function loadCache() {
  const raw = localStorage.getItem(CACHE_KEY);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw);
    const up = upgrade(parsed.state || parsed);
    state = up.state;
    syncMeta = Object.assign({ lastSyncedAt: null, etag: null, pending: false, seededUnmodified: false }, parsed.syncMeta || {});
    if (up.changed) syncMeta.pending = true;
    return true;
  } catch (error) {
    loadError = raw;
    return false;
  }
}
function saveCache() {
  if (loadError) return;
  localStorage.setItem(CACHE_KEY, JSON.stringify({ state: state, syncMeta: syncMeta }));
}
function toast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.hidden = false;
  el.textContent = message;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 3200);
}
function persist(options) {
  editGen += 1;
  syncMeta.pending = true;
  syncMeta.seededUnmodified = false;
  state.updatedAt = new Date().toISOString();
  saveCache();
  schedulePush();
  if (options && options.silent) updateSyncPill();
  else render();
}

function schedulePush() {
  if (ui.conflict || !sessionToken()) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { push(); }, 700);
}
async function api(method, body, options) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(SYNC_API + (options && options.seed ? "?seed=1" : ""), {
      method: method,
      headers: { "content-type": "application/json", "x-session-token": sessionToken() },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data: data };
  } finally {
    clearTimeout(timer);
  }
}
function setSync(status, error) {
  ui.sync = status;
  if (error !== undefined) ui.syncError = error;
  updateSyncPill();
}
async function syncNow() {
  if (ui.gate !== "app") return;
  if (!sessionToken()) { setSync("local", ""); return; }
  setSync("syncing");
  let res;
  try { res = await api("GET"); }
  catch (error) { setSync("offline", "غير متصل — البيانات على هذا الجهاز"); return; }
  await handleGet(res);
}
async function handleGet(res) {
  if (res.status === 401) { sessionEnded(); return; }
  if (!res.ok) {
    setSync("offline", res.status === 503 ? "المزامنة غير مهيأة (APP_PASSCODE)" : "تعذرت المزامنة");
    return;
  }
  const remote = res.data || {};
  if (remote.state && remote.seed && syncMeta.seededUnmodified && !syncMeta.lastSyncedAt) { applyRemote(remote); return; }
  if (!remote.state) {
    if (syncMeta.pending) await push();
    else setSync("synced", "");
    return;
  }
  const remoteAt = remote.updatedAt || (remote.state && remote.state.updatedAt) || null;
  if (syncMeta.seededUnmodified && !syncMeta.lastSyncedAt) { applyRemote(remote); return; }
  if (ui.panel && ui.panel.type === "deal-edit" && remoteAt !== syncMeta.lastSyncedAt) { enterConflict(remote); return; }
  if (!syncMeta.pending) {
    if (remoteAt !== syncMeta.lastSyncedAt) applyRemote(remote);
    else setSync("synced", "");
    return;
  }
  if (!syncMeta.lastSyncedAt || remoteAt !== syncMeta.lastSyncedAt) { enterConflict(remote); return; }
  await push();
}
function applyRemote(payload) {
  const up = upgrade(payload.state);
  state = up.state;
  syncMeta.lastSyncedAt = payload.updatedAt || state.updatedAt;
  syncMeta.etag = payload.etag || null;
  syncMeta.pending = !!up.changed;
  syncMeta.seededUnmodified = false;
  ui.conflict = null;
  ui.conflictOpen = false;
  saveCache();
  setSync(up.changed ? "saving" : "synced", "");
  render();
  maybeNotify();
  if (up.changed) schedulePush();
}
async function push(baseOverride) {
  if (!sessionToken()) return;
  if (ui.conflict && baseOverride === undefined) return;
  const gen = editGen;
  setSync("saving");
  const base = baseOverride !== undefined ? baseOverride : syncMeta.lastSyncedAt;
  let res;
  try { res = await api("PUT", { state: state, baseUpdatedAt: base }); }
  catch (error) { setSync("offline", "غير متصل — البيانات على هذا الجهاز"); return; }
  if (res.status === 409) { enterConflict(res.data); return; }
  if (res.status === 401) { sessionEnded(); return; }
  if (!res.ok) { setSync("offline", "تعذر حفظ النسخة السحابية"); return; }
  syncMeta.lastSyncedAt = res.data.updatedAt;
  syncMeta.etag = res.data.etag || null;
  if (editGen === gen) {
    state.updatedAt = res.data.updatedAt;
    syncMeta.pending = false;
    saveCache();
    setSync("synced", "");
  } else schedulePush();
}
function enterConflict(payload) {
  ui.conflict = payload;
  ui.conflictOpen = true;
  setSync("conflict", "نسخة أخرى أحدث. لن تُستبدل بيانات هذا الجهاز.");
  renderModal();
}
async function keepMine() {
  const payload = ui.conflict;
  const base = payload ? (payload.updatedAt || (payload.state && payload.state.updatedAt) || null) : null;
  ui.conflict = null;
  ui.conflictOpen = false;
  renderModal();
  await push(base);
}
function takeServer() {
  const payload = ui.conflict;
  ui.conflict = null;
  ui.conflictOpen = false;
  ui.panel = null;
  draft = null;
  if (payload) applyRemote(payload);
}
function maybeNotify() {
  if (!state || !state.settings.notifications || !("Notification" in window) || Notification.permission !== "granted") return;
  const day = todayISO();
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(NOTIFY_KEY) || "{}"); } catch (error) { seen = {}; }
  const actions = buildActions(state, day);
  let sent = 0;
  actions.forEach((action) => {
    const key = action.id + ":" + day;
    if (seen[key]) return;
    seen[key] = 1;
    if (sent < 3) {
      try { new Notification(action.title, { body: action.detail || "", lang: "ar" }); } catch (error) { /* ignore */ }
      sent += 1;
    }
  });
  localStorage.setItem(NOTIFY_KEY, JSON.stringify(seen));
}

function updateSyncPill() {
  const el = document.getElementById("sync-pill");
  if (!el) return;
  const labels = { synced: "متزامن", saving: "جاري الحفظ", syncing: "جاري المزامنة", offline: "غير متصل", conflict: "تعارض", local: "على الجهاز", auth: "يلزم تسجيل الدخول" };
  el.className = "sync " + (ui.sync === "synced" ? "ok" : (ui.sync === "conflict" || ui.sync === "auth" ? "bad" : "warn"));
  el.innerHTML = "<i></i><span>" + esc(labels[ui.sync] || "على الجهاز") + "</span>";
}
function updateBell() {
  const count = document.getElementById("bell-count");
  if (!count || !state) return;
  const n = buildActions(state, todayISO()).length;
  count.hidden = n === 0;
  count.textContent = n > 9 ? "9+" : String(n);
}
function shellHtml() {
  const items = [["home", "اليوم"], ["deals", "الديلات"], ["prospects", "المحتملين"], ["stock", "الستوك"], ["report", "التقرير"], ["settings", "الإعدادات"]];
  const nav = items.map(([id, label]) => `<button class="navbtn${ui.screen === id ? " active" : ""}" data-action="nav" data-screen="${id}">${label}</button>`).join("");
  const bottom = items.map(([id, label]) => `<button class="${ui.screen === id ? "active" : ""}" data-action="nav" data-screen="${id}"><strong>${label.slice(0, 1)}</strong>${label}</button>`).join("");
  return `
    <header class="top">
      <div class="brand">
        <div class="wordmark"><span class="en">JuffaliTrucks</span></div>
        <div class="sub">محمد الصمادي · WR - MA · جدة</div>
      </div>
      <nav class="topnav">${nav}</nav>
      <div class="top-tools">
        <button class="sync" id="sync-pill" data-action="sync-info" type="button"></button>
        <button class="iconbtn" data-action="toggle-alerts" type="button">تنبيهات <span class="badge" id="bell-count" hidden>0</span></button>
        ${sessionToken() ? `<button class="iconbtn" data-action="logout" type="button">تسجيل خروج</button>` : ""}
      </div>
    </header>
    <div id="sync-pop" class="pop" hidden></div>
    <div id="alerts" class="pop" hidden></div>
    <main id="main"></main>
    <nav class="bottomnav">${bottom}</nav>
    <div id="drawer" class="drawer" hidden></div>
    <div id="modal" class="modal" hidden></div>
    <div id="toast" role="status" hidden></div>`;
}
function render(options) {
  if (ui.gate !== "app") return;
  if (!document.getElementById("main")) {
    document.getElementById("app").innerHTML = shellHtml();
  }
  document.querySelectorAll("[data-screen]").forEach((button) => {
    button.classList.toggle("active", button.dataset.screen === ui.screen);
  });
  updateSyncPill();
  updateBell();
  if (options && options.resultsOnly && document.getElementById("results")) {
    document.getElementById("results").innerHTML = resultsHtml();
    bindDrag();
    return;
  }
  const main = document.getElementById("main");
  // لا نعيد بناء صفحة الستوك عند التحديث الدوري حتى لا يُعاد تحميل الشيت قبل موعده.
  const keepStock = ui.screen === "stock" && !(options && options.force) && main.querySelector("#stock-root");
  if (!keepStock) main.innerHTML = mainHtml();
  manageStockTimer();
  renderDrawer();
  renderModal();
  if (ui.alertsOpen) {
    const alerts = document.getElementById("alerts");
    alerts.hidden = false;
    alerts.innerHTML = alertsHtml();
  }
  bindDrag();
}

// شيت الستوك: يُعرض داخل الموقع (نسخة مرفوعة — يعمل دائماً) أو من SharePoint داخل iframe (يحتاج كوكيز مايكروسوفت).
const STOCK_OPEN_URL = "https://eajbcomsa.sharepoint.com/:x:/r/sites/JCV/Shared%20Documents/Historical%20Reports/Juffali%20Trucks/Trucks%20Stock%20Sheet/Stock%20%20Sheet.xlsx?d=w08c06e92062c4b04bb5fb29f07654022&csf=1&web=1&e=3NiNJ8";
const STOCK_EMBED_URL = STOCK_OPEN_URL.replace("web=1", "action=embedview&wdAllowInteractivity=True&wdHideGridlines=False");
const STOCK_RELOAD_MS = 10 * 60 * 1000;
const STOCK_BLANK_HINT_MS = 10 * 1000;
let stockTimer = null;
let stockLastReload = null;
let stockHintTimer = null;
function stockTimeLabel() {
  if (!stockLastReload) return "—";
  return new Date(stockLastReload).toLocaleTimeString("ar-SA-u-ca-gregory-nu-latn", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Riyadh" });
}
function stockHtml() {
  return `<div id="stock-root" class="stock-root">${window.StockUI ? window.StockUI.html() : stockLiveHtml()}</div>`;
}
function stockLiveHtml() {
  return `<div class="stock-head"><div class="inline">
      <a class="btn primary sx-newwin" href="${esc(STOCK_OPEN_URL)}" target="_blank" rel="noopener noreferrer">سجّل دخول مايكروسوفت</a>
      <button class="btn" type="button" data-action="stock-reload">تحديث النافذة</button>
    </div></div>
  <div class="stock-frame-wrap"><iframe id="stock-frame" class="stock-frame" src="${esc(STOCK_EMBED_URL)}" title="شيت الستوك" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>`;
}
// بعد 10 ثوانٍ من تحميل النافذة نُظهر ملاحظة: إذا بقيت فارغة استخدم «عرض الشيت داخل الموقع» (لا يمكن قراءة محتوى iframe من موقع آخر).
function armStockBlankHint() {
  const frame = document.getElementById("stock-frame");
  if (!frame) return;
  const wrap = frame.parentElement;
  const old = wrap && wrap.querySelector(".stock-blank-hint");
  if (old) old.remove();
  if (stockHintTimer) clearTimeout(stockHintTimer);
  stockHintTimer = setTimeout(() => {
    stockHintTimer = null;
    const f = document.getElementById("stock-frame");
    if (!f || !f.parentElement || f.parentElement.querySelector(".stock-blank-hint")) return;
    const hint = document.createElement("div");
    hint.className = "stock-blank-hint";
    hint.innerHTML = `<span>إذا بقيت النافذة فارغة: اضغط «سجّل دخول مايكروسوفت» ثم «تحديث النافذة»، أو</span>
      <button class="btn primary" type="button" data-sx="view" data-view="site">اعرض الشيت داخل الموقع</button>
      <button class="btn" type="button" data-action="stock-hint-close" aria-label="إخفاء">×</button>`;
    f.parentElement.appendChild(hint);
  }, STOCK_BLANK_HINT_MS);
}
function reloadStockFrame() {
  const frame = document.getElementById("stock-frame");
  if (!frame) return;
  frame.src = STOCK_EMBED_URL + "&_r=" + Date.now();
  stockLastReload = Date.now();
  const label = document.getElementById("stock-updated");
  if (label) label.textContent = stockTimeLabel();
  armStockBlankHint();
}
function manageStockTimer() {
  // التحديث التلقائي كل 10 دقائق يعمل فقط إذا كانت نافذة SharePoint معروضة فعلاً.
  const onStock = ui.gate === "app" && ui.screen === "stock" && !!document.getElementById("stock-frame");
  if (onStock && !stockTimer) {
    stockLastReload = Date.now();
    const label = document.getElementById("stock-updated");
    if (label) label.textContent = stockTimeLabel();
    armStockBlankHint();
    stockTimer = setInterval(() => {
      if (ui.gate === "app" && ui.screen === "stock" && document.visibilityState === "visible") reloadStockFrame();
    }, STOCK_RELOAD_MS);
  } else if (!onStock && stockTimer) {
    clearInterval(stockTimer);
    stockTimer = null;
    if (stockHintTimer) { clearTimeout(stockHintTimer); stockHintTimer = null; }
  }
}
function mainHtml() {
  if (ui.screen === "home") return homeHtml();
  if (ui.screen === "deals") return dealsHtml();
  if (ui.screen === "prospects") return prospectsHtml();
  if (ui.screen === "report") return reportHtml();
  if (ui.screen === "stock") return stockHtml();
  return settingsHtml();
}

function homeHtml() {
  const day = todayISO();
  const sum = summarize(state, day);
  const actions = buildActions(state, day);
  const unpriced = state.deals.filter((deal) => !isClosed(deal, state.lists) && !isHoldStage(state.lists, deal.stageId) && balanceOf(deal) === null).length;
  const cards = [
    ["مهام اليوم", String(actions.length), ""],
    ["ديلات نشطة", String(sum.activeDeals), sum.activeTrucks + " شاحنة"],
    ["متبقي التحصيل", money(sum.confirmedBalance), unpriced ? unpriced + " ديل بلا سعر" : ""],
    ["محتملون", sum.prospectCount + "/" + PROSPECT_LIMIT, ""],
  ].map(([label, value, extra]) => `<article class="kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong>${extra ? `<em>${esc(extra)}</em>` : ""}</article>`).join("");
  const list = actions.length ? actions.map(actionCard).join("") : `<div class="empty">لا توجد مهام عاجلة اليوم.</div>`;
  return `<div class="page-head"><div><h1>اليوم</h1><p>${esc(formatDate(day))}</p></div></div><section class="kpis">${cards}</section><section>${list}</section>`;
}
function actionCard(action) {
  const buttons = [];
  if (action.extend) buttons.push(`<button class="btn" type="button" data-action="extend-hold" data-id="${esc(action.dealId)}">تمديد</button>`);
  if (action.markPaid) buttons.push(`<button class="btn primary" type="button" data-action="mark-paid" data-id="${esc(action.dealId)}">تسجيل دفعة</button>`);
  const open = action.prospectId
    ? `data-action="open-prospect" data-id="${esc(action.prospectId)}"`
    : `data-action="open-deal" data-id="${esc(action.dealId)}"`;
  return `<article class="action ${action.severity === "high" ? "high" : ""}"><button type="button" ${open} style="background:transparent;border:0;padding:0;text-align:start;flex:1"><b>${esc(action.title)}</b><small style="display:block;color:var(--muted)">${esc(action.detail || "")}</small></button><div class="action-btns">${buttons.join("")}</div></article>`;
}

function dealsHtml() {
  const stages = state.lists.stages.map((stage) => `<option value="${esc(stage.id)}"${ui.stage === stage.id ? " selected" : ""}>${esc(stage.name)}</option>`).join("");
  const people = state.lists.people.map((person) => `<option value="${esc(person.id)}"${ui.responsible === person.id ? " selected" : ""}>${esc(person.name)}</option>`).join("");
  const pri = PRIORITIES.map((item) => `<option value="${esc(item.id)}"${ui.priority === item.id ? " selected" : ""}>${esc(item.name)}</option>`).join("");
  const tracks = [["", "كل المسارات"], ["cash", "كاش"], ["finance", "التمويل"], ["rajhi", "الراجحي"], ["nama", "نما"], ["alj", "عبداللطيف جميل"], ["other", "تمويل آخر"]];
  return `
    <div class="page-head"><div><h1>الديلات</h1><p>كاش في مسار، والتمويل (الراجحي ونما وعبداللطيف) في مسار.</p></div>
      <button class="btn primary" type="button" data-action="new-deal">ديل جديد</button></div>
    <div class="toolbar">
      <input id="q" type="search" placeholder="بحث بالعميل أو الهيكل أو الستوك" value="${esc(ui.search)}">
      <select id="f-track">${tracks.map(([id, name]) => `<option value="${id}"${ui.track === id ? " selected" : ""}>${name}</option>`).join("")}</select>
      <select id="f-stage"><option value="">كل المراحل</option>${stages}</select>
      <select id="f-priority"><option value="">كل الأولويات</option>${pri}</select>
      <select id="f-person"><option value="">كل المسؤولين</option>${people}</select>
      <select id="f-sort">
        <option value="updated"${ui.sort === "updated" ? " selected" : ""}>الأحدث</option>
        <option value="priority"${ui.sort === "priority" ? " selected" : ""}>الأولوية</option>
        <option value="balance"${ui.sort === "balance" ? " selected" : ""}>المتبقي</option>
        <option value="days"${ui.sort === "days" ? " selected" : ""}>أيام المرحلة</option>
        <option value="customer"${ui.sort === "customer" ? " selected" : ""}>العميل</option>
      </select>
      <label class="checkline"><input id="f-closed" type="checkbox" ${ui.showClosed ? "checked" : ""}> المكتملة</label>
      <label class="checkline"><input id="f-review" type="checkbox" ${ui.needsReview ? "checked" : ""}> للمراجعة</label>
      <div class="seg">
        <button type="button" class="${ui.view === "board" ? "active" : ""}" data-action="set-view" data-view="board">لوحة</button>
        <button type="button" class="${ui.view === "table" ? "active" : ""}" data-action="set-view" data-view="table">جدول</button>
      </div>
      <label class="checkline"><input id="export-filtered" type="checkbox" ${ui.exportFiltered ? "checked" : ""}> تصدير المعروض فقط</label>
      <button class="btn" type="button" data-action="export-xlsx">تصدير Excel</button>
    </div>
    <div id="results">${resultsHtml()}</div>`;
}
function resultsHtml() {
  const deals = shownDeals();
  if (!deals.length) return `<div class="empty">لا توجد ديلات مطابقة.</div>`;
  if (ui.view === "table") return tableHtml(deals);
  const lanes = [];
  if (!ui.track || ui.track === "cash" || ui.track === "finance") {
    if (ui.track !== "finance") lanes.push(laneHtml("cash", "كاش", deals));
    if (ui.track !== "cash") lanes.push(laneHtml("finance", "التمويل", deals));
  } else lanes.push(laneHtml(laneOf(ui.track), trackMeta(ui.track).name, deals));
  return lanes.join("");
}
function laneHtml(lane, title, deals) {
  const mine = deals.filter((deal) => laneOf(deal.track) === lane);
  const tracks = lane === "cash" ? ["cash"] : ["rajhi", "nama", "alj", "other"];
  const stages = state.lists.stages.filter((stage) => (stage.tracks || []).some((track) => tracks.includes(track)));
  const known = new Set(stages.map((stage) => stage.id));
  const extra = mine.filter((deal) => !known.has(deal.stageId));
  const cols = stages.map((stage) => columnHtml(stage, mine.filter((deal) => deal.stageId === stage.id))).join("");
  const overflow = extra.length ? columnHtml({ id: "", name: "مرحلة خارج المسار", waitHint: "" }, extra) : "";
  return `<section class="lane"><h2>${esc(title)} <span>${mine.length}</span></h2><div class="cols">${cols}${overflow}</div></section>`;
}
function columnHtml(stage, deals) {
  const cards = deals.map(cardHtml).join("") || `<p class="muted">فارغ</p>`;
  return `<section class="col" data-stage="${esc(stage.id)}"><header><b>${esc(stage.name)}</b><small>${esc(stage.waitHint || actorLabel(stage, state.lists))}</small></header>${cards}</section>`;
}
function cardHtml(deal) {
  const stage = stageById(state.lists, deal.stageId);
  const nav = neighbors(deal, state.lists);
  const badges = [];
  if (deal.needsReview) badges.push(`<span class="pill warn">للمراجعة</span>`);
  if (deal.stageToConfirm) badges.push(`<span class="pill hot">أكّد المرحلة</span>`);
  if (ctAlertTrucks(deal, state.lists).length) badges.push(`<span class="pill warn">C.T</span>`);
  const prev = nav.prev ? `<button type="button" data-action="prev-stage" data-id="${esc(deal.id)}">السابقة</button>` : "";
  const nextLabel = nav.index === -1 ? "إلى المسار" : "التالية";
  const next = nav.next ? `<button type="button" data-action="next-stage" data-id="${esc(deal.id)}">${nextLabel}</button>` : "";
  return `<article class="card ${esc(deal.priority || "medium")}" draggable="true" data-action="open-deal" data-id="${esc(deal.id)}">
    <div class="inline"><span class="pill hot">${esc(trackMeta(deal.track).name)}</span><span class="pill">${esc(priorityName(deal.priority))}</span>${badges.join("")}</div>
    <h3>${esc(customerName(state.lists, deal.customerId))}</h3>
    <p>${esc(truckSummary(deal))}</p>
    <p>${esc(waitingLabel(deal, state.lists))}</p>
    <p class="muted">${esc(daysLabel(daysInStage(deal, todayISO())))} في المرحلة · ${esc(money(balanceOf(deal)))}</p>
    <div class="row-btns">${prev}${next}</div>
  </article>`;
}
function tableHtml(deals) {
  const rows = deals.map((deal) => `<tr class="click" data-action="open-deal" data-id="${esc(deal.id)}">
    <td>${esc(customerName(state.lists, deal.customerId))}</td>
    <td>${esc(trackMeta(deal.track).name)}</td>
    <td>${esc((stageById(state.lists, deal.stageId) || {}).name || "")}</td>
    <td>${esc(waitingLabel(deal, state.lists))}</td>
    <td>${esc(priorityName(deal.priority))}</td>
    <td>${esc(money(balanceOf(deal)))}</td>
    <td>${esc(daysLabel(daysInStage(deal, todayISO())))}</td>
    <td>${deal.needsReview ? "للمراجعة" : ""}${deal.stageToConfirm ? " · أكّد" : ""}</td>
  </tr>`).join("");
  return `<div class="table-wrap"><table><thead><tr><th>العميل</th><th>المسار</th><th>المرحلة</th><th>بانتظار</th><th>الأولوية</th><th>المتبقي</th><th>في المرحلة</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function prospectsHtml() {
  const active = activeProspects(state.prospects);
  const archived = state.prospects.filter((item) => item.status !== "active" || item.archived);
  const full = active.length >= PROSPECT_LIMIT;
  const cards = active.map(prospectCard).join("") || `<div class="empty">لا يوجد محتملون نشطون.</div>`;
  const old = archived.map(prospectCard).join("");
  return `
    <div class="page-head"><div><h1>العملاء المحتملين</h1><p>${active.length}/${PROSPECT_LIMIT} نشط</p></div>
      <button class="btn primary" type="button" data-action="new-prospect" ${full ? "disabled" : ""}>محتمل جديد</button></div>
    ${full ? `<p class="errors">القائمة ممتلئة (10/10). أرشف عميلاً أو حوّله إلى ديل.</p>` : ""}
    ${cards}
    ${old ? `<h2>المؤرشف</h2>${old}` : ""}`;
}
function prospectCard(prospect) {
  const expected = numOrNull(prospect.expectedValue);
  const weighted = expected === null ? null : expected * (Number(prospect.probability) || 0) / 100;
  return `<article class="prospect" style="padding:12px;margin-bottom:8px">
    <div class="inline"><b>${esc(customerName(state.lists, prospect.customerId))}</b><span class="pill hot">${esc(String(prospect.probability || 0))}%</span><span class="pill">${esc(prospect.status === "won" ? "كسب" : prospect.status === "lost" ? "خسارة" : "نشط")}</span></div>
    <p>${esc((prospect.trucks || []).map((truck) => [truck.qty, truck.model].filter(Boolean).join(" ")).join(" · ") || "بدون طلب محدد")}</p>
    <p>القيمة ${esc(money(expected))} · المرجحة ${esc(money(weighted))} · الإغلاق ${esc(prospect.closeMonth || "—")}</p>
    <p class="muted">متابعة ${esc(formatDate(prospect.nextFollowUp))} · ${esc(prospect.source || "")}</p>
    <div class="row-btns">
      <button class="btn" type="button" data-action="open-prospect" data-id="${esc(prospect.id)}">تعديل</button>
      <button class="btn primary" type="button" data-action="convert-prospect" data-id="${esc(prospect.id)}">تحويل إلى ديل</button>
      <button class="btn" type="button" data-action="archive-prospect" data-id="${esc(prospect.id)}">${prospect.archived ? "إلغاء الأرشفة" : "أرشفة"}</button>
    </div>
  </article>`;
}

function stageBadgeHtml(deal) {
  const c = stageCompact(state.lists, deal);
  const pct = c.total ? Math.round((c.position / c.total) * 100) : 0;
  return `<span class="stage-badge"><span class="sb-label">${esc(c.label)}</span>${c.progress ? `<span class="sb-prog">${esc(c.progress)}</span><span class="sb-bar"><i style="width:${pct}%"></i></span>` : ""}</span>`;
}

function reportHtml() {
  const model = reportModel(state, todayISO());
  const k = model.kpis;
  const lists = state.lists;
  const orderOf = (id) => ((stageById(lists, id) || {}).order) || 0;
  const invoiceOrder = orderOf("st-invoice") || 90;
  const deliverOrder = orderOf("st-deliver") || 140;
  const open = state.deals.filter((deal) => !isClosed(deal, lists));
  const invoiced = open.filter((deal) => { const o = orderOf(deal.stageId); return o >= invoiceOrder && o < deliverOrder; });
  const delivered = state.deals.filter((deal) => { const o = orderOf(deal.stageId); return o >= deliverOrder; });
  const sumPrice = (arr) => arr.reduce((sum, deal) => sum + (numOrNull(deal.price) || 0), 0);
  const pipeline = Math.round(k.weighted) + (k.confirmedBalance || 0);
  const kpis = [
    ["ديلات مؤكدة", String(k.confirmedCount), money(k.confirmedValue)],
    ["خط التوقع (مرجّح)", money(pipeline), "محتملون مرجّحون + متبقي المؤكدة"],
    ["عملاء محتملون", String(k.prospectCount), "من " + PROSPECT_LIMIT],
    ["قيد الفوترة", String(invoiced.length), money(sumPrice(invoiced))],
    ["تم التسليم", String(delivered.length), money(sumPrice(delivered))],
  ].map(([label, value, sub]) => `<article class="kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><em>${esc(sub)}</em></article>`).join("");

  const dealRows = model.allDealRows.map((row) => `<tr>
      <td>${esc(row.customer)}</td><td>${esc(row.track)}</td>
      <td>${stageBadgeHtml(row.deal)}</td>
      <td class="num">${esc(money(row.price))}</td><td class="num">${esc(money(row.paid))}</td><td class="num">${esc(money(row.balance))}</td>
      <td>${esc(formatDate(row.expectedInvoice))}</td><td class="waiting">${esc(row.waiting)}</td><td class="num">${esc(String(row.days))}</td></tr>`).join("") || `<tr><td colspan="9">لا ديلات.</td></tr>`;
  const prospectRows = model.prospects.map((row) => `<tr><td>${esc(row.customer)}</td><td class="num">${esc(String(row.probability))}%</td><td class="num">${esc(money(row.value))}</td><td class="num">${esc(money(row.weighted))}</td><td>${esc(row.closeMonth ? monthLabel(row.closeMonth) : "—")}</td><td>${esc(formatDate(row.followUp))}</td></tr>`).join("") || `<tr><td colspan="6">لا محتملون نشطون.</td></tr>`;

  const stageRows = model.stageSummary.map((row) => `<tr><td><span class="stage-badge"><span class="sb-label">${esc(row.label)}</span></span></td><td class="num">${row.count}</td><td class="num">${row.trucks}</td><td class="num">${esc(money(row.price))}</td><td class="num">${esc(money(row.balance))}</td></tr>`).join("") || `<tr><td colspan="5">لا بيانات.</td></tr>`;
  const monthRows = model.forecastMonths.map((row) => `<tr><td>${esc(row.label)}</td><td class="num">${row.count}</td><td class="num">${esc(money(row.value))}</td><td class="num">${esc(money(row.weighted))}</td></tr>`).join("") || `<tr><td colspan="4">لا محتملون.</td></tr>`;
  const probRows = model.forecastProbabilities.map((row) => `<tr><td class="num">${esc(String(row.probability))}%</td><td class="num">${row.count}</td><td class="num">${esc(money(row.value))}</td><td class="num">${esc(money(row.weighted))}</td></tr>`).join("") || `<tr><td colspan="4">لا محتملون.</td></tr>`;

  return `
    <div class="page-head no-print"><div><h1>تقرير للمدير</h1><p>توقع ومتابعة. «تصدير PDF» يفتح نافذة الطباعة؛ اختر «حفظ كـ PDF».</p></div>
      <div class="inline"><button class="btn primary" type="button" data-action="print-report">تصدير PDF</button><button class="btn" type="button" data-action="export-report">تصدير Excel</button></div></div>
    <article class="paper report" id="report-paper">
      <header class="report-head">
        <div class="wordmark"><span class="en">JuffaliTrucks</span></div>
        <div class="report-meta">
          <h1>تقرير المدير — متابعة الديلات والتوقع</h1>
          <p>البائع: <strong>WR - MA</strong> · جدة · التاريخ: ${esc(formatDate(model.day))}</p>
        </div>
      </header>
      <div class="report-accent"></div>
      <section class="kpis report-kpis">${kpis}</section>

      <h2>الديلات حسب المرحلة</h2>
      <div class="table-wrap"><table class="rt"><thead><tr><th>المرحلة</th><th>عدد الديلات</th><th>الشاحنات</th><th>القيمة (ر.س)</th><th>المتبقي (ر.س)</th></tr></thead><tbody>${stageRows}</tbody></table></div>

      <h2>تفاصيل الديلات</h2>
      <div class="table-wrap"><table class="rt"><thead><tr><th>العميل</th><th>المسار</th><th>المرحلة</th><th>السعر</th><th>المدفوع</th><th>المتبقي</th><th>توقع الفاتورة</th><th>بانتظار</th><th>أيام</th></tr></thead><tbody>${dealRows}</tbody></table></div>

      <h2>العملاء المحتملون</h2>
      <div class="table-wrap"><table class="rt"><thead><tr><th>العميل</th><th>الاحتمال</th><th>القيمة</th><th>المرجحة</th><th>الإغلاق</th><th>المتابعة</th></tr></thead><tbody>${prospectRows}</tbody></table></div>

      <div class="report-two">
        <div>
          <h2>التوقع حسب الشهر</h2>
          <div class="table-wrap"><table class="rt"><thead><tr><th>الشهر</th><th>العدد</th><th>القيمة</th><th>المرجحة</th></tr></thead><tbody>${monthRows}</tbody></table></div>
        </div>
        <div>
          <h2>التوقع حسب الاحتمال</h2>
          <div class="table-wrap"><table class="rt"><thead><tr><th>الاحتمال</th><th>العدد</th><th>القيمة</th><th>المرجحة</th></tr></thead><tbody>${probRows}</tbody></table></div>
        </div>
      </div>
      <footer class="report-foot"><span>سري — للاستخدام الداخلي</span><span>JuffaliTrucks · WR - MA</span></footer>
    </article>`;
}

function settingsHtml() {
  const tabs = [["customers", "العملاء"], ["people", "الأشخاص"], ["financeContacts", "جهات التمويل"], ["financeCompanies", "شركات التمويل"], ["stages", "المراحل"], ["extra", "قوائم إضافية"], ["alerts", "التنبيهات"], ["data", "البيانات"]];
  const nav = `<div class="tabs">${tabs.map(([id, label]) => `<button type="button" class="navbtn${ui.settingsTab === id ? " active" : ""}" data-action="settings-tab" data-tab="${id}">${label}</button>`).join("")}</div>`;
  return `<div class="page-head"><div><h1>الإعدادات والقوائم</h1><p>القوائم تُخزَّن بالمعرّف، فتعديل الاسم ينعكس على الديلات.</p></div></div>${nav}${settingsBody()}`;
}
function settingsBody() {
  const tab = ui.settingsTab;
  if (tab === "stages") return stagesEditor();
  if (tab === "extra") return extraEditor();
  if (tab === "alerts") return alertsEditor();
  if (tab === "data") return dataEditor();
  const forms = {
    customers: [["name", "اسم الشركة"], ["phone", "جوال"], ["note", "ملاحظة"]],
    people: [["name", "الاسم"], ["role", "الدور"], ["email", "البريد"]],
    financeContacts: [["name", "الاسم"], ["email", "البريد"], ["note", "ملاحظة"]],
    financeCompanies: [["name", "الاسم"], ["note", "ملاحظة"]],
  };
  return listEditor(tab, forms[tab]);
}
function listEditor(list, fields) {
  const add = `<form class="add-row" data-add-list="${list}">${fields.map(([key, ph]) => `<input name="${key}" placeholder="${esc(ph)}" ${key === "name" ? "required" : ""}>`).join("")}<button class="btn primary">إضافة</button></form>`;
  const rows = state.lists[list].map((item) => {
    const used = countUses(state, list, item.id);
    const inputs = fields.map(([key, ph]) => `<input data-rename="${key}" data-list="${list}" data-id="${esc(item.id)}" value="${esc(item[key] || "")}" placeholder="${esc(ph)}">`).join("");
    return `<div class="list-card"><div class="add-row">${inputs}<button class="btn danger" type="button" data-action="delete-item" data-list="${list}" data-id="${esc(item.id)}">حذف</button></div><small class="muted">${used ? "مستخدم في " + used : "غير مستخدم"}${item.email ? " · " + esc(item.email) : ""}</small></div>`;
  }).join("");
  return add + rows;
}
function stagesEditor() {
  const cards = state.lists.stages.map((stage, index) => {
    const tracks = TRACKS.map((track) => `<label class="checkline"><input type="checkbox" data-stage-track="${esc(track.id)}" data-id="${esc(stage.id)}" ${(stage.tracks || []).includes(track.id) ? "checked" : ""}>${esc(track.name)}</label>`).join("");
    const flags = [["hold", "حجز مؤقت"], ["credit", "ائتمان"], ["closed", "مكتمل"], ["uncertain", "ترتيب قابل للتعديل"]].map(([key, label]) => `<label class="checkline"><input type="checkbox" data-flag="${key}" data-id="${esc(stage.id)}" ${stageFlags(stage)[key] ? "checked" : ""}>${label}</label>`).join("");
    return `<article class="stage-card">
      <div class="add-row">
        <input data-rename="name" data-list="stages" data-id="${esc(stage.id)}" value="${esc(stage.name)}">
        <input data-rename="shortName" data-list="stages" data-id="${esc(stage.id)}" value="${esc(stage.shortName || "")}" placeholder="اسم مختصر للتقرير" title="الاسم المختصر في تقرير المدير وExcel" style="max-width:150px">
        <button type="button" data-action="stage-move" data-dir="-1" data-id="${esc(stage.id)}" ${index === 0 ? "disabled" : ""}>↑</button>
        <button type="button" data-action="stage-move" data-dir="1" data-id="${esc(stage.id)}" ${index === state.lists.stages.length - 1 ? "disabled" : ""}>↓</button>
        <button class="btn danger" type="button" data-action="delete-item" data-list="stages" data-id="${esc(stage.id)}">حذف</button>
      </div>
      <div class="inline">${tracks}</div>
      <div class="add-row">
        <select data-stage-actor data-id="${esc(stage.id)}">${ACTORS.map((actor) => `<option value="${actor.id}"${stage.actor === actor.id ? " selected" : ""}>${esc(actor.name)}</option>`).join("")}</select>
        <select data-stage-person data-id="${esc(stage.id)}">${personOptions(stage.personId)}</select>
      </div>
      <div class="inline">${flags}</div>
      <input data-rename="hint" data-list="stages" data-id="${esc(stage.id)}" value="${esc(stage.hint || "")}" placeholder="ملاحظة الخطوة">
      <input data-rename="waitHint" data-list="stages" data-id="${esc(stage.id)}" value="${esc(stage.waitHint || "")}" placeholder="بانتظار من؟ مثال: حاتم – الائتمان">
      <small class="muted">${countUses(state, "stages", stage.id) ? "مستخدمة في ديلات" : "غير مستخدمة"} · ${esc(stage.code || "")}</small>
    </article>`;
  }).join("");
  return `<p class="muted">الترتيب الافتراضي من بريد الشركة (ديسمبر 2026): حجز، دفعة، BP/DPR، تفويض، ائتمان، فاتورة، موافقة تامير، GDN، تسليم، لوحات. في التمويل يُضاف أمر الشراء وحد أنمار وأمر تسليم الممول. يمكن إعادة الترتيب. خانة «اسم مختصر للتقرير» تظهر في تقرير المدير وملفات Excel مع مؤشر التقدم مثل 4/8.</p>
    <form class="add-row" data-add-list="stages"><input name="name" placeholder="مرحلة جديدة" required><button class="btn primary">إضافة مرحلة</button></form>${cards}`;
}
function extraEditor() {
  return `<h2>أنواع الدفع</h2>${listEditor("paymentTypes", [["name", "النوع"]])}<h2>المواقع</h2>${listEditor("locations", [["name", "الموقع"]])}<h2>حالات C.T</h2>${state.lists.ctStatuses.map((item) => `<div class="list-card"><div class="add-row"><input data-rename="name" data-list="ctStatuses" data-id="${esc(item.id)}" value="${esc(item.name)}"><label class="checkline"><input type="checkbox" data-rename="alert" data-list="ctStatuses" data-id="${esc(item.id)}" ${item.alert ? "checked" : ""}> تنبيه</label><button class="btn danger" type="button" data-action="delete-item" data-list="ctStatuses" data-id="${esc(item.id)}">حذف</button></div></div>`).join("")}
    <form class="add-row" data-add-list="ctStatuses"><input name="name" placeholder="حالة جديدة" required><button class="btn primary">إضافة</button></form>`;
}
function alertsEditor() {
  const s = state.settings;
  return `<div class="grid">
    <label class="field"><span>أيام التنبيه قبل انتهاء الحجز</span><input id="set-hold" type="number" min="1" max="60" value="${esc(s.holdWarningDays)}"></label>
    <label class="field"><span>أيام التنبيه قبل استحقاق الدفعة</span><input id="set-balance" type="number" min="0" max="60" value="${esc(s.balanceWarningDays)}"></label>
    <label class="field"><span>حد الأيام في المرحلة الواحدة</span><input id="set-stall" type="number" min="1" max="90" value="${esc(s.stageStallDays)}"></label>
  </div>
  <p><button class="btn" type="button" data-action="save-thresholds">حفظ الحدود</button></p>
  <p><button class="btn" type="button" data-action="enable-notify">تفعيل إشعارات المتصفح</button></p>
  <p class="muted">الإشعارات اختيارية وتصل مرة في اليوم لكل مهمة.</p>`;
}
function dataEditor() {
  return `<div class="inline">
      <button class="btn" type="button" data-action="export-json">تصدير JSON</button>
      <button class="btn" type="button" data-action="import-json">استيراد JSON</button>
      <button class="btn" type="button" data-action="export-csv">تصدير CSV</button>
      <button class="btn" type="button" data-action="export-xlsx">تصدير Excel</button>
      <label class="checkline"><input id="export-filtered-2" type="checkbox" ${ui.exportFiltered ? "checked" : ""}> تصدير المعروض فقط</label>
    </div>
    <p><button class="btn" type="button" data-action="restore-defaults">استعادة العناصر الافتراضية المحذوفة</button></p>
    <p><button class="btn danger" type="button" data-action="reset-seed">إعادة ضبط الديلات إلى بيانات البداية</button></p>
    <p class="muted">يعيد ديلات الستوك وبريد الشركة، ويعيد القوائم الافتراضية المحذوفة. الأسماء التي عدّلتها تبقى.</p>
    <h2>تسجيل الدخول</h2>
    <p class="muted">${sessionToken() ? "أنت مسجّل الدخول على هذا الجهاز." : "لست مسجّل الدخول على هذا الجهاز."}</p>
    <form id="change-pass-form" class="login-inline">
      <label class="field"><span>كلمة السر الحالية</span><input id="cp-current" type="password" autocomplete="current-password" required></label>
      <label class="field"><span>كلمة السر الجديدة</span><input id="cp-new" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
      <label class="field"><span>تأكيد كلمة السر الجديدة</span><input id="cp-new2" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
      <p><button class="btn primary" type="submit">تغيير كلمة السر</button></p>
    </form>
    <p>${sessionToken() ? `<button class="btn" type="button" data-action="logout">تسجيل خروج</button>` : `<button class="btn primary" type="button" data-action="goto-login">تسجيل الدخول</button>`}</p>
    <input id="import-file" type="file" accept="application/json" hidden>`;
}

function personOptions(selected) {
  return `<option value="">—</option>` + state.lists.people.map((person) => `<option value="${esc(person.id)}"${person.id === selected ? " selected" : ""}>${esc(person.role ? person.name + " — " + person.role : person.name)}</option>`).join("");
}
function selectList(list, selected, placeholder) {
  return `<option value="">${esc(placeholder || "—")}</option>` + state.lists[list].map((item) => `<option value="${esc(item.id)}"${item.id === selected ? " selected" : ""}>${esc(item.name)}</option>`).join("");
}

function renderDrawer() {
  const root = document.getElementById("drawer");
  if (!root) return;
  if (!ui.panel) { root.hidden = true; root.innerHTML = ""; return; }
  root.hidden = false;
  root.innerHTML = `<button class="backdrop" type="button" data-action="close-drawer" aria-label="إغلاق"></button><div class="panel" role="dialog">${ui.panel.type === "prospect" ? prospectFormHtml() : (ui.panel.type === "deal-edit" ? dealFormHtml() : dealViewHtml())}</div>`;
}
function dealViewHtml() {
  const deal = state.deals.find((item) => item.id === ui.panel.id);
  if (!deal) return `<p>الديل غير موجود.</p>`;
  const nav = neighbors(deal, state.lists);
  const progress = docProgress(deal);
  const vins = (deal.trucks || []).map((truck) => truck.vin).filter(Boolean);
  const trucks = (deal.trucks || []).map((truck) => `<li><b>${esc(truck.vin || "بدون هيكل")}</b> · ${esc(truck.model || "")} ${esc(truck.year || "")} · ${esc(listName(state.lists.locations, truck.locationId, ""))} · ${esc(listName(state.lists.ctStatuses, truck.ctStatusId, ""))}
    ${truck.vin ? `<button type="button" data-action="copy" data-text="${esc(truck.vin)}">نسخ</button>` : ""}</li>`).join("");
  const docs = groupedDocs(deal);
  const activity = (deal.activity || []).slice().reverse().map((item) => `<li><b>${esc(formatWhen(item.at))}</b><br>${esc(item.text)}</li>`).join("") || "<li>لا سجل بعد.</li>";
  const history = (deal.stageHistory || []).map((item) => `<li>${esc(formatWhen(item.at))} — ${esc((stageById(state.lists, item.stageId) || {}).name || "مرحلة")}</li>`).join("");
  return `
    <div class="inline"><button class="btn" type="button" data-action="close-drawer">إغلاق</button><span class="pill hot">${esc(trackMeta(deal.track).name)}</span>${deal.needsReview ? `<span class="pill warn">للمراجعة</span>` : ""}${deal.stageToConfirm ? `<span class="pill hot">أكّد المرحلة</span>` : ""}</div>
    <h2>${esc(customerName(state.lists, deal.customerId))}</h2>
    <p>${esc((stageById(state.lists, deal.stageId) || {}).name || "")} · ${esc(waitingLabel(deal, state.lists))} · ${esc(daysLabel(daysInStage(deal, todayISO())))}</p>
    <div class="row-btns">
      ${nav.prev ? `<button class="btn" type="button" data-action="prev-stage" data-id="${esc(deal.id)}">المرحلة السابقة</button>` : ""}
      ${nav.next ? `<button class="btn primary" type="button" data-action="next-stage" data-id="${esc(deal.id)}">${nav.index === -1 ? "إلى المسار" : "الخطوة التالية"}</button>` : ""}
      <button class="btn" type="button" data-action="edit-deal" data-id="${esc(deal.id)}">تعديل</button>
      ${deal.needsReview ? `<button class="btn" type="button" data-action="clear-review" data-id="${esc(deal.id)}">تمت المراجعة</button>` : ""}
      ${deal.stageToConfirm ? `<button class="btn" type="button" data-action="confirm-stage" data-id="${esc(deal.id)}">تأكيد المرحلة</button>` : ""}
      ${isHoldStage(state.lists, deal.stageId) ? `<button class="btn" type="button" data-action="extend-hold" data-id="${esc(deal.id)}">تمديد 3 أيام</button><button class="btn" type="button" data-action="mark-paid" data-id="${esc(deal.id)}">تسجيل دفعة</button>` : ""}
    </div>
    <h3>خط المراحل</h3>
    ${timelineHtml(deal)}
    <h3>بانتظار من؟</h3>
    <div class="add-row">
      <select id="wait-party">${WAITING_PARTIES.map((party) => `<option value="${esc(party.id)}"${deal.waitingParty === party.id ? " selected" : ""}>${esc(party.name)}</option>`).join("")}</select>
      <select id="wait-person">${personOptions(deal.waitingPersonId)}</select>
      <input id="wait-note" value="${esc(deal.waitingNote || "")}" placeholder="مثال: سند لأمر">
      <button class="btn" type="button" data-action="save-wait" data-id="${esc(deal.id)}">حفظ</button>
    </div>
    <h3>الشاحنات ${vins.length ? `<button class="btn" type="button" data-action="copy" data-text="${esc(vins.join("\n"))}">نسخ الهياكل</button>` : ""}</h3>
    <ul>${trucks}</ul>
    <p>السعر ${esc(money(numOrNull(deal.price)))} · المدفوع ${esc(money(numOrNull(deal.amountPaid)))} · المتبقي ${esc(money(balanceOf(deal)))}</p>
    <p class="muted">${deal.transport === "public" ? "نقل عام — 1,300 ر.س" : deal.transport === "private" ? "نقل خاص — 700 ر.س" : "نوع النقل غير محدد"} · ${esc(deal.contact || "")}</p>
    <h3>المستندات ${progress.done}/${progress.total}</h3>
    <div class="progress" data-progress><span style="width:${progress.total ? Math.round(100 * progress.done / progress.total) : 0}%"></span></div>
    ${docs}
    <div class="add-row"><input id="custom-doc" placeholder="مستند إضافي"><button class="btn" type="button" data-action="add-custom-doc" data-id="${esc(deal.id)}">إضافة</button></div>
    <h3>سجل الحركة</h3>
    <div class="add-row"><input id="activity-text" placeholder="ملاحظة أو اتصال"><button class="btn" type="button" data-action="add-activity" data-id="${esc(deal.id)}">إضافة</button></div>
    <ul>${activity}</ul>
    <h3>تنقل المراحل</h3><ul>${history}</ul>
    <p class="muted">${esc(deal.notes || "")}</p>
    <button class="btn danger" type="button" data-action="delete-deal" data-id="${esc(deal.id)}">حذف الديل</button>`;
}
function timelineHtml(deal) {
  const pack = neighbors(deal, state.lists);
  return `<ol class="timeline">${pack.stages.map((stage) => `<li class="${stage.id === deal.stageId ? "on" : ""}"><b>${esc(stage.name)}</b><small>${esc(actorLabel(stage, state.lists))}${stageFlags(stage).uncertain ? " · ترتيب قابل للتعديل" : ""}</small></li>`).join("")}</ol>`;
}
function groupedDocs(deal) {
  const docs = applicableDocs(deal);
  return DOC_GROUPS.map((group) => {
    const items = docs.filter((doc) => doc.group === group.id).map((doc) => `<label class="checkline"><input type="checkbox" data-toggle-check="${esc(doc.key)}" data-id="${esc(deal.id)}" ${deal.checks && deal.checks[doc.key] ? "checked" : ""}> ${esc(docLabel(doc, deal))}</label>`).join("");
    const custom = group.id === "process" ? (deal.customChecks || []).map((item) => `<label class="checkline"><input type="checkbox" data-toggle-custom="${esc(item.id)}" data-id="${esc(deal.id)}" ${item.checked ? "checked" : ""}> ${esc(item.label)}</label>`).join("") : "";
    return `<h4>${group.name}</h4>${items}${custom}`;
  }).join("");
}
function dealFormHtml() {
  const deal = draft;
  const stages = trackStages(state.lists, deal.track);
  const stageOptions = stages.map((stage) => `<option value="${esc(stage.id)}"${deal.stageId === stage.id ? " selected" : ""}>${esc(stage.name)}</option>`).join("");
  const orphan = stages.some((stage) => stage.id === deal.stageId) ? "" : `<option value="${esc(deal.stageId)}" selected>مرحلة خارج المسار</option>`;
  const trucks = (deal.trucks || []).map((truck, index) => `<div class="truck"><div class="inline"><b>شاحنة ${index + 1}</b><button class="btn danger" type="button" data-action="remove-truck" data-truck="${esc(truck.id)}">حذف</button></div>
    <div class="grid">
      <label class="field"><span>رقم الهيكل</span><input data-field="vin" data-truck="${esc(truck.id)}" value="${esc(truck.vin)}" autocapitalize="characters"></label>
      <label class="field"><span>رقم الستوك</span><input data-field="stockNo" data-truck="${esc(truck.id)}" value="${esc(truck.stockNo)}"></label>
      <label class="field"><span>الموديل</span><input data-field="model" data-truck="${esc(truck.id)}" value="${esc(truck.model)}"></label>
      <label class="field"><span>السنة</span><input data-field="year" data-truck="${esc(truck.id)}" value="${esc(truck.year)}"></label>
      <label class="field"><span>الموقع</span><select data-field="locationId" data-truck="${esc(truck.id)}">${selectList("locations", truck.locationId, "الموقع")}</select></label>
      <label class="field"><span>C.T</span><select data-field="ctStatusId" data-truck="${esc(truck.id)}">${selectList("ctStatuses", truck.ctStatusId, "الحالة")}</select></label>
      <label class="field span-2"><span>تفاصيل</span><input data-field="details" data-truck="${esc(truck.id)}" value="${esc(truck.details)}"></label>
    </div>
    <p class="muted">${esc(vinWarn(truck.vin, deal.id))}</p></div>`).join("");
  const errors = ui.formErrors.length ? `<div class="errors">${ui.formErrors.map(esc).join("<br>")}</div>` : "";
  const adding = ui.adding ? `<div class="add-row"><input id="new-name" placeholder="اسم جديد"><button class="btn primary" type="button" data-action="confirm-add">إضافة للقائمة</button></div>` : "";
  return `<form id="deal-form">${errors}<h2>${deal.seeded ? "تعديل ديل" : "ديل"}</h2>
    <div class="grid">
      <label class="field"><span>العميل</span><select data-field="customerId">${selectList("customers", deal.customerId, "اختر الشركة")}</select></label>
      <div class="field"><span>&nbsp;</span><button class="btn" type="button" data-action="start-add" data-list="customers" data-bind="customerId">شركة جديدة</button></div>
      <label class="field span-2"><span>جوال / جهة اتصال</span><input data-field="contact" value="${esc(deal.contact)}"></label>
      <div class="span-2"><span class="label">المسار</span><div class="inline">${TRACKS.map((track) => `<label class="pill ${deal.track === track.id ? "hot" : ""}"><input type="radio" name="track" data-field="track" value="${track.id}" ${deal.track === track.id ? "checked" : ""}>${esc(track.name)}</label>`).join("")}</div></div>
      <label class="field"><span>نوع الدفع</span><select data-field="paymentTypeId">${selectList("paymentTypes", deal.paymentTypeId, "نوع الدفع")}</select></label>
      <label class="field"><span>المرحلة</span><select data-field="stageId">${orphan}${stageOptions}</select></label>
      ${isFinanceTrack(deal.track) ? `<label class="field"><span>شركة التمويل</span><select data-field="financeCompanyId">${selectList("financeCompanies", deal.financeCompanyId, "الشركة")}</select></label><label class="field"><span>جهة التمويل</span><select data-field="financeContactId">${selectList("financeContacts", deal.financeContactId, "جهة الاتصال")}</select></label>` : ""}
      <div class="span-2"><span class="label">النقل</span><div class="inline">
        <label class="pill"><input type="radio" name="transport" data-field="transport" value="" ${!deal.transport ? "checked" : ""}>غير محدد</label>
        <label class="pill ${deal.transport === "public" ? "hot" : ""}"><input type="radio" name="transport" data-field="transport" value="public" ${deal.transport === "public" ? "checked" : ""}>عام 1,300</label>
        <label class="pill ${deal.transport === "private" ? "hot" : ""}"><input type="radio" name="transport" data-field="transport" value="private" ${deal.transport === "private" ? "checked" : ""}>خاص 700</label>
      </div></div>
      <label class="field"><span>السعر</span><input data-field="price" inputmode="decimal" value="${esc(deal.price)}"></label>
      <label class="field"><span>المدفوع</span><input data-field="amountPaid" inputmode="decimal" value="${esc(deal.amountPaid)}"></label>
      <p class="span-2">المتبقي <b id="live-balance">${esc(money(balanceOf(deal)))}</b></p>
      <label class="field"><span>تاريخ الدفعة</span><input data-field="paymentDate" type="date" value="${esc(deal.paymentDate)}"></label>
      <label class="field"><span>استحقاق المتبقي</span><input data-field="balanceDueDate" type="date" value="${esc(deal.balanceDueDate)}"></label>
      <label class="field"><span>توقع الفاتورة</span><input data-field="expectedInvoiceDate" type="date" value="${esc(deal.expectedInvoiceDate)}"></label>
      <label class="field"><span>تذكير</span><input data-field="reminderDate" type="date" value="${esc(deal.reminderDate)}"></label>
      <label class="field"><span>بداية الحجز</span><input data-field="holdStart" type="date" value="${esc(deal.holdStart)}"></label>
      <label class="field"><span>نهاية الحجز</span><input data-field="holdExpiry" type="date" value="${esc(deal.holdExpiry)}"></label>
      <label class="field span-2"><span>ملاحظة التمديد</span><input data-field="holdExtension" value="${esc(deal.holdExtension)}"></label>
      <div class="span-2"><span class="label">الأولوية</span><div class="inline">${PRIORITIES.map((item) => `<label class="pill ${deal.priority === item.id ? "hot" : ""}"><input type="radio" name="priority" data-field="priority" value="${item.id}" ${deal.priority === item.id ? "checked" : ""}>${esc(item.name)}</label>`).join("")}</div></div>
      <label class="field"><span>المسؤول</span><select data-field="responsibleId">${personOptions(deal.responsibleId)}</select></label>
      <div class="field"><span>&nbsp;</span><button class="btn" type="button" data-action="start-add" data-list="people" data-bind="responsibleId">شخص جديد</button></div>
      <label class="field"><span>بانتظار</span><select data-field="waitingParty">${WAITING_PARTIES.map((party) => `<option value="${esc(party.id)}"${deal.waitingParty === party.id ? " selected" : ""}>${esc(party.name)}</option>`).join("")}</select></label>
      <label class="field"><span>الشخص</span><select data-field="waitingPersonId">${personOptions(deal.waitingPersonId)}</select></label>
      <label class="field span-2"><span>تفصيل الانتظار</span><input data-field="waitingNote" value="${esc(deal.waitingNote)}" placeholder="سند لأمر، أمر التسليم..."></label>
      <label class="field span-2"><span>ملاحظات</span><textarea data-field="notes" rows="3">${esc(deal.notes)}</textarea></label>
    </div>
    ${adding}
    <h3>الشاحنات</h3>${trucks}<button class="btn" type="button" data-action="add-truck">شاحنة أخرى</button>
    <div class="sticky-actions"><button class="btn primary" type="submit">حفظ</button><button class="btn" type="button" data-action="close-drawer">إلغاء</button></div>
  </form>`;
}
function prospectFormHtml() {
  const item = draft;
  const trucks = (item.trucks || []).map((truck) => `<div class="grid truck">
    <label class="field"><span>النوع / الموديل</span><input data-field="model" data-truck="${esc(truck.id)}" value="${esc(truck.model)}"></label>
    <label class="field"><span>الكمية</span><input data-field="qty" data-truck="${esc(truck.id)}" value="${esc(truck.qty)}"></label>
    <label class="field"><span>السنة</span><input data-field="year" data-truck="${esc(truck.id)}" value="${esc(truck.year)}"></label>
  </div>`).join("");
  const errors = ui.formErrors.length ? `<div class="errors">${ui.formErrors.map(esc).join("<br>")}</div>` : "";
  return `<form id="prospect-form">${errors}<h2>عميل محتمل</h2>
    <div class="grid">
      <label class="field"><span>الشركة</span><select data-field="customerId">${selectList("customers", item.customerId, "اختر الشركة")}</select></label>
      <div class="field"><span>&nbsp;</span><button class="btn" type="button" data-action="start-add" data-list="customers" data-bind="customerId">شركة جديدة</button></div>
      <label class="field span-2"><span>جهة الاتصال</span><input data-field="contact" value="${esc(item.contact)}"></label>
      <label class="field"><span>القيمة المتوقعة</span><input data-field="expectedValue" inputmode="decimal" value="${esc(item.expectedValue)}"></label>
      <label class="field"><span>شهر الإغلاق</span><input data-field="closeMonth" type="month" value="${esc(item.closeMonth)}"></label>
      <div class="span-2"><span class="label">الاحتمال</span><div class="inline">${PROBABILITIES.map((value) => `<label class="pill ${Number(item.probability) === value ? "hot" : ""}"><input type="radio" name="probability" data-field="probability" value="${value}" ${Number(item.probability) === value ? "checked" : ""}>${value}%</label>`).join("")}</div></div>
      <label class="field"><span>المصدر</span><input data-field="source" value="${esc(item.source)}" placeholder="زيارة، إحالة، اتصال"></label>
      <label class="field"><span>آخر تواصل</span><input data-field="lastContact" type="date" value="${esc(item.lastContact)}"></label>
      <label class="field"><span>المتابعة القادمة</span><input data-field="nextFollowUp" type="date" value="${esc(item.nextFollowUp)}"></label>
      <label class="field"><span>الحالة</span><select data-field="status"><option value="active"${item.status === "active" ? " selected" : ""}>نشط</option><option value="won"${item.status === "won" ? " selected" : ""}>كسب</option><option value="lost"${item.status === "lost" ? " selected" : ""}>خسارة</option></select></label>
      <label class="field span-2"><span>ملاحظات</span><textarea data-field="notes" rows="3">${esc(item.notes)}</textarea></label>
    </div>
    ${ui.adding ? `<div class="add-row"><input id="new-name" placeholder="اسم الشركة"><button class="btn primary" type="button" data-action="confirm-add">إضافة</button></div>` : ""}
    <h3>الشاحنات المطلوبة</h3>${trucks}<button class="btn" type="button" data-action="add-request">طلب آخر</button>
    <div class="sticky-actions"><button class="btn primary" type="submit">حفظ</button><button class="btn" type="button" data-action="close-drawer">إلغاء</button></div>
  </form>`;
}
function vinWarn(vin, exceptId) {
  const value = String(vin || "").trim().toUpperCase();
  if (!value) return "";
  if (value.length !== 17) return "غالباً رقم الهيكل 17 خانة";
  const other = state.deals.find((deal) => deal.id !== exceptId && (deal.trucks || []).some((truck) => String(truck.vin || "").toUpperCase() === value));
  return other ? "هذا الهيكل موجود في ديل " + customerName(state.lists, other.customerId) : "";
}
function syncDraft() {
  if (!draft || !ui.panel) return;
  const root = document.getElementById("drawer");
  if (!root) return;
  root.querySelectorAll("[data-field]").forEach((el) => {
    if (el.tagName === "BUTTON") return;
    if (el.type === "radio" && !el.checked) return;
    const value = el.type === "checkbox" ? el.checked : el.value;
    if (el.dataset.truck) {
      const truck = (draft.trucks || []).find((item) => item.id === el.dataset.truck);
      if (truck) truck[el.dataset.field] = value;
    } else draft[el.dataset.field] = value;
  });
}

function renderModal() {
  const el = document.getElementById("modal");
  if (!el) return;
  if (ui.conflictOpen && ui.conflict) {
    const remote = ui.conflict.state || {};
    const remoteDeals = Array.isArray(remote.deals) ? remote.deals.length : 0;
    el.hidden = false;
    el.innerHTML = `<div class="modal-card"><h3>تعارض في المزامنة</h3><p>نسخة أخرى حُفظت ${esc(formatWhen(ui.conflict.updatedAt))} وفيها ${remoteDeals} ديل. نسخة هذا الجهاز فيها ${state.deals.length} ديل ولن تُستبدل وحدها.</p><div class="inline"><button class="btn primary" type="button" data-action="keep-mine">الإبقاء على هذا الجهاز</button><button class="btn" type="button" data-action="take-server">أخذ نسخة السيرفر</button><button class="btn" type="button" data-action="conflict-later">لاحقاً</button></div></div>`;
    return;
  }
  if (ui.confirm) {
    el.hidden = false;
    el.innerHTML = `<div class="modal-card"><h3>${esc(ui.confirm.title)}</h3><p>${esc(ui.confirm.body)}</p><div class="inline"><button class="btn primary" type="button" data-action="confirm-yes">تأكيد</button><button class="btn" type="button" data-action="confirm-no">إلغاء</button></div></div>`;
    return;
  }
  el.hidden = true;
  el.innerHTML = "";
}
function askConfirm(title, body) {
  return new Promise((resolve) => {
    ui.confirm = { title: title, body: body, resolve: resolve };
    renderModal();
  });
}
function alertsHtml() {
  const actions = buildActions(state, todayISO());
  const items = actions.map((action) => `<button class="action ${action.severity === "high" ? "high" : ""}" type="button" data-action="${action.prospectId ? "open-prospect" : "open-deal"}" data-id="${esc(action.prospectId || action.dealId)}"><b>${esc(action.title)}</b><small>${esc(action.detail || "")}</small></button>`).join("") || `<p class="muted">لا تنبيهات.</p>`;
  return `<div class="inline"><b>التنبيهات</b><button type="button" data-action="toggle-alerts">إغلاق</button></div>${items}`;
}

function bindDrag() {
  document.querySelectorAll(".card[data-id]").forEach((card) => {
    card.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("text/plain", card.dataset.id);
      event.dataTransfer.effectAllowed = "move";
    });
  });
  document.querySelectorAll(".col").forEach((col) => {
    col.addEventListener("dragover", (event) => { event.preventDefault(); col.classList.add("drop"); });
    col.addEventListener("dragleave", () => col.classList.remove("drop"));
    col.addEventListener("drop", (event) => {
      event.preventDefault();
      col.classList.remove("drop");
      const deal = state.deals.find((item) => item.id === event.dataTransfer.getData("text/plain"));
      if (deal && col.dataset.stage) jumpStage(deal, col.dataset.stage);
    });
  });
}

function jumpStage(deal, stageId) {
  const stage = stageById(state.lists, stageId);
  if (!stage) return;
  if (!(stage.tracks || []).includes(deal.track)) { toast("هذه المرحلة ليست ضمن مسار الديل"); return; }
  if (deal.stageId === stageId) return;
  moveDealStage(deal, stageId);
  deal.activity.push({ id: uid("log"), at: deal.stageEnteredAt, text: "انتقال إلى " + stage.name });
  if (stageFlags(stage).closed && !ui.showClosed) toast("أُغلق الديل. فعّل «إظهار المكتملة» لعرضه.");
  persist();
}
function extendHold(id) {
  const deal = state.deals.find((item) => item.id === id);
  if (!deal) return;
  const base = deal.holdExpiry && deal.holdExpiry > todayISO() ? deal.holdExpiry : todayISO();
  deal.holdExpiry = addDays(base, 3);
  deal.holdExtension = "تمديد 3 أيام. قد يلزم موافقة محمود عبيدات.";
  deal.activity.push({ id: uid("log"), at: new Date().toISOString(), text: "تمديد الحجز حتى " + deal.holdExpiry + ". قد يلزم موافقة محمود عبيدات." });
  persist();
  toast("تم تمديد الحجز 3 أيام");
}
function markPaid(id) {
  const deal = state.deals.find((item) => item.id === id);
  if (!deal) return;
  const target = deal.track === "cash" ? "st-paid" : "st-fin-po";
  if (!deal.paymentTypeId) deal.paymentTypeId = deal.track === "cash" ? "pt-down" : (deal.track === "nama" ? "pt-nama" : "pt-rajhi");
  deal.needsReview = true;
  deal.activity.push({ id: uid("log"), at: new Date().toISOString(), text: "عُلّمت دفعة من شاشة اليوم. عبّئ المبلغ إن لزم." });
  if (stageById(state.lists, target) && deal.stageId !== target) moveDealStage(deal, target);
  persist();
  toast("سُجّلت الدفعة. راجع المبلغ.");
}
function saveDeal() {
  syncDraft();
  ui.formErrors = [];
  if (!draft.customerId) ui.formErrors.push("اختر العميل أو أضف شركة.");
  draft.trucks = (draft.trucks || []).filter((truck) => String(truck.vin || "").trim() || String(truck.model || "").trim());
  draft.trucks.forEach((truck) => { truck.vin = String(truck.vin || "").trim().toUpperCase(); });
  if (!draft.trucks.length) ui.formErrors.push("أضف شاحنة واحدة على الأقل برقم هيكل أو موديل.");
  if (ui.formErrors.length) { renderDrawer(); return; }
  ["price", "amountPaid"].forEach((key) => {
    if (draft[key] === "" || draft[key] === null || draft[key] === undefined) draft[key] = "";
    else draft[key] = Number(draft[key]);
  });
  const now = new Date().toISOString();
  const existing = state.deals.find((item) => item.id === draft.id);
  if (!existing) {
    draft.stageHistory = [{ stageId: draft.stageId, at: now }];
    draft.stageEnteredAt = now;
    draft.createdAt = now;
    draft.updatedAt = now;
    if (!Array.isArray(draft.activity)) draft.activity = [];
    state.deals.unshift(draft);
  } else {
    const prevStage = existing.stageId;
    const history = existing.stageHistory;
    const entered = existing.stageEnteredAt;
    const activity = existing.activity || [];
    const nextStage = draft.stageId;
    Object.assign(existing, draft, { stageHistory: history, stageEnteredAt: entered, activity: activity, stageId: prevStage });
    if (prevStage !== nextStage) {
      moveDealStage(existing, nextStage, now);
      existing.activity.push({ id: uid("log"), at: now, text: "انتقال إلى " + ((stageById(state.lists, nextStage) || {}).name || "") });
    } else existing.updatedAt = now;
  }
  const customer = byId(state.lists.customers, draft.customerId);
  if (customer && !customer.phone && draft.contact) customer.phone = draft.contact;
  const id = draft.id;
  draft = null;
  ui.panel = { type: "deal-view", id: id };
  ui.adding = null;
  persist();
  toast("تم حفظ الديل");
}
function saveProspect() {
  syncDraft();
  ui.formErrors = [];
  if (!draft.customerId) ui.formErrors.push("اختر الشركة.");
  const others = activeProspects(state.prospects).filter((item) => item.id !== draft.id);
  const willCount = draft.status === "active" && !draft.archived;
  if (willCount && others.length >= PROSPECT_LIMIT) ui.formErrors.push("القائمة ممتلئة (10/10). أرشف عميلاً أولاً.");
  if (ui.formErrors.length) { renderDrawer(); return; }
  draft.probability = Number(draft.probability) || 25;
  if (draft.expectedValue !== "" && draft.expectedValue !== null) draft.expectedValue = Number(draft.expectedValue);
  draft.updatedAt = new Date().toISOString();
  const existing = state.prospects.find((item) => item.id === draft.id);
  if (existing) Object.assign(existing, draft);
  else state.prospects.unshift(draft);
  draft = null;
  ui.panel = null;
  persist();
  toast("تم حفظ المحتمل");
}
function newListItem(list, name, extra) {
  const base = Object.assign({ id: uid("x"), name: name, builtin: false }, extra || {});
  if (list === "customers") return Object.assign({ phone: "", note: "" }, base, { id: uid("cu") });
  if (list === "people") return Object.assign({ role: "", email: "" }, base, { id: uid("p") });
  if (list === "financeContacts") return Object.assign({ email: "", note: "" }, base, { id: uid("rc") });
  if (list === "financeCompanies") return Object.assign({ note: "" }, base, { id: uid("fc") });
  if (list === "paymentTypes") return Object.assign(base, { id: uid("pt") });
  if (list === "locations") return Object.assign(base, { id: uid("loc") });
  if (list === "ctStatuses") return Object.assign({ alert: false }, base, { id: uid("ct") });
  if (list === "stages") {
    const max = state.lists.stages.reduce((highest, stage) => Math.max(highest, stage.order || 0), 0);
    return {
      id: uid("st"), code: "", order: max + 10, name: name, builtin: false,
      tracks: ["cash", "rajhi", "nama", "alj", "other"], actor: "internal", personId: "",
      flags: { hold: false, credit: false, closed: false, uncertain: false }, hint: "", waitHint: "",
    };
  }
  return base;
}
function deleteListItem(list, id) {
  const used = countUses(state, list, id);
  if (used) { toast("مستخدم في " + used + " موضع ولا يُحذف"); return; }
  const item = state.lists[list].find((entry) => entry.id === id);
  state.lists[list] = state.lists[list].filter((entry) => entry.id !== id);
  if (item && item.builtin && !state.hiddenDefaultIds.includes(id)) state.hiddenDefaultIds.push(id);
  persist();
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch (error) {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  toast("تم النسخ");
}
function download(filename, text, type) {
  const blob = new Blob([text], { type: type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
function saveWorkbook(filename, sheets) {
  if (typeof XLSX === "undefined") { toast("تعذر تحميل مكتبة Excel"); return; }
  const book = XLSX.utils.book_new();
  book.Workbook = { Views: [{ RTL: true }] };
  sheets.forEach((sheet) => {
    const ws = XLSX.utils.aoa_to_sheet(sheet.rows);
    if (sheet.widths) ws["!cols"] = sheet.widths.map((width) => ({ wch: width }));
    XLSX.utils.book_append_sheet(book, ws, sheet.name);
  });
  XLSX.writeFile(book, filename);
}
function exportDealsWorkbook() {
  const day = todayISO();
  const deals = ui.exportFiltered ? shownDeals() : state.deals.slice();
  if (!deals.length) { toast("لا توجد صفوف للتصدير"); return; }
  downloadProfessionalWorkbook(state, day, { deals: deals });
}
function exportReportWorkbook() {
  downloadProfessionalWorkbook(state, todayISO());
}
function exportCsv() {
  const deals = ui.exportFiltered ? shownDeals() : state.deals.slice();
  const table = exportDealTable(deals, state.lists, todayISO());
  const csv = "\uFEFF" + table.map((row) => row.map((cell) => {
    const text = String(cell ?? "");
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }).join(",")).join("\n");
  download("ديلات-" + todayISO() + ".csv", csv, "text/csv;charset=utf-8");
}
function exportJson() {
  const payload = { app: "juffali-deals", version: 1, exportedAt: new Date().toISOString(), state: state };
  download("juffali-deals-" + todayISO() + ".json", JSON.stringify(payload, null, 2), "application/json");
}
function importJsonFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      const body = data.state || data;
      if (!body.lists || !Array.isArray(body.deals)) throw new Error("bad");
      state = upgrade(body).state;
      syncMeta.pending = true;
      syncMeta.seededUnmodified = false;
      syncMeta.lastSyncedAt = null;
      saveCache();
      toast("تم الاستيراد");
      render();
      schedulePush();
    } catch (error) { toast("ملف غير صالح"); }
  };
  reader.readAsText(file);
}
async function resetSeed() {
  if (!sessionToken()) { toast("سجّل الدخول أولاً لجلب بيانات البداية من السيرفر"); return; }
  let res;
  try { res = await api("GET", null, { seed: true }); }
  catch (error) { toast("تعذر الاتصال بالسيرفر لجلب بيانات البداية"); return; }
  if (!res.ok || !res.data || !res.data.state) {
    toast(res.status === 401 ? "انتهت الجلسة. سجّل الدخول مرة أخرى." : "تعذر جلب بيانات البداية من السيرفر");
    return;
  }
  const seed = res.data.state;
  state.hiddenDefaultIds = [];
  state.deals = Array.isArray(seed.deals) ? seed.deals : [];
  state.prospects = Array.isArray(seed.prospects) ? seed.prospects : [];
  if (seed.lists) state.lists = seed.lists;
  state = upgrade(state).state;
  ui.panel = null;
  draft = null;
  persist();
  toast("عادت بيانات البداية");
}

function loginHtml() {
  const head = `<div class="wordmark"><span class="en">JuffaliTrucks</span></div>
    <h1>متابعة الديلات</h1>
    <p class="muted">محمد الصمادي · WR - MA · جدة</p>`;
  const error = `<p id="login-error" class="errors" ${ui.loginError ? "" : "hidden"}>${esc(ui.loginError)}</p>`;
  if (ui.authMode === "loading") {
    return `<div class="login"><div class="login-card">${head}<p class="muted">جارٍ التحقق…</p></div></div>`;
  }
  if (ui.authMode === "offline") {
    return `<div class="login"><div class="login-card">${head}
    <p class="errors">تعذر الاتصال بالسيرفر للتحقق من تسجيل الدخول.</p>
    <div class="inline"><button class="btn primary" type="button" data-action="retry-status">إعادة المحاولة</button></div>
  </div></div>`;
  }
  if (ui.authMode === "forgot") return forgotHtml(head, error);
  if (ui.authMode === "reset") return resetHtml(head, error);
  if (ui.authMode === "setup") {
    return `<div class="login"><form class="login-card" id="setup-form" autocomplete="on">
    ${head}
    <h2 class="login-sub">إعداد الدخول لأول مرة</h2>
    <p class="muted">أدخل اسم المستخدم واختر كلمة سر جديدة. تُحفظ على السيرفر مشفّرة، وتستخدمها بعدها لتسجيل الدخول من أي جهاز.</p>
    <label class="field"><span>اسم المستخدم</span><input id="setup-user" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" placeholder="مثال: MJS" dir="ltr" required></label>
    <label class="field"><span>كلمة السر الجديدة</span><input id="setup-pass" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
    <label class="field"><span>تأكيد كلمة السر</span><input id="setup-pass2" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
    <p class="muted">كلمة السر ${MIN_PASSWORD} أحرف على الأقل.</p>
    ${error}
    <div class="inline"><button class="btn primary" type="submit">حفظ ودخول</button></div>
  </form></div>`;
  }
  return `<div class="login"><form class="login-card" id="login-form" autocomplete="on">
    ${head}
    <label class="field"><span>اسم المستخدم</span><input id="login-user" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" placeholder="مثال: MJS" dir="ltr" required></label>
    <label class="field"><span>كلمة السر</span><input id="login-pass" type="password" autocomplete="current-password" required></label>
    ${error}
    <div class="inline"><button class="btn primary" type="submit">تسجيل الدخول</button></div>
    <p class="forgot-line"><button class="linkbtn" type="button" data-action="forgot">نسيت كلمة السر؟</button></p>
  </form></div>`;
}
function forgotHtml(head, error) {
  if (ui.forgotSent) {
    return `<div class="login"><div class="login-card">
    ${head}
    <h2 class="login-sub">نسيت كلمة السر؟</h2>
    <p>إذا كان الحساب موجوداً، وصل رابط على الإيميل الاحتياطي <bdi dir="ltr">m•••@gmail.com</bdi></p>
    <p class="muted">الرابط صالح لمدة 30 دقيقة ويُستخدم مرة واحدة. تحقق من البريد الوارد ومجلد الرسائل غير المرغوب فيها.</p>
    ${error}
    <div class="inline"><button class="btn primary" type="button" data-action="back-login">العودة لتسجيل الدخول</button></div>
  </div></div>`;
  }
  return `<div class="login"><div class="login-card">
    ${head}
    <h2 class="login-sub">نسيت كلمة السر؟</h2>
    <p class="muted">سنرسل رابط إعادة تعيين كلمة السر إلى الإيميل الاحتياطي <bdi dir="ltr">m•••@gmail.com</bdi></p>
    ${error}
    <div class="inline"><button class="btn primary" type="button" data-action="forgot-send">إرسال رابط إعادة التعيين</button><button class="btn" type="button" data-action="back-login">رجوع</button></div>
  </div></div>`;
}
function resetHtml(head, error) {
  if (ui.resetDone) {
    return `<div class="login"><div class="login-card">
    ${head}
    <h2 class="login-sub">تم تغيير كلمة السر</h2>
    <p class="muted">تم تسجيل الخروج من جميع الأجهزة. سجّل الدخول بكلمة السر الجديدة.</p>
    <div class="inline"><button class="btn primary" type="button" data-action="back-login">تسجيل الدخول</button></div>
  </div></div>`;
  }
  return `<div class="login"><form class="login-card" id="reset-form" autocomplete="on">
    ${head}
    <h2 class="login-sub">إعادة تعيين كلمة السر</h2>
    <label class="field"><span>كلمة السر الجديدة</span><input id="reset-pass" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
    <label class="field"><span>تأكيد كلمة السر</span><input id="reset-pass2" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
    <p class="muted">كلمة السر ${MIN_PASSWORD} أحرف على الأقل.</p>
    ${error}
    <div class="inline"><button class="btn primary" type="submit">حفظ كلمة السر الجديدة</button></div>
  </form></div>`;
}
function renderLogin() {
  ui.gate = "login";
  document.getElementById("app").innerHTML = loginHtml();
}
async function showGate() {
  ui.gate = "login";
  const savedError = ui.loginError || "";
  ui.authMode = "loading";
  renderLogin();
  const configured = await fetchAuthStatus();
  ui.authMode = configured === null ? "offline" : (configured ? "login" : "setup");
  if (ui.resetToken && ui.authMode !== "offline") ui.authMode = "reset";
  ui.loginError = savedError;
  renderLogin();
}
async function afterLogin(token, expiresAt) {
  saveSession(token, expiresAt);
  ui.loginError = "";
  sessionStorage.removeItem("juffali.skip");
  enterApp();
  await syncNow();
}
function val(id) {
  const el = document.getElementById(id);
  return el ? String(el.value || "") : "";
}
function lockMessage(data) {
  const mins = data && data.retryAfter ? Math.ceil(data.retryAfter / 60) : 5;
  return `محاولات كثيرة خاطئة. حاول مرة أخرى بعد ${mins} دقائق.`;
}
async function submitLogin() {
  const username = val("login-user").trim();
  const password = val("login-pass");
  if (!username || !password) return;
  const btn = document.querySelector("#login-form button[type=submit]");
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ الدخول…"; }
  let res;
  try { res = await authRequest("?login=1", { username: username, password: password }); }
  catch (error) {
    ui.loginError = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى.";
    renderLogin();
    return;
  }
  if (res.ok && res.data && res.data.token) { await afterLogin(res.data.token, res.data.expiresAt); return; }
  if (res.status === 409 && res.data && res.data.error === "not-configured") { ui.authMode = "setup"; ui.loginError = ""; }
  else if (res.status === 429) ui.loginError = lockMessage(res.data);
  else if (res.status === 401) ui.loginError = MSG_BAD_LOGIN;
  else ui.loginError = "تعذر تسجيل الدخول الآن. حاول مرة أخرى.";
  renderLogin();
}
async function submitSetup() {
  const username = val("setup-user").trim();
  const password = val("setup-pass");
  const confirm = val("setup-pass2");
  if (!username || !password) return;
  if (password.length < MIN_PASSWORD) { ui.loginError = `كلمة السر يجب أن تكون ${MIN_PASSWORD} أحرف على الأقل.`; renderLogin(); return; }
  if (password !== confirm) { ui.loginError = "كلمة السر وتأكيدها غير متطابقين."; renderLogin(); return; }
  let res;
  try { res = await authRequest("?setup=1", { username: username, password: password }); }
  catch (error) {
    ui.loginError = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى.";
    renderLogin();
    return;
  }
  if (res.ok && res.data && res.data.token) { await afterLogin(res.data.token, res.data.expiresAt); return; }
  if (res.status === 403) ui.loginError = "اسم المستخدم هذا غير مسموح له بإعداد الدخول.";
  else if (res.status === 409) { ui.authMode = "login"; ui.loginError = "تم إعداد الدخول مسبقاً. سجّل الدخول باسم المستخدم وكلمة السر."; }
  else if (res.status === 400) ui.loginError = `كلمة السر يجب أن تكون ${MIN_PASSWORD} أحرف على الأقل.`;
  else ui.loginError = "تعذر إعداد الدخول الآن. حاول مرة أخرى.";
  renderLogin();
}

function clearResetFromUrl() {
  ui.resetToken = "";
  ui.resetDone = false;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has("reset")) {
      url.searchParams.delete("reset");
      window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
    }
  } catch (error) { /* ignore */ }
}
function readResetTokenFromUrl() {
  try { return new URL(window.location.href).searchParams.get("reset") || ""; }
  catch (error) { return ""; }
}
async function sendForgot() {
  const btn = document.querySelector('[data-action="forgot-send"]');
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ الإرسال…"; }
  let res;
  try { res = await authRequest("?forgot=1", {}); }
  catch (error) { ui.loginError = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى."; renderLogin(); return; }
  if (res.ok) { ui.forgotSent = true; ui.loginError = ""; renderLogin(); return; }
  if (res.status === 503) ui.loginError = "إرسال بريد إعادة التعيين غير مهيأ بعد. تواصل مع المسؤول.";
  else if (res.status === 429) {
    const mins = res.data && res.data.retryAfter ? Math.ceil(res.data.retryAfter / 60) : 60;
    ui.loginError = `طلبات كثيرة. حاول مرة أخرى بعد ${mins} دقيقة.`;
  } else ui.loginError = "تعذر إرسال رابط إعادة التعيين الآن. حاول لاحقاً.";
  renderLogin();
}
async function submitReset() {
  const next = val("reset-pass");
  const confirm = val("reset-pass2");
  if (!next) return;
  if (next.length < MIN_PASSWORD) { ui.loginError = `كلمة السر يجب أن تكون ${MIN_PASSWORD} أحرف على الأقل.`; renderLogin(); return; }
  if (next !== confirm) { ui.loginError = "كلمة السر وتأكيدها غير متطابقين."; renderLogin(); return; }
  let res;
  try { res = await authRequest("?reset=1", { token: ui.resetToken, newPassword: next }); }
  catch (error) { ui.loginError = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى."; renderLogin(); return; }
  if (res.ok) {
    clearSession();
    ui.resetDone = true;
    ui.loginError = "";
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("reset");
      window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
    } catch (error) { /* ignore */ }
    ui.resetToken = "";
    renderLogin();
    return;
  }
  if (res.status === 400 && res.data && res.data.error === "invalid-token") ui.loginError = "الرابط غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً من «نسيت كلمة السر؟».";
  else if (res.status === 400) ui.loginError = `كلمة السر يجب أن تكون ${MIN_PASSWORD} أحرف على الأقل.`;
  else ui.loginError = "تعذر تغيير كلمة السر الآن. حاول مرة أخرى.";
  renderLogin();
}
async function logout() {
  const token = sessionToken();
  clearSession();
  if (token) { try { await authRequest("?logout=1", null, token); } catch (error) { /* offline */ } }
  ui.loginError = "";
  showGate();
}
async function submitChangePassword() {
  const current = val("cp-current");
  const next = val("cp-new");
  const confirm = val("cp-new2");
  if (!current || !next) { toast("أدخل كلمة السر الحالية والجديدة"); return; }
  if (next.length < MIN_PASSWORD) { toast(`كلمة السر الجديدة يجب أن تكون ${MIN_PASSWORD} أحرف على الأقل`); return; }
  if (next !== confirm) { toast("كلمة السر الجديدة وتأكيدها غير متطابقين"); return; }
  let res;
  try { res = await authRequest("?change=1", { currentPassword: current, newPassword: next }, sessionToken()); }
  catch (error) { toast("تعذر الاتصال بالسيرفر"); return; }
  if (res.ok && res.data && res.data.token) {
    saveSession(res.data.token, res.data.expiresAt);
    const form = document.getElementById("change-pass-form");
    if (form) form.reset();
    toast("تم تغيير كلمة السر");
    return;
  }
  if (res.status === 401) { toast("كلمة السر الحالية غير صحيحة"); return; }
  if (res.status === 429) { toast(lockMessage(res.data)); return; }
  if (res.status === 400) { toast(`كلمة السر الجديدة يجب أن تكون ${MIN_PASSWORD} أحرف على الأقل`); return; }
  if (res.status === 409) { toast("لم يتم إعداد الدخول بعد"); return; }
  toast("تعذر تغيير كلمة السر الآن");
}
function enterApp() {
  ui.gate = "app";
  document.getElementById("app").innerHTML = shellHtml();
  render();
  maybeNotify();
  if (sessionToken()) syncNow();
}
function openDeal(id) {
  ui.panel = { type: "deal-view", id: id };
  draft = null;
  ui.alertsOpen = false;
  const alerts = document.getElementById("alerts");
  if (alerts) alerts.hidden = true;
  render();
}
function editDeal(id) {
  const deal = state.deals.find((item) => item.id === id);
  if (!deal) return;
  draft = clone(deal);
  snapshot = JSON.stringify(draft);
  ui.panel = { type: "deal-edit", id: id };
  ui.formErrors = [];
  ui.adding = null;
  render();
}
function newDeal() {
  const now = new Date().toISOString();
  draft = blankDeal({ id: uid("deal"), trucks: [blankTruck()], stageEnteredAt: now, stageHistory: [{ stageId: "st-hold", at: now }], createdAt: now, responsibleId: "p-mohammad" });
  snapshot = JSON.stringify(draft);
  ui.panel = { type: "deal-edit", id: draft.id };
  ui.formErrors = [];
  ui.screen = "deals";
  render();
}
function newProspect() {
  if (activeProspects(state.prospects).length >= PROSPECT_LIMIT) { toast("القائمة ممتلئة (10/10)"); return; }
  draft = blankProspect({ id: uid("pros"), trucks: [{ id: uid("req"), model: "", qty: "1", year: "" }] });
  snapshot = JSON.stringify(draft);
  ui.panel = { type: "prospect", id: draft.id };
  ui.formErrors = [];
  ui.screen = "prospects";
  render();
}
function openProspect(id) {
  const item = state.prospects.find((prospect) => prospect.id === id);
  if (!item) return;
  draft = clone(item);
  if (!draft.trucks.length) draft.trucks.push({ id: uid("req"), model: "", qty: "", year: "" });
  ui.panel = { type: "prospect", id: id };
  ui.formErrors = [];
  ui.alertsOpen = false;
  render();
}

function onClick(event) {
  const el = event.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id;
  if (action === "nav") {
    const wasStock = ui.screen === "stock";
    ui.screen = el.dataset.screen;
    ui.alertsOpen = false;
    render();
    manageStockTimer();
    if (ui.screen === "stock" && !wasStock && window.StockUI) window.StockUI.onOpen();
    return;
  }
  if (action === "stock-reload") {
    // في «عرض الشيت داخل الموقع» (لا يوجد iframe): حدّث البيانات من السيرفر بدل إعادة تحميل نافذة غير موجودة.
    if (document.getElementById("stock-frame")) reloadStockFrame();
    else if (window.StockUI && typeof window.StockUI.onOpen === "function") window.StockUI.onOpen();
    return;
  }
  if (action === "stock-hint-close") { const hint = el.closest(".stock-blank-hint"); if (hint) hint.remove(); return; }
  if (action === "sync-info") {
    const pop = document.getElementById("sync-pop");
    ui.syncOpen = !ui.syncOpen;
    pop.hidden = !ui.syncOpen;
    pop.innerHTML = `<b>${esc(ui.syncError || "حالة المزامنة")}</b><p class="muted">آخر مزامنة: ${esc(syncMeta.lastSyncedAt ? formatWhen(syncMeta.lastSyncedAt) : "—")}</p><p class="muted">${syncMeta.pending ? "توجد تعديلات لم تُرفع." : "لا تعديلات معلّقة."}</p><button class="btn" type="button" data-action="sync-now">مزامنة الآن</button>`;
    return;
  }
  if (action === "sync-now") { syncNow(); return; }
  if (action === "toggle-alerts") {
    ui.alertsOpen = !ui.alertsOpen;
    const alerts = document.getElementById("alerts");
    alerts.hidden = !ui.alertsOpen;
    if (ui.alertsOpen) alerts.innerHTML = alertsHtml();
    return;
  }
  if (action === "open-deal") { openDeal(id); return; }
  if (action === "open-prospect") { openProspect(id); return; }
  if (action === "edit-deal") { editDeal(id); return; }
  if (action === "new-deal") { newDeal(); return; }
  if (action === "new-prospect") { newProspect(); return; }
  if (action === "close-drawer") { closeDrawer(); return; }
  if (action === "extend-hold") { extendHold(id); return; }
  if (action === "mark-paid") { markPaid(id); return; }
  if (action === "prev-stage" || action === "next-stage") {
    const deal = state.deals.find((item) => item.id === id);
    if (!deal) return;
    const nav = neighbors(deal, state.lists);
    const target = action === "prev-stage" ? nav.prev : nav.next;
    if (target) jumpStage(deal, target.id);
    return;
  }
  if (action === "clear-review") {
    const deal = state.deals.find((item) => item.id === id);
    if (deal) { deal.needsReview = false; persist(); }
    return;
  }
  if (action === "confirm-stage") {
    const deal = state.deals.find((item) => item.id === id);
    if (deal) {
      deal.stageToConfirm = false;
      deal.activity.push({ id: uid("log"), at: new Date().toISOString(), text: "تم تأكيد المرحلة." });
      persist();
    }
    return;
  }
  if (action === "set-view") {
    ui.view = el.dataset.view;
    render({ resultsOnly: true });
    document.querySelectorAll("[data-view]").forEach((button) => button.classList.toggle("active", button.dataset.view === ui.view));
    return;
  }
  if (action === "export-xlsx") { exportDealsWorkbook(); return; }
  if (action === "export-report") { exportReportWorkbook(); return; }
  if (action === "print-report") { window.print(); return; }
  if (action === "export-json") { exportJson(); return; }
  if (action === "export-csv") { exportCsv(); return; }
  if (action === "import-json") { document.getElementById("import-file").click(); return; }
  if (action === "settings-tab") { ui.settingsTab = el.dataset.tab; render(); return; }
  if (action === "delete-item") { deleteListItem(el.dataset.list, id); return; }
  if (action === "stage-move") {
    const dir = Number(el.dataset.dir);
    const index = state.lists.stages.findIndex((stage) => stage.id === id);
    const next = index + dir;
    if (index < 0 || next < 0 || next >= state.lists.stages.length) return;
    const [item] = state.lists.stages.splice(index, 1);
    state.lists.stages.splice(next, 0, item);
    state.lists.stages.forEach((stage, order) => { stage.order = (order + 1) * 10; });
    persist();
    return;
  }
  if (action === "save-thresholds") {
    state.settings.holdWarningDays = clamp(document.getElementById("set-hold").value, 1, 60, 3);
    state.settings.balanceWarningDays = clamp(document.getElementById("set-balance").value, 0, 60, 3);
    state.settings.stageStallDays = clamp(document.getElementById("set-stall").value, 1, 90, 7);
    persist();
    toast("حُفظت الحدود");
    return;
  }
  if (action === "enable-notify") {
    if (!("Notification" in window)) { toast("المتصفح لا يدعم الإشعارات"); return; }
    Notification.requestPermission().then((result) => {
      state.settings.notifications = result === "granted";
      persist({ silent: true });
      toast(result === "granted" ? "تم تفعيل الإشعارات" : "لم يُمنح الإذن");
    });
    return;
  }
  if (action === "restore-defaults") {
    state.hiddenDefaultIds = [];
    state = upgrade(state).state;
    persist();
    toast("عادت العناصر الافتراضية الناقصة");
    return;
  }
  if (action === "reset-seed") {
    askConfirm("إعادة ضبط البيانات", "تُستبدل الديلات والمحتملين بنسخة البداية (ستوك 3 ديسمبر وبريد الشركة). القوائم التي أضفتها تبقى، والمحذوف الافتراضي يعود.").then((ok) => { if (ok) resetSeed(); });
    return;
  }
  if (action === "logout") {
    askConfirm("تسجيل خروج", "سيتم تسجيل الخروج من هذا الجهاز. تبقى البيانات المحفوظة على الجهاز، والمزامنة تتوقف حتى تسجّل الدخول مرة أخرى.").then((ok) => { if (ok) logout(); });
    return;
  }
  if (action === "goto-login" || action === "retry-status" || action === "back-login") {
    ui.loginError = "";
    ui.forgotSent = false;
    if (ui.resetToken || ui.resetDone) clearResetFromUrl();
    showGate();
    return;
  }
  if (action === "forgot") { ui.loginError = ""; ui.forgotSent = false; ui.authMode = "forgot"; renderLogin(); return; }
  if (action === "forgot-send") { sendForgot(); return; }
  if (action === "keep-mine") { keepMine(); return; }
  if (action === "take-server") { takeServer(); return; }
  if (action === "conflict-later") { ui.conflictOpen = false; renderModal(); return; }
  if (action === "confirm-yes") { const done = ui.confirm && ui.confirm.resolve; ui.confirm = null; renderModal(); if (done) done(true); return; }
  if (action === "confirm-no") { const done = ui.confirm && ui.confirm.resolve; ui.confirm = null; renderModal(); if (done) done(false); return; }
  if (action === "copy") { copyText(el.dataset.text || ""); return; }
  if (action === "save-wait") {
    const deal = state.deals.find((item) => item.id === id);
    if (!deal) return;
    deal.waitingParty = document.getElementById("wait-party").value;
    deal.waitingPersonId = document.getElementById("wait-person").value;
    deal.waitingNote = document.getElementById("wait-note").value.trim();
    persist();
    return;
  }
  if (action === "add-activity") {
    const deal = state.deals.find((item) => item.id === id);
    const text = (document.getElementById("activity-text").value || "").trim();
    if (!deal || !text) return;
    deal.activity.push({ id: uid("log"), at: new Date().toISOString(), text: text });
    persist();
    return;
  }
  if (action === "add-custom-doc") {
    const deal = state.deals.find((item) => item.id === id);
    const label = (document.getElementById("custom-doc").value || "").trim();
    if (!deal || !label) return;
    deal.customChecks.push({ id: uid("ck"), label: label, checked: false });
    persist();
    return;
  }
  if (action === "add-truck") {
    syncDraft();
    draft.trucks.push(blankTruck());
    renderDrawer();
    return;
  }
  if (action === "remove-truck") {
    syncDraft();
    draft.trucks = draft.trucks.filter((truck) => truck.id !== el.dataset.truck);
    if (!draft.trucks.length) draft.trucks.push(blankTruck());
    renderDrawer();
    return;
  }
  if (action === "add-request") {
    syncDraft();
    draft.trucks.push({ id: uid("req"), model: "", qty: "", year: "" });
    renderDrawer();
    return;
  }
  if (action === "start-add") {
    syncDraft();
    ui.adding = { list: el.dataset.list, field: el.dataset.bind || el.dataset.field };
    renderDrawer();
    return;
  }
  if (action === "confirm-add") {
    const name = (document.getElementById("new-name").value || "").trim();
    if (!name || !ui.adding) return;
    const item = newListItem(ui.adding.list, name);
    state.lists[ui.adding.list].push(item);
    if (draft) draft[ui.adding.field] = item.id;
    ui.adding = null;
    persist();
    return;
  }
  if (action === "delete-deal") {
    askConfirm("حذف الديل", "يُحذف الديل من هذا الجهاز ومن المزامنة بعد الحفظ.").then((ok) => {
      if (!ok) return;
      state.deals = state.deals.filter((item) => item.id !== id);
      ui.panel = null;
      persist();
    });
    return;
  }
  if (action === "archive-prospect") {
    const item = state.prospects.find((prospect) => prospect.id === id);
    if (!item) return;
    if (item.archived) {
      if (activeProspects(state.prospects).length >= PROSPECT_LIMIT) { toast("القائمة ممتلئة"); return; }
      item.archived = false;
      item.status = "active";
    } else item.archived = true;
    persist();
    return;
  }
  if (action === "convert-prospect") {
    const item = state.prospects.find((prospect) => prospect.id === id);
    if (!item) return;
    const deal = dealFromProspect(item, state.lists);
    state.deals.unshift(deal);
    item.status = "won";
    item.archived = true;
    item.updatedAt = new Date().toISOString();
    ui.screen = "deals";
    draft = clone(deal);
    snapshot = JSON.stringify(draft);
    ui.panel = { type: "deal-edit", id: deal.id };
    persist();
    toast("تم إنشاء الديل. أكمل أرقام الهياكل.");
  }
}
function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}
function closeDrawer() {
  const dirty = draft && snapshot && JSON.stringify(draft) !== snapshot;
  if (dirty) {
    askConfirm("إغلاق", "هناك تعديلات لم تُحفظ.").then((ok) => { if (ok) forceClose(); });
    return;
  }
  forceClose();
}
function forceClose() {
  ui.panel = null;
  draft = null;
  ui.adding = null;
  ui.formErrors = [];
  render();
}
function onInput(event) {
  if (event.target.id === "q") {
    ui.search = event.target.value;
    render({ resultsOnly: true });
    return;
  }
  if (event.target.dataset.rename && event.target.type !== "checkbox") {
    const item = state.lists[event.target.dataset.list].find((entry) => entry.id === event.target.dataset.id);
    if (!item) return;
    if (event.target.dataset.rename === "name" && !event.target.value.trim()) return;
    item[event.target.dataset.rename] = event.target.value;
    persist({ silent: true });
    return;
  }
  if (event.target.dataset.field && draft) {
    syncDraft();
    const balance = document.getElementById("live-balance");
    if (balance) balance.textContent = money(balanceOf(draft));
  }
}
function onChange(event) {
  const target = event.target;
  if (target.id === "f-track") ui.track = target.value;
  else if (target.id === "f-stage") ui.stage = target.value;
  else if (target.id === "f-priority") ui.priority = target.value;
  else if (target.id === "f-person") ui.responsible = target.value;
  else if (target.id === "f-sort") ui.sort = target.value;
  else if (target.id === "f-closed") ui.showClosed = target.checked;
  else if (target.id === "f-review") ui.needsReview = target.checked;
  else if (target.id === "export-filtered" || target.id === "export-filtered-2") { ui.exportFiltered = target.checked; return; }
  else if (target.dataset.field === "track" && draft) {
    syncDraft();
    const stages = trackStages(state.lists, draft.track);
    if (!stages.some((stage) => stage.id === draft.stageId) && stages[0]) draft.stageId = stages[0].id;
    renderDrawer();
    return;
  }
  else if (target.dataset.toggleCheck) {
    const deal = state.deals.find((item) => item.id === target.dataset.id);
    if (!deal.checks) deal.checks = {};
    deal.checks[target.dataset.toggleCheck] = target.checked;
    persist({ silent: true });
    const progress = docProgress(deal);
    const bar = document.querySelector("[data-progress] span");
    if (bar) bar.style.width = (progress.total ? Math.round(100 * progress.done / progress.total) : 0) + "%";
    return;
  }
  else if (target.dataset.toggleCustom) {
    const deal = state.deals.find((item) => item.id === target.dataset.id);
    const item = (deal.customChecks || []).find((entry) => entry.id === target.dataset.toggleCustom);
    if (item) item.checked = target.checked;
    persist({ silent: true });
    return;
  }
  else if (target.dataset.stageTrack) {
    const stage = stageById(state.lists, target.dataset.id);
    const set = new Set(stage.tracks || []);
    if (target.checked) set.add(target.dataset.stageTrack);
    else set.delete(target.dataset.stageTrack);
    if (!set.size) { target.checked = true; toast("لازم مسار واحد على الأقل"); return; }
    stage.tracks = TRACKS.map((track) => track.id).filter((id) => set.has(id));
    persist({ silent: true });
    return;
  }
  else if (target.dataset.flag) {
    const stage = stageById(state.lists, target.dataset.id);
    stage.flags = stageFlags(stage);
    stage.flags[target.dataset.flag] = target.checked;
    persist({ silent: true });
    return;
  }
  else if (target.dataset.stageActor) {
    const stage = stageById(state.lists, target.dataset.id);
    stage.actor = target.value;
    persist();
    return;
  }
  else if (target.dataset.stagePerson) {
    const stage = stageById(state.lists, target.dataset.id);
    stage.personId = target.value;
    persist({ silent: true });
    return;
  }
  else if (target.dataset.rename === "alert") {
    const item = state.lists.ctStatuses.find((entry) => entry.id === target.dataset.id);
    if (item) { item.alert = target.checked; persist({ silent: true }); }
    return;
  }
  else if (target.id === "import-file" && target.files && target.files[0]) {
    importJsonFile(target.files[0]);
    target.value = "";
    return;
  }
  else return;
  if (document.getElementById("results")) render({ resultsOnly: true });
}
function onSubmit(event) {
  const form = event.target;
  if (form.id === "login-form") { event.preventDefault(); submitLogin(); return; }
  if (form.id === "deal-form") { event.preventDefault(); saveDeal(); return; }
  if (form.id === "prospect-form") { event.preventDefault(); saveProspect(); return; }
  if (form.id === "setup-form") { event.preventDefault(); submitSetup(); return; }
  if (form.id === "reset-form") { event.preventDefault(); submitReset(); return; }
  if (form.id === "change-pass-form") { event.preventDefault(); submitChangePassword(); return; }
  if (form.dataset.addList) {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    if (!name) return;
    const extra = {};
    ["phone", "note", "role", "email"].forEach((key) => { if (data.get(key)) extra[key] = String(data.get(key)); });
    state.lists[form.dataset.addList].push(newListItem(form.dataset.addList, name, extra));
    persist();
  }
}

let started = false;
function boot() {
  if (!started) {
    started = true;
    document.addEventListener("click", onClick);
    document.addEventListener("input", onInput);
    document.addEventListener("change", onChange);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeDrawer(); });
    setInterval(() => {
      if (document.visibilityState !== "visible" || ui.conflict) return;
      if (ui.panel && ui.panel.type === "deal-edit") return;
      syncNow();
    }, 30000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncNow(); });
    window.addEventListener("online", () => syncNow());
  }
  const had = loadCache();
  if (loadError) {
    document.getElementById("app").innerHTML = `<div class="login"><div class="login-card"><h1>تعذر قراءة البيانات المحفوظة</h1><p>لم تُمس النسخة التالفة.</p><button class="btn" id="dl">تنزيل النسخة</button> <button class="btn primary" id="fresh">البدء من بيانات البداية</button></div></div>`;
    document.getElementById("dl").onclick = () => download("backup.json", loadError, "application/json");
    document.getElementById("fresh").onclick = () => { loadError = null; localStorage.removeItem(CACHE_KEY); boot(); };
    return;
  }
  if (!had) {
    // بيانات البداية لا توجد في الملفات العامة؛ تصل من السيرفر بعد تسجيل الدخول.
    state = upgrade(buildSeedState()).state;
    syncMeta = { lastSyncedAt: null, etag: null, pending: false, seededUnmodified: true };
    saveCache();
  }
  ui.resetToken = readResetTokenFromUrl();
  if (ui.resetToken || !sessionToken()) { showGate(); return; }
  enterApp();
}

boot();
