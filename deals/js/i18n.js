/* i18n.js — English / العربية / Deutsch.
   The app's source strings are Arabic. This layer translates the rendered DOM (text, placeholders, titles) using
   i18n-dict.js, so stored data keys/ids are never touched. Default language: English. Choice is saved in localStorage. */
(function () {
  "use strict";
  var KEY = "juffali.lang";
  var LANGS = {
    en: { dir: "ltr", label: "EN", name: "English", locale: "en-GB" },
    ar: { dir: "rtl", label: "عربي", name: "العربية", locale: "ar-SA" },
    de: { dir: "ltr", label: "DE", name: "Deutsch", locale: "de-DE" },
  };
  var ORDER = ["en", "ar", "de"];
  var IDX = { en: 0, de: 1 };           // position inside a dictionary entry [en, de]
  var DICT = window.I18N_DICT || {};
  var SKIP = "script,style,textarea,[data-i18n-skip],#q-preview,.qpage,#quote-print,.xl-wrap,.q-words,[class*=\"qd-\"]";
  var ATTRS = ["placeholder", "title", "aria-label", "alt"];
  var DIAC = /[\u064B-\u0652\u0670\u0640]/g;
  var HAS_AR = /[\u0600-\u06FF]/;
  var RUN = /[\u0600-\u06FF]+(?:[ \u00A0.\u060C:\u061F\-\u2013\/\u00B7\u2026!]*[\u0600-\u06FF]+)*[.:\u061F\u2026!]*/g;

  // single words that may be translated inside a longer, partly user-typed Arabic text (kept short on purpose, so customer names stay untouched)
  var SAFE_SINGLE = {};
  ["بانتظار", "العميل", "يوماً", "يوم", "يومان", "أيام", "وحدة", "وحدات", "شاحنة", "شاحنات", "دفعة", "أو", "في", "من", "إلى", "الفاتورة", "الكاملة", "فقط"].forEach(function (w) { SAFE_SINGLE[w] = 1; });

  var lang = "en";
  try { var saved = localStorage.getItem(KEY); if (saved && LANGS[saved]) lang = saved; } catch (e) { /* storage blocked */ }

  function applyHtmlAttrs() {
    var h = document.documentElement;
    h.setAttribute("lang", lang);
    h.setAttribute("dir", LANGS[lang].dir);
  }
  applyHtmlAttrs();

  /* ---------- text translation ---------- */
  function lookup(key, l) {
    var e = DICT[key.replace(DIAC, "")];
    return e ? e[IDX[l]] : undefined;
  }
  function trRun(run, l) {
    var hit = lookup(run, l);
    if (hit !== undefined) return hit;
    if (run.indexOf(" \u00B7 ") > 0) {                      // "a · b": translate each part on its own
      var parts = run.split(" \u00B7 "), mapped = parts.map(function (p) { return trRun(p, l); });
      return mapped.join(" \u00B7 ");
    }
    var words = run.split(" ");
    if (words.length < 2) return run;
    var out = [], i = 0, any = false;
    while (i < words.length) {
      var done = false;
      for (var n = Math.min(8, words.length - i); n >= (SAFE_SINGLE[words[i]] ? 1 : 2); n--) {
        var h = lookup(words.slice(i, i + n).join(" "), l);
        if (h !== undefined) { out.push(h); i += n; done = true; any = true; break; }
      }
      if (!done) { out.push(words[i]); i++; }
    }
    return any ? out.join(" ") : run;
  }
  function tr(str, l, noCap) {
    l = l || lang;
    if (l === "ar" || typeof str !== "string" || !HAS_AR.test(str)) return str;
    var lead = str.length - str.replace(/^\s+/, "").length;
    return str.replace(RUN, function (m, offset) {
      var t = trRun(m, l);
      if (t === m) return m;
      if (m === "و" && (/\S/.test(str.charAt(offset - 1)) || /\S/.test(str.charAt(offset + 1)))) return m;   // "و1800008260": prefix of a word/number, not a standalone "and"
      if (l === "en" && !noCap && offset === lead && /^[a-z]/.test(t)) t = t.charAt(0).toUpperCase() + t.slice(1);
      return t;
    });
  }

  /* ---------- DOM translation (originals are remembered so every switch starts from the Arabic source) ---------- */
  var textStore = new WeakMap();   // Text -> { src, out }
  var attrStore = new WeakMap();   // Element -> { attr: { src, out } }

  function skipped(node) {
    var el = node.nodeType === 1 ? node : node.parentElement;
    return !el || !!(el.closest && el.closest(SKIP));
  }
  function doText(node) {
    var rec = textStore.get(node), cur = node.nodeValue, src;
    if (rec && cur === rec.out) src = rec.src; else src = cur;
    if (!rec && !HAS_AR.test(src)) return;
    var out = lang === "ar" ? src : tr(src, lang, !!node.previousSibling);   // only capitalise the start of a sentence, not text that follows an inline element
    if (out !== cur) node.nodeValue = out;
    textStore.set(node, { src: src, out: out });
  }
  function doAttrs(el) {
    var store = attrStore.get(el);
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var cur = el.getAttribute(a), rec = store && store[a], src;
      if (rec && cur === rec.out) src = rec.src; else src = cur;
      if (!rec && !HAS_AR.test(src)) continue;
      var out = lang === "ar" ? src : tr(src, lang);
      if (out !== cur) el.setAttribute(a, out);
      if (!store) { store = {}; attrStore.set(el, store); }
      store[a] = { src: src, out: out };
    }
  }
  function doElement(el) {
    if (el.tagName === "OPTION" && !el.hasAttribute("value")) el.setAttribute("value", el.textContent); // keep the stored value = original text
    doAttrs(el);
  }
  function walk(root) {
    if (!root || skipped(root)) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doElement(root);
    var w = document.createTreeWalker(root, 1 | 4, {
      acceptNode: function (n) {
        if (n.nodeType === 1 && n.matches(SKIP)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    var n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doElement(n); }
  }

  var observer = null;
  function onMutations(records) {
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      if (r.type === "childList") { for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]); }
      else if (r.type === "characterData") { if (!skipped(r.target)) doText(r.target); }
      else if (r.type === "attributes") { if (!skipped(r.target)) doAttrs(r.target); }
    }
    if (observer) observer.takeRecords();   // drop the mutations we just made ourselves
  }
  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(onMutations);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function translateAll() {
    if (observer) observer.disconnect();
    walk(document.body);
    translateTitle();
    if (observer) observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  var titleSrc = null;
  function translateTitle() {
    if (titleSrc === null) titleSrc = document.title;
    document.title = lang === "ar" ? titleSrc : tr(titleSrc, lang);
  }

  /* ---------- native dialogs ---------- */
  ["alert", "confirm", "prompt"].forEach(function (name) {
    var orig = window[name];
    if (typeof orig !== "function") return;
    window[name] = function (msg) {
      var a = Array.prototype.slice.call(arguments);
      if (typeof a[0] === "string") a[0] = tr(a[0]);
      return orig.apply(window, a);
    };
  });

  /* ---------- print footer (CSS @page text) ---------- */
  function pageStyle() {
    var el = document.getElementById("i18n-page-style");
    if (!el) { el = document.createElement("style"); el.id = "i18n-page-style"; document.head.appendChild(el); }
    if (lang === "en") el.textContent = '@page { @bottom-center { content: "Page " counter(page) " of " counter(pages); } @bottom-right { content: "Confidential — internal use"; } }';
    else if (lang === "de") el.textContent = '@page { @bottom-center { content: "Seite " counter(page) " von " counter(pages); } @bottom-right { content: "Vertraulich — nur für den internen Gebrauch"; } }';
    else el.textContent = "";
  }

  /* ---------- switcher ---------- */
  function switcherHtml() {
    return '<div class="lang-switch" role="group" aria-label="Language / اللغة / Sprache" data-i18n-skip>' +
      ORDER.map(function (l) {
        var on = l === lang;
        return '<button type="button" data-set-lang="' + l + '" lang="' + l + '" title="' + LANGS[l].name + '" aria-pressed="' + on + '" class="' + (on ? "active" : "") + '">' + LANGS[l].label + "</button>";
      }).join("") + "</div>";
  }
  function refreshSwitchers() {
    var btns = document.querySelectorAll(".lang-switch [data-set-lang]");
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute("data-set-lang") === lang;
      btns[i].classList.toggle("active", on);
      btns[i].setAttribute("aria-pressed", String(on));
    }
  }

  function rerenderApp() {
    try {
      if (typeof ui === "undefined") return;
      var busy = ["modal", "drawer"].some(function (id) { var el = document.getElementById(id); return el && !el.hidden; });
      if (busy) return;                                 // do not wipe a form the user is filling in
      if (ui.gate === "app" && typeof render === "function") render({ force: true });
      else if (ui.gate === "login" && typeof renderLogin === "function" && !document.querySelector("#app input:not([type=hidden]):not(:placeholder-shown)")) renderLogin();
    } catch (e) { /* purely cosmetic refresh */ }
  }

  function setLang(next) {
    if (!LANGS[next] || next === lang) { refreshSwitchers(); return; }
    lang = next;
    try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
    applyHtmlAttrs();
    pageStyle();
    rerenderApp();
    translateAll();
    refreshSwitchers();
    try { window.dispatchEvent(new CustomEvent("i18n:change", { detail: { lang: lang } })); } catch (e) { /* old browsers */ }
  }

  document.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-set-lang]") : null;
    if (!b) return;
    ev.preventDefault();
    setLang(b.getAttribute("data-set-lang"));
  }, true);

  /* ---------- locale helpers for dates ---------- */
  var fmtCache = {};
  function loc(ext) { return LANGS[lang].locale + (ext || ""); }
  function dtf(ext, opts) {            // lazily built so a language switch takes effect immediately
    return { format: function (d) {
      var k = lang + "|" + ext + "|" + JSON.stringify(opts);
      if (!fmtCache[k]) fmtCache[k] = new Intl.DateTimeFormat(loc(ext), opts);
      return fmtCache[k].format(d);
    } };
  }

  /* ---------- Excel workbooks: translate cell text and sheet names right before saving ---------- */
  function translateWorkbook(wb) {
    if (lang === "ar" || !wb || typeof wb.eachSheet !== "function") return;
    var used = {};
    wb.eachSheet(function (ws) {
      ws.eachRow({ includeEmpty: false }, function (row) {
        row.eachCell({ includeEmpty: false }, function (cell) {
          if (typeof cell.value === "string") cell.value = tr(cell.value);
        });
      });
      var nm = tr(ws.name).replace(/[\\\/\?\*\[\]:]/g, " ").slice(0, 31);
      if (nm && nm !== ws.name && !used[nm]) { try { ws.name = nm; } catch (e) { /* keep original */ } }
      used[ws.name] = 1;
      if (ws.views && ws.views.length) ws.views.forEach(function (v) { v.rightToLeft = false; });
    });
  }

  window.I18N = {
    get lang() { return lang; },
    get dir() { return LANGS[lang].dir; },
    langs: ORDER,
    tr: function (s) { return tr(s); },
    setLang: setLang,
    switcher: switcherHtml,
    loc: loc,
    dtf: dtf,
    translateWorkbook: translateWorkbook,
    refresh: translateAll,
  };

  function init() {
    pageStyle();
    startObserver();
    translateAll();
    refreshSwitchers();
  }
  if (document.body) init(); else document.addEventListener("DOMContentLoaded", init);
})();
