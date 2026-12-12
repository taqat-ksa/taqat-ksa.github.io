/* واجهة متابعة الديلات. تعمل من المتصفح مباشرة، وتزامن مع السيرفر بعد تسجيل الدخول باسم المستخدم وكلمة السر. */

/* خادم المزامنة (مخفي). الواجهة نفسها مستضافة على GitHub Pages. */
const SYNC_API = "https://juffali-deals-api.vercel.app/api/state";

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
  totp: null,
  totpTimer: 0,
  twofa: null,
  qrLogin: null,
  qrApprove: null,
  qrApproveId: "",
};

let state = null;
let draft = null;
let snapshot = "";
let syncMeta = { lastSyncedAt: null, etag: null, pending: false, seededUnmodified: false };
let editGen = 0;
let loadError = null;
let pushTimer = null;

const MONEY = new Intl.NumberFormat("ar-SA-u-nu-latn", { maximumFractionDigits: 2 });
const DTF = I18N.dtf("-u-nu-latn", { day: "numeric", month: "short", year: "numeric" });
const DTTF = I18N.dtf("-u-nu-latn", { dateStyle: "medium", timeStyle: "short" });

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
/* ===== GB-14: read state of notifications (persisted) =====
   Each alert has a stable id (buildActions: "<dealId>:hold", "<prospectId>:follow", ...). Severity is part of the key,
   so an alert that escalates on the same id (medium -> high) counts as new again.
   alertsRead : key -> read timestamp.  alertsCleared : key -> 1 for read alerts hidden from the list by "clear read". */
const READ_ALERTS_KEY = "juffali.readNotifications.v1";
const READ_ALERTS_MAX = 300;
let alertsRead = {};
let alertsCleared = {};
(function loadReadAlerts() {
  try {
    const raw = JSON.parse(localStorage.getItem(READ_ALERTS_KEY) || "null");
    if (raw && typeof raw === "object") {
      if (raw.read && typeof raw.read === "object") alertsRead = raw.read;
      if (raw.cleared && typeof raw.cleared === "object") alertsCleared = raw.cleared;
    }
  } catch (error) { alertsRead = {}; alertsCleared = {}; }
})();
function saveReadAlerts() {
  const keys = Object.keys(alertsRead);
  if (keys.length > READ_ALERTS_MAX) {
    keys.sort((a, b) => (alertsRead[a] || 0) - (alertsRead[b] || 0));
    keys.slice(0, keys.length - READ_ALERTS_MAX).forEach((k) => { delete alertsRead[k]; delete alertsCleared[k]; });
  }
  Object.keys(alertsCleared).forEach((k) => { if (!alertsRead[k]) delete alertsCleared[k]; });
  try { localStorage.setItem(READ_ALERTS_KEY, JSON.stringify({ read: alertsRead, cleared: alertsCleared })); } catch (error) { /* storage blocked */ }
}
function alertReadKey(action) { return String(action.id || "") + "|" + String(action.severity || ""); }
function isAlertRead(action) { return !!alertsRead[alertReadKey(action)]; }
function unreadAlertCount() {
  if (!state) return 0;
  return buildActions(state, todayISO()).filter((action) => !isAlertRead(action)).length;
}
/* Mark every alert currently in the list as read. Returns true when something changed. */
function markDisplayedAlertsRead() {
  if (!state) return false;
  const now = Date.now();
  let changed = false;
  buildActions(state, todayISO()).forEach((action) => { const k = alertReadKey(action); if (!alertsRead[k]) { alertsRead[k] = now; changed = true; } });
  if (changed) saveReadAlerts();
  return changed;
}
function updateBell() {
  const count = document.getElementById("bell-count");
  if (!count || !state) return;
  const n = unreadAlertCount();
  count.hidden = n === 0;
  count.textContent = n > 9 ? "9+" : String(n);
}
const NAV_ICONS = {
  home: '<svg class="bnav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M7.5 13.5h2M11 13.5h2M14.5 13.5h2M7.5 17h2M11 17h2"/></svg>',
  deals: '<svg class="bnav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M3 12.5h18M10.5 12.5v2h3v-2"/></svg>',
  prospects: '<svg class="bnav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.8M18 14.8c1.9.7 3 2.5 3 5.2"/></svg>',
  stock: '<svg class="bnav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2.5 6.5h11v9.5h-11z"/><path d="M13.5 9.5H18l3.5 3.5V16h-8"/><circle cx="6.5" cy="17.8" r="1.9"/><circle cx="17.5" cy="17.8" r="1.9"/><path d="M8.4 17.8h7.2M2.5 16h2.1M19.4 16h2.1"/></svg>',
  quotes: '<svg class="bnav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14 3v5h5"/><path d="M9 12h7M9 15.5h7M9 18.5h4"/></svg>',
  report: '<svg class="bnav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 20.5h16"/><path d="M6.5 20.5v-6M11.5 20.5V8M16.5 20.5v-9.5"/><path d="M4.5 9l5-4 4 2.5 5.5-4"/></svg>',
  settings: '<svg class="bnav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3"/><path d="M19.4 14.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V20a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H4a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H10a1.6 1.6 0 0 0 1-1.5V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V10a1.6 1.6 0 0 0 1.5 1H20a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>',
};
function shellHtml() {
  const items = [["home", "اليوم"], ["deals", "الديلات"], ["prospects", "المحتملين"], ["stock", "الستوك"], ["quotes", "عرض سعر"], ["report", "التقرير"], ["settings", "الإعدادات"]].filter(([id]) => MU.can(id));
  const nav = items.map(([id, label]) => `<button class="navbtn${ui.screen === id ? " active" : ""}" data-action="nav" data-screen="${id}">${label}</button>`).join("");
  const bottom = items.map(([id, label]) => `<button class="${ui.screen === id ? "active" : ""}" data-action="nav" data-screen="${id}"><strong class="bnav-ico">${NAV_ICONS[id] || "•"}</strong>${label}</button>`).join("");
  return `
    <header class="top">
      <div class="brand">
        <div class="wordmark"><span class="en"><span class="wm-j">Juffali</span><span class="wm-t">Trucks</span></span></div>
        <div class="sub"><span data-i18n-skip>${esc(MU.displayName())}</span> · ${esc(myCodeLabel())} · جدة</div>
      </div>
      <nav class="topnav">${nav}</nav>
      ${I18N.switcher()}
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
  if (!MU.can(ui.screen)) ui.screen = MU.firstAllowed();
  MU.applyFeatureClasses();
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
  return I18N.dtf("-u-ca-gregory-nu-latn", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Riyadh" }).format(new Date(stockLastReload));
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
  if (ui.screen === "quotes") return window.QuotesUI ? window.QuotesUI.html() : "<p>تعذر تحميل مولّد العروض.</p>";
  return settingsHtml();
}

function homeHtml() {
  const day = todayISO();
  const actions = buildActions(state, day);
  const d = dashModel(day);
  setTimeout(dashWatchStock, 0);
  return `<div class="dash" id="dash">
    ${dashHeaderHtml(day, actions.length)}
    <div class="dash-grid">
      ${dashDealsCard(d)}
      ${dashValueCard(d)}
      ${dashProspectsCard(d, day)}
      ${dashTasksCard(actions)}
      ${dashStagesCard(d)}
      ${dashMixCard(d)}
      ${dashStockCard()}
      <section class="dash-card dash-vat"><header class="dash-card-head"><h2><span class="dash-num">10</span>حاسبة الضريبة</h2><span class="dash-chip">ضريبة القيمة المضافة 15%</span></header>${vatCalcHtml()}</section>
      ${dashActivityCard(d)}
    </div>
    ${window.StockViews ? window.StockViews.homeCardHtml() : ""}
  </div>`;
}

// ---------- لوحة اليوم: البيانات ----------
function dashModel(day) {
  const lists = state.lists;
  const active = state.deals.filter((deal) => !isClosed(deal, lists));
  const trucksOf = (deal) => (deal.trucks || []).length;
  let value = 0, paidPriced = 0, collected = 0, remaining = 0, priced = 0, unpriced = 0;
  active.forEach((deal) => {
    const price = dealPriceBefore(deal);
    const paid = numOrNull(deal.amountPaid) || 0;
    collected += paid;
    if (price === null) { unpriced++; return; }
    priced++;
    value += price;
    paidPriced += Math.min(paid, price);
    remaining += Math.max(0, price - paid);
  });
  const holds = active.filter((deal) => isHoldStage(lists, deal.stageId)).length;
  const stageOrder = (lists.stages || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const stages = stageOrder.map((stage) => {
    const ds = active.filter((deal) => deal.stageId === stage.id);
    return { id: stage.id, name: stage.name, short: (stage.shortName && String(stage.shortName).trim()) || stage.name, deals: ds.length, trucks: ds.reduce((s, x) => s + trucksOf(x), 0) };
  }).filter((s) => s.deals > 0);
  const mix = TRACKS.map((t) => {
    const ds = active.filter((deal) => (deal.track || "cash") === t.id);
    return { id: t.id, name: t.name, deals: ds.length, trucks: ds.reduce((s, x) => s + trucksOf(x), 0) };
  });
  const knownTracks = TRACKS.map((t) => t.id);
  const stray = active.filter((deal) => !knownTracks.includes(deal.track || "cash"));
  if (stray.length) { const o = mix.find((m) => m.id === "other"); if (o) { o.deals += stray.length; o.trucks += stray.reduce((s, x) => s + trucksOf(x), 0); } }
  const prospects = activeProspects(state.prospects || []);
  const events = [];
  state.deals.forEach((deal) => {
    const name = customerName(lists, deal.customerId);
    (deal.activity || []).forEach((a) => { if (a && a.at) events.push({ at: a.at, text: a.text || "", name: name, dealId: deal.id }); });
  });
  (state.prospects || []).forEach((p) => { if (p.createdAt && !p.archived) events.push({ at: p.createdAt, text: "عميل محتمل جديد", name: customerName(lists, p.customerId), prospectId: p.id }); });
  events.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return {
    active: active, activeCount: active.length, trucks: active.reduce((s, x) => s + trucksOf(x), 0), holds: holds, confirmed: active.length - holds,
    value: value, collected: collected, paidPriced: paidPriced, remaining: remaining, priced: priced, unpriced: unpriced,
    stages: stages, mix: mix, prospects: prospects, events: events.slice(0, 5),
    weighted: summarize(state, day).weighted,
  };
}
const dashNum = (n) => (Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });
function dashSar(n) { return '<span class="dash-sar"><bdi>' + dashNum(n) + '</bdi> <small>ر.س</small></span>'; }
function dashHead(n, title, extra) { return '<header class="dash-card-head"><h2><span class="dash-num">' + n + '</span>' + esc(title) + '</h2>' + (extra || "") + '</header>'; }
function dashGo(screen, label) { return '<button class="dash-link" type="button" data-action="nav" data-screen="' + screen + '">' + esc(label) + ' <span aria-hidden="true" class="dash-arrow">›</span></button>'; }

// 1) الترويسة والإجراءات السريعة
function dashHeaderHtml(day, taskCount) {
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Riyadh", hour: "numeric", hour12: false }).format(now));
  const greet = hour < 12 ? "صباح الخير" : "مساء الخير";
  const greg = I18N.dtf("-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
  let hijri = "";
  try { hijri = I18N.dtf("-u-ca-islamic-umalqura-nu-latn", { timeZone: "Asia/Riyadh", day: "numeric", month: "long", year: "numeric" }).format(now); } catch (e) { hijri = ""; }
  const qa = [
    ['data-action="new-deal"', "ديل جديد", '<path d="M12 5v14M5 12h14"/>'],
    ['data-action="nav" data-screen="quotes"', "عرض سعر جديد", '<path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'],
    ['data-action="dash-yard"', "طباعة كشف الساحة", '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="9" rx="2"/><path d="M7 14h10v7H7z"/>'],
    ['data-action="nav" data-screen="report"', "تقرير المدير", '<path d="M4 20.5h16M6.5 20.5v-6M11.5 20.5V8M16.5 20.5v-9.5"/>'],
  ].map(([attrs, label, icon], i) => '<button type="button" class="dash-qa' + (i === 0 ? " primary" : "") + '" ' + attrs + '><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icon + '</svg><span>' + esc(label) + '</span></button>').join("");
  return '<section class="dash-hero"><div class="dash-hero-main"><p class="dash-eyebrow"><span class="dash-num">1</span>اليوم</p><h1><span>' + esc(greet) + '</span>' + ((window.I18N && I18N.lang !== "ar") ? "," : "،") + ' <span class="dash-name" data-i18n-skip>' + esc(MU.firstName()) + '</span></h1>'
    + '<p class="dash-dates"><span>' + esc(greg) + '</span>' + (hijri ? '<span class="dash-dot" aria-hidden="true">•</span><span>' + esc(hijri) + '</span>' : "") + '</p>'
    + '<p class="dash-sub"><b class="dash-tabnum">' + dashNum(taskCount) + '</b> <span>مهام اليوم</span><span class="dash-dot" aria-hidden="true">•</span><span>' + esc(myCodeLabel()) + '</span></p></div>'
    + '<div class="dash-qa-row">' + qa + '</div></section>';
}
// 2) الديلات والشاحنات
function dashDealsCard(d) {
  return '<section class="dash-card dash-c-deals">' + dashHead(2, "الديلات النشطة", dashGo("deals", "الديلات"))
    + '<div class="dash-kpi-row"><div class="dash-kpi"><strong class="dash-tabnum">' + dashNum(d.activeCount) + '</strong><span>ديلات نشطة</span></div>'
    + '<div class="dash-kpi"><strong class="dash-tabnum">' + dashNum(d.trucks) + '</strong><span>شاحنات</span></div></div>'
    + '<div class="dash-split"><span><i class="dash-dotc c1"></i><b class="dash-tabnum">' + dashNum(d.confirmed) + '</b> <span>مؤكدة</span></span><span><i class="dash-dotc c2"></i><b class="dash-tabnum">' + dashNum(d.holds) + '</b> <span>حجز مؤقت</span></span></div>'
    + (d.unpriced ? '<button type="button" class="dash-warn" data-action="nav" data-screen="deals"><b class="dash-tabnum">' + dashNum(d.unpriced) + '</b> <span>ديل بلا سعر — أضف السعر</span></button>' : '<p class="dash-ok">كل الديلات النشطة مسعّرة</p>')
    + '</section>';
}
// 3) القيمة والتحصيل
function dashValueCard(d) {
  const pct = d.value > 0 ? Math.max(0, Math.min(100, Math.round(d.paidPriced / d.value * 100))) : 0;
  return '<section class="dash-card dash-c-value">' + dashHead(3, "قيمة المبيعات والتحصيل", '<span class="dash-chip">قبل الضريبة</span>')
    + '<div class="dash-money-main"><span>قيمة الديلات النشطة</span><strong>' + dashSar(d.value) + '</strong></div>'
    + '<div class="dash-bar" role="img" aria-label="' + pct + '%"><i style="width:' + pct + '%"></i></div>'
    + '<div class="dash-bar-legend"><span><b class="dash-tabnum">' + pct + '%</b> <span>نسبة التحصيل</span></span></div>'
    + '<div class="dash-money-row"><div><span>المحصّل</span><strong>' + dashSar(d.collected) + '</strong></div><div><span>المتبقي</span><strong class="dash-accent">' + dashSar(d.remaining) + '</strong></div></div>'
    + (d.unpriced ? '<p class="dash-note"><b class="dash-tabnum">' + dashNum(d.unpriced) + '</b> <span>ديل بلا سعر غير محسوب في القيمة</span></p>' : "")
    + '</section>';
}
// 8) المحتملون
function dashProspectsCard(d, day) {
  const n = d.prospects.length, lim = PROSPECT_LIMIT;
  const pct = Math.min(1, n / lim);
  const r = 34, c = 2 * Math.PI * r;
  const ring = '<svg class="dash-ring" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="' + r + '" class="trk"/><circle cx="42" cy="42" r="' + r + '" class="val" stroke-dasharray="' + (c * pct).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 42 42)"/></svg>';
  const due = d.prospects.filter((p) => p.nextFollowUp).map((p) => ({ p: p, left: daysBetween(day, p.nextFollowUp) })).filter((x) => x.left !== null && x.left <= 3).sort((a, b) => a.left - b.left).slice(0, 3);
  const dueHtml = due.length ? '<ul class="dash-mini-list">' + due.map((x) => '<li><button type="button" data-action="open-prospect" data-id="' + esc(x.p.id) + '"><span class="dash-ellipsis" dir="auto">' + esc(customerName(state.lists, x.p.customerId)) + '</span><em class="' + (x.left < 0 ? "bad" : x.left === 0 ? "warn" : "") + '">' + (x.left < 0 ? '<span>متأخرة</span>' : x.left === 0 ? '<span>اليوم</span>' : (x.left === 1 ? '<span>غداً</span>' : '<b class="dash-tabnum">' + x.left + '</b> <span>أيام</span>')) + '</em></button></li>').join("") + '</ul>' : '<p class="dash-muted">لا متابعات خلال 3 أيام</p>';
  return '<section class="dash-card dash-c-prospects">' + dashHead(8, "العملاء المحتملون", dashGo("prospects", "المحتملين"))
    + '<div class="dash-ring-wrap">' + ring + '<div class="dash-ring-label"><strong class="dash-tabnum"><bdi>' + n + '/' + lim + '</bdi></strong><span>نشطون</span></div></div>'
    + '<p class="dash-note"><span>التوقع المرجّح</span> ' + dashSar(d.weighted) + '</p>' + dueHtml + '</section>';
}
// 4) مهام اليوم
function dashTasksCard(actions) {
  const KIND = { hold: "حجز", payment: "دفعة", reminder: "تذكير", stalled: "متوقف", confirm: "تأكيد", ct: "C.T", prospect: "متابعة" };
  const high = actions.filter((a) => a.severity === "high").length;
  const items = actions.map((action) => {
    const buttons = [];
    if (action.extend) buttons.push('<button class="btn small" type="button" data-action="extend-hold" data-id="' + esc(action.dealId) + '">تمديد</button>');
    if (action.markPaid) buttons.push('<button class="btn small primary" type="button" data-action="mark-paid" data-id="' + esc(action.dealId) + '">تسجيل دفعة</button>');
    const open = action.prospectId ? 'data-action="open-prospect" data-id="' + esc(action.prospectId) + '"' : 'data-action="open-deal" data-id="' + esc(action.dealId) + '"';
    return '<li class="dash-task sev-' + esc(action.severity) + '"><button type="button" class="dash-task-main" ' + open + '><span class="dash-badges"><span class="dash-sev">' + (action.severity === "high" ? "عاجل" : "متوسط") + '</span><span class="dash-kind">' + esc(KIND[action.kind] || "") + '</span></span><b>' + esc(action.title) + '</b><small>' + esc(action.detail || "") + '</small></button>' + (buttons.length ? '<div class="dash-task-btns">' + buttons.join("") + '</div>' : "") + '</li>';
  }).join("");
  return '<section class="dash-card dash-c-tasks">' + dashHead(4, "مهام اليوم والتنبيهات", '<span class="dash-chip' + (high ? " hot" : "") + '"><b class="dash-tabnum">' + high + '</b> <span>عاجل</span></span>')
    + (actions.length ? '<ul class="dash-tasks">' + items + '</ul>' : '<div class="dash-empty">لا توجد مهام عاجلة اليوم.</div>') + '</section>';
}
// 5) المراحل
function dashStagesCard(d) {
  const max = Math.max(1, ...d.stages.map((s) => s.deals));
  const rows = d.stages.map((s) => '<li><button type="button" data-action="dash-stage" data-stage="' + esc(s.id) + '" title="' + esc(s.name) + '"><span class="dash-stage-name dash-ellipsis">' + esc(s.short) + '</span><span class="dash-stage-bar"><i style="width:' + Math.max(6, Math.round(s.deals / max * 100)) + '%"></i></span><span class="dash-stage-val"><b class="dash-tabnum">' + s.deals + '</b><small><bdi class="dash-tabnum">' + s.trucks + '</bdi> <span>ش</span></small></span></button></li>').join("");
  return '<section class="dash-card dash-c-stages">' + dashHead(5, "الديلات حسب المرحلة", dashGo("deals", "الديلات"))
    + (rows ? '<ul class="dash-stages">' + rows + '</ul>' + ((window.I18N && I18N.lang === "ar") ? '<p class="dash-muted dash-legend-note"><span>ش</span> = <span>شاحنات</span></p>' : '') : '<div class="dash-empty">لا توجد ديلات نشطة.</div>') + '</section>';
}
// 6) كاش مقابل تمويل
function dashMixCard(d) {
  const total = d.mix.reduce((s, m) => s + m.deals, 0);
  const segs = d.mix.filter((m) => m.deals > 0);
  const bar = total ? '<div class="dash-seg">' + segs.map((m) => '<i class="mix-' + esc(m.id) + '" style="width:' + (m.deals / total * 100).toFixed(2) + '%" title="' + esc(m.name) + '"></i>').join("") + '</div>' : '<div class="dash-seg empty"></div>';
  const legend = d.mix.map((m) => '<li class="' + (m.deals ? "" : "zero") + '"><i class="dash-sw mix-' + esc(m.id) + '"></i><span class="dash-ellipsis">' + esc(m.name) + '</span><b class="dash-tabnum">' + m.deals + '</b><small class="dash-tabnum"><bdi>' + (total ? Math.round(m.deals / total * 100) : 0) + '%</bdi></small><small><bdi class="dash-tabnum">' + m.trucks + '</bdi> <span>ش</span></small></li>').join("");
  const cash = (d.mix.find((m) => m.id === "cash") || {}).deals || 0;
  return '<section class="dash-card dash-c-mix">' + dashHead(6, "كاش مقابل تمويل", '<span class="dash-chip"><bdi class="dash-tabnum">' + (total ? Math.round(cash / total * 100) : 0) + '%</bdi> <span>كاش</span></span>')
    + bar + '<ul class="dash-legend">' + legend + '</ul></section>';
}
// 7) الستوك والساحة
function dashStockStats() {
  const S = window.StockUI && window.StockUI.state;
  const V = window.StockViews;
  if (!S || !V) return { state: "none" };
  if (!S.data) return { state: "loading" };
  if (S.data.empty || !Array.isArray(S.data.rows) || !S.data.rows.length) return { state: "empty" };
  const rows = V.mergedRows();
  const clean = (t) => String(t == null ? "" : t).trim();
  const free = rows.filter((r) => clean(r.status) === "Available" && V.dealState(r) === "available" && !clean(r.booking) && (!clean(r.rawReservation) || clean(r.rawReservation) === "0") && !clean(r.customer) && !clean(r.salesperson));
  const temp = rows.filter((r) => V.dealState(r) === "reserved");
  const soon = temp.filter((r) => { const x = V.reservationInfo(r).days; return x !== null && x <= 2; });
  const mine = rows.filter((r) => isMySalesCode(r.salesperson, state, S.data.myCode || "") && ["reserved", "done"].includes(V.dealState(r)));
  return { state: "ok", total: rows.length, free: free.length, temp: temp.length, soon: soon.length, mine: mine.length, when: S.data.sourceModified || S.data.updatedAt || "" };
}
function dashStockCard() {
  const s = dashStockStats();
  if (s.state === "none") return "";
  let body;
  if (s.state === "loading") body = '<div class="dash-empty" data-dash-stock-loading>جارٍ تحميل بيانات الستوك…</div>';
  else if (s.state === "empty") body = '<div class="dash-empty"><p>لا توجد بيانات ستوك بعد. ارفع شيت الستوك أولاً.</p><button class="btn primary" type="button" data-action="nav" data-screen="stock">فتح الستوك</button></div>';
  else {
    const tile = (cls, n, label) => '<div class="dash-tile ' + cls + '"><strong class="dash-tabnum">' + dashNum(n) + '</strong><span>' + esc(label) + '</span></div>';
    body = '<div class="dash-tiles">' + tile("t-free", s.free, "متاحة (غير محجوزة)") + tile("t-temp", s.temp, "محجوزة مؤقتاً") + tile("t-soon", s.soon, "حجزها قرب ينتهي") + tile("t-mine", s.mine, "شاحناتي المحجوزة") + '</div>'
      + '<div class="dash-stock-foot"><span class="dash-muted"><b class="dash-tabnum">' + dashNum(s.total) + '</b> <span>شاحنة في الشيت</span>' + (s.when ? ' <span class="dash-dot" aria-hidden="true">•</span> <bdi>' + esc(formatDate(s.when)) + '</bdi>' : "") + '</span>'
      + '<span class="dash-stock-btns"><button class="btn small" type="button" data-action="nav" data-screen="stock">فتح الستوك</button><button class="btn small primary" type="button" data-action="dash-yard">طباعة كشف الساحة</button></span></div>';
  }
  return '<section class="dash-card dash-c-stock" id="dash-stock">' + dashHead(7, "الستوك وجاهزية الساحة", "") + body + '</section>';
}
// 9) آخر النشاطات
function dashRel(iso) {
  const t = Date.parse(iso || "");
  if (isNaN(t)) return "";
  const diff = (t - Date.now()) / 1000;
  const lang = (window.I18N && I18N.lang) || "ar";
  const rtf = new Intl.RelativeTimeFormat(lang === "ar" ? "ar-u-nu-latn" : lang, { numeric: "auto" });
  const a = Math.abs(diff);
  if (a < 60) return rtf.format(0, "second");
  if (a < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (a < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return formatDate(iso);
}
function dashActivityCard(d) {
  const items = d.events.map((ev) => {
    const open = ev.prospectId ? 'data-action="open-prospect" data-id="' + esc(ev.prospectId) + '"' : 'data-action="open-deal" data-id="' + esc(ev.dealId) + '"';
    return '<li><button type="button" ' + open + '><i class="dash-tl-dot" aria-hidden="true"></i><span class="dash-tl-body"><span class="dash-tl-top"><b class="dash-ellipsis" dir="auto">' + esc(ev.name) + '</b><time class="dash-tabnum" data-i18n-skip>' + esc(dashRel(ev.at)) + '</time></span><span class="dash-tl-text">' + esc(ev.text) + '</span></span></button></li>';
  }).join("");
  return '<section class="dash-card dash-c-activity">' + dashHead(9, "آخر النشاطات", "") + (items ? '<ul class="dash-timeline">' + items + '</ul>' : '<div class="dash-empty">لا توجد نشاطات مسجلة بعد.</div>') + '</section>';
}
let dashStockPoll = null;
function dashWatchStock() {
  clearInterval(dashStockPoll);
  let tries = 0;
  dashStockPoll = setInterval(() => {
    tries++;
    const box = document.getElementById("dash-stock");
    if (!box || ui.screen !== "home" || tries > 60) { clearInterval(dashStockPoll); return; }
    if (!box.querySelector("[data-dash-stock-loading]")) { clearInterval(dashStockPoll); return; }
    if (dashStockStats().state !== "loading") { const tmp = document.createElement("div"); tmp.innerHTML = dashStockCard(); if (tmp.firstElementChild) box.replaceWith(tmp.firstElementChild); clearInterval(dashStockPoll); }
  }, 1000);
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

// ---------- نوع الشاحنة والموديل: قوائم جاهزة + «أخرى…» ----------
function knownTruckModels() {
  const extra = [];
  const collect = (items) => (items || []).forEach((d) => (d.trucks || []).forEach((t) => { if (t && t.model) extra.push(String(t.model).trim()); }));
  collect(state && state.deals);
  collect(state && state.prospects);
  return extra;
}
function truckTypeFieldHtml(truck) {
  const value = String(truck.truckType || "");
  const known = TRUCK_TYPES.includes(value);
  const custom = value && !known;
  const opts = [`<option value="">اختر النوع</option>`].concat(TRUCK_TYPES.map((t) => `<option value="${esc(t)}"${t === value ? " selected" : ""}>${esc(t)}</option>`));
  opts.push(`<option value="${TRUCK_OTHER}"${custom ? " selected" : ""}>أخرى…</option>`);
  return `<label class="field"><span>نوع الشاحنة</span><select data-truck-type="${esc(truck.id)}">${opts.join("")}</select>
    <input class="truck-type-custom" data-truck-type-custom="${esc(truck.id)}" placeholder="اكتب نوع الشاحنة" value="${esc(custom ? value : "")}"${custom ? "" : " hidden"}></label>`;
}
function truckModelFieldHtml(truck) {
  const listId = "models-" + truck.id;
  const options = truckModelOptions(truck.truckType, knownTruckModels());
  return `<label class="field"><span>الموديل</span><input data-field="model" data-truck="${esc(truck.id)}" list="${esc(listId)}" value="${esc(truck.model)}" placeholder="اختر من القائمة أو اكتب" autocomplete="off">
    <datalist id="${esc(listId)}">${options.map((m) => `<option value="${esc(m)}"></option>`).join("")}</datalist></label>`;
}
function applyTruckTypeSelect(select) {
  if (!draft) return;
  const id = select.dataset.truckType;
  const truck = (draft.trucks || []).find((t) => t.id === id);
  if (!truck) return;
  const custom = document.querySelector(`[data-truck-type-custom="${CSS.escape(id)}"]`);
  if (select.value === TRUCK_OTHER) {
    if (custom) { custom.hidden = false; custom.focus(); truck.truckType = custom.value.trim(); }
  } else {
    if (custom) { custom.hidden = true; }
    truck.truckType = select.value;
  }
  const list = document.getElementById("models-" + id);
  if (list) list.innerHTML = truckModelOptions(truck.truckType, knownTruckModels()).map((m) => `<option value="${esc(m)}"></option>`).join("");
}

// ---------- ضريبة القيمة المضافة في نموذج الديل ----------
function vatFieldsHtml(deal) {
  const b = dealLevelVat(deal);
  const vatValue = b.vat === null ? "" : String(b.vat);
  return `<label class="field"><span>السعر (قبل الضريبة)</span><input data-field="price" inputmode="decimal" value="${esc(deal.price)}"></label>
      <label class="field vat-field"><span>ضريبة القيمة المضافة VAT (${Math.round(VAT_RATE * 100)}%)</span>
        <span class="vat-input-row"><input id="deal-vat" data-vat-input inputmode="decimal" value="${esc(vatValue)}" placeholder="15% تلقائياً"><button class="btn vat-reset" type="button" data-action="vat-reset" title="إعادة الحساب 15%">احسب 15%</button></span>
        <small class="muted" id="vat-mode">${b.manual ? "قيمة يدوية" : "محسوبة تلقائياً 15%"}</small></label>
      <p class="span-2 vat-total-line">الإجمالي شامل الضريبة: <b id="live-vat-total">${esc(b.total === null ? "—" : money(b.total))}</b></p>
      ${(deal.trucks || []).some(truckHasVatData) ? `<p class="span-2 muted vat-trucks-note">ملاحظة: توجد أسعار على مستوى الشاحنات، لذلك يُعتمد في القوائم والتقارير مجموع الشاحنات (${esc(vatSummaryText(deal))}).</p>` : ""}`;
}
function refreshVatLive(source) {
  if (!draft) return;
  const vatInput = document.getElementById("deal-vat");
  const b = dealLevelVat(draft);
  if (vatInput && source !== "vat") vatInput.value = b.vat === null ? "" : String(b.vat);
  const total = document.getElementById("live-vat-total");
  if (total) total.textContent = b.total === null ? "—" : money(b.total);
  const mode = document.getElementById("vat-mode");
  if (mode) mode.textContent = b.manual ? "قيمة يدوية" : "محسوبة تلقائياً 15%";
}
function truckVatFieldsHtml(truck) {
  const b = truckVatBreakdown(truck);
  return `<label class="field"><span>سعر الشاحنة (قبل الضريبة)</span><input data-field="price" data-truck="${esc(truck.id)}" inputmode="decimal" value="${esc(truck.price == null ? "" : truck.price)}"></label>
      <label class="field vat-field"><span>ضريبة القيمة المضافة VAT (${Math.round(VAT_RATE * 100)}%)</span>
        <span class="vat-input-row"><input data-truck-vat="${esc(truck.id)}" inputmode="decimal" value="${esc(b.vat === null ? "" : String(b.vat))}" placeholder="15% تلقائياً"><button class="btn vat-reset" type="button" data-action="truck-vat-reset" data-truck="${esc(truck.id)}" title="إعادة الحساب 15%">احسب 15%</button></span>
        <small class="muted" data-truck-vat-mode="${esc(truck.id)}">${b.manual ? "قيمة يدوية" : "محسوبة تلقائياً 15%"}</small></label>
      <p class="span-2 vat-total-line">إجمالي الشاحنة شامل الضريبة: <b data-truck-vat-total="${esc(truck.id)}">${esc(b.total === null ? "—" : money(b.total))}</b></p>`;
}
function refreshTruckVatLive(id, source) {
  if (!draft) return;
  const truck = (draft.trucks || []).find((t) => t.id === id);
  if (!truck) return;
  const b = truckVatBreakdown(truck);
  const inp = document.querySelector(`[data-truck-vat="${CSS.escape(id)}"]`);
  if (inp && source !== "vat") inp.value = b.vat === null ? "" : String(b.vat);
  const total = document.querySelector(`[data-truck-vat-total="${CSS.escape(id)}"]`);
  if (total) total.textContent = b.total === null ? "—" : money(b.total);
  const mode = document.querySelector(`[data-truck-vat-mode="${CSS.escape(id)}"]`);
  if (mode) mode.textContent = b.manual ? "قيمة يدوية" : "محسوبة تلقائياً 15%";
}
function cardVatHtml(deal) {
  const b = vatBreakdown(deal);
  if (b.before === null && b.vat === null) return "";
  return `<div class="vat-mini"><span><small>قبل الضريبة</small>${esc(money(b.before))}</span><span><small>الضريبة ${Math.round(VAT_RATE * 100)}%</small>${esc(money(b.vat))}</span><span class="vat-mini-total"><small>شامل الضريبة</small>${esc(money(b.total))}</span></div>`;
}
function vatCellsHtml(deal) {
  const b = vatBreakdown(deal);
  const c = (v) => `<td class="num">${esc(v === null ? "—" : money(v))}</td>`;
  return c(b.before) + c(b.vat) + c(b.total);
}

// ---------- تعديل اسم الشركة من قائمة الديلات ----------
function renameCompanyHtml() {
  const r = ui.rename;
  const deal = state.deals.find((d) => d.id === r.dealId);
  if (!deal) return "";
  const used = state.deals.filter((d) => d.customerId === deal.customerId && d.id !== deal.id).length
    + (state.prospects || []).filter((p) => p.customerId === deal.customerId).length;
  return `<div class="modal-card rename-modal" role="dialog" aria-modal="true">
    <h2>تعديل اسم الشركة</h2>
    ${used ? `<p class="muted">هذا الاسم مستخدم في ${used} عنصر آخر (ديلات/محتملين) وسيتحدّث هناك أيضاً.</p>` : ""}
    <label class="field"><span>اسم الشركة / العميل</span><input id="rename-company-input" value="${esc(r.value)}" autocomplete="off"></label>
    ${r.error ? `<div class="errors">${esc(r.error)}</div>` : ""}
    <div class="row-btns"><button class="btn primary" type="button" data-action="rename-save">حفظ</button><button class="btn" type="button" data-action="rename-cancel">إلغاء</button></div>
  </div>`;
}
function openRenameCompany(dealId) {
  const deal = state.deals.find((d) => d.id === dealId);
  if (!deal) return;
  ui.rename = { dealId: dealId, value: customerName(state.lists, deal.customerId), error: "" };
  renderModal();
  const inp = document.getElementById("rename-company-input");
  if (inp) { inp.focus(); inp.select(); }
}
function saveRenameCompany() {
  const r = ui.rename;
  if (!r) return;
  const inp = document.getElementById("rename-company-input");
  const value = String(inp ? inp.value : r.value).replace(/\s+/g, " ").trim();
  if (!value) { r.value = ""; r.error = "اسم الشركة لا يمكن أن يكون فارغاً."; renderModal(); const i = document.getElementById("rename-company-input"); if (i) i.focus(); return; }
  const deal = state.deals.find((d) => d.id === r.dealId);
  if (!deal) { ui.rename = null; renderModal(); return; }
  const lists = state.lists;
  if (!Array.isArray(lists.customers)) lists.customers = [];
  const norm = (v) => String(v || "").replace(/\s+/g, " ").trim().toLowerCase();
  const current = lists.customers.find((c) => c.id === deal.customerId);
  if (current && norm(current.name) === norm(value) && current.name === value) { ui.rename = null; renderModal(); return; }
  const other = lists.customers.find((c) => c.id !== deal.customerId && norm(c.name) === norm(value));
  if (other) {
    // اسم موجود مسبقاً: اربط هذا الديل به بدل إنشاء اسم مكرر.
    deal.customerId = other.id;
  } else if (current) {
    current.name = value;
  } else {
    const created = { id: uid("cust"), name: value };
    lists.customers.push(created);
    deal.customerId = created.id;
  }
  deal.updatedAt = new Date().toISOString();
  ui.rename = null;
  persist();
  render();
  toast("تم تحديث اسم الشركة: " + value);
}

// ---------- تقرير PDF لقائمة الديلات ----------
function dealsListFilterLabels() {
  const out = [];
  const lists = state.lists;
  if (ui.search && ui.search.trim()) out.push("بحث: " + ui.search.trim());
  if (ui.track) out.push("المسار: " + trackMeta(ui.track).name);
  if (ui.stage) out.push("المرحلة: " + ((stageById(lists, ui.stage) || {}).name || ui.stage));
  if (ui.priority) out.push("الأولوية: " + priorityName(ui.priority));
  if (ui.responsible) out.push("المسؤول: " + listName(lists.people, ui.responsible, ui.responsible));
  if (ui.needsReview) out.push("للمراجعة فقط");
  out.push(ui.showClosed ? "تشمل المكتملة" : "بدون المكتملة");
  return out;
}
function printDealsListReport() {
  const deals = shownDeals();
  if (!deals.length) { toast("لا توجد ديلات مطابقة للتصدير"); return; }
  const day = todayISO();
  let host = document.getElementById("deals-list-print");
  if (!host) { host = document.createElement("div"); host.id = "deals-list-print"; document.body.appendChild(host); }
  host.innerHTML = buildDealsListReportHtml(state, { deals: deals, day: day, filters: dealsListFilterLabels() });
  const oldTitle = document.title;
  document.title = dealsListPdfFilename(day);
  document.body.classList.add("print-deals-list");
  const cleanup = () => {
    document.title = oldTitle;
    document.body.classList.remove("print-deals-list");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  setTimeout(cleanup, 1500);
}

// ---------- حاسبة الضريبة (الرئيسية) ----------
function vatCalcHtml() {
  return `<section class="vat-calc" id="vat-calc">
    <div class="inline"><h2>حاسبة الضريبة</h2><span class="pill">ضريبة القيمة المضافة ${Math.round(VAT_RATE * 100)}%</span></div>
    <div class="vat-calc-grid">
      <label class="field"><span>المبلغ (ر.س)</span><input id="vat-calc-amount" inputmode="decimal" placeholder="مثال: 250,000" autocomplete="off"></label>
      <div class="field"><span>طريقة الحساب</span>
        <div class="seg vat-mode-seg">
          <label class="seg-opt"><input type="radio" name="vat-calc-mode" id="vat-calc-mode-add" value="add" checked><span>إضافة الضريبة<small>المبلغ قبل الضريبة</small></span></label>
          <label class="seg-opt"><input type="radio" name="vat-calc-mode" id="vat-calc-mode-extract" value="extract"><span>نزع الضريبة<small>المبلغ شامل الضريبة</small></span></label>
        </div>
      </div>
    </div>
    <div class="vat-calc-out">
      <div class="vat-out"><span>المبلغ قبل الضريبة</span><strong id="vc-before">—</strong><button class="btn small" type="button" data-action="vat-copy" data-target="vc-before">نسخ</button></div>
      <div class="vat-out"><span>الضريبة ${Math.round(VAT_RATE * 100)}%</span><strong id="vc-vat">—</strong><button class="btn small" type="button" data-action="vat-copy" data-target="vc-vat">نسخ</button></div>
      <div class="vat-out total"><span>الإجمالي شامل الضريبة</span><strong id="vc-total">—</strong><button class="btn small" type="button" data-action="vat-copy" data-target="vc-total">نسخ</button></div>
    </div>
  </section>`;
}
function parseAmount(text) {
  const arabic = "٠١٢٣٤٥٦٧٨٩", persian = "۰۱۲۳۴۵۶۷۸۹";
  let v = String(text || "").replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d))).replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)));
  v = v.replace(/٫/g, ".").replace(/[٬,\s]/g, "");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function vatCalcCompute(amount, mode) {
  if (amount === null) return { before: null, vat: null, total: null };
  if (mode === "extract") {
    const before = round2(amount / (1 + VAT_RATE));
    return { before: before, vat: round2(amount - before), total: round2(amount) };
  }
  const vat = round2(amount * VAT_RATE);
  return { before: round2(amount), vat: vat, total: round2(amount + vat) };
}
function vatCalcFormat(n) {
  return n === null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ر.س";
}
function updateVatCalc() {
  const inp = document.getElementById("vat-calc-amount");
  if (!inp) return;
  const extract = document.getElementById("vat-calc-mode-extract");
  const r = vatCalcCompute(parseAmount(inp.value), extract && extract.checked ? "extract" : "add");
  [["vc-before", r.before], ["vc-vat", r.vat], ["vc-total", r.total]].forEach(([id, v]) => {
    const el = document.getElementById(id);
    if (el) { el.textContent = vatCalcFormat(v); el.dataset.raw = v === null ? "" : v.toFixed(2); }
  });
}
function dealVatLinesHtml(deal) {
  const b = vatBreakdown(deal);
  if (b.before === null && b.vat === null) return "";
  const trucks = (deal.trucks || []).filter(truckHasVatData);
  const perTruck = trucks.length ? `<ul class="truck-vat-list">${trucks.map((t, i) => { const tb = truckVatBreakdown(t); return `<li>شاحنة ${esc(t.vin || String(i + 1))}: ${esc(vatSummaryText({ price: t.price, vat: t.vat, vatManual: t.vatManual }))}</li>`; }).join("")}</ul>` : "";
  return `<p class="vat-lines">${esc(b.fromTrucks ? "مجموع الشاحنات — " : "")}${esc(vatSummaryText(deal))}</p>${perTruck}`;
}
function vatSummaryText(deal) {
  const b = vatBreakdown(deal);
  if (b.before === null && b.vat === null) return "";
  return `قبل الضريبة ${money(b.before)} · الضريبة ${Math.round(VAT_RATE * 100)}% ${money(b.vat)} · شامل الضريبة ${money(b.total)}`;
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
      <button class="btn pdf-btn" type="button" data-action="deals-list-pdf">تصدير PDF</button>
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
    <h3 class="company-line"><span>${esc(customerName(state.lists, deal.customerId))}</span><button class="icon-btn rename-btn" type="button" data-action="rename-company" data-id="${esc(deal.id)}" title="تعديل اسم الشركة" aria-label="تعديل اسم الشركة"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg></button></h3>
    <p>${esc(truckSummary(deal))}</p>
    <p>${esc(waitingLabel(deal, state.lists))}</p>
    <p class="muted">${esc(daysLabel(daysInStage(deal, todayISO())))} في المرحلة · ${esc(money(balanceOf(deal)))}</p>
    ${cardVatHtml(deal)}
    <div class="row-btns">${prev}${next}</div>
  </article>`;
}
function tableHtml(deals) {
  const rows = deals.map((deal) => `<tr class="click" data-action="open-deal" data-id="${esc(deal.id)}">
    <td class="company-cell"><span>${esc(customerName(state.lists, deal.customerId))}</span><button class="icon-btn rename-btn" type="button" data-action="rename-company" data-id="${esc(deal.id)}" title="تعديل اسم الشركة" aria-label="تعديل اسم الشركة"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg></button></td>
    <td>${esc(trackMeta(deal.track).name)}</td>
    <td>${esc((stageById(state.lists, deal.stageId) || {}).name || "")}</td>
    <td>${esc(waitingLabel(deal, state.lists))}</td>
    <td>${esc(priorityName(deal.priority))}</td>
    ${vatCellsHtml(deal)}
    <td class="num">${esc(money(balanceOf(deal)))}</td>
    <td class="num">${esc(daysLabel(daysInStage(deal, todayISO())))}</td>
    <td>${deal.needsReview ? "للمراجعة" : ""}${deal.stageToConfirm ? " · أكّد" : ""}</td>
  </tr>`).join("");
  return `<div class="table-wrap"><table><thead><tr><th>العميل</th><th>المسار</th><th>المرحلة</th><th>بانتظار</th><th>الأولوية</th><th>السعر قبل الضريبة</th><th>ضريبة القيمة المضافة 15%</th><th>الإجمالي شامل الضريبة</th><th>المتبقي</th><th>في المرحلة</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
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

function reportHeadHtml(rl) {
  const seg = (v, label) => `<button type="button" data-action="report-lang" data-value="${v}" aria-pressed="${rl === v}" class="${rl === v ? "active" : ""}">${label}</button>`;
  return `<div class="page-head no-print"><div><h1>تقرير للمدير</h1><p>توقع ومتابعة. «تصدير PDF» يفتح نافذة الطباعة؛ اختر «حفظ كـ PDF».</p></div>
      <div class="rpt-tools">
        <div class="rpt-langbox"><span>لغة التقرير</span><div class="lang-switch rpt-lang" role="group" aria-label="Report language" data-i18n-skip>${seg("ar", "العربية")}${seg("en", "English")}</div></div>
        <div class="inline"><button class="btn primary" type="button" data-action="report-pdf">تصدير PDF</button><button class="btn" type="button" data-action="report-print">طباعة</button><button class="btn" type="button" data-action="export-report">تصدير Excel</button></div>
      </div></div>`;
}
function reportHtml() {
  const rl = reportLang();
  const paper = reportHtmlRaw(rl);
  return reportHeadHtml(rl) + rptControlsHtml() + (rl === "en" ? rptTr(paper, "en") : paper);
}
function reportHtmlRaw(rl) {
  const L = (ar, en) => (rl === "ar" ? ar : en);
  const sc = rptScope(state);
  const opt = rptOpts();
  const S = opt.sections;
  const model = reportModel(sc.state, todayISO());
  const k = model.kpis;
  const lists = state.lists;
  const orderOf = (id) => ((stageById(lists, id) || {}).order) || 0;
  const invoiceOrder = orderOf("st-invoice") || 90;
  const deliverOrder = orderOf("st-deliver") || 140;
  const open = sc.deals.filter((deal) => !isClosed(deal, lists));
  const invoiced = open.filter((deal) => { const o = orderOf(deal.stageId); return o >= invoiceOrder && o < deliverOrder; });
  const delivered = sc.deals.filter((deal) => { const o = orderOf(deal.stageId); return o >= deliverOrder; });
  const sumPrice = (arr) => arr.reduce((sum, deal) => sum + (dealPriceBefore(deal) || 0), 0);
  const pipeline = Math.round(k.weighted) + (k.confirmedBalance || 0);
  const kpis = [
    ["ديلات مؤكدة", String(k.confirmedCount), money(k.confirmedValue)],
    ["خط التوقع (مرجّح)", money(pipeline), "محتملون مرجّحون + متبقي المؤكدة"],
    ["عملاء محتملون", String(k.prospectCount), "من " + PROSPECT_LIMIT],
    ["قيد الفوترة", String(invoiced.length), money(sumPrice(invoiced))],
    ["تم التسليم", String(delivered.length), money(sumPrice(delivered))],
  ].map(([label, value, sub]) => '<article class="kpi"><span>' + esc(label) + "</span><strong>" + esc(value) + "</strong><em>" + esc(sub) + "</em></article>").join("");

  /* deals tables: the visible columns follow the toggles; every row carries a screen-only exclude button */
  let visCols = RPT_COLS.filter((c) => opt.cols[c.k]);
  if (!visCols.length) visCols = [RPT_COLS[0]];
  const numCols = { price: 1, vat: 1, total: 1, paid: 1, balance: 1, invoice: 1, days: 1 };
  const moneyTd = (v) => '<td class="num">' + esc(v === null || v === undefined ? "—" : money(v)) + "</td>";
  const dealCell = (row, key) => {
    const b = vatBreakdown(row.deal);
    switch (key) {
      case "customer": return '<td class="rt-cust">' + esc(row.customer) + "</td>";
      case "track": return "<td>" + esc(row.track) + "</td>";
      case "stage": return "<td>" + stageBadgeHtml(row.deal) + "</td>";
      case "price": return moneyTd(b.before);
      case "vat": return moneyTd(b.vat);
      case "total": return moneyTd(b.total);
      case "paid": return moneyTd(row.paid);
      case "balance": return moneyTd(row.balance);
      case "invoice": return '<td class="num">' + esc(formatDate(row.expectedInvoice)) + "</td>";
      case "waiting": return '<td class="waiting">' + esc(row.waiting) + "</td>";
      case "days": return '<td class="num">' + esc(String(row.days)) + "</td>";
      default: return "<td></td>";
    }
  };
  const xTd = (kind, id) => '<td class="no-print rpt-x"><button type="button" class="rpt-xbtn" data-rpt-act="exclude" data-kind="' + kind + '" data-id="' + esc(id) + '" title="' + esc(rptT("hideRow", rl)) + '" aria-label="' + esc(rptT("hideRow", rl)) + '">×</button></td>';
  const dealsTable = (rows, emptyAr, emptyEn) => {
    const head = '<th class="no-print rpt-x"></th>' + visCols.map((c) => '<th class="' + (numCols[c.k] ? "num" : "") + '">' + esc(c[rl]) + "</th>").join("");
    const body = rows.map((row) => "<tr>" + xTd("deal", row.deal.id) + visCols.map((c) => dealCell(row, c.k)).join("") + "</tr>").join("") ||
      '<tr><td colspan="' + (visCols.length + 1) + '">' + esc(L(emptyAr, emptyEn)) + "</td></tr>";
    return '<div class="table-wrap report-table-wrap"><table class="rt rt-deals"><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody></table></div>";
  };
  const activeRows = model.allDealRows.filter((row) => !sc.isCompleted(row.deal));
  const doneRows = model.allDealRows.filter((row) => sc.isCompleted(row.deal));

  const activeP = activeProspects(sc.prospects);
  const prospectRows = model.prospects.map((row, i) => "<tr>" + xTd("prospect", activeP[i] ? activeP[i].id : "") + "<td class=\"rt-cust\">" + esc(row.customer) + "</td><td class=\"num\">" + esc(String(row.probability)) + "%</td><td class=\"num\">" + esc(money(row.value)) + "</td><td class=\"num\">" + esc(money(row.weighted)) + "</td><td class=\"num\">" + esc(row.closeMonth ? monthLabel(row.closeMonth) : "—") + "</td><td class=\"num\">" + esc(formatDate(row.followUp)) + "</td></tr>").join("") || '<tr><td colspan="7">' + esc(L("لا محتملون نشطون.", "No active prospects.")) + "</td></tr>";

  const stageRows = model.stageSummary.map((row) => { const v = vatTotals(sc.deals.filter((d) => d.stageId === row.stageId)); return '<tr><td><span class="stage-badge"><span class="sb-label">' + esc(row.label) + '</span></span></td><td class="num">' + row.count + '</td><td class="num">' + row.trucks + '</td><td class="num">' + esc(money(v.before)) + '</td><td class="num">' + esc(money(v.vat)) + '</td><td class="num">' + esc(money(v.total)) + '</td><td class="num">' + esc(money(row.balance)) + "</td></tr>"; }).join("") || '<tr><td colspan="7">' + esc(L("لا بيانات.", "No data.")) + "</td></tr>";
  const monthRows = model.forecastMonths.map((row) => "<tr><td>" + esc(row.label) + '</td><td class="num">' + row.count + '</td><td class="num">' + esc(money(row.value)) + '</td><td class="num">' + esc(money(row.weighted)) + "</td></tr>").join("") || '<tr><td colspan="4">' + esc(L("لا محتملون.", "No prospects.")) + "</td></tr>";
  const probRows = model.forecastProbabilities.map((row) => '<tr><td class="num">' + esc(String(row.probability)) + '%</td><td class="num">' + row.count + '</td><td class="num">' + esc(money(row.value)) + '</td><td class="num">' + esc(money(row.weighted)) + "</td></tr>").join("") || '<tr><td colspan="4">' + esc(L("لا محتملون.", "No prospects.")) + "</td></tr>";
  const wrapT = (head, rows) => '<div class="table-wrap report-table-wrap"><table class="rt"><thead><tr>' + head + "</tr></thead><tbody>" + rows + "</tbody></table></div>";
  const th = (arr) => arr.map((h) => "<th>" + esc(h) + "</th>").join("");
  const period = rptPeriodText(rl);
  const any = S.kpis || S.summary || S.active || S.completed || S.prospects || S.forecast;

  const parts = [];
  if (S.kpis) parts.push('<section class="kpis report-kpis">' + kpis + "</section>");
  if (S.summary) parts.push("<h2>الديلات حسب المرحلة</h2>" + wrapT("<th>المرحلة</th><th>عدد الديلات</th><th>الشاحنات</th><th>السعر قبل الضريبة</th><th>ضريبة القيمة المضافة 15%</th><th>الإجمالي شامل الضريبة</th><th>المتبقي (ر.س)</th>", stageRows));
  if (S.active) parts.push("<h2>" + esc(L("الديلات النشطة", "Active Deals")) + " (" + activeRows.length + ")</h2>" + dealsTable(activeRows, "لا ديلات نشطة.", "No active deals."));
  if (S.completed) parts.push("<h2>" + esc(L("الديلات المنتهية أو المسلّمة", "Completed / Delivered Deals")) + " (" + doneRows.length + ")</h2>" + dealsTable(doneRows, "لا ديلات منتهية أو مسلّمة.", "No completed or delivered deals."));
  if (S.prospects) parts.push("<h2>العملاء المحتملون</h2>" + wrapT("<th class=\"no-print rpt-x\"></th><th>العميل</th><th>الاحتمال</th><th>القيمة</th><th>المرجحة</th><th>الإغلاق</th><th>المتابعة</th>", prospectRows));
  if (S.forecast) parts.push('<div class="report-two"><div><h2>التوقع حسب الشهر</h2>' + wrapT("<th>الشهر</th><th>العدد</th><th>القيمة</th><th>المرجحة</th>", monthRows) + "</div><div><h2>التوقع حسب الاحتمال</h2>" + wrapT("<th>الاحتمال</th><th>العدد</th><th>القيمة</th><th>المرجحة</th>", probRows) + "</div></div>");
  if (!any) parts.push('<p class="muted">' + esc(rptT("noSections", rl)) + "</p>");

  return '<article class="paper report report-sheet" id="report-paper" dir="' + (rl === "ar" ? "rtl" : "ltr") + '" lang="' + rl + '" data-i18n-skip>' +
    '<header class="report-head"><div class="wordmark"><span class="en">JuffaliTrucks</span></div><div class="report-meta"><h1>تقرير المدير — متابعة الديلات والتوقع</h1>' +
    "<p>البائع: <strong>" + esc(myCodeLabel()) + "</strong> · جدة · التاريخ: " + esc(formatDate(model.day)) + "</p>" +
    (period ? '<p class="report-period"><strong>' + esc(period) + "</strong></p>" : "") + "</div></header>" +
    '<div class="report-accent"></div>' + parts.join("") +
    '<footer class="report-foot"><span>سري — للاستخدام الداخلي</span><span>JuffaliTrucks · ' + esc(myCodeLabel()) + "</span></footer></article>";
}

function settingsHtml() {
  const tabs = [["customers", "العملاء"], ["people", "الأشخاص"], ["financeContacts", "جهات التمويل"], ["financeCompanies", "شركات التمويل"], ["stages", "المراحل"], ["extra", "قوائم إضافية"], ["alerts", "التنبيهات"], ["data", "البيانات"]].concat(MU.isOwner() ? [["admin", "لوحة الإدارة"]] : []);
  const nav = `<div class="tabs">${tabs.map(([id, label]) => `<button type="button" class="navbtn${ui.settingsTab === id ? " active" : ""}" data-action="settings-tab" data-tab="${id}">${label}</button>`).join("")}</div>`;
  return `<div class="page-head"><div><h1>الإعدادات والقوائم</h1><p>القوائم تُخزَّن بالمعرّف، فتعديل الاسم ينعكس على الديلات.</p></div></div>${nav}${settingsBody()}`;
}
function settingsBody() {
  const tab = ui.settingsTab;
  if (tab === "admin") return MU.isOwner() ? MU.adminHtml() : "";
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
    <label class="field"><span>رموز البائع الخاصة بي في الستوك (مفصولة بفاصلة)</span><input id="set-mycodes" dir="ltr" value="${esc(myCodes().join(", "))}" placeholder="WR - MJ, WR - MA"></label>
    <label class="field"><span>مدة الحجز الافتراضية في الستوك (أيام) — لتقدير الانتهاء</span><input id="set-resdays" type="number" min="1" max="90" value="${esc(s.reservationDays || 5)}"></label>
  </div>
  <p class="muted">تُطابق الرموز بمرونة (WR-MJ، MJ WR، بدون حساسية لحالة الأحرف). الأول هو الرمز المعروض في التقارير وأسماء الملفات. رمز السيرفر يُدمج مع هذه القائمة ولا يستبدلها.</p>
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
    ${twofaCardHtml()}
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
  const trucks = (deal.trucks || []).map((truck) => `<li><b>${esc(truck.vin || "بدون هيكل")}</b> · ${truck.truckType ? esc(truck.truckType) + " · " : ""}${esc(truck.model || "")} ${esc(truck.year || "")} · ${esc(listName(state.lists.locations, truck.locationId, ""))} · ${esc(listName(state.lists.ctStatuses, truck.ctStatusId, ""))}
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
    <p>السعر ${esc(money(dealPriceBefore(deal)))} · المدفوع ${esc(money(numOrNull(deal.amountPaid)))} · المتبقي ${esc(money(balanceOf(deal)))}</p>
    ${dealVatLinesHtml(deal)}
    <p class="muted">${deal.transport === "public" ? "نقل عام — 1,300 ر.س" : deal.transport === "private" ? "نقل خاص — 700 ر.س" : "نوع النقل غير محدد"} · ${esc(deal.contact || "")}</p>
    <h3>المستندات ${progress.done}/${progress.total}</h3>
    <div class="progress" data-progress><span style="width:${progress.total ? Math.round(100 * progress.done / progress.total) : 0}%"></span></div>
    ${docs}
    <div class="add-row"><input id="custom-doc" placeholder="مستند إضافي"><button class="btn" type="button" data-action="add-custom-doc" data-id="${esc(deal.id)}">إضافة</button></div>
    <h3>سجل الحركة</h3>
    <div class="add-row"><input id="activity-text" placeholder="ملاحظة أو اتصال"><button class="btn" type="button" data-action="add-activity" data-id="${esc(deal.id)}">إضافة</button></div>
    <ul>${activity}</ul>
    <h3>تنقل المراحل</h3><ul>${history}</ul>
    <p class="muted" data-i18n-skip>${esc(deal.notes || "")}</p>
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
      ${truckTypeFieldHtml(truck)}
      ${truckModelFieldHtml(truck)}
      <label class="field"><span>السنة</span><input data-field="year" data-truck="${esc(truck.id)}" value="${esc(truck.year)}"></label>
      <label class="field"><span>الموقع</span><select data-field="locationId" data-truck="${esc(truck.id)}">${selectList("locations", truck.locationId, "الموقع")}</select></label>
      <label class="field"><span>C.T</span><select data-field="ctStatusId" data-truck="${esc(truck.id)}">${selectList("ctStatuses", truck.ctStatusId, "الحالة")}</select></label>
      <label class="field span-2"><span>تفاصيل</span><input data-field="details" data-truck="${esc(truck.id)}" value="${esc(truck.details)}"></label>
      ${truckVatFieldsHtml(truck)}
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
      ${vatFieldsHtml(deal)}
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
    ${truckTypeFieldHtml(truck)}
    ${truckModelFieldHtml(truck)}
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
  if (ui.rename) {
    el.hidden = false;
    el.innerHTML = renameCompanyHtml();
    return;
  }
  if (ui.confirm) {
    el.hidden = false;
    const cf = ui.confirm, who = cf.who ? '<p class="confirm-who" data-i18n-skip><strong>' + esc(cf.who.name) + '</strong><bdi dir="ltr">' + esc(cf.who.email) + '</bdi></p>' : "";
    el.innerHTML = `<div class="modal-card"><h3>${esc(cf.title)}</h3>${who}<p>${esc(cf.body)}</p><div class="inline"><button class="btn ${cf.danger ? "danger member-delete" : "primary"}" type="button" data-action="confirm-yes">${esc(cf.yes || "تأكيد")}</button><button class="btn" type="button" data-action="confirm-no">إلغاء</button></div></div>`;
    return;
  }
  el.hidden = true;
  el.innerHTML = "";
}
function askConfirm(title, body, opts) {
  return new Promise((resolve) => {
    ui.confirm = { title: title, body: body, resolve: resolve, who: opts && opts.who, yes: opts && opts.yes, danger: !!(opts && opts.danger) };
    renderModal();
  });
}
function alertsHtml() {
  const actions = buildActions(state, todayISO());
  const unread = actions.filter((action) => !isAlertRead(action)).length;
  const visible = actions.filter((action) => !(isAlertRead(action) && alertsCleared[alertReadKey(action)]));
  const clearedCount = actions.length - visible.length;
  const hasReadVisible = visible.some((action) => isAlertRead(action));
  const items = visible.map((action) => {
    const read = isAlertRead(action);
    return '<button class="action ' + (action.severity === "high" ? "high" : "") + (read ? " is-read" : " is-unread") + '" type="button" data-action="' + (action.prospectId ? "open-prospect" : "open-deal") + '" data-id="' + esc(action.prospectId || action.dealId) + '"><span class="alert-body"><b>' + esc(action.title) + '</b><small>' + esc(action.detail || "") + '</small></span>' + (read ? '<span class="alert-read-tag">' + esc("مقروءة") + '</span>' : '<span class="alert-new-dot" aria-hidden="true"></span>') + '</button>';
  }).join("") || '<p class="muted">' + esc(actions.length ? "لا تنبيهات معروضة، المقروءة ممسوحة." : "لا تنبيهات.") + '</p>';
  const status = actions.length && unread === 0 ? '<span class="alerts-allread">' + esc("الكل مقروء") + " ✓" + '</span>' : "";
  const clearBtn = hasReadVisible ? '<button type="button" class="alerts-clear" data-action="alerts-clear-read">' + esc("مسح المقروءة") + '</button>' : (clearedCount ? '<button type="button" class="alerts-clear" data-action="alerts-show-read">' + esc("إظهار المقروءة") + '</button>' : "");
  return '<div class="inline alerts-head"><b>' + esc("التنبيهات") + '</b>' + status + clearBtn + '<button type="button" data-action="toggle-alerts">' + esc("إغلاق") + '</button></div>' + items;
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
  draft.trucks = (draft.trucks || []).filter((truck) => String(truck.vin || "").trim() || String(truck.model || "").trim() || numOrNull(truck.price) !== null);
  draft.trucks.forEach((truck) => { truck.vin = String(truck.vin || "").trim().toUpperCase(); });
  if (!draft.trucks.length) ui.formErrors.push("أضف شاحنة واحدة على الأقل برقم هيكل أو موديل.");
  if (ui.formErrors.length) { renderDrawer(); return; }
  ["price", "amountPaid", "vat"].forEach((key) => {
    if (draft[key] === "" || draft[key] === null || draft[key] === undefined) draft[key] = "";
    else draft[key] = Number(draft[key]);
  });
  if (draft.vat === "" || !draft.vatManual || !Number.isFinite(draft.vat)) { draft.vat = ""; draft.vatManual = false; }
  draft.trucks.forEach((truck) => {
    ["price", "vat"].forEach((key) => {
      if (truck[key] === "" || truck[key] === null || truck[key] === undefined) truck[key] = "";
      else truck[key] = Number(truck[key]);
      if (!Number.isFinite(truck[key])) truck[key] = "";
    });
    if (truck.vat === "" || !truck.vatManual) { truck.vat = ""; truck.vatManual = false; }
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
  downloadManagerReportWorkbook(state, todayISO());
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

window.addEventListener("i18n:change", () => { const f = document.querySelector(".login-credit"); if (f) f.innerHTML = loginCreditHtml(); });
function loginCreditHtml() {
  const lang = window.I18N && I18N.lang ? I18N.lang : "ar";
  if (lang === "en") return '<span dir="ltr" lang="en">Designed &amp; built completely by Mohammad Alsmadi</span>';
  if (lang === "de") return '<span dir="ltr" lang="de">Vollständig entworfen und entwickelt von Mohammad Alsmadi</span>';
  return '<span dir="rtl" lang="ar">تم التصميم والتطوير بالكامل بواسطة <bdi dir="ltr">Mohammad Alsmadi</bdi></span>';
}
function loginShell(inner, extraClass) {
  return '<div class="login login-screen' + (extraClass ? " " + extraClass : "") + '" id="login-screen">' +
    '<div class="login-topbar">' + I18N.switcher() + "</div>" +
    '<main class="login-stage">' + inner + "</main>" +
    '<footer class="login-credit" data-i18n-skip>' + loginCreditHtml() + '</footer>' +
  "</div>";
}
function loginBrandHtml() {
  return '<div class="login-brand"><img class="login-logo" src="img/juffali-trucks-logo-dark.png" alt="JuffaliTrucks">' +
    
    "<h1>متابعة الديلات</h1>" +
    '<p class="muted">بوابة فريق المبيعات · <bdi dir="ltr">JuffaliTrucks</bdi> · جدة</p></div>';
}
function loginHtml() {
  const head = loginBrandHtml();
  const error = `<p id="login-error" class="errors" ${ui.loginError ? "" : "hidden"}>${esc(ui.loginError)}</p>`;
  if (ui.authMode === "loading") {
    return loginShell(`<div class="login-card login-single">${head}<p class="muted">جارٍ التحقق…</p></div>`);
  }
  if (ui.authMode === "offline") {
    return loginShell(`<div class="login-card login-single">${head}
    <p class="errors">تعذر الاتصال بالسيرفر للتحقق من تسجيل الدخول.</p>
    <div class="inline"><button class="btn primary" type="button" data-action="retry-status">إعادة المحاولة</button></div>
  </div>`);
  }
  if (ui.authMode === "forgot") return loginShell(forgotHtml(head, error));
  if (ui.authMode === "reset") return loginShell(resetHtml(head, error));
  if (ui.authMode === "setup") {
    return loginShell(`<form class="login-card login-single" id="setup-form" autocomplete="on">
    ${head}
    <h2 class="login-sub">إعداد الدخول لأول مرة</h2>
    <p class="muted">أدخل اسم المستخدم واختر كلمة سر جديدة. تُحفظ على السيرفر مشفّرة، وتستخدمها بعدها لتسجيل الدخول من أي جهاز.</p>
    <label class="field"><span>اسم المستخدم</span><input id="setup-user" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" placeholder="مثال: MJS" dir="ltr" required></label>
    <label class="field"><span>كلمة السر الجديدة</span><input id="setup-pass" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
    <label class="field"><span>تأكيد كلمة السر</span><input id="setup-pass2" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
    <p class="muted">كلمة السر يجب أن تكون ${MIN_PASSWORD} أحرف على الأقل.</p>
    ${error}
    <div class="inline"><button class="btn primary" type="submit">حفظ ودخول</button></div>
  </form>`);
  }
  const totpStep = ui.authMode === "totp" && ui.totp;
  const primary = totpStep ? totpFormHtml(error) : `<form class="login-form-pane" id="login-form" autocomplete="on">
    <h2 class="login-sub">تسجيل الدخول</h2>
    <label class="field"><span>اسم المستخدم أو البريد الإلكتروني</span><input id="login-user" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" placeholder="MJS / name@company.com" dir="ltr" required></label>
    <label class="field"><span>كلمة السر</span><input id="login-pass" type="password" autocomplete="current-password" required></label>
    ${error}
    <div class="inline"><button class="btn primary login-submit" type="submit">تسجيل الدخول</button></div>
    <p class="forgot-line"><button class="linkbtn" type="button" data-action="forgot">نسيت كلمة السر؟</button></p>
  </form>`;
  const approveNote = ui.qrApproveId && !sessionToken() ? '<p class="qr-approve-note" id="qr-approve-note">سجّل الدخول أولاً على هذا الجهاز لتأكيد دخول الجهاز الجديد.</p>' : "";
  if (totpStep) {
    return loginShell('<div class="login-card login-single totp-step">' + head + approveNote + primary + "</div>");
  }
  const q = qrState();
  const tab = q.tab === "qr" || q.tab === "signup" ? q.tab : "form";
  const pane = tab === "signup" ? MU.signupHtml() : primary;
  return loginShell('<div class="login-card login-split" data-tab="' + tab + '">' +
    '<div class="login-tabs" role="tablist"><button type="button" role="tab" data-action="login-tab" data-tab="form" aria-selected="' + (tab === "form") + '" class="' + (tab === "form" ? "active" : "") + '">اسم المستخدم وكلمة السر</button>' +
    '<button type="button" role="tab" data-action="login-tab" data-tab="qr" aria-selected="' + (tab === "qr") + '" class="' + (tab === "qr" ? "active" : "") + '">تسجيل الدخول بالباركود</button>' +
    '<button type="button" role="tab" data-action="login-tab" data-tab="signup" aria-selected="' + (tab === "signup") + '" class="' + (tab === "signup" ? "active" : "") + '">إنشاء حساب جديد</button></div>' +
    '<section class="login-primary">' + head + approveNote + pane + "</section>" +
    qrPanelHtml() +
  "</div>", "with-qr");
}
function forgotHtml(head, error) {
  if (ui.forgotSent) {
    return `<div class="login-card login-single">
    ${head}
    <h2 class="login-sub">نسيت كلمة السر؟</h2>
    <p>إذا كان الحساب موجوداً، وصل رابط على الإيميل الاحتياطي <bdi dir="ltr">m•••@gmail.com</bdi></p>
    <p class="muted">الرابط صالح لمدة 30 دقيقة ويُستخدم مرة واحدة. تحقق من البريد الوارد ومجلد الرسائل غير المرغوب فيها.</p>
    ${error}
    <div class="inline"><button class="btn primary" type="button" data-action="back-login">العودة لتسجيل الدخول</button></div>
  </div>`;
  }
  return `<div class="login-card login-single">
    ${head}
    <h2 class="login-sub">نسيت كلمة السر؟</h2>
    <p class="muted">سنرسل رابط إعادة تعيين كلمة السر إلى الإيميل الاحتياطي <bdi dir="ltr">m•••@gmail.com</bdi></p>
    ${error}
    <div class="inline"><button class="btn primary" type="button" data-action="forgot-send">إرسال رابط إعادة التعيين</button><button class="btn" type="button" data-action="back-login">رجوع</button></div>
  </div>`;
}
function resetHtml(head, error) {
  if (ui.resetDone) {
    return `<div class="login-card login-single">
    ${head}
    <h2 class="login-sub">تم تغيير كلمة السر</h2>
    <p class="muted">تم تسجيل الخروج من جميع الأجهزة. سجّل الدخول بكلمة السر الجديدة.</p>
    <div class="inline"><button class="btn primary" type="button" data-action="back-login">تسجيل الدخول</button></div>
  </div>`;
  }
  return `<form class="login-card login-single" id="reset-form" autocomplete="on">
    ${head}
    <h2 class="login-sub">إعادة تعيين كلمة السر</h2>
    <label class="field"><span>كلمة السر الجديدة</span><input id="reset-pass" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
    <label class="field"><span>تأكيد كلمة السر</span><input id="reset-pass2" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>
    <p class="muted">كلمة السر يجب أن تكون ${MIN_PASSWORD} أحرف على الأقل.</p>
    ${error}
    <div class="inline"><button class="btn primary" type="submit">حفظ كلمة السر الجديدة</button></div>
  </form>`;
}
function renderLogin() {
  ui.gate = "login";
  document.getElementById("app").innerHTML = loginHtml();
  if (ui.authMode === "totp" && ui.totp) {
    const input = document.getElementById("totp-code");
    if (input && !input.disabled && document.activeElement !== input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
    if (!ui.totpTimer) ui.totpTimer = setInterval(tickTotpCountdown, 1000);
  }
  ensureQrLogin();
  if (window.MU && MU.loadLocalStockCodes) MU.loadLocalStockCodes();
}

/* ===== TOTP 2FA (authenticator app) — login step shown only when the server answers {totpRequired:true} ===== */
function stopTotpTimer() {
  if (ui.totpTimer) { clearInterval(ui.totpTimer); ui.totpTimer = 0; }
}
function leaveTotp() {
  stopTotpTimer();
  ui.totp = null;
}
function totpLeftSeconds() {
  if (!ui.totp) return 0;
  return Math.max(0, Math.ceil((ui.totp.expiresAt - Date.now()) / 1000));
}
function totpCountdownText() {
  const left = totpLeftSeconds();
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, "0");
  return "الوقت المتبقي: " + mm + ":" + ss;
}
function totpFormHtml(error) {
  const t = ui.totp || { dead: false, busy: false, value: "" };
  return '<form class="login-form-pane" id="totp-form" autocomplete="one-time-code" novalidate>' +
    '<h2 class="login-sub">المصادقة الثنائية</h2>' +
    '<p class="otp-sent">أدخل الرمز المكوّن من ستة أرقام من تطبيق المصادقة.</p>' +
    '<p class="muted otp-valid" id="totp-countdown">' + totpCountdownText() + "</p>" +
    '<label class="field otp-field"><span>رمز تطبيق المصادقة</span>' +
      '<input id="totp-code" class="otp-input otp-input-6" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" dir="ltr"' +
      ' aria-label="رمز تطبيق المصادقة" value="' + esc(t.value || "") + '"' + (t.dead ? " disabled" : "") + "></label>" +
    error +
    '<div class="inline otp-actions"><button class="btn primary" type="submit"' + (t.dead || t.busy ? " disabled" : "") + ">تأكيد الدخول</button></div>" +
    '<p class="forgot-line"><button class="linkbtn" type="button" data-action="totp-back">رجوع</button></p>' +
  "</form>";
}
function startTotpStep(data) {
  stopTotpTimer();
  stopQrLogin();
  const secs = Number(data.expiresInSeconds) > 0 ? Number(data.expiresInSeconds) : 300;
  ui.totp = { challengeId: String(data.challengeId || ""), expiresAt: Date.now() + secs * 1000, busy: false, dead: false, value: "" };
  ui.authMode = "totp";
  ui.loginError = "";
  renderLogin();
}
function tickTotpCountdown() {
  if (ui.authMode !== "totp" || !ui.totp || ui.gate !== "login") { stopTotpTimer(); return; }
  const el = document.getElementById("totp-countdown");
  if (el) el.textContent = I18N.tr(totpCountdownText());
  if (totpLeftSeconds() <= 0 && !ui.totp.dead) {
    ui.totp.dead = true;
    ui.loginError = "انتهت صلاحية طلب الدخول. سجّل الدخول من جديد.";
    stopTotpTimer();
    renderLogin();
  }
}
function totpErrorText(res) {
  const d = (res && res.data) || {};
  const left = Number.isFinite(Number(d.attemptsLeft)) ? Number(d.attemptsLeft) : 0;
  switch (d.error) {
    case "totp_invalid": return { text: "الرمز غير صحيح أو مستخدم من قبل. المحاولات المتبقية: " + left, dead: false };
    case "totp_locked": return { text: "محاولات خاطئة كثيرة. سجّل الدخول من جديد.", dead: true };
    case "totp_expired": return { text: "انتهت صلاحية طلب الدخول. سجّل الدخول من جديد.", dead: true };
    case "totp_bad_request": return { text: "أدخل الرمز المكوّن من ستة أرقام.", dead: false };
    case "locked": return { text: lockMessage(d), dead: true };
    default: return { text: "تعذر تسجيل الدخول الآن. حاول مرة أخرى.", dead: false };
  }
}
async function submitTotp() {
  const t = ui.totp;
  if (!t || ui.authMode !== "totp" || t.busy || t.dead) return;
  const input = document.getElementById("totp-code");
  const code = String((input && input.value) || "").replace(/\D/g, "").slice(0, 6);
  t.value = code;
  if (!/^\d{6}$/.test(code)) { ui.loginError = "أدخل الرمز المكوّن من ستة أرقام."; renderLogin(); return; }
  t.busy = true;
  const btn = document.querySelector("#totp-form button[type=submit]");
  if (btn) { btn.disabled = true; btn.textContent = I18N.tr("جارٍ التحقق…"); }
  let res;
  try { res = await authRequest("?login=1", { action: "verify-totp", challengeId: t.challengeId, code: code }); }
  catch (error) {
    t.busy = false;
    ui.loginError = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى.";
    renderLogin();
    return;
  }
  t.busy = false;
  if (res.ok && res.data && res.data.token) { leaveTotp(); await afterLogin(res.data.token, res.data.expiresAt, res.data.user); return; }
  const e = totpErrorText(res);
  ui.loginError = e.text;
  if (e.dead) t.dead = true;
  else if ((res.data || {}).error === "totp_invalid") t.value = "";
  renderLogin();
}
function onCodeInput(event) {
  const input = event.target;
  const clean = String(input.value || "").replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) & 15)).replace(/\D/g, "").slice(0, 6);
  if (input.value !== clean) input.value = clean;
  if (input.id === "totp-code") {
    if (ui.totp) ui.totp.value = clean;
    if (clean.length === 6) submitTotp();
  }
}

/* ===== QR Code login (scan with a phone that is already signed in) ===== */
const QR_POLL_MS = 2500;
function qrState() {
  if (!ui.qrLogin) ui.qrLogin = { status: "idle", qrId: "", pollSecret: "", expiresAt: 0, gen: 0, pollTimer: 0, tickTimer: 0, tab: "form" };
  return ui.qrLogin;
}
function qrApproveUrl(qrId) {
  return location.origin + location.pathname + "?qr-approve=" + encodeURIComponent(qrId);
}
function stopQrLogin() {
  const q = ui.qrLogin;
  if (!q) return;
  q.gen++;
  if (q.pollTimer) { clearTimeout(q.pollTimer); q.pollTimer = 0; }
  if (q.tickTimer) { clearInterval(q.tickTimer); q.tickTimer = 0; }
}
function qrLeftText(q) {
  const left = Math.max(0, Math.ceil((q.expiresAt - Date.now()) / 1000));
  return Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
}
function qrPanelHtml() {
  const q = qrState();
  let inner = "";
  if (q.status === "ready") {
    const svg = typeof QR !== "undefined" ? QR.svg(qrApproveUrl(q.qrId), { scale: 4, border: 3 }) : "";
    inner = '<button type="button" class="qr-frame qr-tap" id="qr-frame" data-action="qr-share" aria-label="إرسال رابط التأكيد لجهازي الآخر">' + svg + "</button>" +
      '<p class="qr-timer"><span class="qr-timer-label">ينتهي خلال</span> <bdi dir="ltr" id="qr-countdown">' + qrLeftText(q) + "</bdi></p>";
  } else if (q.status === "loading" || q.status === "idle") {
    inner = '<div class="qr-frame qr-placeholder"><span class="muted">جارٍ تجهيز الباركود…</span></div>';
  } else if (q.status === "expired") {
    inner = '<div class="qr-frame qr-placeholder qr-expired"><span>انتهت صلاحية الباركود</span></div>' +
      '<p><button class="btn" type="button" data-action="qr-refresh">تحديث الباركود</button></p>';
  } else if (q.status === "approved") {
    inner = '<div class="qr-frame qr-placeholder qr-ok"><span>تم التأكيد ✓ جارٍ الدخول…</span></div>';
  } else {
    inner = '<div class="qr-frame qr-placeholder"><span class="muted">بانتظار تحديث السيرفر</span></div>' +
      '<p><button class="btn" type="button" data-action="qr-refresh">تحديث الباركود</button></p>';
  }
  return '<aside class="qr-panel" id="qr-panel" aria-label="تسجيل الدخول بالباركود">' +
    '<h2 class="login-sub qr-title">تسجيل الدخول بالباركود</h2>' + inner +
    '<p class="muted qr-hint">امسح الباركود بكاميرا جوالك المسجّل دخول فيه</p>' +
    (q.status === "ready" ? '<div class="qr-share-row"><button class="btn qr-share-btn" type="button" data-action="qr-share-btn">إرسال رابط التأكيد لجهازي الآخر</button></div>' +
      '<p class="muted qr-mobile-hint">على الموبايل: اضغط على الباركود لإرسال رابط التأكيد لجهازي الآخر أو نسخه لجهازك المسجّل</p>' : "") +
  "</aside>";
}
function qrPanelVisible() {
  return ui.gate === "login" && ui.authMode === "login" && !!document.getElementById("qr-panel");
}
function refreshQrPanel() {
  const panel = document.getElementById("qr-panel");
  if (!panel) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = qrPanelHtml();
  panel.replaceWith(tmp.firstChild);
}
async function startQrLogin() {
  const q = qrState();
  stopQrLogin();
  const gen = q.gen;
  q.status = "loading"; q.qrId = ""; q.pollSecret = "";
  refreshQrPanel();
  let res;
  try { res = await authRequest("?qr-login-start=1", {}); }
  catch (error) { res = null; }
  if (gen !== q.gen || !qrPanelVisible()) return;
  if (res && res.ok && res.data && /^[a-f0-9]{32}$/.test(res.data.qrId || "") && /^[a-f0-9]{32}$/.test(res.data.pollSecret || "")) {
    const secs = Number(res.data.expiresInSeconds) > 0 ? Number(res.data.expiresInSeconds) : 120;
    q.qrId = res.data.qrId; q.pollSecret = res.data.pollSecret; q.expiresAt = Date.now() + secs * 1000; q.status = "ready";
    refreshQrPanel();
    q.tickTimer = setInterval(tickQrCountdown, 1000);
    q.pollTimer = setTimeout(() => pollQrLogin(gen), QR_POLL_MS);
  } else {
    q.status = "unavailable";
    refreshQrPanel();
  }
}
function tickQrCountdown() {
  const q = ui.qrLogin;
  if (!q || !qrPanelVisible()) { if (q && q.tickTimer) { clearInterval(q.tickTimer); q.tickTimer = 0; } return; }
  if (q.status !== "ready") return;
  if (q.expiresAt <= Date.now()) {
    stopQrLogin();
    q.status = "expired";
    refreshQrPanel();
    return;
  }
  const el = document.getElementById("qr-countdown");
  if (el) el.textContent = qrLeftText(q);
}
async function pollQrLogin(gen) {
  const q = ui.qrLogin;
  if (!q || gen !== q.gen) return;
  if (!qrPanelVisible() || q.status !== "ready") { stopQrLogin(); return; }
  if (document.visibilityState === "hidden") { q.pollTimer = setTimeout(() => pollQrLogin(gen), QR_POLL_MS); return; }
  let res;
  try { res = await authRequest("?qr-login-poll=1", { qrId: q.qrId, pollSecret: q.pollSecret }); }
  catch (error) { res = null; }
  if (gen !== q.gen) return;
  const d = (res && res.data) || {};
  if (res && res.ok && d.status === "approved" && d.token) {
    stopQrLogin();
    q.status = "approved";
    refreshQrPanel();
    await afterLogin(d.token, d.expiresAt, d.user);
    return;
  }
  if (res && (d.status === "expired" || res.status === 404 || res.status === 400)) {
    stopQrLogin();
    q.status = d.status === "expired" ? "expired" : "unavailable";
    refreshQrPanel();
    return;
  }
  q.pollTimer = setTimeout(() => pollQrLogin(gen), QR_POLL_MS);
}
function ensureQrLogin() {
  if (!qrPanelVisible()) { stopQrLogin(); return; }
  const q = qrState();
  if (q.status === "idle" || (q.status === "ready" && q.expiresAt <= Date.now())) startQrLogin();
  else if (q.status === "ready" && !q.pollTimer) {
    if (!q.tickTimer) q.tickTimer = setInterval(tickQrCountdown, 1000);
    q.pollTimer = setTimeout(() => pollQrLogin(q.gen), QR_POLL_MS);
  }
}

/* ===== Phone side: approve a QR login (?qr-approve=<qrId>) ===== */
function readQrApproveFromUrl() {
  try {
    const v = new URL(location.href).searchParams.get("qr-approve") || "";
    return /^[a-f0-9]{32}$/.test(v) ? v : "";
  } catch (error) { return ""; }
}
function clearQrApproveFromUrl() {
  try {
    const url = new URL(location.href);
    if (!url.searchParams.has("qr-approve")) return;
    url.searchParams.delete("qr-approve");
    history.replaceState(null, "", url.pathname + (url.searchParams.toString() ? "?" + url.searchParams.toString() : "") + url.hash);
  } catch (error) { /* ignore */ }
}
function qrApproveModalHtml() {
  const a = ui.qrApprove;
  if (!a) return "";
  let body = "";
  if (a.state === "done") {
    body = '<p class="qr-approve-ok" id="qr-approve-ok">تم تأكيد الدخول للجهاز الجديد ✓</p>' +
      '<div class="inline"><button class="btn primary" type="button" data-action="qr-approve-close">إغلاق</button></div>';
  } else if (a.state === "error") {
    body = '<p class="errors">' + esc(a.message || "") + "</p>" +
      '<div class="inline"><button class="btn primary" type="button" data-action="qr-approve-close">إغلاق</button></div>';
  } else {
    body = "<p>هل تريد تسجيل الدخول على الجهاز الذي يعرض هذا الباركود؟ وافق فقط إذا كنت أنت من فتح تلك الصفحة.</p>" +
      '<div class="inline"><button class="btn primary" type="button" data-action="qr-approve-yes"' + (a.state === "busy" ? " disabled" : "") + ">تأكيد الدخول</button>" +
      '<button class="btn" type="button" data-action="qr-approve-close">إلغاء</button></div>';
  }
  return '<div class="modal qr-approve-modal" id="qr-approve-modal"><div class="modal-card" role="dialog" aria-modal="true">' +
    '<h2 class="login-sub">تأكيد تسجيل دخول جهاز جديد؟</h2>' + body + "</div></div>";
}
function renderQrApprove() {
  let host = document.getElementById("qr-approve-host");
  if (!host) { host = document.createElement("div"); host.id = "qr-approve-host"; document.body.appendChild(host); }
  host.innerHTML = qrApproveModalHtml();
}
function maybeShowQrApprove() {
  if (!ui.qrApproveId || !sessionToken() || ui.gate !== "app") return;
  if (!ui.qrApprove) ui.qrApprove = { qrId: ui.qrApproveId, state: "ask", message: "" };
  renderQrApprove();
}
function closeQrApprove() {
  ui.qrApprove = null;
  ui.qrApproveId = "";
  clearQrApproveFromUrl();
  renderQrApprove();
}
async function approveQrLogin() {
  const a = ui.qrApprove;
  if (!a || a.state === "busy") return;
  a.state = "busy";
  renderQrApprove();
  let res;
  try { res = await totpApi("?qr-login-approve=1", "POST", { qrId: a.qrId }); }
  catch (error) { a.state = "error"; a.message = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى."; renderQrApprove(); return; }
  if (res.ok && res.data && res.data.approved) { a.state = "done"; clearQrApproveFromUrl(); }
  else if (res.status === 401) { sessionEnded(); return; }
  else if (res.status === 410 || res.status === 400) { a.state = "error"; a.message = "انتهت صلاحية الباركود أو تم استخدامه. حدّث الباركود على الجهاز الآخر وامسحه من جديد."; }
  else { a.state = "error"; a.message = "تعذر تأكيد الدخول الآن. حاول مرة أخرى."; }
  renderQrApprove();
}

/* ===== Settings: Two-Factor Auth (Authenticator App) card ===== */
function twofaState() {
  if (!ui.twofa) ui.twofa = { loaded: false, loading: false, enabled: false, enabledAt: "", setup: null, disableOpen: false, error: "", info: "", busy: false, unsupported: false };
  return ui.twofa;
}
async function totpApi(query, method, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const headers = { "x-session-token": sessionToken() };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(SYNC_API + query, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal, cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data: data };
  } finally { clearTimeout(timer); }
}
function twofaRefreshView() {
  if (ui.gate === "app" && ui.screen === "settings" && ui.settingsTab === "data") render();
}
async function loadTwofaStatus(force) {
  const f = twofaState();
  if (!sessionToken() || f.loading || (f.loaded && !force)) return;
  f.loading = true;
  try {
    const res = await totpApi("?totp-status=1", "GET");
    if (res.ok && typeof res.data.enabled === "boolean") {
      f.enabled = res.data.enabled; f.enabledAt = res.data.enabledAt || ""; f.loaded = true; f.unsupported = false;
    } else if (res.status === 401) {
      f.loading = false; sessionEnded(); return;
    } else {
      f.unsupported = true; f.loaded = true;
    }
  } catch (error) { f.unsupported = true; f.loaded = true; }
  finally { f.loading = false; }
  twofaRefreshView();
}
function twofaErrorText(res) {
  const d = (res && res.data) || {};
  switch (d.error) {
    case "totp_invalid": return "الرمز غير صحيح أو مستخدم من قبل. انتظر الرمز التالي وحاول مرة أخرى.";
    case "totp_bad_request": return "أدخل الرمز المكوّن من ستة أرقام.";
    case "totp_no_setup": return "ابدأ الإعداد من جديد.";
    case "totp_already_enabled": return "المصادقة الثنائية مفعّلة بالفعل.";
    case "unauthorized": return "كلمة السر غير صحيحة.";
    case "locked": { const secs = Number(d.retryAfter) || 300; return "محاولات كثيرة. حاول مرة أخرى بعد " + Math.ceil(secs / 60) + " دقيقة."; }
    default: return "تعذر تنفيذ الطلب الآن. حاول مرة أخرى.";
  }
}
function twofaCardHtml() {
  if (!sessionToken()) return "";
  const f = twofaState();
  if (!f.loaded && !f.loading) setTimeout(() => loadTwofaStatus(), 0);
  const badge = !f.loaded ? '<span class="twofa-badge">…</span>'
    : f.enabled ? '<span class="twofa-badge on">مفعّلة</span>' : '<span class="twofa-badge off">غير مفعّلة</span>';
  let body = "";
  if (f.loaded && f.unsupported) {
    body = '<p class="muted">المصادقة الثنائية غير متاحة على السيرفر حالياً.</p>';
  } else if (f.loaded && f.setup) {
    const st = f.setup;
    const grouped = String(st.secret || "").replace(/(.{4})/g, "$1 ").trim();
    const qr = typeof QR !== "undefined" ? QR.svg(st.otpauthUrl, { scale: 5 }) : "";
    body = '<ol class="twofa-steps">' +
      "<li>افتح تطبيق المصادقة على جوالك وأضف حساباً جديداً ثم امسح الباركود الظاهر هنا.</li>" +
      "<li>إذا تعذّر المسح، أدخل المفتاح يدوياً.</li>" +
      "<li>أدخل الرمز المكوّن من ستة أرقام الذي يظهر في التطبيق ثم اضغط زر تأكيد التفعيل.</li></ol>" +
      '<a class="qr-tap-link" id="twofa-qr-link" href="' + esc(st.otpauthUrl) + '" aria-label="فتح في تطبيق المصادقة"><div class="twofa-qr" id="twofa-qr">' + qr + "</div></a>" +
      '<p class="twofa-open-row"><a class="btn primary" id="twofa-open-app" href="' + esc(st.otpauthUrl) + '">فتح في تطبيق المصادقة</a></p>' +
      '<p class="muted twofa-tap-hint">اضغط على الباركود لفتحه مباشرة في تطبيق المصادقة على جوالك</p>' +
      '<p class="twofa-secret-line"><span>المفتاح اليدوي:</span> <bdi class="twofa-secret" dir="ltr" id="twofa-secret">' + esc(grouped) + "</bdi> " +
      '<button class="btn small" type="button" data-action="twofa-copy">نسخ المفتاح</button></p>' +
      '<form id="twofa-confirm-form" class="login-inline" novalidate>' +
      '<label class="field"><span>رمز تطبيق المصادقة</span><input id="twofa-confirm-code" class="twofa-code" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" dir="ltr"></label>' +
      '<p class="inline"><button class="btn primary" type="submit">تأكيد التفعيل</button> <button class="btn" type="button" data-action="twofa-cancel">إلغاء</button></p></form>';
  } else if (f.loaded && f.enabled && f.disableOpen) {
    body = '<p class="muted">لإيقاف المصادقة الثنائية أدخل كلمة السر والرمز الحالي من تطبيق المصادقة.</p>' +
      '<form id="twofa-disable-form" class="login-inline" novalidate>' +
      '<label class="field"><span>كلمة السر</span><input id="twofa-pass" type="password" autocomplete="current-password"></label>' +
      '<label class="field"><span>رمز تطبيق المصادقة</span><input id="twofa-disable-code" class="twofa-code" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" dir="ltr"></label>' +
      '<p class="inline"><button class="btn danger" type="submit">إيقاف المصادقة الثنائية</button> <button class="btn" type="button" data-action="twofa-cancel">إلغاء</button></p></form>';
  } else if (f.loaded && f.enabled) {
    body = '<p class="muted">بعد كلمة السر سيُطلب عند الدخول رمز مكوّن من ستة أرقام من تطبيق المصادقة.</p>' +
      '<p><button class="btn danger" type="button" data-action="twofa-disable-open">إيقاف المصادقة الثنائية</button></p>';
  } else if (f.loaded) {
    body = '<p class="muted">أضف طبقة حماية ثانية: بعد كلمة السر يُطلب رمز من تطبيق مصادقة على جوالك. مجاني ويعمل بدون إنترنت.</p>' +
      '<p><button class="btn primary" type="button" data-action="twofa-setup">تفعيل تطبيق المصادقة</button></p>';
  }
  const msg = (f.error ? '<p class="errors" id="twofa-error">' + esc(f.error) + "</p>" : "") + (f.info ? '<p class="twofa-info" id="twofa-info" role="status">' + esc(f.info) + "</p>" : "");
  return '<div class="twofa-card" id="twofa-card"><h2>المصادقة الثنائية – تطبيق المصادقة ' + badge + "</h2>" + body + msg + (window.QRMobile ? QRMobile.scanButtonHtml() : "") + "</div>";
}
async function twofaSetup() {
  const f = twofaState();
  if (f.busy) return;
  f.busy = true; f.error = ""; f.info = "";
  let res;
  try { res = await totpApi("?totp-setup=1", "POST", {}); }
  catch (error) { f.busy = false; f.error = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى."; twofaRefreshView(); return; }
  f.busy = false;
  if (res.ok && res.data.secret && res.data.otpauthUrl) f.setup = { secret: res.data.secret, otpauthUrl: res.data.otpauthUrl };
  else { f.error = twofaErrorText(res); if (res.data && res.data.error === "totp_already_enabled") f.enabled = true; }
  twofaRefreshView();
}
async function twofaConfirm() {
  const f = twofaState();
  if (f.busy || !f.setup) return;
  const code = val("twofa-confirm-code").replace(/\D/g, "");
  if (!/^\d{6}$/.test(code)) { f.error = "أدخل الرمز المكوّن من ستة أرقام."; twofaRefreshView(); return; }
  f.busy = true; f.error = "";
  let res;
  try { res = await totpApi("?totp-confirm=1", "POST", { code: code }); }
  catch (error) { f.busy = false; f.error = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى."; twofaRefreshView(); return; }
  f.busy = false;
  if (res.ok && res.data.enabled) { f.setup = null; f.enabled = true; f.info = "تم تفعيل المصادقة الثنائية."; }
  else f.error = twofaErrorText(res);
  twofaRefreshView();
}
async function twofaDisable() {
  const f = twofaState();
  if (f.busy) return;
  const password = val("twofa-pass");
  const code = val("twofa-disable-code").replace(/\D/g, "");
  if (!password) { f.error = "أدخل كلمة السر."; twofaRefreshView(); return; }
  if (!/^\d{6}$/.test(code)) { f.error = "أدخل الرمز المكوّن من ستة أرقام."; twofaRefreshView(); return; }
  f.busy = true; f.error = "";
  let res;
  try { res = await totpApi("?totp-disable=1", "POST", { password: password, code: code }); }
  catch (error) { f.busy = false; f.error = "تعذر الاتصال بالسيرفر. تحقق من الإنترنت وحاول مرة أخرى."; twofaRefreshView(); return; }
  f.busy = false;
  if (res.ok && res.data.enabled === false) { f.enabled = false; f.disableOpen = false; f.info = "تم إيقاف المصادقة الثنائية."; }
  else f.error = twofaErrorText(res);
  twofaRefreshView();
}

async function showGate() {
  leaveTotp();
  stopQrLogin();
  if (ui.qrLogin) ui.qrLogin.status = "idle";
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
async function afterLogin(token, expiresAt, user) {
  const switched = user ? MU.setUser(user) : false;
  saveSession(token, expiresAt);
  if (switched) { location.reload(); return; }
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
  if (res.ok && res.data && res.data.token) { await afterLogin(res.data.token, res.data.expiresAt, res.data.user); return; }
  if (res.ok && res.data && res.data.totpRequired && res.data.challengeId) { startTotpStep(res.data); return; }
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
  if (res.ok && res.data && res.data.token) { await afterLogin(res.data.token, res.data.expiresAt, res.data.user); return; }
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
  MU.logout();
  location.reload();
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
  stopQrLogin();
  if (ui.qrLogin) { ui.qrLogin.status = "idle"; ui.qrLogin.tab = "form"; }
  document.getElementById("app").innerHTML = shellHtml();
  render();
  maybeNotify();
  if (sessionToken()) syncNow();
  if (window.StockUI && window.StockUI.ensureLoaded) window.StockUI.ensureLoaded();
  maybeShowQrApprove();
  MU.refreshMe();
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
  if (window.QRMobile && QRMobile.onClick(action)) return;
  if (/^(signup|admin)-/.test(action)) { MU.onClick(action, el); return; }
  if (action === "nav") {
    const wasStock = ui.screen === "stock";
    ui.screen = el.dataset.screen;
    ui.alertsOpen = false;
    render();
    manageStockTimer();
    if (ui.screen === "stock" && !wasStock && window.StockUI) window.StockUI.onOpen();
    if (ui.screen === "quotes" && window.QuotesUI) window.QuotesUI.onOpen();
    if (ui.screen === "home" && window.StockUI && window.StockUI.ensureLoaded) window.StockUI.ensureLoaded();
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
    if (ui.alertsOpen) {
      /* Opening the panel = reading: the list shows which alerts were new, then everything displayed becomes read and the badge clears. */
      alerts.innerHTML = alertsHtml();
      markDisplayedAlertsRead();
      updateBell();
    }
    return;
  }
  if (action === "alerts-clear-read") {
    Object.keys(alertsRead).forEach((k) => { alertsCleared[k] = 1; });
    saveReadAlerts();
    const panel = document.getElementById("alerts");
    if (panel) panel.innerHTML = alertsHtml();
    return;
  }
  if (action === "alerts-show-read") {
    alertsCleared = {};
    saveReadAlerts();
    const panel = document.getElementById("alerts");
    if (panel) panel.innerHTML = alertsHtml();
    return;
  }
  if (action === "open-deal") { if (ui.alertsOpen && el.closest && el.closest("#alerts")) markDisplayedAlertsRead(); openDeal(id); return; }
  if (action === "open-prospect") { if (ui.alertsOpen && el.closest && el.closest("#alerts")) markDisplayedAlertsRead(); openProspect(id); return; }
  if (action === "edit-deal") { editDeal(id); return; }
  if (action === "new-deal") { newDeal(); return; }
  if (action === "dash-stage") { ui.stage = el.dataset.stage || ""; ui.track = ""; ui.search = ""; ui.showClosed = false; ui.screen = "deals"; ui.alertsOpen = false; render(); window.scrollTo(0, 0); return; }
  if (action === "dash-yard") {
    const wasStock = ui.screen === "stock";
    ui.screen = "stock"; ui.alertsOpen = false; render();
    if (!wasStock && window.StockUI) window.StockUI.onOpen();
    let n = 0;
    const t = setInterval(() => { const b = document.querySelector("[data-yard-print]"); n++; if (b) { clearInterval(t); b.click(); } else if (n > 40) clearInterval(t); }, 100);
    return;
  }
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
  if (action === "deals-list-pdf") { printDealsListReport(); return; }
  if (action === "rename-company") { openRenameCompany(id); return; }
  if (action === "rename-save") { saveRenameCompany(); return; }
  if (action === "rename-cancel") { ui.rename = null; renderModal(); return; }
  if (action === "vat-copy") { const t = document.getElementById(el.dataset.target); copyText(t ? (t.dataset.raw || "") : ""); return; }
  if (action === "vat-reset") { if (draft) { draft.vat = ""; draft.vatManual = false; refreshVatLive(); } return; }
  if (action === "truck-vat-reset") {
    const truck = draft && (draft.trucks || []).find((t) => t.id === el.dataset.truck);
    if (truck) { truck.vat = ""; truck.vatManual = false; refreshTruckVatLive(truck.id); }
    return;
  }
  if (action === "export-report") { exportReportWorkbook(); return; }
  if (action === "report-lang") { setReportLang(el.dataset.value); render({ force: true }); return; }
  if (action === "print-report" || action === "report-pdf") { printManagerReport("pdf"); return; }
  if (action === "report-print") { printManagerReport("print"); return; }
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
    const codesEl = document.getElementById("set-mycodes");
    if (codesEl) { const list = normalizeMyCodes(codesEl.value); state.settings.myCodes = list.length ? list : DEFAULT_MY_CODES.slice(); }
    const resEl = document.getElementById("set-resdays");
    if (resEl) state.settings.reservationDays = clamp(resEl.value, 1, 90, 5);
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
  if (action === "totp-back") { leaveTotp(); ui.loginError = ""; ui.authMode = "login"; renderLogin(); return; }
  if (action === "login-tab") { const q = qrState(); const prevTab = q.tab; q.tab = el.dataset.tab === "qr" || el.dataset.tab === "signup" ? el.dataset.tab : "form"; if (q.tab === "signup" || prevTab === "signup") { renderLogin(); if (q.tab === "qr" && typeof ensureQrLogin === "function") ensureQrLogin(); return; } const card = document.querySelector(".login-split"); if (card) { card.dataset.tab = q.tab; document.querySelectorAll(".login-tabs [data-tab]").forEach((b) => { const on = b.dataset.tab === q.tab; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); }); } return; }
  if (action === "qr-refresh") { startQrLogin(); return; }
  if (action === "qr-approve-yes") { approveQrLogin(); return; }
  if (action === "qr-approve-close") { closeQrApprove(); return; }
  if (action === "twofa-setup") { twofaSetup(); return; }
  if (action === "twofa-cancel") { const f = twofaState(); f.setup = null; f.disableOpen = false; f.error = ""; f.info = ""; render(); return; }
  if (action === "twofa-copy") { if (ui.twofa && ui.twofa.setup) copyText(ui.twofa.setup.secret); return; }
  if (action === "twofa-disable-open") { const f = twofaState(); f.disableOpen = true; f.error = ""; f.info = ""; render(); return; }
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
  if (event.target && /^(twofa-confirm-code|twofa-disable-code|totp-code)$/.test(event.target.id || "")) { onCodeInput(event); return; }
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
    if (event.target.dataset.field === "price") {
      if (event.target.dataset.truck) refreshTruckVatLive(event.target.dataset.truck);
      else refreshVatLive();
    }
  }
  if (event.target.hasAttribute && event.target.hasAttribute("data-vat-input") && draft) {
    const v = event.target.value.trim();
    if (v === "") { draft.vat = ""; draft.vatManual = false; refreshVatLive("vat"); refreshVatLive(); }
    else { draft.vat = v; draft.vatManual = true; refreshVatLive("vat"); }
  }
  if (event.target.dataset && event.target.dataset.truckVat && draft) {
    const truck = (draft.trucks || []).find((t) => t.id === event.target.dataset.truckVat);
    if (truck) {
      const v = event.target.value.trim();
      if (v === "") { truck.vat = ""; truck.vatManual = false; refreshTruckVatLive(truck.id); }
      else { truck.vat = v; truck.vatManual = true; refreshTruckVatLive(truck.id, "vat"); }
    }
  }
  if (event.target.dataset && event.target.dataset.truckTypeCustom && draft) {
    const truck = (draft.trucks || []).find((t) => t.id === event.target.dataset.truckTypeCustom);
    if (truck) truck.truckType = event.target.value.trim();
  }
  if (event.target.id === "vat-calc-amount") updateVatCalc();
  if (event.target.id === "rename-company-input" && ui.rename) ui.rename.value = event.target.value;
}
function onChange(event) {
  const target = event.target;
  if (target.id === "su-code-select" && window.MU && MU.onChange) { MU.onChange(event); return; }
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
  else if (target.dataset.truckType !== undefined && draft) {
    applyTruckTypeSelect(target);
    return;
  }
  else if (target.id === "vat-calc-mode-add" || target.id === "vat-calc-mode-extract") { updateVatCalc(); return; }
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
  if (MU.onSubmit(form)) { event.preventDefault(); return; }
  if (form.id === "login-form") { event.preventDefault(); submitLogin(); return; }
  if (form.id === "totp-form") { event.preventDefault(); submitTotp(); return; }
  if (form.id === "twofa-confirm-form") { event.preventDefault(); twofaConfirm(); return; }
  if (form.id === "twofa-disable-form") { event.preventDefault(); twofaDisable(); return; }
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
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") { if (ui.rename) { ui.rename = null; renderModal(); return; } closeDrawer(); }
      if (event.key === "Enter" && event.target && event.target.id === "rename-company-input") { event.preventDefault(); saveRenameCompany(); }
    });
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
  ui.qrApproveId = readQrApproveFromUrl();
  if (ui.resetToken || !sessionToken()) { showGate(); return; }
  enterApp();
}

boot();
