(function () {
  "use strict";
  var D = document, H = D.documentElement, $ = function (s, r) { return (r || D).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var I = window.I18N, lang = "ar";
  try { var q = new URLSearchParams(location.search).get("lang"); if (q === "en" || q === "ar") localStorage.setItem("taqat-lang", q); if (localStorage.getItem("taqat-lang") === "en") lang = "en"; } catch (e) {}

  /* ---------- language ---------- */
  function setMeta(sel, attr, val) { var el = $(sel); if (el) el.setAttribute(attr, val); }
  function applyLang(l) {
    lang = l; var t = I[l];
    H.lang = l; H.dir = l === "ar" ? "rtl" : "ltr";
    $$("[data-i18n]").forEach(function (el) { var v = t[el.getAttribute("data-i18n")]; if (v != null) el.textContent = v; });
    $$("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split("|").forEach(function (p) { var kv = p.split(":"); if (t[kv[1]] != null) el.setAttribute(kv[0], t[kv[1]]); });
    });
    $$("[data-i18n-alt]").forEach(function (el) { el.alt = t[el.getAttribute("data-i18n-alt")]; });
    $$(".g-item").forEach(function (it) { var c = I.cap[l][it.dataset.cap]; if (!c) return; $("img", it).alt = c[0]; $("[data-cap-title]", it).textContent = c[0]; });
    D.title = t.meta_title;
    setMeta('meta[name="description"]', "content", t.meta_desc);
    setMeta('meta[property="og:title"]', "content", t.meta_title);
    setMeta('meta[property="og:description"]', "content", t.meta_desc);
    setMeta('meta[property="og:locale"]', "content", l === "ar" ? "ar_SA" : "en_US");
    setMeta('meta[property="og:locale:alternate"]', "content", l === "ar" ? "en_US" : "ar_SA");
    var f = $(".map iframe"); if (f) { var ns = f.src.replace(/hl=\w+/, "hl=" + l); if (ns !== f.src) f.src = ns; }
    try { localStorage.setItem("taqat-lang", l); } catch (e) {}
    if (lbOpen()) lbShow(lbIdx);
  }
  $("#lang").addEventListener("click", function () { applyLang(lang === "ar" ? "en" : "ar"); });

  /* ---------- header & menu ---------- */
  var header = $(".site-header"), nav = $("#nav"), menuBtn = $("#menu");
  function onScroll() { header.classList.toggle("solid", window.scrollY > 40); }
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
  function toggleMenu(open) { nav.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", open ? "true" : "false"); }
  menuBtn.addEventListener("click", function () { toggleMenu(!nav.classList.contains("open")); });
  $$("a", nav).forEach(function (a) { a.addEventListener("click", function () { toggleMenu(false); }); });
  D.addEventListener("keydown", function (e) { if (e.key === "Escape") toggleMenu(false); });
  D.addEventListener("click", function (e) { if (nav.classList.contains("open") && !nav.contains(e.target) && !menuBtn.contains(e.target)) toggleMenu(false); });

  /* ---------- active section ---------- */
  var links = {}; $$("a[data-nav]", nav).forEach(function (a) { links[a.dataset.nav] = a; });
  var secs = $$("[data-nav-section]");
  if ("IntersectionObserver" in window) {
    var vis = {};
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) vis[e.target.id] = 1; else delete vis[e.target.id]; });
      var ids = Object.keys(vis); if (!ids.length) return;
      var cur = secs.filter(function (s) { return vis[s.id]; }).pop();
      if (!cur) return;
      var key = cur.dataset.navSection;
      Object.keys(links).forEach(function (k) { links[k].classList.toggle("active", k === key); });
    }, { rootMargin: "-40% 0px -55% 0px" });
    secs.forEach(function (s) { so.observe(s); });
  }

  /* ---------- reveal ---------- */
  var rev = $$(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: .08 });
    rev.forEach(function (el, i) { el.style.transitionDelay = (i % 4) * 70 + "ms"; ro.observe(el); });
  } else rev.forEach(function (el) { el.classList.add("in"); });

  /* ---------- gallery filter ---------- */
  var items = $$(".g-item"), tabs = $$(".tab"), count = $("#gcount");
  function filter(cat) {
    var n = 0;
    items.forEach(function (it) {
      var show = cat === "all" || it.dataset.cat === cat; it.hidden = !show;
      if (show) { n++; it.classList.remove("fade"); void it.offsetWidth; it.classList.add("fade"); }
    });
    tabs.forEach(function (t) { var on = t.dataset.filter === cat; t.classList.toggle("active", on); t.setAttribute("aria-pressed", on); });
    count.textContent = n;
  }
  tabs.forEach(function (t) { t.addEventListener("click", function () { filter(t.dataset.filter); }); });

  /* ---------- lightbox ---------- */
  var lb = $("#lightbox"), lbImg = $("#lb-img"), lbTitle = $("#lb-title"), lbDesc = $("#lb-desc"), lbNote = $("#lb-note"), lbIdxEl = $("#lb-idx"), lbIdx = 0, lbList = [], lastFocus = null;
  function lbOpen() { return !lb.hidden; }
  function visible() { return items.filter(function (i) { return !i.hidden; }); }
  function lbBtn(it) { return $(".g-btn", it) || $(".cert-btn", it) || it; }
  function lbMeta(it) {
    var b = lbBtn(it), im = $("img", it) || {};
    if (it.dataset.cert && I.cert) {
      var c = I.cert[lang][it.dataset.cert] || ["", "", ""];
      return { full: b.dataset.full, alt: c[0], title: c[0], desc: c[1], note: c[2] || "" };
    }
    var c = (I.cap[lang][it.dataset.cap] || ["", ""]);
    return { full: b.dataset.full, alt: c[0] || im.alt, title: c[0], desc: c[1], note: (I.note[lang][it.dataset.cat] || "") };
  }
  function lbShow(i) {
    lbIdx = (i + lbList.length) % lbList.length;
    var it = lbList[lbIdx], m = lbMeta(it);
    lbImg.src = m.full; lbImg.alt = m.alt; lbTitle.textContent = m.title; lbDesc.textContent = m.desc; lbNote.textContent = m.note; lbNote.hidden = !m.note;
    lbIdxEl.textContent = (lbIdx + 1) + " / " + lbList.length;
    var nx = new Image(), nb = lbBtn(lbList[(lbIdx + 1) % lbList.length]); if (nb) nx.src = nb.dataset.full;
  }
  function openLb(item, list) { lbList = list || visible(); lastFocus = D.activeElement; lb.hidden = false; D.body.classList.add("noscroll"); lbShow(Math.max(0, lbList.indexOf(item))); $("#lb-close").focus(); }
  function closeLb() { lb.hidden = true; D.body.classList.remove("noscroll"); lbImg.removeAttribute("src"); if (lastFocus) lastFocus.focus(); }
  $("#gallery-grid").addEventListener("click", function (e) { var b = e.target.closest(".g-btn"); if (b) openLb(b.parentNode); });
  var certGrid = $("#cert-grid");
  if (certGrid) certGrid.addEventListener("click", function (e) { var b = e.target.closest(".cert-btn"); if (b) openLb(b.closest(".cert-card"), $$(".cert-card")); });
  $("#lb-close").addEventListener("click", closeLb);
  $("#lb-prev").addEventListener("click", function () { lbShow(lbIdx - 1); });
  $("#lb-next").addEventListener("click", function () { lbShow(lbIdx + 1); });
  lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });
  D.addEventListener("keydown", function (e) {
    if (!lbOpen()) return;
    var rtl = H.dir === "rtl";
    if (e.key === "Escape") closeLb();
    else if (e.key === "ArrowRight") lbShow(lbIdx + (rtl ? -1 : 1));
    else if (e.key === "ArrowLeft") lbShow(lbIdx + (rtl ? 1 : -1));
  });
  var sx = 0, sy = 0, st = 0;
  lb.addEventListener("touchstart", function (e) { var t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  lb.addEventListener("touchend", function (e) {
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - st < 700) {
      var rtl = H.dir === "rtl"; lbShow(lbIdx + ((dx < 0) !== rtl ? 1 : -1));
    }
  }, { passive: true });

  applyLang(lang);
})();

/* ---------- background music ---------- */
(function () {
  var D = document, a = D.getElementById("bgm"), btn = D.getElementById("music-btn");
  if (!a || !btn) return;
  var TARGET = 0.25, KEY = "taqat-music", POS = "taqat-music-pos";
  var pref = null, started = false, fadeTimer = null, ducked = false;
  try { pref = localStorage.getItem(KEY); } catch (e) {}
  function save(v) { pref = v; try { localStorage.setItem(KEY, v); } catch (e) {} }
  function label() {
    var I = window.I18N, l = D.documentElement.lang === "en" ? "en" : "ar";
    var k = a.paused ? "mus_play" : "mus_pause";
    var t = I && I[l] && I[l][k]; if (!t) return;
    btn.setAttribute("aria-label", t); btn.setAttribute("title", t);
    btn.setAttribute("aria-pressed", a.paused ? "false" : "true");
    btn.classList.toggle("playing", !a.paused);
  }
  function fadeTo(v, ms, done) {
    clearInterval(fadeTimer);
    var from = a.volume, t0 = Date.now();
    fadeTimer = setInterval(function () {
      var p = Math.min(1, (Date.now() - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (v - from) * p));
      if (p >= 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 50);
  }
  function restorePos() {
    if (started) return; started = true;
    try { var p = parseFloat(localStorage.getItem(POS)); if (p > 0 && isFinite(p)) a.currentTime = p % (a.duration || 1e9); } catch (e) {}
  }
  function play(fade) {
    restorePos();
    if (fade) a.volume = 0;
    var pr = a.play();
    if (pr && pr.then) pr.then(function () { if (fade) fadeTo(TARGET, 2500); else a.volume = TARGET; label(); })
      .catch(function () { label(); });
    else { a.volume = TARGET; label(); }
  }
  function pause() { clearInterval(fadeTimer); a.pause(); savePos(); label(); }
  function savePos() { try { localStorage.setItem(POS, String(a.currentTime || 0)); } catch (e) {} }
  a.volume = TARGET;

  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (a.paused) { save("on"); play(true); } else { save("off"); pause(); }
  });

  /* start on first visitor interaction unless they paused before */
  var evs = ["pointerdown", "touchstart", "keydown", "wheel", "scroll"];
  function first(e) {
    if (e && e.target instanceof Node && btn.contains(e.target)) return; // button handles itself
    evs.forEach(function (n) { window.removeEventListener(n, first, true); });
    if (pref === "off" || !a.paused) return;
    play(true);
  }
  if (pref !== "off") evs.forEach(function (n) { window.addEventListener(n, first, { capture: true, passive: true }); });

  /* keep position across reloads */
  setInterval(function () { if (!a.paused) savePos(); }, 3000);
  window.addEventListener("pagehide", savePos);

  /* duck when other media plays */
  D.addEventListener("play", function (e) {
    var m = e.target; if (m === a || !(m instanceof HTMLMediaElement)) return;
    if (!a.paused) { ducked = true; fadeTo(0, 400, function () { a.pause(); label(); }); }
  }, true);
  D.addEventListener("pause", function (e) {
    var m = e.target; if (m === a || !(m instanceof HTMLMediaElement)) return;
    if (ducked && pref !== "off") { ducked = false; play(true); }
  }, true);
  D.addEventListener("ended", function (e) {
    var m = e.target; if (m === a || !(m instanceof HTMLMediaElement)) return;
    if (ducked && pref !== "off") { ducked = false; play(true); }
  }, true);

  /* language toggle updates labels without restarting audio */
  var langBtn = D.getElementById("lang");
  if (langBtn) langBtn.addEventListener("click", function () { setTimeout(label, 0); });
  label();
})();
