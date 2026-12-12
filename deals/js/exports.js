/* رمز البائع المعروض (قابل للتعديل في الإعدادات، الافتراضي WR - MJ) */
function ownerCode() { return typeof myCodeLabel === "function" ? myCodeLabel() : "WR - MJ"; }
function ownerCodeFile() { return ownerCode().replace(/\s*-\s*/g, "-").replace(/\s+/g, "-"); }
/* تصدير Excel احترافي (ExcelJS مضمّن محلياً) — لا يحتوي أي بيانات بداية؛ يصدّر بيانات المستخدم فقط. */

const XL_ORANGE = "FFEE7203";
const XL_DARK = "FF030304";
const XL_ZEBRA = "FFF6F1EB";
const XL_LINE = "FFD9D0C6";
const XL_TITLE = "JuffaliTrucks — متابعة الديلات";

function xlBorder() {
  const side = { style: "thin", color: { argb: XL_LINE } };
  return { top: side, left: side, bottom: side, right: side };
}

function xlDate(value) {
  if (!value) return null;
  const raw = String(value).slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function xlNum(value) {
  const n = numOrNull(value);
  return n === null ? null : n;
}

function xlColLetter(index) {
  let s = "";
  let n = index;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/*
 columns: [{ header, width, type: "text"|"money"|"date"|"int"|"pct" }]
 rows: array of arrays
*/
function xlAddTable(wb, name, columns, rows, day, subtitle) {
  const ws = wb.addWorksheet(name, {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 3 }],
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  const last = xlColLetter(columns.length);
  ws.columns = columns.map((c) => ({ width: c.width || 14 }));

  // صف العنوان
  const titleRow = ws.addRow([XL_TITLE]);
  ws.mergeCells("A1:" + last + "1");
  titleRow.height = 26;
  titleRow.getCell(1).font = { bold: true, size: 15, color: { argb: XL_ORANGE } };
  titleRow.getCell(1).alignment = { horizontal: "right", vertical: "middle" };

  // صف فرعي: التاريخ ورمز البائع
  const sub = ws.addRow([(subtitle ? subtitle + " · " : "") + "تاريخ التصدير: " + day + " · " + ownerCode()]);
  ws.mergeCells("A2:" + last + "2");
  sub.getCell(1).font = { size: 10, color: { argb: "FF5C564F" } };
  sub.getCell(1).alignment = { horizontal: "right" };

  // صف رؤوس الأعمدة
  const head = ws.addRow(columns.map((c) => c.header));
  head.height = 22;
  head.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XL_ORANGE } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = xlBorder();
  });

  rows.forEach((row, index) => {
    const values = row.map((value, i) => {
      const type = columns[i] && columns[i].type;
      if (type === "date") return xlDate(value);
      if (type === "money" || type === "int" || type === "pct") return value === "" || value === null || value === undefined ? null : Number(value);
      return value === null || value === undefined ? "" : value;
    });
    const r = ws.addRow(values);
    r.eachCell({ includeEmpty: true }, (cell, col) => {
      const type = columns[col - 1] && columns[col - 1].type;
      if (type === "money") cell.numFmt = "#,##0";
      if (type === "date") cell.numFmt = "yyyy-mm-dd";
      if (type === "pct") cell.numFmt = '0"%"';
      cell.border = xlBorder();
      cell.alignment = { vertical: "middle", horizontal: type === "money" || type === "int" || type === "pct" ? "center" : "right", wrapText: type === "text" };
      if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XL_ZEBRA } };
    });
  });
  if (!rows.length) {
    const r = ws.addRow(["لا توجد بيانات"]);
    r.getCell(1).font = { italic: true, color: { argb: "FF5C564F" } };
  }
  ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + rows.length, column: columns.length } };
  ws.pageSetup.printTitlesRow = "1:3";
  return ws;
}

/* xlAddTable with report options: skip whole sheets and drop deal-table columns the user switched off. */
function xlAddTableOpt(wb, opts, name, columns, rows, day, subtitle) {
  if (opts && opts.skipSheets && opts.skipSheets.indexOf(name) >= 0) return null;
  if (name === "الديلات" && opts && opts.dropDealHeaders && opts.dropDealHeaders.length) {
    const keep = [];
    columns.forEach((c, i) => { if (opts.dropDealHeaders.indexOf(c.header) < 0) keep.push(i); });
    columns = keep.map((i) => columns[i]);
    rows = rows.map((r) => keep.map((i) => r[i]));
  }
  return xlAddTable(wb, name, columns, rows, day, subtitle);
}

function xlStageText(lists, deal) {
  const c = stageCompact(lists, deal);
  return c.progress ? c.label + "  " + c.progress : c.label;
}

function xlGroupBy(items, keyFn) {
  const map = new Map();
  items.forEach((item) => {
    const key = keyFn(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  });
  return map;
}

function xlDealTotals(deals) {
  let price = 0, paid = 0, balance = 0, trucks = 0;
  deals.forEach((deal) => {
    price += dealPriceBefore(deal) || 0;
    paid += numOrNull(deal.amountPaid) || 0;
    balance += balanceOf(deal) || 0;
    trucks += (deal.trucks || []).length;
  });
  return { count: deals.length, trucks: trucks, price: price, paid: paid, balance: balance };
}

function buildProfessionalWorkbook(state, day, options) {
  const Excel = (typeof ExcelJS !== "undefined") ? ExcelJS : null;
  if (!Excel) return null;
  const lists = state.lists;
  const opts = options || {};
  const wb = new Excel.Workbook();
  wb.creator = "JuffaliTrucks — " + ownerCode();
  wb.created = new Date();

  const deals = (opts.deals || state.deals).slice();
  const openDeals = (opts.summaryDeals || deals).filter((deal) => !isClosed(deal, lists));

  // ===== الملخص =====
  const summaryRows = [];
  const k = summarize(state, day);
  const confirmedDeals = state.deals.filter((deal) => !isClosed(deal, lists) && !isHoldStage(lists, deal.stageId));
  const kv = vatTotals(confirmedDeals);
  summaryRows.push(["مؤشرات", "ديلات مؤكدة نشطة", k.confirmedCount, "", kv.any ? kv.before : k.confirmedValue, kv.any ? kv.vat : "", kv.any ? kv.total : "", k.confirmedPaid, k.confirmedBalance]);
  summaryRows.push(["مؤشرات", "عملاء محتملون نشطون", k.prospectCount, "", Math.round(k.weighted), "", "", "", ""]);
  summaryRows.push(["", "", "", "", "", "", "", "", ""]);

  const stageOrder = (lists.stages || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  stageOrder.forEach((stage) => {
    const group = openDeals.filter((deal) => deal.stageId === stage.id);
    if (!group.length) return;
    const t = xlDealTotals(group);
    summaryRows.push(["حسب المرحلة", stageShortLabel(lists, stage.id), t.count, t.trucks, vatTotals(group).before, vatTotals(group).vat, vatTotals(group).total, t.paid, t.balance]);
  });
  summaryRows.push(["", "", "", "", "", "", "", "", ""]);
  xlGroupBy(openDeals, (deal) => listName(lists.paymentTypes, deal.paymentTypeId, "غير محدد")).forEach((group, key) => {
    const t = xlDealTotals(group);
    summaryRows.push(["حسب نوع الدفع", key, t.count, t.trucks, vatTotals(group).before, vatTotals(group).vat, vatTotals(group).total, t.paid, t.balance]);
  });
  summaryRows.push(["", "", "", "", "", "", "", "", ""]);
  xlGroupBy(openDeals, (deal) => deal.track === "cash" ? "كاش" : listName(lists.financeCompanies, deal.financeCompanyId, trackMeta(deal.track).name)).forEach((group, key) => {
    const t = xlDealTotals(group);
    summaryRows.push(["حسب جهة التمويل", key, t.count, t.trucks, vatTotals(group).before, vatTotals(group).vat, vatTotals(group).total, t.paid, t.balance]);
  });
  summaryRows.push(["", "", "", "", "", "", "", "", ""]);
  ["high", "medium", "low"].forEach((p) => {
    const group = openDeals.filter((deal) => (deal.priority || "medium") === p);
    if (!group.length) return;
    const t = xlDealTotals(group);
    summaryRows.push(["حسب الأولوية", priorityName(p), t.count, t.trucks, vatTotals(group).before, vatTotals(group).vat, vatTotals(group).total, t.paid, t.balance]);
  });
  xlAddTableOpt(wb, opts, "الملخص", [
    { header: "التصنيف", width: 18 },
    { header: "البند", width: 30 },
    { header: "عدد الديلات", width: 13, type: "int" },
    { header: "عدد الشاحنات", width: 13, type: "int" },
    { header: "السعر قبل الضريبة", width: 18, type: "money" },
    { header: "ضريبة القيمة المضافة 15%", width: 18, type: "money" },
    { header: "الإجمالي شامل الضريبة", width: 18, type: "money" },
    { header: "المدفوع (ر.س)", width: 16, type: "money" },
    { header: "المتبقي (ر.س)", width: 16, type: "money" },
  ], summaryRows, day, "ملخص");

  // ===== الديلات =====
  const dealRows = deals.map((deal, index) => {
    const contact = byId(lists.financeContacts, deal.financeContactId);
    const c = stageCompact(lists, deal);
    return [
      index + 1,
      customerName(lists, deal.customerId),
      trackMeta(deal.track).name,
      c.label,
      c.progress,
      priorityName(deal.priority),
      listName(lists.people, deal.responsibleId, ""),
      listName(lists.paymentTypes, deal.paymentTypeId, ""),
      deal.track === "cash" ? "" : listName(lists.financeCompanies, deal.financeCompanyId, ""),
      contact ? contact.name : "",
      vatBreakdown(deal).before,
      vatBreakdown(deal).vat,
      vatBreakdown(deal).total,
      xlNum(deal.amountPaid),
      balanceOf(deal),
      deal.holdExpiry || "",
      deal.expectedInvoiceDate || "",
      daysInStage(deal, day),
      deal.reminderDate || "",
      waitingLabel(deal, lists),
      deal.notes || "",
    ];
  });
  xlAddTableOpt(wb, opts, "الديلات", [
    { header: "#", width: 5, type: "int" },
    { header: "العميل", width: 32 },
    { header: "المسار", width: 13 },
    { header: "المرحلة", width: 14 },
    { header: "التقدم", width: 8 },
    { header: "الأولوية", width: 10 },
    { header: "المسؤول", width: 18 },
    { header: "نوع الدفع", width: 15 },
    { header: "جهة التمويل", width: 18 },
    { header: "جهة اتصال الراجحي", width: 18 },
    { header: "السعر قبل الضريبة", width: 16, type: "money" },
    { header: "ضريبة القيمة المضافة 15%", width: 18, type: "money" },
    { header: "الإجمالي شامل الضريبة", width: 18, type: "money" },
    { header: "المدفوع (ر.س)", width: 14, type: "money" },
    { header: "المتبقي (ر.س)", width: 14, type: "money" },
    { header: "انتهاء الحجز", width: 13, type: "date" },
    { header: "توقع الفاتورة", width: 13, type: "date" },
    { header: "أيام في المرحلة", width: 10, type: "int" },
    { header: "التذكير التالي", width: 13, type: "date" },
    { header: "بانتظار", width: 22 },
    { header: "ملاحظات", width: 48 },
  ], dealRows, day, "الديلات");

  // ===== الشاحنات =====
  const truckRows = [];
  deals.forEach((deal, index) => {
    (deal.trucks || []).forEach((truck) => {
      truckRows.push([
        index + 1,
        customerName(lists, deal.customerId),
        xlStageText(lists, deal),
        truck.vin || "",
        truck.stockNo || "",
        truck.truckType || "",
        truck.model || "",
        truck.year || "",
        truck.color || "",
        listName(lists.locations, truck.locationId, ""),
        listName(lists.ctStatuses, truck.ctStatusId, ""),
        truckVatBreakdown(truck).before,
        truckVatBreakdown(truck).vat,
        truckVatBreakdown(truck).total,
      ]);
    });
  });
  xlAddTableOpt(wb, opts, "الشاحنات", [
    { header: "#", width: 5, type: "int" },
    { header: "العميل", width: 32 },
    { header: "المرحلة", width: 16 },
    { header: "رقم الهيكل", width: 22 },
    { header: "رقم الستوك", width: 14 },
    { header: "نوع الشاحنة", width: 22 },
    { header: "الموديل", width: 18 },
    { header: "السنة", width: 10 },
    { header: "اللون", width: 12 },
    { header: "الموقع", width: 14 },
    { header: "C.T", width: 13 },
    { header: "سعر الشاحنة قبل الضريبة", width: 18, type: "money" },
    { header: "ضريبة القيمة المضافة 15%", width: 18, type: "money" },
    { header: "الإجمالي شامل الضريبة", width: 18, type: "money" },
  ], truckRows, day, "الشاحنات");

  // ===== المحتملين =====
  const prospects = activeProspects(state.prospects);
  const prospectRows = prospects.map((p, index) => {
    const expected = numOrNull(p.expectedValue);
    const prob = Number(p.probability) || 0;
    return [
      index + 1,
      customerName(lists, p.customerId),
      prob,
      expected,
      expected === null ? null : Math.round(expected * prob) / 100,
      p.closeMonth || "",
      p.nextFollowUp || "",
      p.source || "",
      p.notes || "",
    ];
  });
  xlAddTableOpt(wb, opts, "المحتملين", [
    { header: "#", width: 5, type: "int" },
    { header: "العميل", width: 32 },
    { header: "الاحتمال", width: 10, type: "pct" },
    { header: "القيمة المتوقعة (ر.س)", width: 18, type: "money" },
    { header: "القيمة المرجحة (ر.س)", width: 18, type: "money" },
    { header: "شهر الإغلاق", width: 14 },
    { header: "المتابعة القادمة", width: 14, type: "date" },
    { header: "المصدر", width: 16 },
    { header: "ملاحظات", width: 40 },
  ], prospectRows, day, "العملاء المحتملون");

  // ===== التوقع =====
  const forecastRows = [];
  const months = new Map();
  prospects.forEach((p) => {
    const key = p.closeMonth || "غير محدد";
    if (!months.has(key)) months.set(key, { count: 0, value: 0, weighted: 0 });
    const m = months.get(key);
    const expected = numOrNull(p.expectedValue) || 0;
    m.count += 1;
    m.value += expected;
    m.weighted += expected * (Number(p.probability) || 0) / 100;
  });
  Array.from(months.keys()).sort().forEach((key) => {
    const m = months.get(key);
    forecastRows.push(["محتملون حسب شهر الإغلاق", key === "غير محدد" ? key : monthLabel(key), m.count, m.value, Math.round(m.weighted)]);
  });
  const probs = new Map();
  prospects.forEach((p) => {
    const key = (Number(p.probability) || 0) + "%";
    if (!probs.has(key)) probs.set(key, { count: 0, value: 0, weighted: 0 });
    const m = probs.get(key);
    const expected = numOrNull(p.expectedValue) || 0;
    m.count += 1;
    m.value += expected;
    m.weighted += expected * (Number(p.probability) || 0) / 100;
  });
  Array.from(probs.keys()).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)).forEach((key) => {
    const m = probs.get(key);
    forecastRows.push(["محتملون حسب الاحتمال", key, m.count, m.value, Math.round(m.weighted)]);
  });
  stageOrder.forEach((stage) => {
    const group = openDeals.filter((deal) => deal.stageId === stage.id && !isHoldStage(lists, deal.stageId));
    if (!group.length) return;
    const t = xlDealTotals(group);
    forecastRows.push(["ديلات مؤكدة حسب المرحلة", stageShortLabel(lists, stage.id), t.count, t.price, t.balance]);
  });
  forecastRows.push(["الإجمالي", "خط المحتملين المرجّح + المتبقي من المؤكدة", prospects.length + k.confirmedCount, "", Math.round(k.weighted) + (k.confirmedBalance || 0)]);
  xlAddTableOpt(wb, opts, "التوقع", [
    { header: "التصنيف", width: 26 },
    { header: "البند", width: 34 },
    { header: "العدد", width: 10, type: "int" },
    { header: "القيمة (ر.س)", width: 16, type: "money" },
    { header: "المرجّح / المتبقي (ر.س)", width: 20, type: "money" },
  ], forecastRows, day, "توقع المبيعات");

  return wb;
}

async function downloadProfessionalWorkbook(state, day, options) {
  const wb = buildProfessionalWorkbook(state, day, options);
  if (!wb) { toast("تعذر تحميل مكتبة Excel"); return; }
  I18N.translateWorkbook(wb);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "Juffali-Deals-" + ownerCodeFile() + "-" + day + ".xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

/* ===== تقرير PDF لقائمة الديلات (نفس تنسيق تقرير المدير: طباعة المتصفح ← «حفظ كـ PDF») ===== */
const dlOwner = () => "محمد الصمادي · " + ownerCode() + " · جدة";

function dlEsc(value) {
  if (typeof esc === "function") return esc(value);
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
function dlMoney(value) {
  const n = numOrNull(value);
  return n === null ? "—" : money(n);
}
function dlDate(iso) {
  if (!iso) return "—";
  const raw = String(iso).slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : dlEsc(raw);
}
function dealsListPdfFilename(day) {
  return "Juffali-Deals-" + ownerCodeFile() + "-" + day;
}
function dlFiltersText(filters) {
  const f = filters || [];
  return f.length ? f.join(" · ") : "كل الديلات المعروضة (بدون تصفية)";
}
/*
  options: { deals, day, filters: [labels], includeClosed }
*/

function dlAmount(value) {
  const n = numOrNull(value);
  return n === null ? "—" : MONEY.format(Number(n));
}
function buildDealsListReportHtml(state, options) {
  const opts = options || {};
  const lists = state.lists;
  const day = opts.day || todayISO();
  const deals = (opts.deals || state.deals).slice();
  const totals = xlDealTotals(deals);
  const hasValues = deals.some((deal) => dealPriceBefore(deal) !== null || numOrNull(deal.amountPaid) !== null);
  const vt = vatTotals(deals);
  const vcell = (b) => `<td class="num">${dlEsc(dlAmount(b.before))}</td><td class="num">${dlEsc(dlAmount(b.vat))}</td><td class="num">${dlEsc(dlAmount(b.total))}</td>`;

  const kpis = [
    ["عدد الديلات", String(totals.count), ""],
    ["عدد الشاحنات", String(totals.trucks), ""],
  ];
  if (hasValues) {
    kpis.push(["السعر قبل الضريبة", money(vt.before), ""]);
    kpis.push([`ضريبة القيمة المضافة ${Math.round(VAT_RATE * 100)}%`, money(vt.vat), ""]);
    kpis.push(["الإجمالي شامل الضريبة", money(vt.total), ""]);
    kpis.push(["المدفوع", money(totals.paid), ""]);
    kpis.push(["المتبقي", money(totals.balance), ""]);
  }
  const kpiHtml = kpis.map(([label, value, sub]) => `<article class="kpi"><span>${dlEsc(label)}</span><strong>${dlEsc(value)}</strong>${sub ? `<em>${dlEsc(sub)}</em>` : ""}</article>`).join("");

  const stageOrder = (lists.stages || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const stageRows = [];
  stageOrder.forEach((stage) => {
    const group = deals.filter((deal) => deal.stageId === stage.id);
    if (!group.length) return;
    const t = xlDealTotals(group);
    stageRows.push(`<tr><td><span class="stage-badge"><span class="sb-label">${dlEsc(stageShortLabel(lists, stage.id))}</span></span></td><td class="num">${t.count}</td><td class="num">${t.trucks}</td>${hasValues ? vcell(vatTotals(group)) + `<td class="num">${dlEsc(dlAmount(t.balance))}</td>` : ""}</tr>`);
  });
  const unknownStage = deals.filter((deal) => !stageById(lists, deal.stageId));
  if (unknownStage.length) {
    const t = xlDealTotals(unknownStage);
    stageRows.push(`<tr><td>مرحلة غير محددة</td><td class="num">${t.count}</td><td class="num">${t.trucks}</td>${hasValues ? vcell(vatTotals(unknownStage)) + `<td class="num">${dlEsc(dlAmount(t.balance))}</td>` : ""}</tr>`);
  }

  const rows = deals.map((deal, index) => {
    const trucks = deal.trucks || [];
    const vins = trucks.map((t) => t.vin).filter(Boolean);
    const models = [...new Set(trucks.map((t) => [t.truckType, [t.model, t.year].filter(Boolean).join(" ")].filter(Boolean).join(" · ")).filter(Boolean))];
    const c = stageCompact(lists, deal);
    const stageDate = deal.stageEnteredAt ? dlDate(deal.stageEnteredAt) : "—";
    const extraDates = [];
    if (deal.expectedInvoiceDate) extraDates.push("توقع الفاتورة: " + dlDate(deal.expectedInvoiceDate));
    if (deal.holdExpiry) extraDates.push("انتهاء الحجز: " + dlDate(deal.holdExpiry));
    return `<tr>
      <td class="num">${index + 1}</td>
      <td class="dl-company">${dlEsc(customerName(lists, deal.customerId))}</td>
      <td class="num">${trucks.length}</td>
      <td class="dl-vins" dir="ltr">${vins.length ? vins.map((v) => dlEsc(v)).join("<br>") : "—"}</td>
      <td>${models.length ? models.map((m) => dlEsc(m)).join("<br>") : "—"}</td>
      <td>${dlEsc(trackMeta(deal.track).name)}</td>
      <td class="dl-stage"><span class="stage-badge"><span class="sb-label">${dlEsc(c.label)}</span></span>${c.progress ? `<div class="sb-prog dl-prog">${dlEsc(c.progress)}</div>` : ""}</td>
      <td class="num">${dlEsc(stageDate)}${extraDates.length ? `<div class="dl-sub">${extraDates.map(dlEsc).join("<br>")}</div>` : ""}</td>
      ${hasValues ? vcell(vatBreakdown(deal)) + `<td class="num">${dlEsc(dlAmount(deal.amountPaid))}</td><td class="num">${dlEsc(dlAmount(balanceOf(deal)))}</td>` : ""}
    </tr>`;
  }).join("") || `<tr><td colspan="${hasValues ? 13 : 8}">لا توجد ديلات مطابقة.</td></tr>`;

  return `<article class="paper report deals-list-report" id="deals-list-report">
    <header class="report-head">
      <div class="wordmark"><span class="en">JuffaliTrucks</span></div>
      <div class="report-meta">
        <h1>قائمة الديلات — تقرير</h1>
        <p><strong>${dlEsc(dlOwner())}</strong> · التاريخ: ${dlEsc(formatDate(day))}</p>
      </div>
    </header>
    <div class="report-accent"></div>
    <p class="dl-filters">النطاق: ${dlEsc(dlFiltersText(opts.filters))}</p>
    <section class="kpis report-kpis dl-kpis">${kpiHtml}</section>

    <h2>الديلات حسب المرحلة</h2>
    <div class="table-wrap"><table class="rt dl-stages"><thead><tr><th>المرحلة</th><th>عدد الديلات</th><th>الشاحنات</th>${hasValues ? "<th>السعر قبل الضريبة (ر.س)</th><th>ضريبة القيمة المضافة 15%</th><th>الإجمالي شامل الضريبة (ر.س)</th><th>المتبقي (ر.س)</th>" : ""}</tr></thead><tbody>${stageRows.join("") || `<tr><td colspan="${hasValues ? 5 : 3}">لا بيانات.</td></tr>`}</tbody></table></div>

    <h2 class="dl-details-head">تفاصيل الديلات (${deals.length})</h2>
    <div class="table-wrap"><table class="rt dl-deals">${hasValues ? `<colgroup><col style="width:3%"><col style="width:12%"><col style="width:4%"><col style="width:14%"><col style="width:10%"><col style="width:6%"><col style="width:8%"><col style="width:8%"><col style="width:9.5%"><col style="width:7%"><col style="width:8.5%"><col style="width:5%"><col style="width:5%"></colgroup>` : `<colgroup><col style="width:4%"><col style="width:20%"><col style="width:8%"><col style="width:20%"><col style="width:16%"><col style="width:9%"><col style="width:12%"><col style="width:11%"></colgroup>`}<thead><tr>
      <th>#</th><th>الشركة / العميل</th><th>الشاحنات</th><th>أرقام الهياكل (VIN)</th><th>الموديل</th><th>المسار</th><th>المرحلة</th><th>تاريخ المرحلة</th>${hasValues ? "<th>السعر قبل الضريبة (ر.س)</th><th>ضريبة القيمة المضافة 15%</th><th>الإجمالي شامل الضريبة (ر.س)</th><th>المدفوع (ر.س)</th><th>المتبقي (ر.س)</th>" : ""}
    </tr></thead><tbody>${rows}</tbody></table></div>
    <footer class="report-foot"><span>سري — للاستخدام الداخلي</span><span>JuffaliTrucks · ${dlEsc(ownerCode())}</span></footer>
  </article>`;
}


/* ===================================================================
   Manager report — export language (Arabic / English), Excel, PDF, Print
   The report language is independent of the interface language. Default: Arabic when the UI is Arabic, otherwise English.
   =================================================================== */
const RPT_LANG_KEY = "juffali.report.lang";
function reportLang() {
  let v = null;
  try { v = localStorage.getItem(RPT_LANG_KEY); } catch (e) { /* storage blocked */ }
  if (v === "ar" || v === "en") return v;
  return (window.I18N && I18N.lang === "ar") ? "ar" : "en";
}
function setReportLang(lang) {
  if (lang !== "ar" && lang !== "en") return;
  try { localStorage.setItem(RPT_LANG_KEY, lang); } catch (e) { /* ignore */ }
}

/* Arabic -> English using the same dictionary as the UI layer (i18n-dict.js), independent of the current UI language. */
const RPT_RUN = /[\u0600-\u06FF]+(?:[ \u00A0.\u060C:\u061F\-\u2013\/\u00B7\u2026!]*[\u0600-\u06FF]+)*[.:\u061F\u2026!]*/g;
const RPT_DIAC = /[\u064B-\u0652\u0670\u0640]/g;
const RPT_SAFE = new Set(["بانتظار", "العميل", "يوماً", "يوم", "يومان", "أيام", "وحدة", "وحدات", "شاحنة", "شاحنات", "دفعة", "أو", "في", "من", "إلى", "الفاتورة", "الكاملة", "فقط"]);
function rptLook(key) {
  const d = window.I18N_DICT && window.I18N_DICT[key.replace(RPT_DIAC, "")];
  return d ? d[0] : undefined;
}
function rptRun(run) {
  const hit = rptLook(run);
  if (hit !== undefined) return hit;
  if (run.indexOf(" \u00B7 ") > 0) return run.split(" \u00B7 ").map(rptRun).join(" \u00B7 ");
  const words = run.split(" ");
  if (words.length < 2) return run;
  const out = [];
  let i = 0, any = false;
  while (i < words.length) {
    let done = false;
    for (let n = Math.min(8, words.length - i); n >= (RPT_SAFE.has(words[i]) ? 1 : 2); n--) {
      const h = rptLook(words.slice(i, i + n).join(" "));
      if (h !== undefined) { out.push(h); i += n; done = true; any = true; break; }
    }
    if (!done) { out.push(words[i]); i++; }
  }
  return any ? out.join(" ") : run;
}
/* lang "ar" returns the text untouched; "en" translates every known Arabic phrase (works on plain text and on HTML strings). */
function rptSeg(seg, keepFreeText) {
  if (!/[\u0600-\u06FF]/.test(seg)) return seg;
  const out = seg.replace(RPT_RUN, (m, offset) => {
    let t = rptRun(m);
    if (t === m) return m;
    if (m === "و" && (/\S/.test(seg.charAt(offset - 1)) || /\S/.test(seg.charAt(offset + 1)))) return m;
    const prev = seg.slice(0, offset).replace(/\s+$/, "").slice(-1);
    if ((prev === "" || prev === ">") && /^[a-z]/.test(t)) t = t.charAt(0).toUpperCase() + t.slice(1);
    return t;
  });
  /* long free text typed by the user (deal notes) that cannot be translated fully stays as written, instead of a half-translated mix */
  if (keepFreeText && /[\u0600-\u06FF]/.test(out) && seg.trim().split(/\s+/).length >= 6) return seg;
  return out;
}
function rptTr(str, lang) {
  if (lang !== "en" || typeof str !== "string" || !/[\u0600-\u06FF]/.test(str)) return str;
  if (str.indexOf("<") < 0) return rptSeg(str, true);
  return str.split(/(<[^>]*>)/).map((p) => (p.charAt(0) === "<" ? rptSeg(p, false) : rptSeg(p, true))).join("");
}

/* Translate an ExcelJS workbook to the report language and flip its direction. Arabic keeps the original RTL sheets. */
function rptTranslateWorkbook(wb, lang) {
  if (lang !== "en" || !wb || typeof wb.eachSheet !== "function") return;
  const used = new Set();
  wb.eachSheet((ws) => {
    ws.eachRow({ includeEmpty: true }, (row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (typeof cell.value === "string") cell.value = rptTr(cell.value, lang);
        const al = cell.alignment;
        if (al && al.horizontal === "right") cell.alignment = Object.assign({}, al, { horizontal: "left" });
      });
    });
    if (ws.views && ws.views.length) ws.views.forEach((v) => { v.rightToLeft = false; });
    let name = rptTr(ws.name, lang).replace(/[\\\/\?\*\[\]:]/g, " ").trim().slice(0, 31);
    if (name && name !== ws.name && !used.has(name.toLowerCase())) { try { ws.name = name; } catch (e) { /* keep the original name */ } }
    used.add(ws.name.toLowerCase());
  });
}

async function downloadManagerReportWorkbook(state, day) {
  const lang = reportLang();
  const sc = rptScope(state), o = rptOpts();
  const shown = sc.deals.filter((d) => (sc.isCompleted(d) ? o.sections.completed : o.sections.active));
  const skip = [];
  if (!o.sections.summary) skip.push("الملخص");
  if (!o.sections.active && !o.sections.completed) skip.push("الديلات", "الشاحنات");
  if (!o.sections.prospects) skip.push("المحتملين");
  if (!o.sections.forecast) skip.push("التوقع");
  const drop = [];
  RPT_COLS.forEach((c) => { if (!o.cols[c.k]) c.x.forEach((h) => drop.push(h)); });
  const wb = buildProfessionalWorkbook(sc.state, day, { deals: shown, summaryDeals: sc.deals, skipSheets: skip, dropDealHeaders: drop });
  if (!wb) { toast("تعذر تحميل مكتبة Excel"); return; }
  if (!wb.worksheets.length) { toast(rptT("noSections")); return; }
  const pt = rptPeriodText("ar");
  if (pt) wb.eachSheet((ws) => { try { const c = ws.getCell("A2"); c.value = String(c.value) + " · " + pt; } catch (e) { /* ignore */ } });
  rptTranslateWorkbook(wb, lang);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "Juffali-Manager-Report-" + ownerCodeFile() + "-" + day + "-" + lang.toUpperCase() + ".xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

/* Print / Save-as-PDF of the formatted report only (the app's print stylesheet hides navigation and buttons).
   The page footer text and the document title (= the saved PDF file name) follow the report language. */
function printManagerReport(kind) {
  const paper = document.getElementById("report-paper");
  if (!paper) return;
  const lang = reportLang();
  const day = todayISO();
  let style = document.getElementById("i18n-page-style");
  if (!style) { style = document.createElement("style"); style.id = "i18n-page-style"; document.head.appendChild(style); }
  if (!window.__rptSaved) window.__rptSaved = { title: document.title, css: style.textContent };
  style.textContent = lang === "en"
    ? '@page { @bottom-center { content: "Page " counter(page) " of " counter(pages); } @bottom-right { content: "Confidential — internal use"; } }'
    : '@page { @bottom-center { content: "صفحة " counter(page) " من " counter(pages); } @bottom-right { content: "سري — للاستخدام الداخلي"; } }';
  document.title = "Juffali-Manager-Report-" + ownerCodeFile() + "-" + day + "-" + lang.toUpperCase();
  document.documentElement.setAttribute("data-printing", kind || "print");
  const restore = () => {
    if (window.__rptSaved) { document.title = window.__rptSaved.title; style.textContent = window.__rptSaved.css; window.__rptSaved = null; }
    document.documentElement.removeAttribute("data-printing");
    window.removeEventListener("afterprint", restore);
  };
  window.addEventListener("afterprint", restore);
  window.print();
}

/* styles for the report toolbar and for a report whose direction differs from the interface direction */
(function () {
  const css = [
    ".rpt-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; }",
    ".rpt-langbox { display: inline-flex; align-items: center; gap: 8px; color: var(--muted); font-size: 0.9rem; }",
    ".rpt-lang button { min-width: 78px; }",
    ".report[dir=\"ltr\"] { direction: ltr; text-align: left; }",
    ".report[dir=\"rtl\"] { direction: rtl; text-align: right; }",
    ".report[dir=\"ltr\"] .report-meta { text-align: right; }",
    ".report[dir=\"rtl\"] .report-meta { text-align: left; }",
    ".report[dir=\"ltr\"] .report-accent { background: linear-gradient(to right, #ee7203, #ee7203 70%, #030304); }",
    ".report[dir=\"ltr\"] table.rt td { text-align: left; }",
    ".report[dir=\"rtl\"] table.rt td { text-align: right; }",
    ".report table.rt td.num, .report table.rt th.num { text-align: center; }",
  ].join("\n");
  const el = document.createElement("style");
  el.id = "rpt-style";
  el.textContent = css;
  document.head.appendChild(el);
})();


/* =====================================================================
   Manager report controls: date range, section / column toggles, row exclusion.
   One source of truth (rptScope + rptOpts) used by the on-screen preview, Print, PDF and Excel.
   ===================================================================== */
const RPT_OPTS_KEY = "juffali.report.opts";
const RPT_RANGE_KEY = "juffali.report.range";
const RPT_EXCL_KEY = "juffali.report.excl";
const RPT_SECTIONS = [
  { k: "kpis", ar: "المؤشرات", en: "KPIs", de: "Kennzahlen" },
  { k: "summary", ar: "ملخص المسارات", en: "Summary by Path", de: "Zusammenfassung nach Pfad" },
  { k: "active", ar: "الديلات النشطة", en: "Active Deals", de: "Aktive Deals" },
  { k: "completed", ar: "الديلات المنتهية أو المسلّمة", en: "Completed / Delivered Deals", de: "Abgeschlossene / gelieferte Deals" },
  { k: "prospects", ar: "العملاء المحتملون", en: "Prospects", de: "Interessenten" },
  { k: "forecast", ar: "التوقع", en: "Forecast", de: "Prognose" },
];
const RPT_COLS = [
  { k: "customer", ar: "العميل", en: "Customer", de: "Kunde", x: ["العميل"] },
  { k: "track", ar: "المسار", en: "Path", de: "Pfad", x: ["المسار"] },
  { k: "stage", ar: "المرحلة", en: "Stage", de: "Phase", x: ["المرحلة", "التقدم"] },
  { k: "price", ar: "السعر قبل الضريبة", en: "Price before VAT", de: "Preis vor MwSt.", x: ["السعر قبل الضريبة"] },
  { k: "vat", ar: "ضريبة القيمة المضافة 15%", en: "VAT 15%", de: "MwSt. 15%", x: ["ضريبة القيمة المضافة 15%"] },
  { k: "total", ar: "الإجمالي شامل الضريبة", en: "Total incl. VAT", de: "Gesamt inkl. MwSt.", x: ["الإجمالي شامل الضريبة"] },
  { k: "paid", ar: "المدفوع", en: "Paid", de: "Bezahlt", x: ["المدفوع (ر.س)"] },
  { k: "balance", ar: "المتبقي", en: "Remaining", de: "Offen", x: ["المتبقي (ر.س)"] },
  { k: "invoice", ar: "توقع الفاتورة", en: "Expected invoice", de: "Erw. Rechnung", x: ["توقع الفاتورة"] },
  { k: "waiting", ar: "بانتظار", en: "Waiting for", de: "Wartet auf", x: ["بانتظار"] },
  { k: "days", ar: "أيام", en: "Days", de: "Tage", x: ["أيام في المرحلة"] },
];
const RPT_UI = {
  title: { ar: "خيارات التقرير", en: "Report options", de: "Berichtsoptionen" },
  from: { ar: "من تاريخ", en: "From", de: "Von" },
  to: { ar: "إلى تاريخ", en: "To", de: "Bis" },
  all: { ar: "الكل", en: "All", de: "Alle" },
  month: { ar: "هذا الشهر", en: "This Month", de: "Dieser Monat" },
  d30: { ar: "آخر 30 يوم", en: "Last 30 Days", de: "Letzte 30 Tage" },
  d7: { ar: "آخر 7 أيام", en: "Last 7 Days", de: "Letzte 7 Tage" },
  sections: { ar: "الأقسام المعروضة", en: "Sections to include", de: "Abschnitte" },
  cols: { ar: "أعمدة جدول الديلات", en: "Deals table columns", de: "Spalten der Deal-Tabelle" },
  colsAll: { ar: "إظهار الكل", en: "Show all", de: "Alle zeigen" },
  excl: { ar: "مستبعد من التقرير", en: "Excluded", de: "Ausgeschlossen" },
  restore: { ar: "استرجاع الكل", en: "Restore all", de: "Alle wiederherstellen" },
  hint: { ar: "الفلترة حسب تاريخ إنشاء الديل / المحتمل. زر × يستبعد الصف من هذا التقرير فقط ولا يحذفه من التطبيق.", en: "Filtered by the deal / prospect created date. The × button removes a row from this report only; nothing is deleted from the app.", de: "Gefiltert nach Erstellungsdatum. Mit × wird eine Zeile nur aus diesem Bericht entfernt, nichts wird gelöscht." },
  period: { ar: "الفترة", en: "Period", de: "Zeitraum" },
  periodTo: { ar: "إلى", en: "to", de: "bis" },
  hideRow: { ar: "استبعاد من التقرير", en: "Exclude from report", de: "Aus Bericht entfernen" },
  noSections: { ar: "لا توجد أقسام محددة للتقرير.", en: "No sections selected for the report.", de: "Keine Abschnitte ausgewählt." },
};
function rptUiLang() {
  const l = (window.I18N && I18N.lang) || "en";
  return l === "ar" || l === "de" ? l : "en";
}
function rptT(key, lang) { const o = RPT_UI[key]; return o ? (o[lang || rptUiLang()] || o.en) : key; }
function rptJson(store, key, fallback) {
  try { const raw = store.getItem(key); if (raw) return JSON.parse(raw); } catch (e) { /* storage blocked */ }
  return fallback;
}
function rptSave(store, key, value) { try { store.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ } }
function rptOpts() {
  const saved = rptJson(localStorage, RPT_OPTS_KEY, {}) || {};
  const sections = {}, cols = {};
  RPT_SECTIONS.forEach((s) => { sections[s.k] = !(saved.sections && saved.sections[s.k] === false); });
  RPT_COLS.forEach((c) => { cols[c.k] = !(saved.cols && saved.cols[c.k] === false); });
  return { sections: sections, cols: cols };
}
function rptSaveOpts(o) { rptSave(localStorage, RPT_OPTS_KEY, o); }
function rptRange() {
  const r = rptJson(sessionStorage, RPT_RANGE_KEY, {}) || {};
  const ok = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : "");
  return { from: ok(r.from), to: ok(r.to), preset: r.preset || "" };
}
function rptSaveRange(r) { rptSave(sessionStorage, RPT_RANGE_KEY, r); }
function rptExcl() {
  const e = rptJson(sessionStorage, RPT_EXCL_KEY, {}) || {};
  return { deals: Array.isArray(e.deals) ? e.deals : [], prospects: Array.isArray(e.prospects) ? e.prospects : [] };
}
function rptSaveExcl(e) { rptSave(sessionStorage, RPT_EXCL_KEY, e); }
/* Local (Riyadh-time) calendar date of a record: the created date, falling back to stage / update time. */
function rptItemDate(item, isDeal) {
  const raw = (item && (item.createdAt || (isDeal ? item.stageEnteredAt : "") || item.updatedAt)) || "";
  if (!raw) return "";
  const s = String(raw);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const t = Date.parse(s);
  if (isNaN(t)) return s.slice(0, 10);
  return new Date(t + 3 * 3600 * 1000).toISOString().slice(0, 10);
}
function rptInRange(date, range) {
  if (!range.from && !range.to) return true;
  if (!date) return true;
  if (range.from && date < range.from) return false;
  if (range.to && date > range.to) return false;
  return true;
}
/* The deals / prospects that make up the report right now: date range applied, excluded rows removed. */
function rptScope(st) {
  const range = rptRange(), excl = rptExcl();
  const dealsIn = (st.deals || []).filter((d) => rptInRange(rptItemDate(d, true), range));
  const prosIn = (st.prospects || []).filter((p) => rptInRange(rptItemDate(p, false), range));
  const exclD = new Set(excl.deals), exclP = new Set(excl.prospects);
  const deals = dealsIn.filter((d) => !exclD.has(d.id));
  const prospects = prosIn.filter((p) => !exclP.has(p.id));
  const isActiveP = (p) => p.status === "active" && !p.archived;
  const excluded = (dealsIn.length - deals.length) + (prosIn.filter(isActiveP).length - prospects.filter(isActiveP).length);
  const lists = st.lists;
  const deliverOrder = (((stageById(lists, "st-deliver") || {}).order) || 140);
  const isCompleted = (d) => isClosed(d, lists) || ((((stageById(lists, d.stageId) || {}).order) || 0) >= deliverOrder);
  return {
    range: range, excluded: excluded, deals: deals, prospects: prospects, isCompleted: isCompleted,
    state: Object.assign({}, st, { deals: deals, prospects: prospects }),
  };
}
function rptPeriodText(lang) {
  const r = rptRange();
  if (!r.from && !r.to) return "";
  const a = r.from || "…", b = r.to || "…";
  return rptT("period", lang) + ": " + a + " " + rptT("periodTo", lang) + " " + b;
}
function rptControlsHtml() {
  const lang = rptUiLang();
  const o = rptOpts(), range = rptRange(), sc = rptScope(state);
  const e = (v) => (typeof esc === "function" ? esc(v) : String(v));
  const chip = (id, label) => '<button type="button" class="rpt-chip' + (range.preset === id ? " on" : "") + '" data-rpt-act="preset" data-v="' + id + '">' + e(label) + "</button>";
  const sec = RPT_SECTIONS.map((s) => '<label class="rpt-check"><input type="checkbox" data-rpt-sec="' + s.k + '"' + (o.sections[s.k] ? " checked" : "") + "><span>" + e(s[lang]) + "</span></label>").join("");
  const col = RPT_COLS.map((c) => '<label class="rpt-check"><input type="checkbox" data-rpt-col="' + c.k + '"' + (o.cols[c.k] ? " checked" : "") + "><span>" + e(c[lang]) + "</span></label>").join("");
  const pill = sc.excluded > 0 ? '<span class="rpt-pill">' + e(rptT("excl", lang)) + ": " + sc.excluded + ' · <button type="button" class="rpt-restore" data-rpt-act="restore">' + e(rptT("restore", lang)) + "</button></span>" : "";
  return '<section class="rpt-controls no-print" data-i18n-skip dir="' + (lang === "ar" ? "rtl" : "ltr") + '" lang="' + lang + '">' +
    '<div class="rpt-row"><strong class="rpt-title">' + e(rptT("title", lang)) + "</strong>" + pill + "</div>" +
    '<div class="rpt-row rpt-dates">' +
      '<label class="rpt-date"><span>' + e(rptT("from", lang)) + '</span><input type="date" data-rpt-date="from" value="' + e(range.from) + '"></label>' +
      '<label class="rpt-date"><span>' + e(rptT("to", lang)) + '</span><input type="date" data-rpt-date="to" value="' + e(range.to) + '"></label>' +
      '<div class="rpt-chips">' + chip("all", rptT("all", lang)) + chip("month", rptT("month", lang)) + chip("d30", rptT("d30", lang)) + chip("d7", rptT("d7", lang)) + "</div>" +
    "</div>" +
    '<div class="rpt-group"><span class="rpt-label">' + e(rptT("sections", lang)) + '</span><div class="rpt-checks">' + sec + "</div></div>" +
    '<details class="rpt-group rpt-colsbox" data-rpt-det' + (rptJson(sessionStorage, "juffali.report.det", false) ? " open" : "") + '><summary>' + e(rptT("cols", lang)) + '</summary><div class="rpt-checks">' + col + '</div><button type="button" class="rpt-chip" data-rpt-act="cols-all">' + e(rptT("colsAll", lang)) + "</button></details>" +
    '<p class="rpt-hint">' + e(rptT("hint", lang)) + "</p></section>";
}
function rptRerender() {
  const y = window.scrollY;
  if (typeof render === "function") render({ force: true });
  window.scrollTo(0, y);
}
function rptPresetRange(id) {
  const today = todayISO();
  if (id === "month") return { from: today.slice(0, 8) + "01", to: today, preset: id };
  const back = (n) => { const d = new Date(today + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  if (id === "d30") return { from: back(29), to: today, preset: id };
  if (id === "d7") return { from: back(6), to: today, preset: id };
  return { from: "", to: "", preset: "all" };
}
document.addEventListener("click", (ev) => {
  const t = ev.target && ev.target.closest ? ev.target.closest("[data-rpt-act]") : null;
  if (!t) return;
  const act = t.getAttribute("data-rpt-act");
  if (act === "preset") rptSaveRange(rptPresetRange(t.getAttribute("data-v")));
  else if (act === "restore") rptSaveExcl({ deals: [], prospects: [] });
  else if (act === "cols-all") { const o = rptOpts(); RPT_COLS.forEach((c) => { o.cols[c.k] = true; }); rptSaveOpts(o); }
  else if (act === "exclude") {
    const ex = rptExcl(), list = t.getAttribute("data-kind") === "prospect" ? ex.prospects : ex.deals, id = t.getAttribute("data-id");
    if (id && list.indexOf(id) < 0) list.push(id);
    rptSaveExcl(ex);
  } else return;
  rptRerender();
});
document.addEventListener("change", (ev) => {
  const t = ev.target;
  if (!t || !t.getAttribute) return;
  if (t.hasAttribute("data-rpt-date")) {
    const r = rptRange();
    r[t.getAttribute("data-rpt-date")] = t.value || "";
    r.preset = "";
    if (r.from && r.to && r.from > r.to) { const x = r.from; r.from = r.to; r.to = x; }
    rptSaveRange(r);
  } else if (t.hasAttribute("data-rpt-sec")) {
    const o = rptOpts(); o.sections[t.getAttribute("data-rpt-sec")] = !!t.checked; rptSaveOpts(o);
  } else if (t.hasAttribute("data-rpt-col")) {
    const o = rptOpts(); o.cols[t.getAttribute("data-rpt-col")] = !!t.checked; rptSaveOpts(o);
  } else return;
  rptRerender();
});
document.addEventListener("toggle", (ev) => { const t = ev.target; if (t && t.hasAttribute && t.hasAttribute("data-rpt-det")) rptSave(sessionStorage, "juffali.report.det", !!t.open); }, true);
