/* Mobile QR helpers: share/copy the QR login link, and an in-app camera scanner to approve another device. */
(function () {
  var scan = null; // { stream, timer, raf, busy, message, detector }

  function notify(message) {
    if (!document.getElementById("toast")) {
      var el = document.createElement("div");
      el.id = "toast"; el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    toast(message);
  }

  function parseApproveId(text) {
    var s = String(text || "").trim();
    if (!s) return "";
    if (/^[a-f0-9]{32}$/i.test(s)) return s.toLowerCase();
    try {
      var u = new URL(s, location.href);
      var v = u.searchParams.get("qr-approve") || u.searchParams.get("qr_login") || "";
      if (/^[a-f0-9]{32}$/i.test(v)) return v.toLowerCase();
    } catch (e) { /* not a url */ }
    var m = /(?:qr-approve|qr_login)=([a-f0-9]{32})/i.exec(s);
    return m ? m[1].toLowerCase() : "";
  }

  async function shareLoginLink() {
    var q = typeof qrState === "function" ? qrState() : null;
    if (!q || q.status !== "ready" || !q.qrId) { notify("جهّز الباركود أولاً ثم حاول مرة أخرى."); return; }
    var url = qrApproveUrl(q.qrId);
    if (navigator.share) {
      try { await navigator.share({ title: "JuffaliTrucks", text: "رابط تأكيد تسجيل الدخول – JuffaliTrucks", url: url }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    await copyText(url);
    notify("تم نسخ رابط الموافقة – افتحه من جهازك المسجّل");
  }

  function scannerHtml() {
    if (!scan) return "";
    return '<div class="modal qr-scan-modal" id="qr-scan-modal"><div class="modal-card" role="dialog" aria-modal="true" aria-label="مسح باركود">' +
      '<h2 class="login-sub">مسح باركود لتسجيل دخول جهاز آخر</h2>' +
      '<p class="muted">وجّه الكاميرا نحو الباركود الظاهر على الجهاز الآخر – أو التقط له صورة – أو الصق الرابط.</p>' +
      '<div class="qr-scan-video-wrap"' + (scan.camera ? "" : " hidden") + '><video id="qr-scan-video" playsinline muted autoplay></video><span class="qr-scan-target" aria-hidden="true"></span></div>' +
      (scan.message ? '<p class="' + (scan.error ? "errors" : "muted") + '" id="qr-scan-msg">' + esc(scan.message) + "</p>" : "") +
      '<div class="qr-scan-actions">' +
      '<label class="btn qr-scan-file">التقاط صورة للباركود<input type="file" accept="image/*" capture="environment" id="qr-scan-file" hidden></label>' +
      "</div>" +
      '<form id="qr-scan-manual" class="qr-scan-manual"><label class="field"><span>أو الصق رابط الباركود</span><input id="qr-scan-input" type="text" dir="ltr" placeholder="https://…/?qr-approve=…" autocomplete="off"></label>' +
      '<p class="inline"><button class="btn primary" type="submit">متابعة</button> <button class="btn" type="button" data-action="qr-scan-close">إغلاق</button></p></form>' +
      "</div></div>";
  }
  function renderScanner() {
    var host = document.getElementById("qr-scan-host");
    if (!host) { host = document.createElement("div"); host.id = "qr-scan-host"; document.body.appendChild(host); }
    host.innerHTML = scannerHtml();
    if (window.I18N && I18N.apply && host.firstChild) try { I18N.apply(host); } catch (e) { /* */ }
  }
  function stopCamera() {
    if (!scan) return;
    if (scan.timer) { clearTimeout(scan.timer); scan.timer = 0; }
    if (scan.stream) { try { scan.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* */ } scan.stream = null; }
  }
  function closeScanner() { stopCamera(); scan = null; renderScanner(); }

  function accept(text) {
    var id = parseApproveId(text);
    if (!id) { if (scan) { scan.error = true; scan.message = "لم يتم العثور على باركود دخول صالح. حاول مرة أخرى أو الصق الرابط."; renderScanner(); if (scan && scan.camera) attachVideo(); } return false; }
    closeScanner();
    ui.qrApproveId = id;
    ui.qrApprove = { qrId: id, state: "ask", message: "" };
    maybeShowQrApprove();
    return true;
  }

  function decodeImageData(img) {
    if (window.jsQR) { var r = jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" }); if (r && r.data) return r.data; }
    return "";
  }
  async function detectIn(source, canvas) {
    if (scan && scan.detector) {
      try { var codes = await scan.detector.detect(source); if (codes && codes.length && codes[0].rawValue) return codes[0].rawValue; } catch (e) { /* fall back */ }
    }
    if (canvas) { var ctx = canvas.getContext("2d", { willReadFrequently: true }); return decodeImageData(ctx.getImageData(0, 0, canvas.width, canvas.height)); }
    return "";
  }
  function attachVideo() {
    var v = document.getElementById("qr-scan-video");
    if (v && scan && scan.stream && v.srcObject !== scan.stream) { v.srcObject = scan.stream; v.play().catch(function () { /* */ }); }
  }
  async function loop() {
    if (!scan || !scan.stream) return;
    var v = document.getElementById("qr-scan-video");
    if (v && v.readyState >= 2 && v.videoWidth) {
      var c = document.createElement("canvas");
      var scale = Math.min(1, 640 / v.videoWidth);
      c.width = Math.round(v.videoWidth * scale); c.height = Math.round(v.videoHeight * scale);
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      var text = await detectIn(scan.detector ? v : c, c);
      if (!scan) return;
      if (text) { if (accept(text)) return; }
    }
    if (scan && scan.stream) scan.timer = setTimeout(loop, 350);
  }
  async function openScanner() {
    closeScanner();
    scan = { camera: false, message: "", error: false, stream: null, timer: 0, detector: null };
    if ("BarcodeDetector" in window) {
      try { scan.detector = new BarcodeDetector({ formats: ["qr_code"] }); } catch (e) { scan.detector = null; }
    }
    var canCam = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && (!!scan.detector || !!window.jsQR);
    renderScanner();
    if (!canCam) { scan.message = "المسح المباشر بالكاميرا غير متاح في هذا المتصفح. استخدم التقاط صورة للباركود أو الصق الرابط."; renderScanner(); return; }
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      if (!scan) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      scan.stream = stream; scan.camera = true;
      renderScanner(); attachVideo(); loop();
    } catch (e) {
      if (!scan) return;
      scan.camera = false; scan.message = "تعذر فتح الكاميرا. استخدم التقاط صورة للباركود أو الصق الرابط.";
      renderScanner();
    }
  }
  async function onFile(input) {
    var file = input.files && input.files[0];
    if (!file || !scan) return;
    scan.message = "جار قراءة الصورة…"; scan.error = false; renderScanner();
    try {
      var bmp = await createImageBitmap(file);
      var scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
      var c = document.createElement("canvas");
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      var text = await detectIn(c, c);
      if (!scan) return;
      if (text && accept(text)) return;
      scan.error = true; scan.message = "لم يتم العثور على باركود في الصورة. جرّب صورة أوضح."; renderScanner(); if (scan.camera) attachVideo();
    } catch (e) {
      if (!scan) return;
      scan.error = true; scan.message = "تعذرت قراءة الصورة."; renderScanner();
    }
  }
  document.addEventListener("change", function (e) { if (e.target && e.target.id === "qr-scan-file") onFile(e.target); });
  document.addEventListener("submit", function (e) {
    if (e.target && e.target.id === "qr-scan-manual") {
      e.preventDefault();
      var i = document.getElementById("qr-scan-input");
      accept(i ? i.value : "");
    }
  }, true);

  function scanButtonHtml() {
    if (!sessionToken()) return "";
    return '<div class="qr-scan-entry"><button class="btn" type="button" data-action="qr-scan-open">مسح باركود لتسجيل دخول جهاز آخر</button>' +
      '<p class="muted">إذا ظهر باركود الدخول على نفس الجوال، امسحه من هنا بكاميرا هذا الجهاز بعد فتح الباركود على الجهاز الآخر، أو الصق الرابط.</p></div>';
  }

  function onClick(action) {
    if (action === "qr-share" || action === "qr-share-btn") { shareLoginLink(); return true; }
    if (action === "qr-scan-open") { openScanner(); return true; }
    if (action === "qr-scan-close") { closeScanner(); return true; }
    return false;
  }
  window.QRMobile = { onClick: onClick, scanButtonHtml: scanButtonHtml, parseApproveId: parseApproveId, shareLoginLink: shareLoginLink, closeScanner: closeScanner };
})();
