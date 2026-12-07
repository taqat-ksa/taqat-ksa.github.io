/* تصدير Excel احترافي (ExcelJS مضمّن محلياً) — لا يحتوي أي بيانات بداية؛ يصدّر بيانات المستخدم فقط. */

const XL_ORANGE = "FFEE7203";
const XL_DARK = "FF030304";
const XL_ZEBRA = "FFF6F1EB";
const XL_LINE = "FFD9D0C6";
const XL_TITLE = "JuffaliTrucks | شاحنات الجفالي — متابعة الديلات";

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

  // صف فرعي: التاريخ و WR - ME
  const sub = ws.addRow([(subtitle ? subtitle + " · " : "") + "تاريخ التصدير: " + day + " · WR - ME"]);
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
    price += numOrNull(deal.price) || 0;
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
  wb.creator = "JuffaliTrucks — WR - ME";
  wb.created = new Date();

  const deals = (opts.deals || state.deals).slice();
  const openDeals = deals.filter((deal) => !isClosed(deal, lists));

  // ===== الملخص =====
  const summaryRows = [];
  const k = summarize(state, day);
  summaryRows.push(["مؤشرات", "ديلات مؤكدة نشطة", k.confirmedCount, "", k.confirmedValue, k.confirmedPaid, k.confirmedBalance]);
  summaryRows.push(["مؤشرات", "عملاء محتملون نشطون", k.prospectCount, "", Math.round(k.weighted), "", ""]);
  summaryRows.push(["", "", "", "", "", "", ""]);

  const stageOrder = (lists.stages || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  stageOrder.forEach((stage) => {
    const group = openDeals.filter((deal) => deal.stageId === stage.id);
    if (!group.length) return;
    const t = xlDealTotals(group);
    summaryRows.push(["حسب المرحلة", stageShortLabel(lists, stage.id), t.count, t.trucks, t.price, t.paid, t.balance]);
  });
  summaryRows.push(["", "", "", "", "", "", ""]);
  xlGroupBy(openDeals, (deal) => listName(lists.paymentTypes, deal.paymentTypeId, "غير محدد")).forEach((group, key) => {
    const t = xlDealTotals(group);
    summaryRows.push(["حسب نوع الدفع", key, t.count, t.trucks, t.price, t.paid, t.balance]);
  });
  summaryRows.push(["", "", "", "", "", "", ""]);
  xlGroupBy(openDeals, (deal) => deal.track === "cash" ? "كاش" : listName(lists.financeCompanies, deal.financeCompanyId, trackMeta(deal.track).name)).forEach((group, key) => {
    const t = xlDealTotals(group);
    summaryRows.push(["حسب جهة التمويل", key, t.count, t.trucks, t.price, t.paid, t.balance]);
  });
  summaryRows.push(["", "", "", "", "", "", ""]);
  ["high", "medium", "low"].forEach((p) => {
    const group = openDeals.filter((deal) => (deal.priority || "medium") === p);
    if (!group.length) return;
    const t = xlDealTotals(group);
    summaryRows.push(["حسب الأولوية", priorityName(p), t.count, t.trucks, t.price, t.paid, t.balance]);
  });
  xlAddTable(wb, "الملخص", [
    { header: "التصنيف", width: 18 },
    { header: "البند", width: 30 },
    { header: "عدد الديلات", width: 13, type: "int" },
    { header: "عدد الشاحنات", width: 13, type: "int" },
    { header: "القيمة (ر.س)", width: 16, type: "money" },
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
      xlNum(deal.price),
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
  xlAddTable(wb, "الديلات", [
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
    { header: "السعر (ر.س)", width: 14, type: "money" },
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
        truck.model || "",
        truck.year || "",
        truck.color || "",
        listName(lists.locations, truck.locationId, ""),
        listName(lists.ctStatuses, truck.ctStatusId, ""),
      ]);
    });
  });
  xlAddTable(wb, "الشاحنات", [
    { header: "#", width: 5, type: "int" },
    { header: "العميل", width: 32 },
    { header: "المرحلة", width: 16 },
    { header: "رقم الهيكل", width: 22 },
    { header: "رقم الستوك", width: 14 },
    { header: "الموديل", width: 18 },
    { header: "السنة", width: 10 },
    { header: "اللون", width: 12 },
    { header: "الموقع", width: 14 },
    { header: "C.T", width: 13 },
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
  xlAddTable(wb, "المحتملين", [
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
  xlAddTable(wb, "التوقع", [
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
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "Juffali-Deals-WR-ME-" + day + ".xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
