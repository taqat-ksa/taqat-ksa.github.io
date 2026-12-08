/* تبويب «الستوك»: الشيت المباشر + جدول الستوك + التغييرات + التحليل.
   يقرأ ملف Stock Sheet من SharePoint عبر Microsoft Graph بحساب المستخدم (MSAL، تفويض)، يحلله في المتصفح،
   ويرسل اللقطة للسيرفر (محمي بجلسة الموقع) الذي يحسب التغييرات ويحفظ السجل. لا يعتمد على أي جهاز أو بوت. */
(function () {
  "use strict";
  const CFG = window.JT_CONFIG || {};
  const SCOPES = Array.isArray(CFG.MS_SCOPES) && CFG.MS_SCOPES.length ? CFG.MS_SCOPES : ["Files.Read.All", "Sites.Read.All"];
  const SYNC_EVERY_MS = 10 * 60 * 1000;
  const SITE_HOST = "eajbcomsa.sharepoint.com";
  const SITE_PATH = "/sites/JCV";
  const FILE_PATH = "Historical Reports/Juffali Trucks/Trucks Stock Sheet/Stock  Sheet.xlsx";
  const TAB_KEY = "juffali.stock.tab";
  const ETAG_KEY = "juffali.stock.lastPosted";
  const STATUS_AR = { Available: "متاح", Pending: "حجز مبدئي", Done: "حجز مؤكد", Hold: "موقوف" };
  const TYPE_AR = { added: "دخلت الستوك", removed: "خرجت من الستوك", status: "تغيّر الحالة", salesperson: "تغيّر البائع", customer: "تغيّر العميل", ct: "تغيّر C.T", location: "تغيّر الموقع", mileage: "تغيّر الممشى", baseline: "أول لقطة" };

  const S = {
    tab: localStorage.getItem(TAB_KEY) || "live",
    data: null, loading: false, loadError: "", lastLoad: 0,
    ms: { status: "init", account: null, message: "", syncing: false, lastSync: 0, lastResult: "" },
    f: { q: "", tab: "", model: "", year: "", status: "", ct: "", location: "", mine: false },
    cf: { type: "", from: "", to: "", mine: false, limit: 300 },
    lastAuto: 0,
    up: { busy: false, result: "", error: "" },
    raw: null, rawLoaded: false,
    view: "site", sheet: 0, gq: "",
  };
  const RAW_DB = "juffali.stock.raw";
  let msalApp = null;

  const e = (v) => (typeof esc === "function" ? esc(v) : String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  // رموز البائع الخاصة بي: قائمة قابلة للتعديل في الإعدادات (الافتراضي WR - MJ و WR - MA). رمز السيرفر myCode يُدمج معها فقط ولا يستبدلها.
  const serverMyCode = () => (S.data && S.data.myCode) || "";
  const myCode = () => (typeof myCodeLabel === "function" ? myCodeLabel() : "WR - MJ");
  const isMine = (sp) => {
    if (typeof isMySalesCode === "function") return isMySalesCode(sp, typeof state !== "undefined" ? state : null, serverMyCode());
    return String(sp || "").replace(/\s+/g, "").toUpperCase() === "WR-MJ";
  };
  function when(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d)) return "—";
    return d.toLocaleString("ar-SA-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) + " (توقيت الرياض)";
  }
  function msConfigured() { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(CFG.MS_CLIENT_ID || "")); }
  function redirectUri() { return window.location.origin + window.location.pathname.replace(/index\.html$/, ""); }
  function siteToken() { return typeof sessionToken === "function" ? sessionToken() : ""; }
  function inApp() { return typeof ui !== "undefined" && ui.gate === "app" && !!siteToken(); }

  // ---------- Microsoft sign-in (MSAL, auth code + PKCE) ----------
  async function initMsal() {
    if (!msConfigured()) { S.ms.status = "unconfigured"; return; }
    if (!window.msal || !window.msal.PublicClientApplication) { S.ms.status = "error"; S.ms.message = "تعذر تحميل مكتبة تسجيل دخول مايكروسوفت."; return; }
    msalApp = new window.msal.PublicClientApplication({
      auth: { clientId: CFG.MS_CLIENT_ID, authority: CFG.MS_AUTHORITY || "https://login.microsoftonline.com/organizations", redirectUri: redirectUri(), postLogoutRedirectUri: redirectUri(), navigateToLoginRequestUrl: true },
      cache: { cacheLocation: "localStorage" },
    });
    await msalApp.initialize();
    let justLoggedIn = false;
    try {
      const result = await msalApp.handleRedirectPromise();
      if (result && result.account) { msalApp.setActiveAccount(result.account); justLoggedIn = true; }
    } catch (error) {
      S.ms.message = msErrorText(error);
    }
    const account = msalApp.getActiveAccount() || msalApp.getAllAccounts()[0] || null;
    if (account) { msalApp.setActiveAccount(account); S.ms.status = "signed-in"; S.ms.account = account; }
    else S.ms.status = "signed-out";
    if (justLoggedIn) {
      S.tab = "table"; localStorage.setItem(TAB_KEY, S.tab);
      const go = () => {
        if (!inApp()) { setTimeout(go, 1000); return; }
        ui.screen = "stock";
        if (typeof render === "function") render({ force: true });
        syncFromGraph(true);
      };
      go();
    }
  }
  function msErrorText(error) {
    const code = (error && (error.errorCode || error.code)) || "";
    const msg = String((error && (error.errorMessage || error.message)) || "");
    if (/AADSTS65001|consent_required|AADSTS90094|AADSTS90095/.test(msg + code)) return "يلزم موافقة على صلاحيات التطبيق. اطلب من قسم IT منح موافقة المسؤول (Admin consent) لتطبيق متابعة الديلات.";
    if (/AADSTS50105|AADSTS53003|AADSTS530/.test(msg)) return "سياسة الشركة منعت تسجيل الدخول لهذا التطبيق. تواصل مع قسم IT.";
    if (/user_cancelled|user_canceled/.test(code)) return "أُلغي تسجيل الدخول.";
    return "تعذر تسجيل الدخول بحساب مايكروسوفت" + (code ? " (" + code + ")" : "") + ".";
  }
  const msalReady = initMsal().catch((error) => { S.ms.status = "error"; S.ms.message = msErrorText(error); });

  async function msLogin() {
    await msalReady;
    if (!msalApp) return;
    try { await msalApp.loginRedirect({ scopes: SCOPES, prompt: "select_account", redirectStartPage: redirectUri() }); }
    catch (error) { S.ms.message = msErrorText(error); paint(); }
  }
  async function msLogout() {
    await msalReady;
    if (!msalApp) return;
    const account = msalApp.getActiveAccount();
    try { await msalApp.clearCache({ account: account || undefined }); } catch (error) { /* ignore */ }
    S.ms.status = "signed-out"; S.ms.account = null; S.ms.lastResult = ""; S.ms.message = "";
    paint();
  }
  async function getToken() {
    await msalReady;
    if (!msalApp) throw { kind: "unconfigured" };
    const account = msalApp.getActiveAccount();
    if (!account) throw { kind: "signed-out" };
    try {
      const result = await msalApp.acquireTokenSilent({ scopes: SCOPES, account: account });
      return result.accessToken;
    } catch (error) {
      if (window.msal.InteractionRequiredAuthError && error instanceof window.msal.InteractionRequiredAuthError) {
        S.ms.status = "signed-out";
        throw { kind: "interaction", message: "انتهت جلسة مايكروسوفت أو تحتاج موافقة جديدة. سجّل الدخول مرة أخرى." };
      }
      throw { kind: "token", message: msErrorText(error) };
    }
  }

  // ---------- Graph: resolve + download the Stock Sheet ----------
  function shareId(url) {
    const b64 = btoa(unescape(encodeURIComponent(url))).replace(/=+$/, "").replace(/\//g, "_").replace(/\+/g, "-");
    return "u!" + b64;
  }
  async function graph(path, token) {
    return fetch("https://graph.microsoft.com/v1.0" + path, { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
  }
  async function resolveItem(token) {
    const statuses = [];
    let res = await graph("/shares/" + shareId(STOCK_OPEN_URL) + "/driveItem", token);
    if (res.ok) return res.json();
    statuses.push(res.status);
    if (res.status === 401) throw { kind: "graph", status: 401 };
    const siteRes = await graph("/sites/" + SITE_HOST + ":" + SITE_PATH, token);
    if (siteRes.ok) {
      const site = await siteRes.json();
      const path = FILE_PATH.split("/").map(encodeURIComponent).join("/");
      res = await graph("/sites/" + encodeURIComponent(site.id) + "/drive/root:/" + path, token);
      if (res.ok) return res.json();
      statuses.push(res.status);
    } else statuses.push(siteRes.status);
    throw { kind: "graph", status: statuses.includes(403) ? 403 : statuses[statuses.length - 1] };
  }
  async function downloadItem(item, token) {
    const url = item["@microsoft.graph.downloadUrl"];
    let res;
    if (url) res = await fetch(url, { cache: "no-store" });
    else res = await fetch("https://graph.microsoft.com/v1.0/drives/" + encodeURIComponent(item.parentReference.driveId) + "/items/" + encodeURIComponent(item.id) + "/content", { headers: { Authorization: "Bearer " + token } });
    if (!res.ok) throw { kind: "graph", status: res.status };
    return res.arrayBuffer();
  }

  // ---------- Site backend ----------
  async function serverStock(method, body) {
    const res = await fetch(SYNC_API + "?stock=1", {
      method: method,
      headers: { "content-type": "application/json", "x-session-token": siteToken() },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data: data };
  }
  async function loadServer() {
    if (!inApp()) return;
    S.loading = true;
    paintStatus();
    try {
      const res = await serverStock("GET");
      if (res.ok) { S.data = res.data; S.loadError = ""; S.lastLoad = Date.now(); await adoptServerRaw(res.data); }
      else if (res.status === 401) S.loadError = "انتهت جلسة الموقع. سجّل الدخول مرة أخرى.";
      else S.loadError = "تعذر جلب بيانات الستوك من السيرفر.";
    } catch (error) { S.loadError = "غير متصل — تعذر جلب بيانات الستوك."; }
    S.loading = false;
    paint();
  }

  async function syncFromGraph(force) {
    if (!inApp() || S.ms.syncing) return;
    await msalReady;
    if (S.ms.status !== "signed-in") { await loadServer(); return; }
    S.ms.syncing = true; S.ms.message = ""; paintStatus();
    try {
      const token = await getToken();
      const item = await resolveItem(token);
      let last = {};
      try { last = JSON.parse(localStorage.getItem(ETAG_KEY) || "{}"); } catch (error) { last = {}; }
      const sourceModified = item.lastModifiedDateTime || "";
      if (!force && last.eTag && last.eTag === item.eTag && S.data && !S.data.empty) {
        S.ms.lastResult = "الشيت لم يتغير منذ آخر قراءة (آخر تعديل: " + when(sourceModified) + ").";
      } else {
        const buffer = await downloadItem(item, token);
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(buffer);
        const parsed = StockParse.parseWorkbook(wb);
        if (!parsed.rows.length) throw { kind: "parse" };
        const rawGrid = extractRawSafe(wb);
        const res = await serverStock("POST", Object.assign({ rows: parsed.rows, sourceModified: sourceModified, sourceName: item.name || "" }, rawGrid ? { raw: rawGrid } : {}));
        if (!res.ok) throw { kind: "server", status: res.status };
        if (!(res.data && res.data.skipped === "stale")) await saveRawFromWorkbook(wb, { sourceModified: sourceModified, sourceName: item.name || "", serverUpdatedAt: (res.data && res.data.updatedAt) || "" });
        localStorage.setItem(ETAG_KEY, JSON.stringify({ eTag: item.eTag, at: Date.now() }));
        const d = res.data || {};
        S.ms.lastResult = d.skipped === "identical" ? "قُرئ الشيت (" + parsed.rows.length + " شاحنة) — لا تغييرات جديدة."
          : d.skipped === "stale" ? "نسخة أقدم من المحفوظة — لم تُسجّل."
          : d.baseline ? "حُفظت أول لقطة للستوك (" + parsed.rows.length + " شاحنة). التغييرات تُسجّل من اللقطة القادمة."
          : "حُدّث الستوك: " + (d.changes || 0) + " تغيير جديد.";
      }
      S.ms.lastSync = Date.now();
    } catch (error) {
      S.ms.message = graphErrorText(error);
    }
    S.ms.syncing = false;
    await loadServer();
  }
  function graphErrorText(error) {
    if (!error) return "تعذر تحديث الستوك.";
    if (error.message && (error.kind === "interaction" || error.kind === "token")) return error.message;
    if (error.kind === "graph" && error.status === 403) return "رفضت مايكروسوفت الوصول للملف (403). غالباً سياسة الشركة تتطلب موافقة قسم IT على التطبيق، أو حسابك لا يملك صلاحية على الملف. «الشيت المباشر» يبقى متاحاً.";
    if (error.kind === "graph" && error.status === 401) return "انتهت صلاحية دخول مايكروسوفت. سجّل الدخول مرة أخرى.";
    if (error.kind === "graph" && error.status === 404) return "لم يُعثر على ملف Stock Sheet عبر Microsoft Graph (404). ربما نُقل الملف أو تغيّر الرابط.";
    if (error.kind === "graph") return "خطأ من Microsoft Graph (" + error.status + ").";
    if (error.kind === "parse") return "قُرئ الملف لكن لم تُستخرج منه شاحنات — ربما تغيّر شكل الشيت.";
    if (error.kind === "server") return error.status === 401 ? "انتهت جلسة الموقع. سجّل الدخول مرة أخرى." : "تعذر حفظ اللقطة في السيرفر (" + error.status + ").";
    if (error instanceof TypeError) return "تعذر الاتصال (شبكة أو حظر من المتصفح).";
    return "تعذر تحديث الستوك.";
  }

  // ---------- Rendering ----------
  function rows() { return (S.data && S.data.rows) || []; }
  function uniq(list) { return [...new Set(list.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "en", { numeric: true })); }
  function opts(values, selected, all) {
    return `<option value="">${e(all)}</option>` + values.map((v) => `<option value="${e(v)}"${v === selected ? " selected" : ""}>${e(v)}</option>`).join("");
  }
  function ctBucket(ct) {
    const v = String(ct || "").toLowerCase();
    if (!v) return "unknown";
    if (v.includes("not")) return "notReady";
    if (v === "available" || v.includes("istmara") || v.includes("issued")) return "ready";
    return "unknown";
  }

  function msBarHtml() {
    const st = S.ms.status;
    let main;
    if (st === "init" || st === "unconfigured") main = "";
    else if (st === "signed-in") {
      const name = S.ms.account ? (S.ms.account.username || S.ms.account.name || "") : "";
      main = `<span>مسجّل بحساب مايكروسوفت: <bdi dir="ltr">${e(name)}</bdi></span>
        <button class="btn primary" type="button" data-sx="sync"${S.ms.syncing ? " disabled" : ""}>${S.ms.syncing ? "جارٍ القراءة…" : "تحديث من الشيت الآن"}</button>
        <button class="btn" type="button" data-sx="ms-logout">خروج مايكروسوفت</button>`;
    } else if (st === "error") main = `<span class="errors">${e(S.ms.message || "تعذر تهيئة دخول مايكروسوفت.")}</span>`;
    else main = `<span class="muted">لقراءة الشيت وتسجيل التغييرات تلقائياً كل 10 دقائق:</span> <button class="btn primary" type="button" data-sx="ms-login">دخول بحساب مايكروسوفت</button>`;
    const msg = S.ms.message && st !== "error" ? `<p class="errors sx-msg">${e(S.ms.message)}</p>` : "";
    const res = S.ms.lastResult ? `<p class="muted sx-msg">${e(S.ms.lastResult)}${S.ms.lastSync ? " · " + e(when(new Date(S.ms.lastSync).toISOString())) : ""}</p>` : "";
    const d = S.data;
    const fresh = d && !d.empty
      ? `<p class="muted sx-msg">آخر لقطة محفوظة: ${e(when(d.updatedAt))} · آخر تعديل للشيت: ${e(when(d.sourceModified))} · ${e(String(d.rowsCount || 0))} شاحنة</p>`
      : (S.loading ? `<p class="muted sx-msg">جارٍ جلب البيانات…</p>` : `<p class="muted sx-msg">${e(S.loadError || "لا توجد لقطة محفوظة بعد. ارفع نسخة الستوك لحفظ أول لقطة.")}</p>`);
    const parts = [S.tab === "live" ? "" : uploadHtml(), main ? `<div class="inline sx-ms-auto">${main}</div>${msg}${res}` : "", !d || d.empty ? fresh : `<p class="muted sx-msg">${d.sourceModified ? "آخر تعديل للشيت: " + e(when(d.sourceModified)) + " · " : ""}${e(String(d.rowsCount || 0))} شاحنة</p>`].filter(Boolean);
    return `<div class="sx-ms">${parts.join("")}</div>`;
  }

  // ---------- النسخة الخام لآخر ملف مرفوع (كل الأعمدة الأصلية) — محفوظة في المتصفح (IndexedDB) ----------
  function idbRaw(mode, value) {
    return new Promise((resolve) => {
      let db;
      try {
        if (!window.indexedDB) { resolve(null); return; }
        const req = indexedDB.open(RAW_DB, 1);
        req.onupgradeneeded = () => { req.result.createObjectStore("kv"); };
        req.onerror = () => resolve(null);
        req.onsuccess = () => {
          db = req.result;
          try {
            const tx = db.transaction("kv", mode);
            const store = tx.objectStore("kv");
            const op = mode === "readwrite" ? store.put(value, "latest") : store.get("latest");
            tx.oncomplete = () => { resolve(mode === "readwrite" ? true : (op.result || null)); db.close(); };
            tx.onerror = () => { resolve(null); db.close(); };
          } catch (error) { resolve(null); }
        };
      } catch (error) { resolve(null); }
    });
  }
  const RAW_MAX_BYTES = 1_400_000; // أقل من حد السيرفر (1.5MB)
  function extractRawSafe(wb) {
    try {
      if (!window.StockParse || typeof StockParse.extractRawWorkbook !== "function") return null;
      const raw = StockParse.extractRawWorkbook(wb);
      if (!raw || !Array.isArray(raw.sheets) || !raw.sheets.length) return null;
      if (JSON.stringify(raw).length > RAW_MAX_BYTES) return null;
      return raw;
    } catch (error) { return null; }
  }
  // النسخة الكاملة من السيرفر هي المرجع على كل الأجهزة؛ IndexedDB نسخة احتياطية/ذاكرة مؤقتة.
  async function adoptServerRaw(data) {
    const raw = data && data.raw;
    if (!raw || !Array.isArray(raw.sheets) || !raw.sheets.length) return;
    const record = { raw: raw, savedAt: data.rawAt || data.updatedAt || "", sourceModified: data.sourceModified || "", sourceName: data.sourceName || "", serverUpdatedAt: data.updatedAt || "", fromServer: true };
    const changed = !S.raw || JSON.stringify(S.raw.raw) !== JSON.stringify(raw) || S.raw.serverUpdatedAt !== record.serverUpdatedAt;
    S.raw = record; S.rawLoaded = true;
    if (S.sheet >= raw.sheets.length) S.sheet = 0;
    if (changed) await idbRaw("readwrite", record);
    refreshSiteGrid();
  }
  async function loadRawLocal() {
    if (S.rawLoaded) return;
    const stored = await idbRaw("readonly");
    S.rawLoaded = true;
    if (S.raw && S.raw.fromServer) return; // وصلت نسخة السيرفر أولاً — لها الأولوية
    if (stored && stored.raw && Array.isArray(stored.raw.sheets) && stored.raw.sheets.length) { S.raw = stored; refreshSiteGrid(); }
  }
  async function saveRawFromWorkbook(wb, meta) {
    try {
      if (!window.StockParse || typeof StockParse.extractRawWorkbook !== "function") return;
      const raw = StockParse.extractRawWorkbook(wb);
      if (!raw.sheets.length) return;
      const record = { raw: raw, savedAt: new Date().toISOString(), sourceModified: meta.sourceModified || "", sourceName: meta.sourceName || "", serverUpdatedAt: meta.serverUpdatedAt || "" };
      S.raw = record; S.rawLoaded = true;
      if (S.sheet >= raw.sheets.length) S.sheet = 0;
      await idbRaw("readwrite", record);
      refreshSiteGrid();
    } catch (error) { /* العرض داخل الموقع اختياري — لا يؤثر على الرفع */ }
  }

  // ---------- رفع نسخة الستوك يدوياً (بدون IT) ----------
  function ageHours(iso) { const t = Date.parse(iso || ""); return isNaN(t) ? null : (Date.now() - t) / 3600000; }
  const STOCK_DOWNLOAD_URL = "https://eajbcomsa.sharepoint.com/sites/JCV/_layouts/15/download.aspx?SourceUrl=%2Fsites%2FJCV%2FShared%20Documents%2FHistorical%20Reports%2FJuffali%20Trucks%2FTrucks%20Stock%20Sheet%2FStock%20%20Sheet.xlsx";
  function uploadHtml(compact) {
    const d = S.data;
    const has = d && !d.empty && d.updatedAt;
    const hrs = has ? ageHours(d.updatedAt) : null;
    const old = has && hrs !== null && hrs > 24;
    const badge = !d ? "" : (!has
      ? `<span class="sx-badge warn">لا توجد لقطة بعد — ارفع أول نسخة</span>`
      : old ? `<span class="sx-badge warn">تذكير: آخر نسخة أقدم من ${hrs >= 48 ? Math.floor(hrs / 24) + " أيام" : "24 ساعة"}</span>` : "");
    const last = has ? `<span class="muted">آخر نسخة مرفوعة/محفوظة: ${e(when(d.updatedAt))}</span>` : "";
    return `<div class="sx-upload" id="sx-upload">
      <div class="sx-upload-main">
        <a class="btn sx-download-btn" href="${e(STOCK_DOWNLOAD_URL)}" target="_blank" rel="noopener noreferrer">تنزيل آخر نسخة</a>
        <button class="btn primary sx-upload-btn" type="button" data-sx="upload"${S.up.busy ? " disabled" : ""}>${S.up.busy ? "جارٍ قراءة الملف…" : "ارفع نسخة الستوك"}</button>
        <span class="sx-upload-hint">أو اسحب ملف <bdi dir="ltr">Stock Sheet.xlsx</bdi> وأفلته هنا</span>
        <input id="sx-file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
      </div>
      ${compact ? "" : `<p class="sx-howto sx-flow"><b>1)</b> تنزيل آخر نسخة &nbsp; <b>2)</b> اسحب الملف هون</p>
      <p class="muted sx-howto">بديل: من نافذة الشيت: <bdi dir="ltr">File &gt; Create a Copy &gt; Download a Copy</bdi>، بعدين اسحب الملف هون.</p>`}
      <div class="inline sx-upload-meta">${last}${badge}</div>
      ${S.up.result ? `<p class="sx-msg sx-ok">${e(S.up.result)}</p>` : ""}
      ${S.up.error ? `<p class="sx-msg errors">${e(S.up.error)}</p>` : ""}
    </div>`;
  }
  async function handleFile(file) {
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name || "")) { S.up.error = "اختر ملف Excel بصيغة .xlsx (نسخة Stock Sheet)."; S.up.result = ""; paintStatus(); return; }
    if (!inApp()) { S.up.error = "سجّل الدخول للموقع أولاً."; paintStatus(); return; }
    S.up.busy = true; S.up.error = ""; S.up.result = ""; paintStatus();
    try {
      const buffer = await file.arrayBuffer();
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buffer);
      const parsed = StockParse.parseWorkbook(wb);
      if (!parsed.rows.length) throw { kind: "parse" };
      const modified = file.lastModified ? new Date(file.lastModified).toISOString() : "";
      const rawGrid = extractRawSafe(wb);
      const res = await serverStock("POST", Object.assign({ rows: parsed.rows, sourceModified: modified, sourceName: file.name || "" }, rawGrid ? { raw: rawGrid } : {}));
      if (!res.ok) throw { kind: "server", status: res.status };
      const d = res.data || {};
      // إذا رفض السيرفر الملف لأنه أقدم من اللقطة المحفوظة، لا نستبدل النسخة الكاملة الأحدث على هذا الجهاز.
      if (d.skipped !== "stale") await saveRawFromWorkbook(wb, { sourceModified: modified, sourceName: file.name || "", serverUpdatedAt: d.updatedAt || "" });
      S.up.result = d.skipped === "identical" ? `قُرئ الملف (${parsed.rows.length} شاحنة) — نفس النسخة المحفوظة، لا تغييرات جديدة.`
        : d.skipped === "stale" ? "هذا الملف أقدم من النسخة المحفوظة (تاريخ تنزيله أسبق) — لم يُسجّل. ارفع نسخة أحدث."
        : d.baseline ? `حُفظت أول لقطة للستوك (${parsed.rows.length} شاحنة). التغييرات تُسجّل ابتداءً من النسخة القادمة.`
        : `تم الرفع: ${d.changes || 0} تغيير جديد (${parsed.rows.length} شاحنة).`;
    } catch (error) {
      if (error && error.kind === "server") S.up.error = error.status === 401 ? "انتهت جلسة الموقع. سجّل الدخول مرة أخرى." : "تعذر حفظ اللقطة في السيرفر (" + error.status + ").";
      else if (error && error.kind === "parse") S.up.error = "لم يُعثر على شاحنات في الملف — تأكد أنه نسخة Stock Sheet نفسها.";
      else S.up.error = "تعذرت قراءة الملف. تأكد أنه ملف .xlsx غير تالف.";
    }
    S.up.busy = false;
    await loadServer();
    paintStatus();
  }

  // ---------- «الشيت المباشر»: شريط علوي + عرض الشيت داخل الموقع (شبكة مثل Excel) + شيت SharePoint ----------
  const PARSED_COLUMNS = [
    ["tab", "Sheet"], ["stockNo", "No."], ["vin", "VIN"], ["model", "Model"], ["type", "Type"], ["year", "MY"], ["color", "Color"],
    ["cab", "Cab Type"], ["mileage", "Mileage"], ["location", "LOCATION"], ["ct", "C.T"], ["booking", "Temporary Booking"],
    ["salesperson", "Salesperson"], ["customer", "Customer"], ["status", "Status"], ["payment", "Booking Date"], ["plate", "Part No"],
    ["mirror", "Mirror"], ["notes", "Notes"],
  ];
  function xlLetter(n) {
    let out = "";
    while (n > 0) { const m = (n - 1) % 26; out = String.fromCharCode(65 + m) + out; n = Math.floor((n - 1) / 26); }
    return out;
  }
  function serverHasSnapshot() { return !!(S.data && !S.data.empty && Array.isArray(S.data.rows) && S.data.rows.length); }
  function rawTime() {
    const r = S.raw;
    if (!r) return "";
    return r.sourceModified || r.savedAt || "";
  }
  // هل النسخة الخام على هذا الجهاز تطابق اللقطة المحفوظة على السيرفر؟
  function rawMatchesServer() {
    if (!S.raw) return false;
    if (S.raw.fromServer) return true; // محفوظة مع اللقطة نفسها على السيرفر
    if (!serverHasSnapshot()) return true;
    if (S.raw.serverUpdatedAt && S.data.updatedAt) return S.raw.serverUpdatedAt === S.data.updatedAt;
    // نسخة محفوظة قبل إضافة serverUpdatedAt: قارن وقت الملف إن وُجد.
    const a = Date.parse(rawTime()), b = Date.parse(S.data.sourceModified || S.data.updatedAt || "");
    if (isNaN(a) || isNaN(b)) return true;
    return a >= b - 60 * 1000;
  }
  function rawSheets() { return (S.raw && S.raw.raw && S.raw.raw.sheets) || []; }

  function rawGridTableHtml(sheet, q) {
    const cols = sheet.cols;
    const headerRow = sheet.headerRow || 0;
    const headEnd = headerRow || 0; // rows 1..headEnd go to thead
    const mergeAt = new Map();
    const covered = new Set();
    for (const [r1, c1, r2, c2] of sheet.merges || []) {
      mergeAt.set(r1 + ":" + c1, [r2 - r1 + 1, c2 - c1 + 1]);
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) covered.add(r + ":" + c);
    }
    const query = q.trim().toLowerCase();
    const letters = [`<th class="xl-corner"></th>`];
    const colgroup = [`<col class="xl-rn-col">`];
    for (let c = 1; c <= cols; c++) {
      letters.push(`<th class="xl-letter">${xlLetter(c)}</th>`);
      colgroup.push(`<col style="width:${Number(sheet.widths && sheet.widths[c - 1]) || 80}px">`);
    }
    const renderRow = (rowIndex, kind) => {
      const r = rowIndex; // 1-based excel row
      const cells = sheet.rows[r - 1] || [];
      const out = [`<t${kind === "head" ? "h" : "d"} class="xl-rn">${r}</t${kind === "head" ? "h" : "d"}>`];
      let section = false;
      for (const [r1, c1, r2, c2] of sheet.merges || []) if (r1 === r && r > headerRow && c2 - c1 + 1 >= Math.max(2, cols - 2)) section = true;
      for (let c = 1; c <= cols; c++) {
        if (covered.has(r + ":" + c)) continue;
        const span = mergeAt.get(r + ":" + c);
        const text = cells[c - 1] || "";
        const attrs = (span ? `${span[0] > 1 ? ` rowspan="${span[0]}"` : ""}${span[1] > 1 ? ` colspan="${span[1]}"` : ""}` : "");
        const cls = [kind === "head" ? "xl-h" : "", section && c === 1 ? "xl-section" : "", /^\s*-?\d+(\.\d+)?\s*$/.test(text) ? "xl-num" : ""].filter(Boolean).join(" ");
        out.push(`<t${kind === "head" ? "h" : "d"}${cls ? ` class="${cls}"` : ""}${attrs} title="${e(text)}">${e(text)}</t${kind === "head" ? "h" : "d"}>`);
      }
      return `<tr class="${section ? "xl-section-row" : ""}">${out.join("")}</tr>`;
    };
    const thead = [`<tr class="xl-letters">${letters.join("")}</tr>`];
    for (let r = 1; r <= headEnd; r++) thead.push(renderRow(r, "head"));
    const tbody = [];
    let shown = 0, total = 0;
    for (let r = headEnd + 1; r <= sheet.rows.length; r++) {
      const cells = sheet.rows[r - 1] || [];
      if (!cells.some(Boolean)) continue;
      total++;
      if (query && !cells.some((t) => String(t).toLowerCase().includes(query))) continue;
      shown++;
      tbody.push(renderRow(r, "body"));
    }
    if (!tbody.length) tbody.push(`<tr><td class="xl-empty" colspan="${cols + 1}">${query ? "لا نتائج مطابقة للبحث." : "لا توجد صفوف."}</td></tr>`);
    return { html: `<table class="xl-grid" dir="ltr"><colgroup>${colgroup.join("")}</colgroup><thead>${thead.join("")}</thead><tbody>${tbody.join("")}</tbody></table>`, shown, total };
  }

  const PARSED_WIDTHS = { tab: 120, stockNo: 46, vin: 160, model: 150, type: 80, year: 56, color: 80, cab: 70, mileage: 80, location: 120, ct: 100, booking: 230, salesperson: 90, customer: 220, status: 90, payment: 120, plate: 90, mirror: 100, notes: 240 };
  function parsedGridTableHtml(q) {
    const list = rows();
    const query = q.trim().toLowerCase();
    const filtered = query ? list.filter((r) => PARSED_COLUMNS.some(([k]) => String(r[k] || "").toLowerCase().includes(query))) : list;
    const letters = [`<th class="xl-corner"></th>`].concat(PARSED_COLUMNS.map((_, i) => `<th class="xl-letter">${xlLetter(i + 1)}</th>`)).join("");
    const colgroup = `<col class="xl-rn-col">` + PARSED_COLUMNS.map(([k]) => `<col style="width:${PARSED_WIDTHS[k] || 100}px">`).join("");
    const head = [`<th class="xl-rn"></th>`].concat(PARSED_COLUMNS.map(([, label]) => `<th class="xl-h">${e(label)}</th>`)).join("");
    const body = filtered.map((r, i) => `<tr><td class="xl-rn">${i + 1}</td>${PARSED_COLUMNS.map(([k]) => `<td title="${e(r[k] || "")}">${e(k === "status" ? (STATUS_AR[r[k]] || r[k] || "") : (r[k] || ""))}</td>`).join("")}</tr>`).join("");
    return { html: `<table class="xl-grid xl-parsed" dir="ltr"><colgroup>${colgroup}</colgroup><thead><tr class="xl-letters">${letters}</tr><tr>${head}</tr></thead><tbody>${body || `<tr><td class="xl-empty" colspan="${PARSED_COLUMNS.length + 1}">${query ? "لا نتائج مطابقة للبحث." : "لا توجد صفوف."}</td></tr>`}</tbody></table>`, shown: filtered.length, total: list.length };
  }

  function siteGridHtml() {
    const sheets = rawSheets();
    const useRaw = sheets.length > 0;
    const q = S.gq || "";
    let table, note = "";
    if (useRaw) {
      if (S.sheet >= sheets.length) S.sheet = 0;
      table = rawGridTableHtml(sheets[S.sheet], q);
      if (!rawMatchesServer()) note = `<p class="sx-msg sx-badge-line"><span class="sx-badge warn">النسخة الكاملة على هذا الجهاز أقدم من آخر لقطة محفوظة (${e(when(S.data.updatedAt))}). ارفع آخر نسخة لعرض كل الأعمدة المحدّثة.</span></p>`;
    } else if (serverHasSnapshot()) {
      table = parsedGridTableHtml(q);
      note = `<p class="muted sx-msg">معروض هنا الحقول المحفوظة على السيرفر. لعرض <b>كل أعمدة الشيت الأصلية</b> كما في Excel: اضغط «تنزيل آخر نسخة» ثم «ارفع نسخة الستوك» مرة واحدة (من أي جهاز).</p>`;
    } else {
      return `<div class="xl-none sx-empty"><p><b>لا توجد نسخة مرفوعة بعد.</b></p><p class="muted">لعرض الشيت داخل الموقع بدون تسجيل دخول مايكروسوفت: اضغط «تنزيل آخر نسخة» ثم ارفع الملف في «ارفع نسخة الستوك»، وسيظهر هنا بكل أعمدته الأصلية.</p></div>`;
    }
    const tabs = useRaw && sheets.length > 1
      ? `<div class="xl-sheets" role="tablist">${sheets.map((sh, i) => `<button type="button" class="xl-sheet${i === S.sheet ? " active" : ""}" data-sx="sheet" data-sheet="${i}" dir="ltr">${e(sh.name)}</button>`).join("")}</div>`
      : "";
    const updated = useRaw ? rawTime() : (S.data && S.data.updatedAt);
    const count = table.shown === table.total ? `${table.total} صف` : `${table.shown} من ${table.total} صف`;
    return `<div class="xl-toolbar">
        <input id="sx-gq" type="search" placeholder="بحث في الشيت (VIN، عميل، موديل…)" value="${e(q)}" autocomplete="off">
        <span class="muted xl-meta" id="sx-gcount">${e(count)}</span>
        <span class="muted xl-meta">آخر تحديث: ${e(when(updated))}</span>
        ${useRaw ? `<span class="sx-badge ok">كل الأعمدة الأصلية</span>` : `<span class="sx-badge warn">الحقول المحفوظة فقط</span>`}
      </div>${note}
      <div class="xl-wrap" id="sx-grid-wrap">${table.html}</div>${tabs}`;
  }

  function liveBarHtml() {
    const openUrl = typeof STOCK_OPEN_URL === "string" ? STOCK_OPEN_URL : "#";
    return `<div class="sx-live-bar">
      <div class="sx-live-actions">
        <a class="btn primary sx-newwin" href="${e(openUrl)}" target="_blank" rel="noopener noreferrer">سجّل دخول مايكروسوفت</a>
        <button class="btn" type="button" data-action="stock-reload">تحديث النافذة</button>
        ${S.view === "sp" ? `<span class="muted stock-updated">آخر تحديث للنافذة: <span id="stock-updated">${e(typeof stockTimeLabel === "function" ? stockTimeLabel() : "—")}</span></span>` : ""}
      </div>
      <div id="sx-live-upload">${uploadHtml(true)}</div>
      <p class="muted stock-note">إذا بقيت نافذة SharePoint بيضاء أو فارغة: اضغط «سجّل دخول مايكروسوفت» وسجّل الدخول مرة واحدة، ثم اضغط «تحديث النافذة». إذا بقيت بيضاء بعدها فالمتصفح يمنع كوكيز مايكروسوفت داخل المواقع الأخرى — اسمح بكوكيز الطرف الثالث (Third-party cookies) لـ <bdi dir="ltr">[*.]sharepoint.com</bdi> و <bdi dir="ltr">login.microsoftonline.com</bdi> من إعدادات المتصفح. «عرض الشيت داخل الموقع» يعمل دائماً بدون تسجيل دخول مايكروسوفت.</p>
    </div>`;
  }
  function liveSwitchHtml() {
    const btn = (id, label) => `<button type="button" class="sx-view-btn${S.view === id ? " active" : ""}" data-sx="view" data-view="${id}">${label}</button>`;
    return `<div class="sx-view-switch" role="tablist">${btn("site", "عرض الشيت داخل الموقع")}${btn("sp", "شيت SharePoint")}</div>`;
  }
  function spPaneHtml() {
    const embed = typeof STOCK_EMBED_URL === "string" ? STOCK_EMBED_URL : "";
    return `<div class="stock-frame-wrap"><iframe id="stock-frame" class="stock-frame" src="${e(embed)}" title="شيت الستوك" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>`;
  }
  function liveHtml() {
    return `${liveBarHtml()}${liveSwitchHtml()}<div id="sx-live-pane" class="sx-live-pane">${S.view === "sp" ? spPaneHtml() : `<div id="sx-site-grid">${siteGridHtml()}</div>`}</div>`;
  }
  function refreshSiteGrid() {
    const box = document.getElementById("sx-site-grid");
    if (!box || !onStock() || S.tab !== "live" || S.view !== "site") return;
    const active = document.activeElement && document.activeElement.id === "sx-gq" ? document.activeElement : null;
    const pos = active ? active.selectionStart : null;
    const wrap = document.getElementById("sx-grid-wrap");
    const scroll = wrap ? [wrap.scrollTop, wrap.scrollLeft] : null;
    box.innerHTML = siteGridHtml();
    if (active) { const el = document.getElementById("sx-gq"); if (el) { el.focus(); if (pos !== null) try { el.setSelectionRange(pos, pos); } catch (error) { /* ignore */ } } }
    const w2 = document.getElementById("sx-grid-wrap");
    if (w2 && scroll) { w2.scrollTop = scroll[0]; w2.scrollLeft = scroll[1]; }
  }
  function refreshLiveUpload() {
    const box = document.getElementById("sx-live-upload");
    if (box) box.innerHTML = uploadHtml(true);
  }

  function subTabsHtml() {
    const tabs = [["live", "الشيت المباشر"], ["table", "جدول الستوك"], ["customers", "الزبائن"], ["reserved", "شاحناتي المحجوزة"], ["changes", "التغييرات"], ["analysis", "التحليل"]];
    return `<div class="sx-tabs" role="tablist">${tabs.map(([id, label]) => `<button type="button" role="tab" class="sx-tab${S.tab === id ? " active" : ""}" data-sx="tab" data-tab="${id}">${label}</button>`).join("")}</div>`;
  }

  function filteredRows() {
    const f = S.f;
    const q = f.q.trim().toLowerCase();
    return rows().filter((r) => {
      if (q && !(r.vin.toLowerCase().includes(q) || (r.customer || "").toLowerCase().includes(q) || (r.stockNo || "").toLowerCase() === q || (r.plate || "").toLowerCase().includes(q))) return false;
      if (f.tab && r.tab !== f.tab) return false;
      if (f.model && r.model !== f.model) return false;
      if (f.year && r.year !== f.year) return false;
      if (f.status && r.status !== f.status) return false;
      if (f.ct && (r.ct || "—") !== f.ct) return false;
      if (f.location && r.location !== f.location) return false;
      if (f.mine && !isMine(r.salesperson)) return false;
      return true;
    });
  }
  function countsHtml(list) {
    const c = { Available: 0, Pending: 0, Done: 0, Hold: 0 };
    let mine = 0;
    list.forEach((r) => { c[r.status] = (c[r.status] || 0) + 1; if (isMine(r.salesperson)) mine++; });
    const card = (label, value, cls) => `<article class="kpi ${cls || ""}"><span>${e(label)}</span><strong>${e(String(value))}</strong></article>`;
    return `<div class="sx-kpis">${card("الإجمالي", list.length)}${card("متاح", c.Available, "ok")}${card("حجز مبدئي", c.Pending, "warn")}${card("حجز مؤكد", c.Done)}${c.Hold ? card("موقوف", c.Hold, "bad") : ""}${card("حجوزاتي " + myCode(), mine, "mine")}</div>`;
  }
  function statusBadge(s) { return `<span class="sx-st sx-st-${e(String(s).toLowerCase())}">${e(STATUS_AR[s] || s)}</span>`; }
  function resultsHtml() {
    const list = filteredRows();
    const body = list.slice(0, 800).map((r) => `<tr class="${isMine(r.salesperson) ? "sx-mine" : ""}">
      <td dir="ltr" class="sx-vin">${e(r.vin)}</td><td>${e(r.tab)}</td><td>${e(r.model)}</td><td>${e(r.year)}</td><td>${e(r.color)}</td>
      <td>${e(r.cab)}</td><td>${e(r.mirror)}</td><td class="num">${e(r.mileage)}</td><td>${e(r.location)}</td><td>${e(r.ct)}</td>
      <td>${statusBadge(r.status)}</td><td dir="ltr">${e(r.salesperson)}</td><td>${e(r.customer)}</td><td class="sx-notes">${e([r.payment, r.notes].filter(Boolean).join(" · "))}</td></tr>`).join("");
    return `${countsHtml(list)}
      <div class="table-wrap"><table class="rt sx-table"><thead><tr><th>VIN</th><th>التبويب</th><th>الموديل</th><th>السنة</th><th>اللون</th><th>الكابينة</th><th>المرآة</th><th>الممشى</th><th>الموقع</th><th>C.T</th><th>الحالة</th><th>البائع</th><th>العميل</th><th>ملاحظات</th></tr></thead>
      <tbody>${body || `<tr><td colspan="14">لا نتائج.</td></tr>`}</tbody></table></div>
      ${list.length > 800 ? `<p class="muted">يُعرض أول 800 من ${list.length}. ضيّق البحث.</p>` : ""}`;
  }
  function tableHtml() {
    if (!rows().length) return emptyHtml();
    const all = rows();
    const f = S.f;
    return `<div class="sx-filters">
      <input id="sx-q" type="search" placeholder="بحث: VIN أو العميل" value="${e(f.q)}" autocomplete="off">
      <select id="sx-f-tab">${opts(uniq(all.map((r) => r.tab)), f.tab, "كل التبويبات")}</select>
      <select id="sx-f-model">${opts(uniq(all.map((r) => r.model)), f.model, "كل الموديلات")}</select>
      <select id="sx-f-year">${opts(uniq(all.map((r) => r.year)), f.year, "كل السنوات")}</select>
      <select id="sx-f-status">${["", "Available", "Pending", "Done", "Hold"].map((s) => `<option value="${s}"${s === f.status ? " selected" : ""}>${s ? STATUS_AR[s] : "كل الحالات"}</option>`).join("")}</select>
      <select id="sx-f-ct">${opts(uniq(all.map((r) => r.ct || "—")), f.ct, "كل C.T")}</select>
      <select id="sx-f-location">${opts(uniq(all.map((r) => r.location)), f.location, "كل المواقع")}</select>
      <label class="checkline"><input id="sx-f-mine" type="checkbox"${f.mine ? " checked" : ""}> حجوزاتي ${e(myCode())}</label>
      <button class="btn" type="button" data-sx="clear-filters">مسح</button>
    </div><div id="sx-results">${resultsHtml()}</div>`;
  }
  function emptyHtml() {
    return `<div class="sx-card sx-empty"><p>لا توجد بيانات ستوك محفوظة بعد.</p><p class="muted">بعد «دخول بحساب مايكروسوفت» يقرأ الموقع الشيت ويحفظ أول لقطة، ثم يسجّل التغييرات كل 10 دقائق طالما الموقع مفتوح على أي جهاز.</p></div>`;
  }

  function changes() { return ((S.data && S.data.changes) || []).slice().reverse(); }
  function changeText(c) {
    if (c.type === "baseline") return "أول لقطة محفوظة: " + (c.to || "") + " شاحنة";
    if (c.type === "added") return "دخلت الستوك (" + (STATUS_AR[c.to] || c.to || "") + ")";
    if (c.type === "removed") return "خرجت من الستوك (كانت " + (STATUS_AR[c.from] || c.from || "") + ")";
    const fmt = (v) => (c.type === "status" ? (STATUS_AR[v] || v) : v) || "فارغ";
    return (TYPE_AR[c.type] || c.type) + ": " + fmt(c.from) + " ← " + fmt(c.to);
  }
  function changesHtml() {
    if (!S.data || S.data.empty) return emptyHtml();
    const cf = S.cf;
    const list = changes().filter((c) => {
      if (cf.type && c.type !== cf.type) return false;
      if (cf.from && c.day < cf.from) return false;
      if (cf.to && c.day > cf.to) return false;
      if (cf.mine && !(isMine(c.salesperson) || isMine(c.prevSalesperson))) return false;
      return true;
    });
    const items = list.slice(0, cf.limit).map((c) => {
      const mine = isMine(c.salesperson) || isMine(c.prevSalesperson);
      return `<li class="sx-ch sx-ch-${e(c.type)}${mine ? " sx-mine" : ""}">
        <div class="sx-ch-top"><b>${e(changeText(c))}</b><time>${e(when(c.at))}</time></div>
        ${c.vin ? `<div class="muted"><bdi dir="ltr">${e(c.vin)}</bdi> · ${e(c.model)} ${e(c.year)} · ${e(c.tab)}${c.customer || c.prevCustomer ? " · " + e(c.customer || c.prevCustomer) : ""}${c.salesperson || c.prevSalesperson ? " · <bdi dir=\"ltr\">" + e(c.salesperson || c.prevSalesperson) + "</bdi>" : ""}${mine ? ` <span class="sx-tag">${e(myCode())}</span>` : ""}</div>` : ""}
      </li>`;
    }).join("");
    return `<div class="sx-filters">
      <select id="sx-c-type"><option value="">كل الأنواع</option>${Object.keys(TYPE_AR).map((t) => `<option value="${t}"${t === cf.type ? " selected" : ""}>${TYPE_AR[t]}</option>`).join("")}</select>
      <label class="sx-date">من <input id="sx-c-from" type="date" value="${e(cf.from)}"></label>
      <label class="sx-date">إلى <input id="sx-c-to" type="date" value="${e(cf.to)}"></label>
      <label class="checkline"><input id="sx-c-mine" type="checkbox"${cf.mine ? " checked" : ""}> ${e(myCode())} فقط</label>
    </div>
    <p class="muted">${list.length} تغيير${list.length > cf.limit ? " · يُعرض " + cf.limit : ""}</p>
    <ul class="sx-changes">${items || `<li class="muted">لا تغييرات مطابقة.</li>`}</ul>
    ${list.length > cf.limit ? `<p><button class="btn" type="button" data-sx="more">عرض المزيد</button></p>` : ""}`;
  }

  // ---- charts (plain SVG) ----
  function lineChart(labels, series, opts) {
    const W = 640, H = (opts && opts.height) || 220, P = { l: 36, r: 12, t: 12, b: 28 };
    const n = labels.length;
    const max = Math.max(1, ...series.flatMap((s) => s.values));
    const x = (i) => P.l + (n <= 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (n - 1));
    const y = (v) => H - P.b - (v / max) * (H - P.t - P.b);
    const grid = [0, 0.5, 1].map((f) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(max * f)}" y2="${y(max * f)}" class="sx-grid"/><text x="${P.l - 6}" y="${y(max * f) + 4}" class="sx-axis" text-anchor="end">${Math.round(max * f)}</text>`).join("");
    const lines = series.map((s) => {
      const pts = s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
      const dots = n <= 40 ? s.values.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.5" fill="${s.color}"/>`).join("") : "";
      return `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round"/>${dots}`;
    }).join("");
    const xl = n ? `<text x="${x(0)}" y="${H - 8}" class="sx-axis" text-anchor="start">${e(labels[0])}</text>${n > 1 ? `<text x="${x(n - 1)}" y="${H - 8}" class="sx-axis" text-anchor="end">${e(labels[n - 1])}</text>` : ""}` : "";
    const legend = series.map((s) => `<span><i style="background:${s.color}"></i>${e(s.name)}</span>`).join("");
    return `<div class="sx-chart" dir="ltr"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">${grid}${lines}${xl}</svg></div><div class="sx-legend">${legend}</div>`;
  }
  function barChart(labels, series) {
    const W = 640, H = 220, P = { l: 36, r: 12, t: 12, b: 28 };
    const n = labels.length;
    const max = Math.max(1, ...series.flatMap((s) => s.values));
    const groupW = (W - P.l - P.r) / Math.max(1, n);
    const barW = Math.max(3, (groupW * 0.8) / series.length);
    const y = (v) => H - P.b - (v / max) * (H - P.t - P.b);
    let bars = "";
    labels.forEach((label, i) => {
      series.forEach((s, j) => {
        const v = s.values[i] || 0;
        const bx = P.l + i * groupW + groupW * 0.1 + j * barW;
        bars += `<rect x="${bx.toFixed(1)}" y="${y(v).toFixed(1)}" width="${(barW - 1).toFixed(1)}" height="${(H - P.b - y(v)).toFixed(1)}" fill="${s.color}"><title>${e(label)}: ${v}</title></rect>`;
      });
      if (n <= 12 || i % Math.ceil(n / 8) === 0) bars += `<text x="${(P.l + i * groupW + groupW / 2).toFixed(1)}" y="${H - 8}" class="sx-axis" text-anchor="middle">${e(label)}</text>`;
    });
    const grid = [0, 0.5, 1].map((f) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(max * f)}" y2="${y(max * f)}" class="sx-grid"/><text x="${P.l - 6}" y="${y(max * f) + 4}" class="sx-axis" text-anchor="end">${Math.round(max * f)}</text>`).join("");
    const legend = series.map((s) => `<span><i style="background:${s.color}"></i>${e(s.name)}</span>`).join("");
    return `<div class="sx-chart" dir="ltr"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">${grid}${bars}</svg></div><div class="sx-legend">${legend}</div>`;
  }
  function hbars(entries, total) {
    const max = Math.max(1, ...entries.map(([, v]) => v));
    return `<div class="sx-hbars">${entries.map(([label, v]) => `<div class="sx-hbar"><span class="sx-hl">${e(label)}</span><span class="sx-hb"><i style="width:${((v / max) * 100).toFixed(1)}%"></i></span><b>${v}</b></div>`).join("")}</div>`;
  }
  function weekStart(day) {
    const d = new Date(day + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - d.getUTCDay()); // الأسبوع يبدأ الأحد
    return d.toISOString().slice(0, 10);
  }
  function analysisHtml() {
    const all = rows();
    if (!all.length) return emptyHtml();
    const c = { Available: 0, Pending: 0, Done: 0, Hold: 0 };
    const ct = { ready: 0, notReady: 0, unknown: 0 };
    const byModel = {}, byYear = {};
    let mineTotal = 0, mineDone = 0, minePending = 0;
    all.forEach((r) => {
      c[r.status] = (c[r.status] || 0) + 1;
      ct[ctBucket(r.ct)]++;
      byModel[r.model || "—"] = (byModel[r.model || "—"] || 0) + 1;
      byYear[r.year || "—"] = (byYear[r.year || "—"] || 0) + 1;
      if (isMine(r.salesperson)) { mineTotal++; if (r.status === "Done") mineDone++; else if (r.status === "Pending") minePending++; }
    });
    const card = (label, value, sub, cls) => `<article class="kpi ${cls || ""}"><span>${e(label)}</span><strong>${e(String(value))}</strong>${sub ? `<em>${e(sub)}</em>` : ""}</article>`;
    const pct = (v) => (all.length ? Math.round((v / all.length) * 100) + "%" : "");
    const cards = `<div class="sx-kpis">${card("متاح", c.Available, pct(c.Available), "ok")}${card("حجز مبدئي", c.Pending, pct(c.Pending), "warn")}${card("حجز مؤكد", c.Done, pct(c.Done))}${c.Hold ? card("موقوف", c.Hold, "", "bad") : ""}
      ${card("C.T جاهز", ct.ready, "غير جاهز: " + ct.notReady + (ct.unknown ? " · غير محدد: " + ct.unknown : ""), "ok")}
      ${card("حجوزاتي " + myCode(), mineTotal, "مؤكد " + mineDone + " · مبدئي " + minePending, "mine")}</div>`;
    const models = Object.entries(byModel).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const years = Object.entries(byYear).sort((a, b) => String(b[0]).localeCompare(String(a[0]), "en", { numeric: true }));

    const daily = (S.data && S.data.daily) || {};
    const days = Object.keys(daily).sort().slice(-60);
    const dayChart = days.length >= 2
      ? lineChart(days.map((d) => d.slice(5)), [
          { name: "متاح", color: "#3fb950", values: days.map((d) => (daily[d].status || {}).Available || 0) },
          { name: "حجز مبدئي", color: "#e3b341", values: days.map((d) => (daily[d].status || {}).Pending || 0) },
          { name: "حجز مؤكد", color: "#ee7203", values: days.map((d) => (daily[d].status || {}).Done || 0) },
        ])
      : `<p class="muted">يحتاج الرسم لقطتين في يومين مختلفين على الأقل (${days.length} يوم حتى الآن).</p>`;
    const mineChart = days.length >= 2
      ? lineChart(days.map((d) => d.slice(5)), [
          { name: "إجمالي حجوزاتي", color: "#ee7203", values: days.map((d) => (daily[d].mine || {}).total || 0) },
          { name: "مؤكد", color: "#3fb950", values: days.map((d) => (daily[d].mine || {}).done || 0) },
          { name: "مبدئي", color: "#e3b341", values: days.map((d) => (daily[d].mine || {}).pending || 0) },
        ], { height: 180 })
      : `<p class="muted">يظهر الاتجاه بعد تسجيل يومين على الأقل.</p>`;

    const weeks = {};
    const bump = (w, k) => { weeks[w] = weeks[w] || { inn: 0, out: 0, gone: 0, myIn: 0, myOut: 0 }; weeks[w][k]++; };
    ((S.data && S.data.changes) || []).forEach((ch) => {
      if (!ch.day || ch.type === "baseline") return;
      const w = weekStart(ch.day);
      const booked = (s) => s === "Pending" || s === "Done";
      const mine = isMine(ch.salesperson) || isMine(ch.prevSalesperson);
      if ((ch.type === "status" && ch.from === "Available" && booked(ch.to)) || (ch.type === "added" && booked(ch.to))) { bump(w, "inn"); if (isMine(ch.salesperson)) bump(w, "myIn"); }
      else if (ch.type === "status" && booked(ch.from) && ch.to === "Available") { bump(w, "out"); if (mine) bump(w, "myOut"); }
      else if (ch.type === "removed") bump(w, "gone");
    });
    const wk = Object.keys(weeks).sort().slice(-16);
    const weekChart = wk.length
      ? barChart(wk.map((w) => w.slice(5)), [
          { name: "حجوزات جديدة", color: "#ee7203", values: wk.map((w) => weeks[w].inn) },
          { name: "إلغاء / إفراج", color: "#8b949e", values: wk.map((w) => weeks[w].out) },
          { name: "خرجت من الستوك", color: "#3fb950", values: wk.map((w) => weeks[w].gone) },
        ])
      : `<p class="muted">لا حركة مسجّلة بعد — تُحسب من التغييرات بين اللقطات.</p>`;
    const myWeek = wk.length ? `<p class="muted">حجوزاتي الجديدة هذا الأسبوع: ${weeks[wk[wk.length - 1]].myIn} · إلغاءات: ${weeks[wk[wk.length - 1]].myOut}</p>` : "";

    return `${cards}
      <div class="sx-grid2">
        <section class="sx-card"><h3>حسب الموديل (أعلى 12)</h3>${hbars(models)}</section>
        <section class="sx-card"><h3>حسب السنة</h3>${hbars(years)}</section>
      </div>
      <section class="sx-card"><h3>الحركة اليومية للحالات</h3>${dayChart}</section>
      <section class="sx-card"><h3>الحجوزات أسبوعياً (دخول / خروج)</h3>${weekChart}${myWeek}</section>
      <section class="sx-card"><h3>اتجاه حجوزاتي ${e(myCode())}</h3>${mineChart}</section>`;
  }

  function bodyHtml() {
    if (S.tab === "live") return liveHtml();
    if (S.tab === "table") return tableHtml();
    if (S.tab === "changes") return changesHtml();
    if (S.tab === "customers") return window.StockViews ? window.StockViews.customersHtml() : "";
    if (S.tab === "reserved") return window.StockViews ? window.StockViews.reservedHtml() : "";
    return analysisHtml();
  }
  function html() {
    return `<div class="page-head"><div><h1>الستوك</h1><p class="muted">شيت الستوك، جدول، سجل التغييرات، وتحليل الحركة.</p></div></div>
      <div id="sx-status">${msBarHtml()}</div>${subTabsHtml()}<div id="sx-body">${bodyHtml()}</div>`;
  }
  function onStock() { return typeof ui !== "undefined" && ui.gate === "app" && ui.screen === "stock" && document.getElementById("stock-root"); }
  function paintHomeCard() {
    const card = document.querySelector(".sv-home");
    if (!card || !window.StockViews) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = window.StockViews.homeCardHtml();
    if (tmp.firstElementChild) card.replaceWith(tmp.firstElementChild);
  }
  function paint() {
    paintHomeCard();
    const root = onStock();
    if (!root) return;
    const status = document.getElementById("sx-status");
    if (status) status.innerHTML = msBarHtml();
    if (S.tab === "live") { refreshSiteGrid(); return; } // لا نعيد بناء iframe الشيت المباشر
    const body = document.getElementById("sx-body");
    if (!body) return;
    const active = document.activeElement && document.activeElement.id;
    body.innerHTML = bodyHtml();
    if (active && active.startsWith("sx-")) { const el = document.getElementById(active); if (el) el.focus(); }
  }
  function paintStatus() { if (onStock()) { const s = document.getElementById("sx-status"); if (s) s.innerHTML = msBarHtml(); refreshLiveUpload(); } }
  function repaintAll() {
    const root = onStock();
    if (!root) return;
    root.innerHTML = html();
    if (typeof manageStockTimer === "function") manageStockTimer();
  }

  // ---------- events ----------
  document.addEventListener("click", (event) => {
    const el = event.target.closest("[data-sx]");
    if (!el) return;
    const act = el.dataset.sx;
    if (act === "tab") { S.tab = el.dataset.tab; localStorage.setItem(TAB_KEY, S.tab); repaintAll(); if (S.tab !== "live" && !S.data) loadServer(); return; }
    if (act === "ms-login") { msLogin(); return; }
    if (act === "ms-logout") { msLogout(); return; }
    if (act === "sync") { syncFromGraph(true); return; }
    if (act === "clear-filters") { S.f = { q: "", tab: "", model: "", year: "", status: "", ct: "", location: "", mine: false }; paint(); return; }
    if (act === "more") { S.cf.limit += 300; paint(); return; }
    if (act === "view") {
      const view = el.dataset.view === "sp" ? "sp" : "site";
      if (view === S.view) return;
      S.view = view;
      repaintAll();
      return;
    }
    if (act === "sheet") { S.sheet = Number(el.dataset.sheet) || 0; const wrap = document.getElementById("sx-grid-wrap"); if (wrap) { wrap.scrollTop = 0; wrap.scrollLeft = 0; } refreshSiteGrid(); return; }
    if (act === "upload") { const input = document.getElementById("sx-file"); if (input) { input.value = ""; input.click(); } return; }
  });
  document.addEventListener("change", (event) => {
    if (event.target && event.target.id === "sx-file") {
      const file = event.target.files && event.target.files[0];
      if (file) handleFile(file);
    }
  });
  document.addEventListener("dragover", (event) => {
    const zone = event.target.closest && event.target.closest(".sx-upload");
    if (!zone) return;
    event.preventDefault();
    zone.classList.add("drag");
  });
  document.addEventListener("dragleave", (event) => {
    const zone = event.target.closest && event.target.closest(".sx-upload");
    if (zone && !zone.contains(event.relatedTarget)) zone.classList.remove("drag");
  });
  document.addEventListener("drop", (event) => {
    const zone = event.target.closest && event.target.closest(".sx-upload");
    if (!zone) return;
    event.preventDefault();
    zone.classList.remove("drag");
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) handleFile(file);
  });
  document.addEventListener("input", (event) => {
    if (event.target.id === "sx-gq") {
      S.gq = event.target.value;
      const wrap = document.getElementById("sx-grid-wrap");
      if (!wrap) return;
      const sheets = rawSheets();
      const table = sheets.length ? rawGridTableHtml(sheets[Math.min(S.sheet, sheets.length - 1)], S.gq) : parsedGridTableHtml(S.gq);
      wrap.innerHTML = table.html;
      wrap.scrollTop = 0;
      const count = document.getElementById("sx-gcount");
      if (count) count.textContent = table.shown === table.total ? `${table.total} صف` : `${table.shown} من ${table.total} صف`;
      return;
    }
    if (event.target.id === "sx-q") {
      S.f.q = event.target.value;
      const box = document.getElementById("sx-results");
      if (box) box.innerHTML = resultsHtml();
    }
  });
  document.addEventListener("change", (event) => {
    const t = event.target;
    if (!t.id || !t.id.startsWith("sx-")) return;
    const map = { "sx-f-tab": "tab", "sx-f-model": "model", "sx-f-year": "year", "sx-f-status": "status", "sx-f-ct": "ct", "sx-f-location": "location" };
    if (map[t.id]) { S.f[map[t.id]] = t.value; const box = document.getElementById("sx-results"); if (box) box.innerHTML = resultsHtml(); return; }
    if (t.id === "sx-f-mine") { S.f.mine = t.checked; const box = document.getElementById("sx-results"); if (box) box.innerHTML = resultsHtml(); return; }
    if (t.id === "sx-c-type") S.cf.type = t.value;
    else if (t.id === "sx-c-from") S.cf.from = t.value;
    else if (t.id === "sx-c-to") S.cf.to = t.value;
    else if (t.id === "sx-c-mine") S.cf.mine = t.checked;
    else return;
    S.cf.limit = 300;
    paint();
  });

  // كل 10 دقائق طالما الموقع مفتوح ومسجّل الدخول: قراءة الشيت (إن وُجد دخول مايكروسوفت) أو تحديث البيانات من السيرفر.
  setInterval(() => {
    if (!inApp()) return;
    if (Date.now() - S.lastAuto < SYNC_EVERY_MS) return;
    S.lastAuto = Date.now();
    if (S.ms.status === "signed-in") syncFromGraph(false);
    else if (ui.screen === "stock") loadServer();
  }, 30 * 1000);

  function onOpen() {
    // كل مرة يُفتح تبويب «الستوك» نبدأ بـ«عرض الشيت داخل الموقع» (يعمل دائماً) بدل نافذة SharePoint التي قد تكون فارغة.
    if (S.view !== "site") { S.view = "site"; repaintAll(); }
    loadRawLocal();
    loadServer();
    if (S.ms.status === "signed-in" && Date.now() - S.ms.lastSync > 2 * 60 * 1000) { S.lastAuto = Date.now(); syncFromGraph(false); }
  }

  window.StockUI = { html, onOpen, paint, state: S, load: loadServer, ensureLoaded: () => { if (!S.data && !S.loading) loadServer(); loadRawLocal(); } };
})();
