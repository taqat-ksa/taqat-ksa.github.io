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
        mileage: hdr.findIndex((x) => /mileage|odometer|kilomet|km|الممشى|ممشى|عداد/.test(x)),
      };
      if (c.vin < 0) return;
      const named = new Set(hdr.map((x, i) => (x ? i : -1)));
      for (let r = h; r < sheet.rows.length; r++) {
        const row = sheet.rows[r] || [];
        const vin = clean(row[c.vin]).toUpperCase();
        const mileageRaw = get(c.mileage);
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
          mileage: mileageRaw,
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
        rawMileage: x.mileage || "",
      });
    });
    raw.forEach((x, vin) => {
      if (seen.has(vin)) return;
      out.push({ vin: vin, tab: x.tab, customer: x.customer, salesperson: x.spFromCust || codeIn(x.booking) || codeIn(x.seller) || "", booking: x.booking, status: "", rawBookingDate: x.bookingDate, rawReservation: x.reservation, rawExtended: x.ext, rawMileage: x.mileage || "", model: "", type: "", year: "", fromRawOnly: true });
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
    return I18N.dtf("-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(t));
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
    I18N.translateWorkbook(wb);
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

  // ---------- طباعة كشف الساحة: المتاحة (غير المحجوزة) / المحجوزة مؤقتاً / حجزها قرب ينتهي ----------
  const YARD_T = {
    ar: { btn: "طباعة كشف الساحة", type: "نوع الطباعة", avail: "المتاحة (غير المحجوزة)", temp: "المحجوزة مؤقتاً", soon: "حجزها قرب ينتهي", all: "الكل",
      tAvail: "كشف الشاحنات المتاحة (غير المحجوزة) — للساحة", tTemp: "كشف الشاحنات المحجوزة مؤقتاً — للساحة", tSoon: "كشف الشاحنات التي قرب ينتهي حجزها — للساحة", tMix: "كشف الساحة",
      printed: "تاريخ الطباعة", sheet: "تاريخ شيت الستوك", total: "العدد", n: "#", vin: "آخر 5 أرقام من الهيكل", color: "اللون", model: "الطراز", km: "الممشى", loc: "الموقع", note: "الحالة / الحجز",
      none: "غير محدد", kmUnit: "كم", noStock: "لا توجد بيانات ستوك بعد. ارفع نسخة الستوك أولاً.", empty: "لا توجد شاحنات مطابقة لهذا الاختيار في الستوك.", noPick: "اختر نوع طباعة واحداً على الأقل.",
      sAvail: "متاحة", sTemp: "حجز مؤقت", left: "متبقي", days: "يوم", day1: "يوم واحد", day2: "يومان", daysFew: "أيام", expired: "انتهى الحجز منذ", today: "ينتهي اليوم", unknown: "الانتهاء غير معروف", est: "تقديري", customer: "العميل", foot: "JuffaliTrucks — للساحة", soonNote: "قرب ينتهي: يومان أو أقل" },
    en: { btn: "Print yard sheet", type: "Print type", avail: "Available (unreserved)", temp: "Temporarily reserved", soon: "Reservation expiring soon", all: "All",
      tAvail: "Available trucks (not reserved) — yard sheet", tTemp: "Temporarily reserved trucks — yard sheet", tSoon: "Trucks with reservations expiring soon — yard sheet", tMix: "Yard sheet",
      printed: "Printed", sheet: "Stock sheet date", total: "Count", n: "#", vin: "Last 5 digits of chassis", color: "Color", model: "Model", km: "Mileage", loc: "Location", note: "Status / reservation",
      none: "Not specified", kmUnit: "km", noStock: "No stock data yet. Upload the stock sheet first.", empty: "No trucks match this selection in stock.", noPick: "Select at least one print type.",
      sAvail: "Available", sTemp: "Temporary reservation", left: "left", days: "days", day1: "day", expired: "Reservation expired", today: "Expires today", unknown: "Expiry unknown", est: "estimated", customer: "Customer", foot: "JuffaliTrucks — yard sheet", soonNote: "Expiring soon: 2 days or less" },
    de: { btn: "Hofliste drucken", type: "Druckart", avail: "Verfügbar (nicht reserviert)", temp: "Vorübergehend reserviert", soon: "Reservierung läuft bald ab", all: "Alle",
      tAvail: "Verfügbare Lkw (nicht reserviert) — Hofliste", tTemp: "Vorübergehend reservierte Lkw — Hofliste", tSoon: "Lkw mit bald ablaufender Reservierung — Hofliste", tMix: "Hofliste",
      printed: "Gedruckt", sheet: "Datum der Bestandsliste", total: "Anzahl", n: "#", vin: "Letzte 5 Ziffern der Fahrgestellnr.", color: "Farbe", model: "Modell", km: "Kilometerstand", loc: "Standort", note: "Status / Reservierung",
      none: "Nicht angegeben", kmUnit: "km", noStock: "Noch keine Bestandsdaten. Laden Sie zuerst die Bestandsliste hoch.", empty: "Keine Lkw entsprechen dieser Auswahl.", noPick: "Wählen Sie mindestens eine Druckart.",
      sAvail: "Verfügbar", sTemp: "Vorübergehende Reservierung", left: "verbleibend", days: "Tage", day1: "Tag", expired: "Reservierung abgelaufen seit", today: "Läuft heute ab", unknown: "Ablauf unbekannt", est: "geschätzt", customer: "Kunde", foot: "JuffaliTrucks — Hofliste", soonNote: "Läuft bald ab: 2 Tage oder weniger" },
  };
  const yardLang = () => { const l = window.I18N && I18N.lang; return l === "en" || l === "de" ? l : "ar"; };
  const yardT = () => YARD_T[yardLang()];
  const YARD_SOON_DAYS = 2; // نفس حد التطبيق «تنتهي خلال يومين أو أقل»
  const YARD_KEY = "juffali.stock.yardPrint";

  /* متاح وغير محجوز فقط: الحالة «متاح» في الشيت، بلا حجز مبدئي/مؤكد/إيقاف، وبلا أي نص حجز أو اسم عميل أو رمز بائع على الصف. */
  function yardIsFree(r) {
    if (clean(r.status) !== "Available") return false;
    if (dealState(r) !== "available") return false;
    if (clean(r.booking)) return false;
    const res = clean(r.rawReservation);
    if (res && res !== "0") return false;
    if (clean(r.customer)) return false;
    if (clean(r.salesperson)) return false;
    return true;
  }
  /* محجوزة مؤقتاً = حجز مبدئي (Reservation status = -1 أو Status «Pending» أو نص حجز غير مؤكد) حسب تصنيف التطبيق dealState = reserved. المؤكد (تمت) والموقوف مستبعدان. */
  const yardIsTemp = (r) => dealState(r) === "reserved";
  function yardDaysLeft(r) { return reservationInfo(r).days; }
  function yardIsSoon(r) { if (!yardIsTemp(r)) return false; const d = yardDaysLeft(r); return d !== null && d <= YARD_SOON_DAYS; }

  function yardSelection() {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(YARD_KEY) || "null"); } catch (err) { v = null; }
    if (!v || typeof v !== "object") return { avail: true, temp: false, soon: false };
    return { avail: !!v.avail, temp: !!v.temp, soon: !!v.soon };
  }
  function yardSaveSelection(sel) {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(YARD_KEY) || "null"); } catch (err) { v = null; }
    const out = Object.assign({}, sel);
    if (v && typeof v === "object") { if (typeof v.model === "string") out.model = v.model; if (typeof v.year === "string") out.year = v.year; }
    try { localStorage.setItem(YARD_KEY, JSON.stringify(out)); } catch (err) { /* */ }
  }

  function yardLast5(vin) { return String(vin || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-5); }
  /* الممشى: يُقرأ من أي اسم حقل محتمل في بيانات الستوك، ثم من الشيت الخام، ويُنسّق 425,000 كم. */
  function yardMileageOf(r) {
    if (!r) return "";
    const keys = ["mileage", "Mileage", "km", "KM", "odometer", "Odometer", "mileageKm", "kilometers", "kilometres", "الممشى"];
    for (const k of keys) { const v = clean(r[k]); if (v && v !== "-" && v !== "—") return v; }
    for (const k of Object.keys(r)) { if (/^(mileage|odometer|km$)/i.test(k)) { const v = clean(r[k]); if (v && v !== "-" && v !== "—") return v; } }
    const raw = clean(r.rawMileage);
    return raw && raw !== "-" && raw !== "—" ? raw : "";
  }
  function yardMileage(v) {
    let s = clean(v);
    if (!s) return "—";
    s = s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
    const m = /-?\d[\d,\s .]*\d|\d/.exec(s);
    if (!m) return "—";
    let num = m[0].replace(/[\s ]/g, "");
    if (/^\d{1,3}(\.\d{3})+$/.test(num)) num = num.replace(/\./g, "");
    num = num.replace(/,/g, "");
    const n = Number(num);
    if (!isFinite(n)) return s;
    return n.toLocaleString("en-US") + " " + yardT().kmUnit;
  }
  function yardDayWord(n) {
    const T = yardT();
    if (yardLang() === "ar") { if (n === 1) return T.day1; if (n === 2) return T.day2; if (n >= 3 && n <= 10) return n + " " + T.daysFew; return n + " " + T.days; }
    return n + " " + (n === 1 ? T.day1 : T.days);
  }
  function yardNote(item) {
    const T = yardT(), r = item.row;
    if (item.kind === "avail") return T.sAvail;
    const info = reservationInfo(r);
    let s = T.sTemp;
    if (info.days === null) s += " · " + T.unknown;
    else if (info.days < 0) s += " · " + T.expired + " " + (yardLang() === "ar" && -info.days === 2 ? "يومين" : yardDayWord(-info.days));
    else if (info.days === 0) s += " · " + T.today;
    else s += " · " + T.left + " " + yardDayWord(info.days);
    if (info.expiry) s += " (" + dmy(info.expiry) + (info.estimated ? "، " + T.est : "") + ")";
    if (clean(r.customer)) s += " · " + T.customer + ": " + clean(r.customer);
    return s;
  }
  // ===== فلاتر الطراز وسنة الموديل + مربع لون الشاحنة في كشف الساحة =====
  const YARD_FT = {
    ar: { fModel: "النوع / الطراز", fYear: "الموديل / السنة", all: "الكل", sModel: "الطراز", sYear: "سنة الموديل" },
    en: { fModel: "Type / Model", fYear: "Model Year", all: "All", sModel: "Model", sYear: "Model year" },
    de: { fModel: "Typ / Modell", fYear: "Modelljahr", all: "Alle", sModel: "Modell", sYear: "Modelljahr" },
  };
  const yardFT = () => YARD_FT[yardLang()];
  function yardModelKey(r) { const s = modelLabel(r); return s === "—" ? "" : s; }
  function yardYearKey(r) { const m = String(clean(r.year) || "").match(/\d{4}/); return m ? m[0] : clean(r.year); }
  function yardFilterOptions() {
    const models = new Set(), years = new Set();
    mergedRows().forEach((r) => { const m = yardModelKey(r); if (m) models.add(m); const y = yardYearKey(r); if (y) years.add(y); });
    const coll = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
    return { models: [...models].sort((a, b) => coll.compare(a, b)), years: [...years].sort((a, b) => coll.compare(b, a)) };
  }
  /* تُحفظ الفلاتر مع اختيار نوع الطباعة؛ وإذا لم تعد القيمة موجودة في شيت جديد ترجع «الكل» */
  function yardFilters() {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(YARD_KEY) || "null"); } catch (err) { v = null; }
    const o = yardFilterOptions();
    let model = v && typeof v.model === "string" ? v.model : "";
    let year = v && typeof v.year === "string" ? v.year : "";
    if (model && o.models.indexOf(model) < 0) model = "";
    if (year && o.years.indexOf(year) < 0) year = "";
    return { model: model, year: year };
  }
  function yardSaveFilters(f) {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(YARD_KEY) || "null"); } catch (err) { v = null; }
    if (!v || typeof v !== "object") v = { avail: true, temp: false, soon: false };
    v.model = f.model; v.year = f.year;
    try { localStorage.setItem(YARD_KEY, JSON.stringify(v)); } catch (err) { /* */ }
  }
  function yardFiltersHtml() {
    const F = yardFT(), f = yardFilters(), o = yardFilterOptions();
    const sel = (attr, label, list, cur) => '<label class="yard-filter"><span class="yard-types-title">' + e(label) + ':</span><select data-yard-filter="' + attr + '"><option value="">' + e(F.all) + "</option>"
      + list.map((x) => '<option value="' + e(x) + '"' + (x === cur ? " selected" : "") + ">" + e(x) + "</option>").join("") + "</select></label>";
    return sel("model", F.fModel, o.models, f.model) + sel("year", F.fYear, o.years, f.year);
  }
  function yardSyncFilters(box) {
    const f = yardFilters(), o = yardFilterOptions();
    box.querySelectorAll("[data-yard-filter]").forEach((s) => {
      const k = s.dataset.yardFilter, list = k === "model" ? o.models : o.years;
      const sig = list.join("|");
      if (s.dataset.sig !== sig) {
        s.dataset.sig = sig;
        s.innerHTML = '<option value="">' + e(yardFT().all) + "</option>" + list.map((x) => '<option value="' + e(x) + '">' + e(x) + "</option>").join("");
      }
      if (document.activeElement !== s && s.value !== f[k]) s.value = f[k];
    });
  }

  // ألوان الشاحنات (عربي/إنجليزي) ← لون المربع. الترتيب مهم: الأدق أولاً.
  const YARD_COLORS = [
    { hex: "#7f1d1d", k: ["maroon", "burgundy", "wine", "عناب", "خمري", "كستنائ"] },
    { hex: "#ffffff", k: ["white", "arctic", "cream", "ابيض", "أبيض", "بيضاء", "كريمي"], light: true },
    { hex: "#c0c6cc", k: ["silver", "فض", "سلفر"] },
    { hex: "#4b5563", k: ["anthracite", "graphite", "dark grey", "dark gray", "darkgrey", "darkgray", "رصاصي غامق", "رمادي غامق", "رصاصي داكن", "رمادي داكن", "فحمي"] },
    { hex: "#6b7280", k: ["grey", "gray", "رصاص", "رماد"] },
    { hex: "#111827", k: ["black", "obsidian", "اسود", "أسود", "سوداء"] },
    { hex: "#1e3a8a", k: ["navy", "dark blue", "darkblue", "كحل", "ازرق غامق", "أزرق غامق", "ازرق داكن", "أزرق داكن"] },
    { hex: "#38bdf8", k: ["sky", "light blue", "lightblue", "سماو"] },
    { hex: "#2563eb", k: ["blue", "ازرق", "أزرق", "زرقاء"] },
    { hex: "#dc2626", k: ["red", "crimson", "احمر", "أحمر", "حمراء", "حمرا"] },
    { hex: "#556b2f", k: ["olive", "زيت"] },
    { hex: "#16a34a", k: ["green", "اخضر", "أخضر", "خضراء"] },
    { hex: "#eab308", k: ["yellow", "اصفر", "أصفر", "صفراء"] },
    { hex: "#f97316", k: ["orange", "برتق"] },
    { hex: "#78350f", k: ["brown", "bronze", "بني", "برونز"] },
    { hex: "#d6c7a9", k: ["beige", "sand", "champagne", "بيج", "رمل", "شامبين", "شمبان"] },
    { hex: "#ca8a04", k: ["gold", "ذهب"] },
    { hex: "#06b6d4", k: ["turquoise", "cyan", "teal", "تركواز", "فيروز"] },
    { hex: "#7c3aed", k: ["purple", "violet", "بنفسج"] },
  ];
  function yardColorInfo(text) {
    const s = String(text || "").toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/إ|أ|آ/g, "ا").trim();
    if (!s) return null;
    const norm = (k) => k.replace(/إ|أ|آ/g, "ا");
    for (let i = 0; i < YARD_COLORS.length; i++) { const c = YARD_COLORS[i]; if (c.k.some((k) => s.indexOf(norm(k)) >= 0)) return c; }
    return { unknown: true };
  }
  function yardColorCell(text) {
    const t = clean(text);
    const info = yardColorInfo(t);
    let sw;
    if (!info) sw = '<span class="yd-sw yd-sw-empty" aria-hidden="true"></span>';
    else if (info.unknown) sw = '<span class="yd-sw yd-sw-unknown" aria-hidden="true"></span>';
    else sw = '<span class="yd-sw' + (info.light ? " yd-sw-light" : "") + '" style="background:' + info.hex + ' !important" aria-hidden="true"></span>';
    return '<span class="yd-color">' + sw + "<span>" + e(t || "—") + "</span></span>";
  }

  function yardBuild(sel) {
    const f = yardFilters();
    const rows = mergedRows().filter((r) => (!f.model || yardModelKey(r) === f.model) && (!f.year || yardYearKey(r) === f.year));
    const out = [], seen = new Set();
    const push = (r, kind) => { const k = String(r.vin).toUpperCase(); if (seen.has(k)) return; seen.add(k); out.push({ row: r, kind: kind }); };
    if (sel.avail) rows.filter(yardIsFree).forEach((r) => push(r, "avail"));
    if (sel.soon) rows.filter(yardIsSoon).forEach((r) => push(r, "soon"));
    if (sel.temp) rows.filter(yardIsTemp).forEach((r) => push(r, "temp"));
    const coll = new Intl.Collator(yardLang() === "ar" ? "ar" : "en", { numeric: true, sensitivity: "base" });
    out.sort((a, b) => {
      const la = clean(a.row.location), lb = clean(b.row.location);
      if (!la !== !lb) return la ? -1 : 1;
      return coll.compare(la, lb) || coll.compare(modelLabel(a.row), modelLabel(b.row)) || coll.compare(yardLast5(a.row.vin), yardLast5(b.row.vin));
    });
    return out;
  }
  function yardSheetDate() {
    const S = stockS();
    const d = S && S.data;
    const day = riyadhDayOf(d && (d.sourceModified || d.updatedAt));
    return day ? dmy(day) : "";
  }
  function yardEnsureStyle() {
    if (document.getElementById("yard-style")) return;
    const st = document.createElement("style");
    st.id = "yard-style";
    st.textContent = [
      "#yard-print { display: none; }",
      ".yard-tools { margin-inline-start: auto; align-self: center; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }",
      ".yard-types { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: .88rem; padding: 4px 10px; border: 1px solid rgba(128,128,128,.35); border-radius: 10px; }",
      ".yard-types label { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; white-space: nowrap; }",
      ".yard-types .yard-types-title { font-weight: 700; }",
      ".yard-print-btn { white-space: nowrap; font-weight: 700; }",
      "@media (max-width: 700px) { .yard-tools { margin-inline-start: 0; width: 100%; } }",
      "@media print {",
      "  body.print-yard > *:not(#yard-print) { display: none !important; }",
      "  body.print-yard #yard-print { display: block !important; background: #fff; color: #000; page: yardpage; }",
      "  @page yardpage { size: A4 landscape; margin: 10mm; }",
      "}",
      "#yard-print .yd { font-family: 'IBM Plex Sans Arabic', 'Segoe UI', Arial, sans-serif; color: #000; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }",
      "#yard-print .yd-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 8mm; border-bottom: 3px solid #ee7203; padding-bottom: 3mm; margin-bottom: 4mm; }",
      "#yard-print .yd-brand { font-size: 15pt; font-weight: 800; color: #ee7203; }",
      "#yard-print .yd h1 { margin: 1mm 0 0; font-size: 15pt; color: #000; }",
      "#yard-print .yd-meta { font-size: 9.5pt; line-height: 1.6; text-align: end; color: #000; }",
      "#yard-print .yd-meta b { font-size: 12pt; }",
      "#yard-print table { width: 100%; border-collapse: collapse; font-size: 11pt; }",
      "#yard-print thead { display: table-header-group !important; }",
      "#yard-print tbody { display: table-row-group !important; }",
      "@media print { html, body.print-yard, #yard-print, #yard-print .yd { overflow: visible !important; height: auto !important; } body.print-yard #yard-print, body.print-yard #yard-print .yd { display: block !important; } }",
      "#yard-print tr, #yard-print tbody tr { break-inside: avoid !important; page-break-inside: avoid !important; }",
      "#yard-print th, #yard-print td { border: 1px solid #333; padding: 1.8mm 2mm; color: #000; vertical-align: middle; text-align: start; }",
      "#yard-print th { background: #1f2937; color: #fff; font-weight: 700; font-size: 10.5pt; }",
      "#yard-print tbody tr:nth-child(even) td { background: #f1f1f1; }",
      "#yard-print td.yd-n, #yard-print th.yd-n { text-align: center; width: 9mm; }",
      "#yard-print td.yd-vin { font-family: Consolas, 'Courier New', monospace; font-weight: 800; font-size: 15pt; letter-spacing: 1.5px; text-align: center; direction: ltr; white-space: nowrap; }",
      "#yard-print td.yd-km { white-space: nowrap; direction: ltr; }",
      "#yard-print td.yd-note { font-size: 9pt; }",
      "#yard-print tr.yd-soon td.yd-note { font-weight: 700; }",
      "#yard-print tr.yd-group td { background: #fde7d3 !important; font-weight: 800; font-size: 11.5pt; border-top: 2px solid #333; }",
      "#yard-print .yd-foot { margin-top: 4mm; font-size: 8.5pt; color: #333; }",
      ".yard-filter { display: inline-flex; align-items: center; gap: 5px; font-size: .88rem; padding: 3px 8px; border: 1px solid rgba(128,128,128,.35); border-radius: 10px; white-space: nowrap; }",
      ".yard-filter .yard-types-title { font-weight: 700; }",
      ".yard-filter select { max-width: 190px; min-height: 30px; font: inherit; padding: 2px 6px; }",
      "#yard-print .yd-color { display: inline-flex; align-items: center; gap: 6px; }",
      "#yard-print .yd-sw { display: inline-block; flex: none; width: 14px; height: 14px; border-radius: 3px; border: 1px solid rgba(0,0,0,.35); box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }",
      "#yard-print .yd-sw-light { border-color: rgba(0,0,0,.6); }",
      "#yard-print .yd-sw-unknown { background: transparent !important; border: 1px dashed rgba(0,0,0,.55); }",
      "#yard-print .yd-sw-empty { background: transparent !important; border: 1px dashed rgba(0,0,0,.25); }",
      "#yard-print .yd-filter-line { font-weight: 700; }",
    ].join("\n");
    document.head.appendChild(st);
  }
  function printYardSheet() {
    const T = yardT();
    const S = stockS();
    const rows = (S && S.data && Array.isArray(S.data.rows)) ? S.data.rows : [];
    const say = (m) => { if (typeof toast === "function") toast(m); else alert(m); };
    if (!rows.length) { say(T.noStock); return; }
    const sel = yardSelection();
    if (!sel.avail && !sel.temp && !sel.soon) { say(T.noPick); return; }
    const list = yardBuild(sel);
    if (!list.length) { say(T.empty); return; }
    yardEnsureStyle();
    const lang = yardLang();
    const dir = lang === "ar" ? "rtl" : "ltr";
    const picked = [sel.avail ? "avail" : "", sel.temp ? "temp" : "", sel.soon ? "soon" : ""].filter(Boolean);
    const names = { avail: T.avail, temp: T.temp, soon: T.soon };
    const title = picked.length === 1 ? (picked[0] === "avail" ? T.tAvail : picked[0] === "temp" ? T.tTemp : T.tSoon) : T.tMix + " — " + picked.map((p) => names[p]).join(" + ");
    const withNote = sel.temp || sel.soon || list.some((x) => x.kind !== "avail");
    const flt = yardFilters(), F = yardFT();
    const all = mergedRows().filter((r) => (!flt.model || yardModelKey(r) === flt.model) && (!flt.year || yardYearKey(r) === flt.year));
    const counts = { avail: all.filter(yardIsFree).length, temp: all.filter(yardIsTemp).length, soon: all.filter(yardIsSoon).length };
    const fltLine = (flt.model || flt.year) ? '<div class="yd-filter-line">' + [flt.model ? e(F.sModel) + ": " + e(flt.model) : "", flt.year ? e(F.sYear) + ": <bdi>" + e(flt.year) + "</bdi>" : ""].filter(Boolean).join(" · ") + "</div>" : "";
    const countText = picked.length === 1 ? String(list.length) : list.length + " (" + picked.map((p) => names[p] + ": " + counts[p]).join(" · ") + ")";
    const now = I18N.dtf("-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
    const sheet = yardSheetDate();
    const cols = withNote ? 7 : 6;
    let prevLoc = null, body = "";
    list.forEach((item, i) => {
      const r = item.row;
      const loc = clean(r.location) || T.none;
      if (loc !== prevLoc) {
        const count = list.filter((x) => (clean(x.row.location) || T.none) === loc).length;
        body += '<tr class="yd-group"><td colspan="' + cols + '">' + e(T.loc) + ": " + e(loc) + " (" + count + ")</td></tr>";
        prevLoc = loc;
      }
      body += '<tr class="yd-' + item.kind + '"><td class="yd-n">' + (i + 1) + '</td><td class="yd-vin">' + e(yardLast5(r.vin)) + "</td><td>" + yardColorCell(r.color) + "</td><td>" + e(modelLabel(r)) + (clean(r.year) ? " <small>(" + e(clean(r.year)) + ")</small>" : "") + '</td><td class="yd-km">' + e(yardMileage(yardMileageOf(r))) + "</td><td>" + e(loc) + "</td>" + (withNote ? '<td class="yd-note">' + e(yardNote(item)) + "</td>" : "") + "</tr>";
    });
    let host = document.getElementById("yard-print");
    if (!host) { host = document.createElement("div"); host.id = "yard-print"; document.body.appendChild(host); }
    host.setAttribute("data-i18n-skip", "");
    host.innerHTML = '<div class="yd" dir="' + dir + '" lang="' + lang + '"><div class="yd-head"><div><div class="yd-brand">JuffaliTrucks</div><h1>' + e(title) + '</h1></div>'
      + '<div class="yd-meta"><div>' + e(T.printed) + ": <bdi>" + e(now) + "</bdi></div>" + (sheet ? "<div>" + e(T.sheet) + ": <bdi>" + e(sheet) + "</bdi></div>" : "")
      + fltLine + "<div>" + e(T.total) + ": <b>" + e(countText) + "</b></div>" + (sel.soon ? "<div>" + e(T.soonNote) + "</div>" : "") + "</div></div>"
      + '<table><thead><tr><th class="yd-n">' + e(T.n) + "</th><th>" + e(T.vin) + "</th><th>" + e(T.color) + "</th><th>" + e(T.model) + "</th><th>" + e(T.km) + "</th><th>" + e(T.loc) + "</th>" + (withNote ? "<th>" + e(T.note) + "</th>" : "") + "</tr></thead><tbody>" + body + "</tbody></table>"
      + '<div class="yd-foot">' + e(T.foot) + " · " + e(myLabel()) + "</div></div>";
    const old = document.title;
    document.title = "Juffali-Yard-" + myLabel().replace(/\s*-\s*/g, "-") + "-" + riyadhToday();
    document.body.classList.add("print-yard");
    /* صفحة أفقية لكشف الساحة فقط: قاعدة @page عامة تُحقن أثناء الطباعة وتُحذف بعدها حتى لا تؤثر على عروض الأسعار وغيرها. */
    let pageStyle = document.getElementById("yard-page-style");
    if (!pageStyle) { pageStyle = document.createElement("style"); pageStyle.id = "yard-page-style"; document.head.appendChild(pageStyle); }
    pageStyle.textContent = "@media print { @page { size: A4 landscape !important; margin: 10mm; } }";
    let restored = false;
    const done = () => { if (restored) return; restored = true; document.title = old; document.body.classList.remove("print-yard"); const ps = document.getElementById("yard-page-style"); if (ps) ps.remove(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
  }

  /* أدوات الطباعة في رأس شاشة الستوك (تُضاف بعد كل إعادة بناء للشاشة) */
  function yardMountButton() {
    yardEnsureStyle();
    const root = document.getElementById("stock-root");
    if (!root) return;
    const head = root.querySelector(".page-head");
    if (!head) return;
    const lang = yardLang();
    const existing = head.querySelector(".yard-tools");
    if (existing) { if (existing.dataset.lang !== lang) { existing.remove(); } else { yardSyncFilters(existing); return; } }
    const T = yardT(), sel = yardSelection();
    const box = document.createElement("div");
    box.className = "yard-tools no-print";
    box.dataset.lang = lang;
    box.setAttribute("data-i18n-skip", "");
    const cb = (k, label) => '<label><input type="checkbox" data-yard-type="' + k + '"' + (sel[k] ? " checked" : "") + "> " + e(label) + "</label>";
    box.innerHTML = '<div class="yard-types" role="group"><span class="yard-types-title">' + e(T.type) + ":</span>" + cb("avail", T.avail) + cb("temp", T.temp) + cb("soon", T.soon) + "</div>"
      + yardFiltersHtml()
      + '<button type="button" class="btn primary yard-print-btn" data-yard-print>' + e(T.btn) + "</button>";
    head.appendChild(box);
  }
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-yard-print]")) { event.preventDefault(); printYardSheet(); }
  });
  document.addEventListener("change", (event) => {
    const t = event.target;
    if (t && t.matches && t.matches("[data-yard-filter]")) {
      const f = yardFilters();
      f[t.dataset.yardFilter] = t.value;
      yardSaveFilters(f);
      return;
    }
    if (t && t.matches && t.matches("[data-yard-type]")) {
      const sel = yardSelection();
      sel[t.dataset.yardType] = t.checked;
      yardSaveSelection(sel);
    }
  });
  (function () {
    let queued = false;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      setTimeout(() => { queued = false; yardMountButton(); }, 0);
    });
    const start = () => { mo.observe(document.body, { childList: true, subtree: true }); yardMountButton(); };
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  })();

})();
