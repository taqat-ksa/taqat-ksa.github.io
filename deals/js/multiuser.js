/* Multi-user: current user, permissions, sign-up (email code) and owner Admin Panel. Loaded before app.js. */
(function () {
  var USER_KEY = "juffali.currentUser";
  var LAST_UID_KEY = "juffali.lastUserId";
  var TABS = [["today", "اليوم"], ["deals", "الديلات"], ["prospects", "المحتملين"], ["stock", "الستوك"], ["quotes", "عرض سعر"], ["report", "التقرير"]];
  var FEATS = [["yardPrint", "طباعة الساحة"], ["exportExcel", "تصدير إكسل"], ["exportPdfPrint", "طباعة وتصدير PDF"], ["alRajhiQuotes", "عروض الراجحي"], ["qrLogin", "الدخول بالباركود"], ["deleteDeals", "حذف الديلات"], ["backupImport", "النسخ الاحتياطي والاستيراد"]];
  var FEAT_SELECTORS = {
    exportExcel: '[data-action="export-xlsx"],[data-action="export-csv"]',
    exportPdfPrint: '[data-action="report-print"],[data-action="export-report"]',
    deleteDeals: '[data-action="delete-deal"]',
    backupImport: '[data-action="export-json"],[data-action="import-json"],[data-action="restore-defaults"]',
    qrLogin: '[data-action="qr-approve-yes"]',
    yardPrint: '[data-act^="yard"],[data-action^="yard"]',
    alRajhiQuotes: '[data-act*="rajhi"],[data-action*="rajhi"]'
  };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function full() { var p = { tabs: {}, features: {} }; TABS.forEach(function (t) { p.tabs[t[0]] = true; }); FEATS.forEach(function (f) { p.features[f[0]] = true; }); return p; }
  function user() { try { var u = JSON.parse(localStorage.getItem(USER_KEY) || "null"); return u && u.id ? u : null; } catch (e) { return null; } }
  function isOwner() { var u = user(); return !u || u.id === "owner" || u.role === "admin"; }
  function perms() { var u = user(); if (isOwner() || !u.permissions) return full(); return u.permissions; }
  function can(tab) { if (tab === "settings") return true; if (tab === "home") tab = "today"; var p = perms(); return !p.tabs || p.tabs[tab] !== false; }
  function feat(f) { var p = perms(); return !p.features || p.features[f] !== false; }
  function applyFeatureClasses() {
    var css = "";
    if (!isOwner()) css += '[data-action="reset-seed"]{display:none!important}';
    if (!isOwner()) Object.keys(FEAT_SELECTORS).forEach(function (f) { if (!feat(f)) css += FEAT_SELECTORS[f] + "{display:none!important}"; });
    var el = document.getElementById("mu-perm-style");
    if (!el) { el = document.createElement("style"); el.id = "mu-perm-style"; document.head.appendChild(el); }
    el.textContent = css;
  }
  function setUser(u) {
    if (!u || !u.id) return false;
    var prev = localStorage.getItem(LAST_UID_KEY);
    var switched = (prev && prev !== u.id) || (!prev && u.id !== "owner");
    if (switched) clearData();
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    localStorage.setItem(LAST_UID_KEY, u.id);
    applyFeatureClasses();
    return !!switched;
  }
  function clearData() {
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k === "juffali.me.cache.v1" || k.indexOf("juffali.stock") === 0 || k.indexOf("juffali.quotes") === 0 || k.indexOf("juffali.yard") === 0) localStorage.removeItem(k);
      });
    } catch (e) { /* storage blocked */ }
  }
  function logout() { clearData(); localStorage.removeItem(USER_KEY); localStorage.removeItem(LAST_UID_KEY); applyFeatureClasses(); }
  function displayName() { var u = user(); return u && u.id !== "owner" ? u.fullName : "محمد الصمادي"; }
  function firstName() { var u = user(); if (!u || u.id === "owner") return "محمد"; return String(u.fullName || "").split(/\s+/)[0] || u.fullName; }
  function sellerCode() { var u = user(); return u && u.id !== "owner" ? (u.sellerCode || "") : ""; }
  function firstAllowed() { var ids = ["home", "deals", "prospects", "stock", "quotes", "report"]; for (var i = 0; i < ids.length; i++) if (can(ids[i])) return ids[i]; return "settings"; }



  // ---- Seller codes (from the stock sheet) ----
  var BUILTIN_SELLER_CODES = ["WR - MA", "WR - MJ"];
  var extraCodes = {};
  function normCode(v) {
    var s = String(v || "").toUpperCase().replace(/\s+/g, " ").trim();
    var mm = /^(WR|ER|CR|SR|NR)\s*-?\s*([A-Z]{2,3})$/.exec(s);
    return mm ? mm[1] + " - " + mm[2] : "";
  }
  function addCode(v) { var c = normCode(v); if (c) extraCodes[c] = true; }
  function addRowsFromRaw(raw) {
    if (!raw || !Array.isArray(raw.sheets) || !window.StockParse || !StockParse.parseSheetRows) return;
    raw.sheets.forEach(function (sh) {
      try { (StockParse.parseSheetRows(sh.name, sh.rows).rows || []).forEach(function (r) { addCode(r && r.salesperson); }); } catch (e) { /* */ }
    });
  }
  function sellerCodes() {
    var all = {};
    BUILTIN_SELLER_CODES.forEach(function (c) { all[c] = true; });
    Object.keys(extraCodes).forEach(function (c) { all[c] = true; });
    try {
      var S = window.StockUI && window.StockUI.state;
      ((S && S.data && S.data.rows) || []).forEach(function (r) { var c = normCode(r && r.salesperson); if (c) all[c] = true; });
      var raw = S && S.raw && (S.raw.raw || S.raw);
      if (raw && Array.isArray(raw.sheets) && window.StockParse && StockParse.parseSheetRows) raw.sheets.forEach(function (sh) {
        try { (StockParse.parseSheetRows(sh.name, sh.rows).rows || []).forEach(function (r) { var c = normCode(r && r.salesperson); if (c) all[c] = true; }); } catch (e) { /* */ }
      });
    } catch (e) { /* */ }
    var order = { WR: 0, CR: 1, ER: 2, SR: 3, NR: 4 };
    return Object.keys(all).sort(function (a, b) { var pa = order[a.slice(0, 2)], pb = order[b.slice(0, 2)]; return pa !== pb ? pa - pb : (a < b ? -1 : a > b ? 1 : 0); });
  }
  function optionsHtml(codes) {
    return '<option value="">اختر اختصارك من الستوك...</option>' + codes.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + "</option>"; }).join("") + '<option value="__other__">أخرى – كتابة يدوية</option>';
  }
  function sellerCodeFieldHtml(d) {
    var codes = sellerCodes();
    var cur = String(d.sellerCode || "");
    var manual = !!d.manualCode || (!!cur && codes.indexOf(cur) < 0);
    var sel = manual ? "__other__" : cur;
    var html = '<label class="field"><span>اختصار البائع من الستوك – اختياري</span><select id="su-code-select" dir="ltr">' + optionsHtml(codes) + "</select></label>" +
      '<label class="field su-code-manual" id="su-code-manual"' + (manual ? "" : " hidden") + '><span>اكتب اختصار البائع</span><input id="su-code" type="text" dir="ltr" maxlength="24" placeholder="WR - XX" value="' + esc(manual ? cur : "") + '"></label>';
    setTimeout(function () { var s = document.getElementById("su-code-select"); if (s) s.value = sel; }, 0);
    return html;
  }
  function chosenSellerCode() {
    var s = document.getElementById("su-code-select");
    if (!s) return val("su-code").trim();
    if (s.value === "__other__") return val("su-code").trim();
    return s.value;
  }
  function onChange(e) {
    var s = e.target;
    if (!s || s.id !== "su-code-select") return;
    var box = document.getElementById("su-code-manual");
    var other = s.value === "__other__";
    su.draft.manualCode = other;
    su.draft.sellerCode = other ? "" : s.value;
    if (box) { box.hidden = !other; if (other) { var i = document.getElementById("su-code"); if (i) { i.value = ""; i.focus(); } } }
  }
  // Read the stock sheet stored on this device (IndexedDB) to merge any extra seller codes.
  function loadLocalStockCodes() {
    try {
      if (!window.indexedDB) return;
      var req = indexedDB.open("juffali.stock.raw", 1);
      req.onupgradeneeded = function () { try { req.transaction.abort(); } catch (e) { /* */ } };
      req.onsuccess = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains("kv")) { db.close(); return; }
        try {
          var g = db.transaction("kv", "readonly").objectStore("kv").get("latest");
          g.onsuccess = function () {
            var rec = g.result;
            var before = sellerCodes().join("|");
            addRowsFromRaw(rec && rec.raw);
            db.close();
            if (sellerCodes().join("|") !== before) refreshCodeSelect();
          };
          g.onerror = function () { db.close(); };
        } catch (e) { db.close(); }
      };
    } catch (e) { /* */ }
  }
  function refreshCodeSelect() {
    var s = document.getElementById("su-code-select");
    if (!s) return;
    var cur = s.value;
    s.innerHTML = optionsHtml(sellerCodes());
    s.value = cur;
    if (window.I18N && I18N.apply) try { I18N.apply(s); } catch (e) { /* */ }
  }

  // ---- Sign-up ----
  var su = { step: 1, verificationId: "", masked: "", cooldownUntil: 0, timer: 0, error: "", busy: false, draft: {} };
  function signupHtml() {
    var err = '<p id="signup-error" class="errors"' + (su.error ? "" : " hidden") + ">" + esc(su.error) + "</p>";
    if (su.step === 2) {
      return '<form class="login-form-pane signup-pane" id="signup-code-form" autocomplete="off">' +
        '<h2 class="login-sub">تأكيد البريد الإلكتروني</h2>' +
        '<p class="muted">أرسلنا كود تحقق من ستة أرقام إلى <bdi dir="ltr">' + esc(su.masked) + "</bdi>. الكود صالح لمدة عشر دقائق.</p>" +
        '<label class="field"><span>كود التحقق</span><input id="signup-code" class="totp-input" inputmode="numeric" maxlength="6" autocomplete="one-time-code" pattern="[0-9]*" dir="ltr" required></label>' +
        err +
        '<div class="inline"><button class="btn primary login-submit" type="submit">تأكيد وإنشاء الحساب</button></div>' +
        '<p class="forgot-line signup-links"><button class="linkbtn" type="button" data-action="signup-resend" id="signup-resend"></button> · <button class="linkbtn" type="button" data-action="signup-back">رجوع</button></p>' +
        "</form>";
    }
    var d = su.draft;
    return '<form class="login-form-pane signup-pane" id="signup-form" autocomplete="on">' +
      '<h2 class="login-sub">إنشاء حساب جديد</h2>' +
      '<label class="field"><span>الاسم الكامل</span><input id="su-name" type="text" autocomplete="name" maxlength="80" value="' + esc(d.fullName || "") + '" required></label>' +
      '<label class="field"><span>البريد الإلكتروني للعمل</span><input id="su-email" type="email" dir="ltr" autocomplete="email" value="' + esc(d.email || "") + '" required></label>' +
      sellerCodeFieldHtml(d) +
      '<label class="field"><span>كلمة السر – ثمانية أحرف على الأقل</span><input id="su-pass" type="password" autocomplete="new-password" minlength="8" required></label>' +
      '<label class="field"><span>تأكيد كلمة السر</span><input id="su-pass2" type="password" autocomplete="new-password" minlength="8" required></label>' +
      err +
      '<div class="inline"><button class="btn primary login-submit" type="submit">إرسال كود التحقق للإيميل</button></div>' +
      "</form>";
  }
  function showSignupError(msg) { su.error = msg; var el = document.getElementById("signup-error"); if (el) { el.hidden = !msg; el.textContent = msg; if (window.I18N && I18N.apply) try { I18N.apply(el); } catch (e) { /* */ } } }
  function errMsg(d, fallback) {
    if (!d) return fallback;
    if (d.error === "email_send_failed") return d.code === "sender_domain_required" ? "تعذر إرسال الكود لهذا البريد حاليا لأن نطاق المرسل غير موثق. تواصل مع المسؤول." : "تعذر إرسال البريد الآن. حاول مرة أخرى بعد قليل.";
    var map = { invalid_name: "الاسم الكامل مطلوب.", invalid_email: "البريد الإلكتروني غير صالح.", weak_password: "كلمة السر يجب أن تكون ثمانية أحرف على الأقل.", invalid_seller_code: "رمز البائع طويل جدا.", email_taken: "هذا البريد مسجل مسبقا.", reg_invalid: "الكود غير صحيح.", reg_locked: "محاولات خاطئة كثيرة. ابدأ التسجيل من جديد.", reg_expired: "انتهت صلاحية الكود. ابدأ التسجيل من جديد.", reg_resend_limit: "وصلت للحد الأقصى لإعادة الإرسال.", rate_limited: "طلبات كثيرة. حاول لاحقا.", email_unconfigured: "خدمة البريد غير مهيأة بعد." };
    var m = map[d.error] || fallback;
    if (d.error === "reg_invalid" && typeof d.attemptsLeft === "number") m += " المحاولات المتبقية: " + d.attemptsLeft;
    return m;
  }
  function tickResend() {
    var b = document.getElementById("signup-resend");
    if (!b) { clearInterval(su.timer); su.timer = 0; return; }
    var left = Math.ceil((su.cooldownUntil - Date.now()) / 1000);
    b.disabled = left > 0;
    b.textContent = left > 0 ? "إعادة الإرسال بعد " + left + " ث" : "إعادة إرسال الكود";
  }
  function startCooldown(sec) { su.cooldownUntil = Date.now() + (sec || 45) * 1000; clearInterval(su.timer); su.timer = setInterval(tickResend, 1000); setTimeout(tickResend, 0); }
  async function submitSignup() {
    var d = { fullName: val("su-name").trim(), email: val("su-email").trim(), sellerCode: chosenSellerCode(), password: val("su-pass") };
    su.draft = { fullName: d.fullName, email: d.email, sellerCode: d.sellerCode, manualCode: !!(document.getElementById("su-code-select") && document.getElementById("su-code-select").value === "__other__") };
    if (d.fullName.length < 2) return showSignupError("الاسم الكامل مطلوب.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return showSignupError("البريد الإلكتروني غير صالح.");
    if (d.password.length < 8) return showSignupError("كلمة السر يجب أن تكون ثمانية أحرف على الأقل.");
    if (d.password !== val("su-pass2")) return showSignupError("كلمة السر وتأكيدها غير متطابقين.");
    var btn = document.querySelector("#signup-form button[type=submit]"); if (btn) { btn.disabled = true; btn.textContent = "جار الإرسال…"; }
    var res;
    try { res = await authRequest("?register-start=1", d); } catch (e) { res = null; }
    if (btn) { btn.disabled = false; btn.textContent = "إرسال كود التحقق للإيميل"; }
    if (!res) return showSignupError("تعذر الاتصال بالسيرفر.");
    if (res.ok && res.data && res.data.verificationId) {
      su.step = 2; su.verificationId = res.data.verificationId; su.masked = res.data.maskedEmail || d.email; su.error = "";
      renderLogin(); startCooldown(45);
      var c = document.getElementById("signup-code"); if (c) c.focus();
      return;
    }
    showSignupError(errMsg(res.data, "تعذر إنشاء الحساب الآن. حاول مرة أخرى."));
  }
  async function submitCode() {
    var code = val("signup-code").replace(/\D/g, "");
    if (code.length !== 6) return showSignupError("أدخل الكود المكون من ستة أرقام.");
    var res;
    try { res = await authRequest("?register-verify=1", { verificationId: su.verificationId, code: code }); } catch (e) { res = null; }
    if (!res) return showSignupError("تعذر الاتصال بالسيرفر.");
    if (res.ok && res.data && res.data.token) {
      clearInterval(su.timer); su = { step: 1, verificationId: "", masked: "", cooldownUntil: 0, timer: 0, error: "", busy: false, draft: {} };
      var q = qrState(); q.tab = "form";
      await afterLogin(res.data.token, res.data.expiresAt, res.data.user);
      return;
    }
    if (res.data && (res.data.error === "reg_locked" || res.data.error === "reg_expired")) { su.step = 1; su.error = errMsg(res.data, ""); renderLogin(); return; }
    showSignupError(errMsg(res.data, "تعذر التحقق الآن."));
  }
  async function resend() {
    var res;
    try { res = await authRequest("?register-resend=1", { verificationId: su.verificationId }); } catch (e) { res = null; }
    if (!res) return showSignupError("تعذر الاتصال بالسيرفر.");
    if (res.ok) { showSignupError(""); startCooldown(45); toast("تم إرسال كود جديد"); return; }
    if (res.data && res.data.error === "reg_cooldown") { startCooldown(res.data.retryAfter || 45); return; }
    if (res.data && res.data.error === "reg_expired") { su.step = 1; su.error = errMsg(res.data, ""); renderLogin(); return; }
    showSignupError(errMsg(res.data, "تعذر إعادة الإرسال."));
  }
  function val(id) { var el = document.getElementById(id); return el ? String(el.value || "") : ""; }

  // ---- Me refresh ----
  async function refreshMe() {
    var t = sessionToken(); if (!t) return;
    try {
      var res = await authRequest("?me=1", null, t);
      if (res.status === 403 && res.data && res.data.error === "account_disabled") { logout(); clearSession(); ui.loginError = "تم إيقاف هذا الحساب من قبل المسؤول."; showGate(); return; }
      if (!res.ok || !res.data || !res.data.user) return;
      var before = JSON.stringify(user());
      setUser(res.data.user);
      if (before !== JSON.stringify(user()) && ui.gate === "app") { var m = document.getElementById("main"); if (m) document.getElementById("app").innerHTML = ""; render({ force: true }); }
    } catch (e) { /* offline */ }
  }

  // ---- Admin panel ----
  var adm = { users: null, loading: false, error: "", draft: {} };
  async function loadAdmin() {
    adm.loading = true; adm.error = "";
    try {
      var r = await fetch(SYNC_API + "?admin-users=1", { method: "GET", headers: { "x-session-token": sessionToken() }, cache: "no-store" });
      var d = await r.json().catch(function () { return {}; });
      if (r.ok && Array.isArray(d.users)) { adm.users = d.users; adm.draft = {}; d.users.forEach(function (u) { adm.draft[u.id] = JSON.parse(JSON.stringify(u.permissions || full())); }); }
      else adm.error = "تعذر تحميل المشتركين.";
    } catch (e) { adm.error = "تعذر الاتصال بالسيرفر."; }
    adm.loading = false;
    repaintAdmin();
  }
  function repaintAdmin() { var el = document.getElementById("admin-panel"); if (el) { el.outerHTML = adminHtml(); var n = document.getElementById("admin-panel"); if (n && window.I18N && I18N.apply) try { I18N.apply(n); } catch (e) { /* */ } } }
  function toggleHtml(uid, kind, key, label, on) {
    return '<label class="perm-toggle' + (on ? " on" : "") + '"><input type="checkbox" data-action="admin-perm" data-uid="' + esc(uid) + '" data-kind="' + kind + '" data-key="' + key + '"' + (on ? " checked" : "") + "><span>" + esc(label) + "</span></label>";
  }
  function fmtDate(iso) { try { return new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Riyadh" }); } catch (e) { return iso || ""; } }
  function adminHtml() {
    if (!isOwner()) return "";
    if (!adm.users && !adm.loading && !adm.error) setTimeout(loadAdmin, 0);
    var list = adm.users || [];
    var active = list.filter(function (u) { return !u.disabled; }).length;
    var tfa = list.filter(function (u) { return u.totpEnabled; }).length;
    var head = '<div class="admin-head"><div><h3>لوحة الإدارة</h3><p class="muted">تحكم بحسابات الزملاء وصلاحيات كل مشترك. بيانات كل مشترك منفصلة تماما عن بياناتك.</p></div>' +
      '<button class="btn" type="button" data-action="admin-refresh">تحديث</button></div>' +
      '<div class="admin-stats"><div><strong>' + list.length + '</strong><span>إجمالي المشتركين</span></div><div><strong>' + active + '</strong><span>نشط</span></div><div><strong>' + (list.length - active) + '</strong><span>موقوف</span></div><div><strong>' + tfa + '</strong><span>المصادقة الثنائية</span></div></div>';
    var body;
    if (adm.loading && !adm.users) body = '<p class="muted">جار التحميل…</p>';
    else if (adm.error) body = '<p class="errors">' + esc(adm.error) + "</p>";
    else if (!list.length) body = '<p class="muted admin-empty">لا يوجد مشتركون بعد. يمكن للزملاء إنشاء حساب من صفحة تسجيل الدخول.</p>';
    else body = list.map(function (u) {
      var p = adm.draft[u.id] || full();
      return '<article class="member-card' + (u.disabled ? " suspended" : "") + '" data-uid="' + esc(u.id) + '">' +
        '<header class="member-top"><div class="member-id"><span class="member-avatar" aria-hidden="true">' + esc((u.fullName || "?").trim().charAt(0).toUpperCase()) + '</span><div><strong data-i18n-skip>' + esc(u.fullName) + '</strong><span class="muted" dir="ltr" data-i18n-skip>' + esc(u.email) + "</span></div></div>" +
        '<div class="member-badges"><span class="chip" dir="ltr" data-i18n-skip>' + esc(u.sellerCode || "—") + '</span><span class="chip' + (u.totpEnabled ? " ok" : "") + '">' + (u.totpEnabled ? "المصادقة الثنائية مفعلة" : "بدون مصادقة ثنائية") + "</span>" +
        '<button type="button" class="status-toggle' + (u.disabled ? "" : " on") + '" data-action="admin-toggle" data-uid="' + esc(u.id) + '">' + (u.disabled ? "موقوف" : "نشط") + "</button></div></header>" +
        '<p class="muted member-joined">تاريخ الانضمام: <bdi dir="ltr">' + esc(fmtDate(u.createdAt)) + "</bdi></p>" +
        '<div class="preset-row"><span>قوالب جاهزة:</span><button type="button" class="btn small" data-action="admin-preset" data-preset="full" data-uid="' + esc(u.id) + '">صلاحيات كاملة</button><button type="button" class="btn small" data-action="admin-preset" data-preset="sales" data-uid="' + esc(u.id) + '">المبيعات الأساسية</button><button type="button" class="btn small" data-action="admin-preset" data-preset="quotes" data-uid="' + esc(u.id) + '">عروض الأسعار فقط</button></div>' +
        '<div class="perm-group"><h4>القوائم المسموحة</h4><div class="perm-grid">' + TABS.map(function (t) { return toggleHtml(u.id, "tabs", t[0], t[1], p.tabs[t[0]] !== false); }).join("") + "</div></div>" +
        '<div class="perm-group"><h4>المزايا</h4><div class="perm-grid">' + FEATS.map(function (f) { return toggleHtml(u.id, "features", f[0], f[1], p.features[f[0]] !== false); }).join("") + "</div></div>" +
        '<div class="inline member-actions"><button type="button" class="btn primary" data-action="admin-save" data-uid="' + esc(u.id) + '">حفظ الصلاحيات</button><button type="button" class="btn danger member-delete" data-action="admin-delete" data-uid="' + esc(u.id) + '">حذف العضو</button></div></article>';
    }).join("");
    return '<section class="card admin-panel" id="admin-panel">' + head + '<div class="member-list">' + body + "</div></section>";
  }
  function preset(name) {
    var p = full();
    if (name === "sales") { p.tabs.quotes = true; p.tabs.report = false; p.features.backupImport = false; p.features.deleteDeals = false; }
    if (name === "quotes") { TABS.forEach(function (t) { p.tabs[t[0]] = t[0] === "quotes" || t[0] === "stock"; }); p.features.deleteDeals = false; p.features.backupImport = false; p.features.yardPrint = false; }
    return p;
  }
  async function adminUpdate(body) {
    try {
      var res = await authRequest("?admin-user-update=1", body, sessionToken());
      return res;
    } catch (e) { return null; }
  }
  async function onClick(action, el) {
    if (action === "signup-resend") { resend(); return true; }
    if (action === "signup-back") { clearInterval(su.timer); su.step = 1; su.error = ""; renderLogin(); return true; }
    if (action === "admin-refresh") { loadAdmin(); return true; }
    if (action === "admin-perm") {
      var d = adm.draft[el.dataset.uid]; if (!d) return true;
      d[el.dataset.kind][el.dataset.key] = !!el.checked;
      var lab = el.closest(".perm-toggle"); if (lab) lab.classList.toggle("on", !!el.checked);
      return true;
    }
    if (action === "admin-preset") { adm.draft[el.dataset.uid] = preset(el.dataset.preset); repaintAdmin(); return true; }
    if (action === "admin-save") {
      var r = await adminUpdate({ userId: el.dataset.uid, permissions: adm.draft[el.dataset.uid] });
      if (r && r.ok) { toast("تم حفظ صلاحيات المشترك ✓"); loadAdmin(); } else toast("تعذر حفظ الصلاحيات");
      return true;
    }
    if (action === "admin-delete") {
      var du = (adm.users || []).filter(function (x) { return x.id === el.dataset.uid; })[0]; if (!du) return true;
      if (typeof askConfirm !== "function") return true;
      var yes = await askConfirm("حذف العضو", "سيتم حذف حسابه وسيصله إشعار على الإيميل بأنه تم حذفه ويمكنه التسجيل من جديد في أي وقت. وستُستعاد بياناته السابقة تلقائياً عند إعادة التسجيل بنفس البريد الإلكتروني. هل أنت متأكد؟", { who: { name: du.fullName, email: du.email }, yes: "حذف العضو", danger: true });
      if (!yes) return true;
      if (el && el.disabled !== undefined) el.disabled = true;
      var dr = null;
      try { dr = await authRequest("?admin-delete-user=1", { userId: du.id }, sessionToken()); } catch (e) { dr = null; }
      if (dr && dr.ok && dr.data && dr.data.ok) {
        adm.users = (adm.users || []).filter(function (x) { return x.id !== du.id; }); delete adm.draft[du.id];
        repaintAdmin();
        toast(dr.data.emailSent ? "تم حذف العضو وإرسال إشعار له على الإيميل" : "تم حذف العضو (تعذّر إرسال إشعار الإيميل)");
      } else {
        if (el && el.disabled !== undefined) el.disabled = false;
        if (dr && dr.status === 404) { toast("هذا العضو غير موجود بالفعل"); loadAdmin(); }
        else toast("تعذر حذف العضو");
      }
      return true;
    }
    if (action === "admin-toggle") {
      var u = (adm.users || []).filter(function (x) { return x.id === el.dataset.uid; })[0]; if (!u) return true;
      var r2 = await adminUpdate({ userId: u.id, disabled: !u.disabled });
      if (r2 && r2.ok) { toast(u.disabled ? "تم تفعيل الحساب" : "تم إيقاف الحساب"); loadAdmin(); } else toast("تعذر تحديث الحساب");
      return true;
    }
    return false;
  }
  function onSubmit(form) {
    if (form.id === "signup-form") { submitSignup(); return true; }
    if (form.id === "signup-code-form") { submitCode(); return true; }
    return false;
  }
  window.MU = { user: user, setUser: setUser, logout: logout, isOwner: isOwner, can: can, feat: feat, displayName: displayName, firstName: firstName, sellerCode: sellerCode, firstAllowed: firstAllowed, signupHtml: signupHtml, adminHtml: adminHtml, onClick: onClick, onSubmit: onSubmit, onChange: onChange, sellerCodes: sellerCodes, loadLocalStockCodes: loadLocalStockCodes, refreshMe: refreshMe, applyFeatureClasses: applyFeatureClasses };
  try { applyFeatureClasses(); } catch (e) { /* head not ready */ }
})();
