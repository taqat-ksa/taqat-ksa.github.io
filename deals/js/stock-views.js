/* تبويبا «الزبائن» و«شاحناتي المحجوزة» داخل «الستوك» + بطاقة «شاحناتي المحجوزة» في الصفحة الرئيسية.
   يعمل على لقطة الستوك المحفوظة (والنسخة الخام للشيت إن وُجدت). واجهة فقط، بدون أي تغيير في السيرفر. */
(function () {
  "use strict";
  const e = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clean = (t) => String(t == null ? "" : t).replace(/\s+/g, " ").trim();
  const appState = () => (typeof state !== "undefined" ? state : null);
  const stockS = () => (window.StockUI && window.StockUI.state) || null;
  function myLabel() { return typeof myCodeLabel === "function" ? myCodeLabel() : "WR - MJ"; }
  function isMine(sp) {
    const S = stockS();
    const server = (S && S.data && S.data.myCode) || "";
    if (typeof isMySalesCode === "function") return isMySalesCode(sp, appState(), server);
    return /^WR-?M[AJ]$/i.test(String(sp || "").replace(/\s+/g, ""));
  }
  function reservationDays() {
    const st = appState();
    const n = Number(st && st.settings && st.settings.reservationDays);
    return n >= 1 && n <= 90 ? n : 5;
  }

  // ---------- التواريخ (بتوقيت الرياض) ----------
  function riyadhToday() { return new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10); }
  function riyadhDayOf(iso) { const t = Date.parse(iso || ""); return isNaN(t) ? "" : new Date(t + 3 * 3600000).toISOString().slice(0, 10); }
  function dayNum(d) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ""); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 : null; }
  function addDays(d, n) { const x = dayNum(d); return x === null ? "" : new Date((x + n) * 86400000).toISOString().slice(0, 10); }
  function diffDays(a, b) { const x = dayNum(a), y = dayNum(b); return x === null || y === null ? null : Math.round(x - y); }
  function dmy(d) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; }
  function parseSheetDate(text) {
    const t = clean(text);
    let m = /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/.exec(t);
    if (m) return `${m[3]}-${String(+m[2]).padStart(2, "0")}-${String(+m[1]).padStart(2, "0")}`;
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    return "";
  }

  // ---------- دمج اللقطة مع النسخة الخام ----------
  const REGION_RE = /\b(WR|ER|CR|SR|NR)(?:\s*-\s*|\s+)([A-Z]{2,3})\b/;
  function codeIn(text) { const m = REGION_RE.exec(clean(text)); return m ? m[1].toUpperCase() + " - " + m[2].toUpperCase() : ""; }
  function stripTail(text) {
    let v = clean(text);
    const m = REGION_RE.exec(v);
    if (m) v = v.slice(0, m.index);
    v = v.replace(/\(\s*(down\s*pay?m?e?nt|po|c\.\s*po|certified check|rajhi po)[^)]*\)\s*$/i, "");
    return v.replace(/[-–\s]+$/, "").trim();
  }
  function rawIndex() {
    // vin -> { customer, salesperson, booking, bookingDate, reservation, ext, tab }
    const S = stockS();
    const sheets = (S && S.raw && S.raw.raw && S.raw.raw.sheets) || [];
    const map = new Map();
    sheets.forEach((sheet) => {
      const h = sheet.headerRow || 0;
      if (!h) return;
      const hdr = (sheet.rows[h - 1] || []).map((x) => clean(x).toLowerCase());
      const col = (...names) => { for (const n of names) { const i = hdr.indexOf(n); if (i >= 0) return i; } return -1; };
      const c = {
        vin: col("vin"), booking: col("temporary booking"), region: col("region booking"), seller: col("seller"),
        bookingDate: col("booking date"), reservation: col("reservation status"), customer: col("customer"), ext: col("extended booking"),
      };
      if (c.vin < 0) return;
      const named = new Set(hdr.map((x, i) => (x ? i : -1)));
      for (let r = h; r < sheet.rows.length; r++) {
        const row = sheet.rows[r] || [];
        const vin = clean(row[c.vin]).toUpperCase();
        if (!/^[A-Z0-9]{11,20}$/.test(vin) || !/\d/.test(vin)) continue;
        const get = (i) => (i >= 0 ? clean(row[i]) : "");
        let customer = get(c.customer);
        let spFromCust = "";
        if (!customer) {
          for (let i = 0; i < row.length; i++) {
            if (named.has(i)) continue;
            const v = clean(row[i]);
            if (v && !/^-?\d+(\.\d+)?$/.test(v)) { customer = v; break; }
          }
        }
        if (customer) spFromCust = codeIn(customer);
        map.set(vin, {
          tab: clean(sheet.name), customer: stripTail(customer), spFromCust: spFromCust,
          booking: get(c.booking), bookingDate: get(c.bookingDate), reservation: get(c.reservation), ext: get(c.ext),
          seller: [get(c.seller), get(c.region)].filter(Boolean).join(" "),
        });
      }
    });
    return map;
  }
  function mergedRows() {
    const S = stockS();
    const rows = (S && S.data && Array.isArray(S.data.rows)) ? S.data.rows : [];
    const raw = rawIndex();
    const seen = new Set();
    const out = rows.map((r) => {
      const vin = String(r.vin || "").toUpperCase();
      seen.add(vin);
      const x = raw.get(vin) || {};
      return Object.assign({}, r, {
        vin: vin,
        customer: clean(r.customer) || x.customer || "",
        salesperson: clean(r.salesperson) || x.spFromCust || codeIn(x.booking) || codeIn(x.seller) || "",
        rawBookingDate: x.bookingDate || r.payment || "",
        rawReservation: x.reservation || "",
        rawExtended: x.ext || "",
      });
    });
    raw.forEach((x, vin) => {
      if (seen.has(vin)) return;
      out.push({ vin: vin, tab: x.tab, customer: x.customer, salesperson: x.spFromCust || codeIn(x.booking) || codeIn(x.seller) || "", booking: x.booking, status: "", rawBookingDate: x.bookingDate, rawReservation: x.reservation, rawExtended: x.ext, model: "", type: "", year: "", fromRawOnly: true });
    });
    return out;
  }

  // ---------- تصنيف الحالة ----------
  // Reservation status = 1 أو «Booking Confirm» → تمت · Reservation status = -1 أو «Booking» بدون Confirm → محجوزة/قيد التنفيذ · مسروقة → موقوف
  function dealState(r) {
    const booking = clean(r.booking);
    if (r.status === "Hold" || /stolen|مسروق/i.test(booking)) return "hold";
    const res = clean(r.rawReservation);
    if (res === "1") return "done";
    if (res === "-1") return "reserved";
    if (r.status === "Done") return "done";
    if (r.status === "Pending") return "reserved";
    if (/confirm/i.test(booking)) return "done";
    if (booking && !/^booking\s*$/i.test(booking) && r.customer) return "reserved";
    return "available";
  }
  const STATE_AR = { done: "تمت", reserved: "محجوزة/قيد التنفيذ", hold: "موقوف", available: "متاح" };
  function rawStatusText(r) {
    const parts = [];
    const b = clean(r.booking);
    if (b) parts.push(b);
    if (clean(r.rawReservation)) parts.push("Reservation status: " + clean(r.rawReservation));
    return parts.join(" · ");
  }
  function modelLabel(r) {
    const m = clean(r.model), t = clean(r.type);
    let s = m || t;
    if (t && s.indexOf(t) < 0) s += " " + t;
    return clean(s) || "—";
  }

  // ---------- «الزبائن» ----------
  const C = { q: "", sp: "", st: "", mine: false, sort: "count", dir: "desc", open: {} };
  function customerKey(name) { return clean(name).toLowerCase().replace(/[.,]/g, "").replace(/\b(m\/s|ms|co|company|est|est\.|ltd|limited)\b/g, "").replace(/\s+/g, " ").trim() || clean(name).toLowerCase(); }
  function customerGroups() {
    const groups = new Map();
    mergedRows().forEach((r) => {
      const name = clean(r.customer);
      if (!name) return;
      const ds = dealState(r);
      if (ds === "hold" && !r.salesperson) return; // مسروقة بدون زبون/بائع
      const key = customerKey(name);
      if (!groups.has(key)) groups.set(key, { key: key, name: name, rows: [], sps: new Map(), done: 0, reserved: 0, other: 0, models: new Map(), raws: new Set() });
      const g = groups.get(key);
      g.rows.push(r);
      if (r.salesperson) g.sps.set(r.salesperson, (g.sps.get(r.salesperson) || 0) + 1);
      if (ds === "done") g.done++; else if (ds === "reserved") g.reserved++; else g.other++;
      const ml = modelLabel(r) + (r.year ? " " + r.year : "");
      g.models.set(ml, (g.models.get(ml) || 0) + 1);
      const rt = rawStatusText(r);
      if (rt) g.raws.add(rt);
    });
    return [...groups.values()].map((g) => {
      g.mine = [...g.sps.keys()].some(isMine);
      g.count = g.rows.length;
      g.status = g.done && g.reserved ? "mixed" : g.done ? "done" : g.reserved ? "reserved" : "other";
      return g;
    });
  }
  function statusPills(g) {
    const p = [];
    if (g.done) p.push(`<span class="sv-st sv-done">تمت${g.done !== g.count ? " " + g.done : ""}</span>`);
    if (g.reserved) p.push(`<span class="sv-st sv-res">محجوزة/قيد التنفيذ${g.reserved !== g.count ? " " + g.reserved : ""}</span>`);
    if (g.other) p.push(`<span class="sv-st">${g.other} أخرى</span>`);
    return p.join(" ");
  }
  function spPills(g) {
    return [...g.sps.entries()].sort((a, b) => b[1] - a[1]).map(([sp, n]) => `<span class="sv-sp${isMine(sp) ? " mine" : ""}" dir="ltr">${e(sp)}</span>${n !== g.count && g.sps.size > 1 ? `<small class="muted">×${n}</small>` : ""}`).join(" ") || `<span class="muted">—</span>`;
  }
  function modelPills(g) {
    return [...g.models.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => `<span class="sv-model">${e(m)} <b>×${n}</b></span>`).join(" ");
  }
  function filteredCustomers() {
    const q = C.q.trim().toLowerCase();
    let list = customerGroups().filter((g) => {
      if (q && !(g.name.toLowerCase().includes(q) || [...g.sps.keys()].join(" ").toLowerCase().includes(q) || g.rows.some((r) => r.vin.toLowerCase().includes(q)))) return false;
      if (C.sp && ![...g.sps.keys()].includes(C.sp)) return false;
      if (C.mine && !g.mine) return false;
      if (C.st === "done" && !g.done) return false;
      if (C.st === "reserved" && !g.reserved) return false;
      return true;
    });
    const dir = C.dir === "asc" ? 1 : -1;
    const val = (g) => C.sort === "name" ? g.name.toLowerCase() : C.sort === "sp" ? [...g.sps.keys()].join(",") : C.sort === "status" ? (g.done ? 2 : 0) + (g.reserved ? 1 : 0) : C.sort === "models" ? g.models.size : g.count;
    list.sort((a, b) => { const x = val(a), y = val(b); if (x < y) return -1 * dir; if (x > y) return 1 * dir; return b.count - a.count || a.name.localeCompare(b.name); });
    return list;
  }
  function sortTh(id, label) {
    const on = C.sort === id;
    return `<th class="sv-sort${on ? " on" : ""}" data-sv="cust-sort" data-sort="${id}">${e(label)}${on ? (C.dir === "asc" ? " ▲" : " ▼") : ""}</th>`;
  }
  function vinRowsHtml(rows) {
    return `<div class="table-wrap"><table class="rt sv-vins"><thead><tr><th>#</th><th>VIN</th><th>الموديل/النوع</th><th>السنة</th><th>التبويب</th><th>البائع</th><th>الحالة</th><th>الحالة كما في الشيت</th><th>Booking Date</th></tr></thead><tbody>${rows.map((r, i) => {
      const ds = dealState(r);
      return `<tr class="${isMine(r.salesperson) ? "sx-mine" : ""}"><td>${i + 1}</td><td dir="ltr" class="sx-vin">${e(r.vin)}</td><td>${e(modelLabel(r))}</td><td>${e(r.year)}</td><td>${e(r.tab)}</td><td dir="ltr">${e(r.salesperson || "—")}</td><td><span class="sv-st sv-${ds === "done" ? "done" : ds === "reserved" ? "res" : ""}">${e(STATE_AR[ds] || ds)}</span></td><td dir="ltr">${e(rawStatusText(r) || "—")}</td><td dir="ltr">${e(r.rawBookingDate || "—")}</td></tr>`;
    }).join("")}</tbody></table></div>`;
  }
  function customersHtml() {
    const S = stockS();
    if (!S || !S.data || S.data.empty || !mergedRows().length) return `<div class="sx-card sx-empty"><p>لا توجد بيانات ستوك محفوظة بعد.</p></div>`;
    const all = customerGroups();
    const list = filteredCustomers();
    const sps = [...new Set(all.flatMap((g) => [...g.sps.keys()]))].sort();
    const trucks = list.reduce((n, g) => n + g.count, 0);
    const mineCount = all.filter((g) => g.mine).length;
    const body = list.map((g, i) => {
      const open = !!C.open[g.key];
      return `<tr class="sv-cust${g.mine ? " sx-mine" : ""}${open ? " open" : ""}" data-sv="cust-toggle" data-key="${e(g.key)}">
        <td>${i + 1}</td>
        <td class="sv-name"><span class="sv-caret">${open ? "▾" : "◂"}</span> <b>${e(g.name)}</b>${g.mine ? ` <span class="sx-tag">${e(myLabel())}</span>` : ""}</td>
        <td>${spPills(g)}</td>
        <td>${statusPills(g)}</td>
        <td class="num"><b>${g.count}</b></td>
        <td>${modelPills(g)}</td>
      </tr>${open ? `<tr class="sv-detail"><td colspan="6">${vinRowsHtml(g.rows)}${g.raws.size ? `<p class="muted sv-raw">الحالة كما في الشيت: ${[...g.raws].map(e).join(" | ")}</p>` : ""}</td></tr>` : ""}`;
    }).join("");
    return `<div class="sx-filters sv-filters">
        <input id="sv-cq" type="search" placeholder="بحث: اسم الزبون أو البائع أو VIN" value="${e(C.q)}" autocomplete="off">
        <select id="sv-csp"><option value="">كل البائعين</option>${sps.map((s) => `<option value="${e(s)}"${s === C.sp ? " selected" : ""}>${e(s)}</option>`).join("")}</select>
        <select id="sv-cst"><option value="">كل الحالات</option><option value="done"${C.st === "done" ? " selected" : ""}>تمت</option><option value="reserved"${C.st === "reserved" ? " selected" : ""}>محجوزة/قيد التنفيذ</option></select>
        <label class="checkline"><input id="sv-cmine" type="checkbox"${C.mine ? " checked" : ""}> زبائني ${e(myLabel())}</label>
        <button class="btn" type="button" data-sv="cust-clear">مسح</button>
        <span class="sv-spacer"></span>
        <button class="btn" type="button" data-sv="cust-xlsx">تصدير Excel</button>
        <button class="btn" type="button" data-sv="cust-pdf">تصدير PDF</button>
      </div>
      <div class="sx-kpis">
        <article class="kpi"><span>الزبائن</span><strong>${list.length}</strong>${list.length !== all.length ? `<em>من ${all.length}</em>` : ""}</article>
        <article class="kpi"><span>الشاحنات المرتبطة بزبائن</span><strong>${trucks}</strong></article>
        <article class="kpi mine"><span>زبائني ${e(myLabel())}</span><strong>${mineCount}</strong></article>
      </div>
      <div id="sv-cust-results"><div class="table-wrap"><table class="rt sx-table sv-custs"><thead><tr><th>#</th>${sortTh("name", "الزبون")}${sortTh("sp", "البائع")}${sortTh("status", "حالة الصفقة")}${sortTh("count", "عدد الشاحنات")}${sortTh("models", "الأنواع/الموديلات")}</tr></thead>
        <tbody>${body || `<tr><td colspan="6">لا نتائج.</td></tr>`}</tbody></table></div></div>
      <p class="muted">اضغط على الزبون لعرض أرقام الهياكل. «تمت» = Reservation status 1 أو Booking Confirm · «محجوزة/قيد التنفيذ» = Reservation status ‎-1 أو Booking بدون Confirm.</p>`;
  }

  // ---------- «شاحناتي المحجوزة» ----------
  const R = { showDone: true, sort: "days" };
  function changesList() {
    const S = stockS();
    return (S && S.data && Array.isArray(S.data.changes)) ? S.data.changes : [];
  }
  function snapshotDay() {
    const S = stockS();
    const d = S && S.data;
    return riyadhDayOf(d && (d.sourceModified || d.updatedAt)) || riyadhToday();
  }
  function reservedSince(vin) {
    // أول يوم ظهر فيه الهيكل محجوزاً لي في سجل التغييرات (دخل محجوزاً، أو تغيّرت حالته/بائعه لي)
    const list = changesList().filter((c) => String(c.vin || "").toUpperCase() === vin).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    let since = "";
    for (const c of list) {
      const mineNow = isMine(c.salesperson);
      if (c.type === "baseline") continue;
      if (c.type === "added" && mineNow && c.to !== "Available") since = c.day || riyadhDayOf(c.at);
      else if (c.type === "status" && mineNow && c.from === "Available" && c.to !== "Available") since = c.day || riyadhDayOf(c.at);
      else if (c.type === "salesperson" && mineNow && !isMine(c.from)) since = c.day || riyadhDayOf(c.at);
      else if ((c.type === "removed") || (c.type === "status" && c.to === "Available") || (c.type === "salesperson" && !mineNow && isMine(c.prevSalesperson))) since = "";
    }
    return since;
  }
  function myReservedRows() {
    return mergedRows().filter((r) => isMine(r.salesperson) && ["reserved", "done"].includes(dealState(r)));
  }
  function reservationInfo(r) {
    const today = riyadhToday();
    const sheetDate = parseSheetDate(r.rawBookingDate) || parseSheetDate(r.rawExtended);
    const since = reservedSince(r.vin);
    let expiry = "", estimated = false, note = "";
    if (sheetDate) { expiry = sheetDate; note = "من عمود Booking Date"; }
    else if (since) { expiry = addDays(since, reservationDays()); estimated = true; note = `تقديري: تاريخ الحجز + ${reservationDays()} أيام`; }
    const days = expiry ? diffDays(expiry, today) : null;
    return { reservedOn: since, expiry: expiry, estimated: estimated, note: note, days: days, sheetText: clean(r.rawBookingDate) };
  }
  function daysBadge(info) {
    if (info.days === null) return `<span class="sv-days sv-unknown">—</span>`;
    const d = info.days;
    const cls = d <= 2 ? "sv-red" : d <= 5 ? "sv-amber" : "sv-green";
    const txt = d < 0 ? `منتهي منذ ${-d} يوم` : d === 0 ? "ينتهي اليوم" : d === 1 ? "يوم واحد" : d === 2 ? "يومان" : `${d} أيام`;
    return `<span class="sv-days ${cls}">${txt}</span>`;
  }
  function myChanges(limit) {
    const mine = (c) => isMine(c.salesperson) || isMine(c.prevSalesperson);
    const label = (c) => {
      if (c.type === "added") return c.to === "Available" ? "" : "حجز جديد";
      if (c.type === "removed") return "خرج من الستوك / أُلغي الحجز";
      if (c.type === "salesperson") return isMine(c.to) ? "انتقل إليك" : "انتقل إلى بائع آخر (" + (c.to || "—") + ")";
      if (c.type === "status") return "تغيّرت الحالة: " + (STATUS_NAMES[c.from] || c.from || "—") + " ← " + (STATUS_NAMES[c.to] || c.to || "—");
      if (c.type === "customer") return "تغيّر الزبون: " + (c.from || "—") + " ← " + (c.to || "—");
      return "";
    };
    return changesList().filter((c) => mine(c) && label(c)).slice().reverse().slice(0, limit || 30).map((c) => Object.assign({}, c, { label: label(c) }));
  }
  const STATUS_NAMES = { Available: "متاح", Pending: "حجز مبدئي", Done: "حجز مؤكد", Hold: "موقوف" };
  function whenText(iso) {
    const t = Date.parse(iso || "");
    if (isNaN(t)) return "—";
    return new Date(t).toLocaleString("ar-SA-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  function reservedTableHtml(list, compact) {
    const today = riyadhToday();
    const body = list.map((x, i) => {
      const r = x.row, info = x.info, ds = dealState(r);
      return `<tr class="${info.days !== null && info.days <= 2 && ds === "reserved" ? "sv-row-red" : ""}">
        <td>${i + 1}</td><td dir="ltr" class="sx-vin">${e(r.vin)}</td><td>${e(modelLabel(r))}${r.year ? " · " + e(r.year) : ""}</td><td>${e(r.customer || "—")}</td>
        <td><span class="sv-st sv-${ds === "done" ? "done" : "res"}">${e(STATE_AR[ds])}</span></td>
        <td class="num">${info.reservedOn ? e(dmy(info.reservedOn)) : `<span class="muted">غير معروف</span>`}</td>
        <td class="num">${info.expiry ? e(dmy(info.expiry)) + (info.estimated ? ` <small class="sv-est">تقديري</small>` : "") : `<span class="muted">—</span>`}${!info.expiry && info.sheetText ? `<small class="muted" dir="ltr"> (${e(info.sheetText)})</small>` : ""}</td>
        <td>${ds === "done" ? `<span class="muted">—</span>` : daysBadge(info)}</td>
        ${compact ? "" : `<td dir="ltr" class="sv-raw">${e(rawStatusText(r) || "—")}</td>`}
      </tr>`;
    }).join("");
    return `<div class="table-wrap"><table class="rt sx-table sv-res-table"><thead><tr><th>#</th><th>VIN</th><th>الموديل/النوع</th><th>الزبون</th><th>الحالة</th><th>تاريخ الحجز</th><th>انتهاء الحجز</th><th>الأيام المتبقية</th>${compact ? "" : "<th>الحالة كما في الشيت</th>"}</tr></thead>
      <tbody>${body || `<tr><td colspan="${compact ? 8 : 9}">لا توجد شاحنات محجوزة لك (${e(myLabel())}) في اللقطة الحالية.</td></tr>`}</tbody></table></div>`;
  }
  function reservedList() {
    let list = myReservedRows().map((row) => ({ row: row, info: reservationInfo(row) }));
    if (!R.showDone) list = list.filter((x) => dealState(x.row) === "reserved");
    list.sort((a, b) => {
      const da = a.info.days === null ? 1e9 : a.info.days, db = b.info.days === null ? 1e9 : b.info.days;
      return da - db || String(a.row.customer).localeCompare(String(b.row.customer));
    });
    return list;
  }
  function reservedHtml() {
    const S = stockS();
    if (!S || !S.data || S.data.empty) return `<div class="sx-card sx-empty"><p>لا توجد بيانات ستوك محفوظة بعد.</p></div>`;
    const list = reservedList();
    const all = myReservedRows();
    const pend = all.filter((r) => dealState(r) === "reserved");
    const soon = list.filter((x) => dealState(x.row) === "reserved" && x.info.days !== null && x.info.days <= 2).length;
    const ch = myChanges(30);
    return `<div class="sx-filters sv-filters">
        <label class="checkline"><input id="sv-rdone" type="checkbox"${R.showDone ? " checked" : ""}> إظهار الحجوزات المؤكدة (تمت)</label>
        <span class="muted">لقطة الشيت: ${e(dmy(snapshotDay()))} · مدة الحجز الافتراضية للتقدير: <b>${reservationDays()}</b> أيام (<button type="button" class="linklike" data-sv="go-settings">تعديل في الإعدادات</button>)</span>
      </div>
      <div class="sx-kpis">
        <article class="kpi mine"><span>شاحناتي المحجوزة ${e(myLabel())}</span><strong>${all.length}</strong></article>
        <article class="kpi warn"><span>حجز مبدئي (محجوزة)</span><strong>${pend.length}</strong></article>
        <article class="kpi"><span>حجز مؤكد (تمت)</span><strong>${all.length - pend.length}</strong></article>
        <article class="kpi ${soon ? "bad" : ""}"><span>تنتهي خلال يومين أو أقل</span><strong>${soon}</strong></article>
      </div>
      ${reservedTableHtml(list, false)}
      <section class="sx-card sv-changes"><h3>آخر التغييرات على حجوزاتي</h3>
        <ul class="sx-changes">${ch.map((c) => `<li class="sx-ch sx-mine"><div class="sx-ch-top"><b>${e(c.label)}</b><time>${e(whenText(c.at))}</time></div><div class="muted"><bdi dir="ltr">${e(c.vin)}</bdi> · ${e(c.model)} ${e(c.year)}${c.customer || c.prevCustomer ? " · " + e(c.customer || c.prevCustomer) : ""}</div></li>`).join("") || `<li class="muted">لا تغييرات مسجلة على حجوزاتك بعد.</li>`}</ul>
      </section>`;
  }
  function homeCardHtml() {
    const S = stockS();
    if (!S) return "";
    if (!S.data) return `<section class="sx-card sv-home"><div class="sv-home-head"><h3>شاحناتي المحجوزة ${e(myLabel())}</h3></div><p class="muted">جارٍ تحميل بيانات الستوك…</p></section>`;
    if (S.data.empty) return "";
    const list = myReservedRows().map((row) => ({ row: row, info: reservationInfo(row) })).sort((a, b) => (a.info.days === null ? 1e9 : a.info.days) - (b.info.days === null ? 1e9 : b.info.days));
    const soon = list.filter((x) => dealState(x.row) === "reserved" && x.info.days !== null && x.info.days <= 2).length;
    const top = list.slice(0, 5);
    return `<section class="sx-card sv-home"><div class="sv-home-head"><h3>شاحناتي المحجوزة ${e(myLabel())}</h3><button class="btn" type="button" data-sv="go-reserved">عرض الكل</button></div>
      <p class="muted">${list.length} شاحنة${soon ? ` · <b class="sv-red-text">${soon} تنتهي خلال يومين أو أقل</b>` : ""}</p>
      ${top.length ? `<div class="table-wrap"><table class="rt sv-home-table"><thead><tr><th>VIN</th><th>الموديل</th><th>الزبون</th><th>انتهاء الحجز</th><th>المتبقي</th></tr></thead><tbody>${top.map((x) => `<tr><td dir="ltr" class="sx-vin">${e(x.row.vin)}</td><td>${e(modelLabel(x.row))}</td><td>${e(x.row.customer || "—")}</td><td class="num">${x.info.expiry ? e(dmy(x.info.expiry)) + (x.info.estimated ? ` <small class="sv-est">تقديري</small>` : "") : "—"}</td><td>${dealState(x.row) === "done" ? `<span class="sv-st sv-done">تمت</span>` : daysBadge(x.info)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">لا توجد شاحنات محجوزة لك حالياً.</p>`}
    </section>`;
  }

  // ---------- تصدير الزبائن ----------
  function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function exportCustomersXlsx() {
    if (typeof ExcelJS === "undefined") { alert("تعذر تحميل مكتبة Excel"); return; }
    const list = filteredCustomers();
    const wb = new ExcelJS.Workbook();
    wb.creator = "JuffaliTrucks — " + myLabel();
    const ws = wb.addWorksheet("الزبائن", { views: [{ rightToLeft: true, state: "frozen", ySplit: 3 }] });
    ws.columns = [{ width: 6 }, { width: 44 }, { width: 20 }, { width: 26 }, { width: 12 }, { width: 50 }];
    ws.addRow(["زبائن الستوك"]).font = { bold: true, size: 16 };
    ws.addRow([`تاريخ اللقطة: ${dmy(snapshotDay())} · ${myLabel()}`]);
    ws.addRow(["#", "الزبون", "البائع", "حالة الصفقة", "عدد الشاحنات", "الأنواع/الموديلات"]);
    ws.getRow(3).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(3).eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } }; });
    list.forEach((g, i) => {
      const st = [g.done ? `تمت${g.done !== g.count ? " (" + g.done + ")" : ""}` : "", g.reserved ? `محجوزة/قيد التنفيذ${g.reserved !== g.count ? " (" + g.reserved + ")" : ""}` : ""].filter(Boolean).join(" + ");
      const row = ws.addRow([i + 1, g.name, [...g.sps.keys()].join(" / "), st, g.count, [...g.models.entries()].map(([m, n]) => `${m} ×${n}`).join(" · ")]);
      if (g.mine) row.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDE7D3" } }; });
    });
    const wv = wb.addWorksheet("الهياكل", { views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }] });
    wv.columns = [{ width: 40 }, { width: 22 }, { width: 30 }, { width: 8 }, { width: 18 }, { width: 12 }, { width: 20 }, { width: 40 }, { width: 16 }];
    wv.addRow(["الزبون", "VIN", "الموديل/النوع", "السنة", "التبويب", "البائع", "الحالة", "الحالة كما في الشيت", "Booking Date"]).font = { bold: true };
    list.forEach((g) => g.rows.forEach((r) => wv.addRow([g.name, r.vin, modelLabel(r), r.year || "", r.tab || "", r.salesperson || "", STATE_AR[dealState(r)] || "", rawStatusText(r), r.rawBookingDate || ""])));
    const buf = await wb.xlsx.writeBuffer();
    download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `Stock-Customers-${myLabel().replace(/\s*-\s*/g, "-")}-${riyadhToday()}.xlsx`);
  }
  function exportCustomersPdf() {
    const list = filteredCustomers();
    let host = document.getElementById("sv-print");
    if (!host) { host = document.createElement("div"); host.id = "sv-print"; document.body.appendChild(host); }
    host.innerHTML = `<div class="sv-report" dir="rtl"><header><h1>زبائن الستوك</h1><p>تاريخ اللقطة: ${e(dmy(snapshotDay()))} · ${e(myLabel())} · عدد الزبائن: ${list.length}</p></header>
      <table><thead><tr><th>#</th><th>الزبون</th><th>البائع</th><th>حالة الصفقة</th><th>عدد الشاحنات</th><th>الأنواع/الموديلات</th><th>أرقام الهياكل</th></tr></thead><tbody>
      ${list.map((g, i) => `<tr class="${g.mine ? "mine" : ""}"><td>${i + 1}</td><td><b>${e(g.name)}</b></td><td dir="ltr">${e([...g.sps.keys()].join(" / "))}</td><td>${[g.done ? "تمت" + (g.done !== g.count ? " (" + g.done + ")" : "") : "", g.reserved ? "محجوزة/قيد التنفيذ" + (g.reserved !== g.count ? " (" + g.reserved + ")" : "") : ""].filter(Boolean).join(" + ")}</td><td>${g.count}</td><td>${[...g.models.entries()].map(([m, n]) => e(m) + " ×" + n).join("<br>")}</td><td dir="ltr" class="vins">${g.rows.map((r) => e(r.vin)).join("<br>")}</td></tr>`).join("")}
      </tbody></table></div>`;
    const old = document.title;
    document.title = `Stock-Customers-${myLabel().replace(/\s*-\s*/g, "-")}-${riyadhToday()}`;
    document.body.classList.add("print-sv");
    const done = () => { document.title = old; document.body.classList.remove("print-sv"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
    setTimeout(done, 2000);
  }

  // ---------- الأحداث ----------
  document.addEventListener("click", (event) => {
    const el = event.target.closest("[data-sv]");
    if (!el) return;
    const act = el.dataset.sv;
    if (act === "cust-sort") {
      const s = el.dataset.sort;
      if (C.sort === s) C.dir = C.dir === "asc" ? "desc" : "asc";
      else { C.sort = s; C.dir = s === "name" || s === "sp" ? "asc" : "desc"; }
      repaint();
      return;
    }
    if (act === "cust-toggle") {
      if (event.target.closest("a,button,input")) return;
      const k = el.dataset.key;
      C.open[k] = !C.open[k];
      repaint();
      return;
    }
    if (act === "cust-clear") { C.q = ""; C.sp = ""; C.st = ""; C.mine = false; repaint(); return; }
    if (act === "cust-xlsx") { exportCustomersXlsx(); return; }
    if (act === "cust-pdf") { exportCustomersPdf(); return; }
    if (act === "go-reserved") { const S = stockS(); if (S) { S.tab = "reserved"; try { localStorage.setItem("juffali.stock.tab", "reserved"); } catch (err) { /* */ } } if (typeof ui !== "undefined") { ui.screen = "stock"; } if (typeof render === "function") render({ force: true }); return; }
    if (act === "go-settings") { if (typeof ui !== "undefined") { ui.screen = "settings"; ui.settingsTab = "alerts"; } if (typeof render === "function") render({ force: true }); return; }
  });
  document.addEventListener("input", (event) => {
    if (event.target.id === "sv-cq") {
      C.q = event.target.value;
      const box = document.getElementById("sv-cust-results");
      if (box) { const tmp = document.createElement("div"); tmp.innerHTML = customersHtml(); const fresh = tmp.querySelector("#sv-cust-results"); if (fresh) box.innerHTML = fresh.innerHTML; }
    }
  });
  document.addEventListener("change", (event) => {
    const t = event.target;
    if (t.id === "sv-csp") { C.sp = t.value; repaint(); }
    else if (t.id === "sv-cst") { C.st = t.value; repaint(); }
    else if (t.id === "sv-cmine") { C.mine = t.checked; repaint(); }
    else if (t.id === "sv-rdone") { R.showDone = t.checked; repaint(); }
  });
  function repaint() { if (window.StockUI && window.StockUI.paint) window.StockUI.paint(); }

  window.StockViews = { customersHtml, reservedHtml, homeCardHtml, dealState, mergedRows, reservationInfo, _C: C };
})();
