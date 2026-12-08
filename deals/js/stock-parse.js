/* تحليل ملف Stock Sheet (ExcelJS) إلى صفوف موحّدة — يعمل في المتصفح (ونفس الكود يُختبر في Node). */
(function (root) {
  "use strict";
  const MY_CODE = "WR - MA";
  const REGION_RE = /\b(WR|ER|CR|SR|NR)(?:\s*-\s*|\s+)([A-Z]{2,3})\b/;

  function cellText(value) {
    if (value === null || value === undefined) return "";
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === "number") return String(value);
    if (typeof value === "string") return value;
    if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
    if (typeof value === "object") {
      if (Array.isArray(value.richText)) return value.richText.map((part) => part.text || "").join("");
      if ("result" in value) return cellText(value.result);
      if ("text" in value) return cellText(value.text);
      if ("error" in value) return "";
    }
    return String(value);
  }
  const clean = (text) => String(text || "").replace(/\s+/g, " ").trim();
  const norm = (text) => clean(text).toLowerCase();

  function salespersonFrom(text) {
    const match = REGION_RE.exec(text || "");
    if (!match) {
      const bare = /\b(WR|ER|CR|SR|NR)\s*-\s*$/.exec(clean(text));
      return bare ? bare[1].toUpperCase() : "";
    }
    return match[1].toUpperCase() + " - " + match[2].toUpperCase();
  }
  function customerFromBooking(text) {
    const value = clean(text);
    if (!value) return "";
    if (/stolen|مسروق/i.test(value)) return "";
    const match = /\b(WR|ER|CR|SR|NR)(?:\s*-\s*|\s+)([A-Z]{2,3})?\b|\b(WR|ER|CR|SR|NR)\s*-\s*$/.exec(value);
    let prefix = match ? value.slice(0, match.index) : value;
    prefix = prefix.replace(/[-–\s]+$/, "").trim();
    if (!prefix || /^booking(\s+confirm)?$/i.test(prefix)) return "";
    return prefix;
  }
  function stripCode(text) {
    const value = clean(text);
    const match = REGION_RE.exec(value);
    if (!match) return value;
    const prefix = value.slice(0, match.index).replace(/[-–\s]+$/, "").trim();
    return prefix || value;
  }
  function statusFrom(reservation, booking) {
    const text = clean(booking);
    if (/stolen|مسروق/i.test(text)) return "Hold";
    const res = clean(reservation);
    if (res === "1") return "Done";
    if (res === "-1") return "Pending";
    if (text) return "Pending";
    return "Available";
  }
  function mirrorFrom(notes) {
    for (const note of notes) {
      const value = norm(note);
      if (/m(i)?rror|mrror/.test(value)) return /cam/.test(value) ? "Camera" : (/regular/.test(value) ? "Regular" : clean(note));
    }
    return "";
  }

  function parseSheetRows(name, matrix) {
    // matrix: array of rows; each row array of raw cell values (0-based columns)
    let headerIndex = -1;
    for (let i = 0; i < Math.min(matrix.length, 10); i++) {
      if ((matrix[i] || []).some((cell) => clean(cellText(cell)).toUpperCase() === "VIN")) { headerIndex = i; break; }
    }
    if (headerIndex < 0) return { rows: [] };
    const header = (matrix[headerIndex] || []).map((cell) => norm(cellText(cell)));
    const col = (...names) => {
      for (const wanted of names) {
        const idx = header.findIndex((h) => h === wanted);
        if (idx >= 0) return idx;
      }
      for (const wanted of names) {
        const idx = header.findIndex((h) => h && h.indexOf(wanted) >= 0);
        if (idx >= 0) return idx;
      }
      return -1;
    };
    const c = {
      no: col("no."), vin: col("vin"), type: col("type"), my: col("my"), mileage: col("mileage"), color: col("color"),
      cab: col("cab type"), ct: col("c.t"), truck: col("truck name"), location: col("location"),
      booking: col("temporary booking"), region: col("region booking"), seller: col("seller"),
      bookingDate: col("booking date"), reservation: col("reservation status"), customer: col("customer"),
      partNo: col("part no"), onHold: col("on hold"),
    };
    const noteCols = header.map((h, i) => (/^(note|note 2|notes|customs tags|shipment|aging stock|extended booking)$/.test(h) ? i : -1)).filter((i) => i >= 0);
    const named = new Set(header.map((h, i) => (h ? i : -1)).filter((i) => i >= 0));
    const rows = [];
    for (let r = headerIndex + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const get = (i) => (i >= 0 ? clean(cellText(row[i])) : "");
      const vinRaw = get(c.vin);
      const vin = vinRaw.toUpperCase();
      if (/\s/.test(vinRaw) || vin.length < 11 || vin.length > 20 || !/^[A-Z0-9]+$/.test(vin) || !/\d/.test(vin)) continue;
      const booking = get(c.booking);
      const seller = [get(c.seller), get(c.region)].filter(Boolean).join(" ");
      let customer = get(c.customer);
      if (!customer) {
        for (let i = 0; i < row.length; i++) {
          if (named.has(i)) continue;
          const value = clean(cellText(row[i]));
          if (value && !/^-?\d+(\.\d+)?$/.test(value)) { customer = stripCode(value); break; }
        }
      }
      if (!customer) customer = customerFromBooking(booking) || get(c.onHold);
      const notes = noteCols.map((i) => get(i)).filter(Boolean);
      const mirror = mirrorFrom(notes);
      const otherNotes = notes.filter((n) => !/m(i)?rror|mrror/i.test(n));
      const type = get(c.type);
      const truck = get(c.truck);
      const model = clean([truck, type && truck.indexOf(type) < 0 ? type : ""].filter(Boolean).join(" ")) || type;
      rows.push({
        tab: clean(name),
        vin: vin,
        stockNo: get(c.no),
        model: model,
        type: type,
        year: get(c.my),
        color: get(c.color),
        cab: get(c.cab),
        mirror: mirror,
        mileage: get(c.mileage),
        location: get(c.location),
        ct: get(c.ct),
        status: statusFrom(get(c.reservation), booking),
        booking: booking,
        salesperson: salespersonFrom(booking) || salespersonFrom(seller),
        customer: customer,
        payment: get(c.bookingDate),
        plate: get(c.partNo),
        notes: otherNotes.join(" · "),
      });
    }
    return { rows: rows };
  }

  // ---------- النسخة الخام للشيت (كل الأعمدة الأصلية كما هي في Excel) لعرض «الشيت داخل الموقع» ----------
  function colNumber(letters) {
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n;
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function rawCellText(value) {
    if (value === null || value === undefined) return "";
    if (value instanceof Date) return isNaN(value) ? "" : value.getUTCFullYear() + "-" + pad2(value.getUTCMonth() + 1) + "-" + pad2(value.getUTCDate());
    if (typeof value === "number") return String(value);
    if (typeof value === "string") return value.replace(/\r\n?/g, "\n").trim();
    if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
    if (typeof value === "object") {
      if (Array.isArray(value.richText)) return value.richText.map((part) => part.text || "").join("").replace(/\r\n?/g, "\n").trim();
      if ("result" in value) return rawCellText(value.result);
      if ("text" in value) return rawCellText(value.text);
      if ("error" in value) return "";
    }
    return String(value);
  }
  const headerRowCache = new WeakMap();
  function headerRowOf(ws) {
    if (headerRowCache.has(ws)) return headerRowCache.get(ws);
    let found = 0;
    const limit = Math.min(ws.rowCount || 0, 10);
    for (let r = 1; r <= limit && !found; r++) {
      const row = ws.getRow(r);
      row.eachCell({ includeEmpty: false }, (cell) => { if (rawCellText(cell.value).replace(/\s+/g, " ").trim().toUpperCase() === "VIN") found = r; });
    }
    headerRowCache.set(ws, found);
    return found;
  }
  function rawSheet(ws) {
    const merges = [];
    const covered = new Set();
    for (const ref of (ws.model && Array.isArray(ws.model.merges) ? ws.model.merges : [])) {
      const m = /^\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/.exec(String(ref));
      if (!m) continue;
      const c1 = colNumber(m[1]), r1 = Number(m[2]), c2 = colNumber(m[3]), r2 = Number(m[4]);
      merges.push([r1, c1, r2, c2]);
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) covered.add(r + ":" + c);
    }
    let lastRow = 0, lastCol = 0;
    const grid = {};
    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      row.eachCell({ includeEmpty: false }, (cell, colNumber_) => {
        if (covered.has(rowNumber + ":" + colNumber_)) return; // خلية داخل دمج: القيمة معروضة في أول خلية
        const text = rawCellText(cell.value);
        if (!text) return;
        (grid[rowNumber] = grid[rowNumber] || {})[colNumber_] = text;
        if (!headerRowOf(ws) || rowNumber >= headerRowOf(ws)) lastRow = Math.max(lastRow, rowNumber);
        lastCol = Math.max(lastCol, colNumber_);
      });
    });
    for (const [, , r2, c2] of merges) { if (r2 <= lastRow + 2) lastCol = Math.max(lastCol, Math.min(c2, lastCol)); }
    const rows = [];
    for (let r = 1; r <= lastRow; r++) {
      const arr = [];
      for (let c = 1; c <= lastCol; c++) arr.push((grid[r] && grid[r][c]) || "");
      rows.push(arr);
    }
    let headerRow = 0;
    for (let r = 1; r <= Math.min(rows.length, 10); r++) {
      if (rows[r - 1].some((t) => t.replace(/\s+/g, " ").trim().toUpperCase() === "VIN")) { headerRow = r; break; }
    }
    const widths = [];
    for (let c = 1; c <= lastCol; c++) {
      const col = ws.getColumn(c);
      const w = col && col.width ? col.width : 8.43;
      widths.push(Math.round(Math.min(420, Math.max(34, w * 7 + 10))));
    }
    return { name: clean(ws.name), cols: lastCol, widths: widths, headerRow: headerRow, merges: merges.filter(([r1]) => r1 <= lastRow), rows: rows };
  }
  function extractRawWorkbook(workbook) {
    const sheets = [];
    workbook.eachSheet((ws) => {
      if (ws.state && ws.state !== "visible") return;
      const sheet = rawSheet(ws);
      if (sheet.rows.length && sheet.cols) sheets.push(sheet);
    });
    return { v: 1, sheets: sheets };
  }

  function worksheetMatrix(ws) {
    const matrix = [];
    ws.eachRow({ includeEmpty: true }, (row, rowNumber) => {
      const values = row.values || [];
      const arr = [];
      for (let i = 1; i < values.length; i++) arr.push(values[i]);
      matrix[rowNumber - 1] = arr;
    });
    for (let i = 0; i < matrix.length; i++) if (!matrix[i]) matrix[i] = [];
    return matrix;
  }

  function parseWorkbook(workbook) {
    const all = [];
    const tabs = [];
    workbook.eachSheet((ws) => {
      if (ws.state && ws.state !== "visible") return;
      const result = parseSheetRows(ws.name, worksheetMatrix(ws));
      if (result.rows.length) tabs.push({ name: clean(ws.name), count: result.rows.length });
      all.push(...result.rows);
    });
    return { rows: all, tabs: tabs };
  }

  const api = { MY_CODE, parseWorkbook, extractRawWorkbook, parseSheetRows, salespersonFrom, customerFromBooking, statusFrom, cellText };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.StockParse = api;
})(typeof window !== "undefined" ? window : globalThis);
