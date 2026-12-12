/* qr.js — tiny self-contained QR Code generator (byte mode, ECC level M, versions 1–10).
   Runs entirely in the browser: the TOTP secret is never sent to any external QR service.
   Usage: QR.svg("otpauth://totp/...", { scale: 5 }) -> SVG markup string ("" if too long). */
(function () {
  "use strict";

  // ---- GF(256) ----
  var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function gmul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }

  function rsGenerator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1).fill(0);
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gmul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }
  function rsRemainder(data, degree) {
    var gen = rsGenerator(degree);
    var res = new Array(degree).fill(0);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ res.shift();
      res.push(0);
      for (var j = 0; j < degree; j++) res[j] ^= gmul(gen[j + 1], factor);
    }
    return res;
  }

  // version: [ec codewords per block, [[block count, data codewords per block], ...]] for level M
  var EC_M = {
    1: [10, [[1, 16]]], 2: [16, [[1, 28]]], 3: [26, [[1, 44]]], 4: [18, [[2, 32]]], 5: [24, [[2, 43]]],
    6: [16, [[4, 27]]], 7: [18, [[4, 31]]], 8: [22, [[2, 38], [2, 39]]], 9: [22, [[3, 36], [2, 37]]], 10: [26, [[4, 43], [1, 44]]],
  };
  var ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };

  function dataCodewords(v) { var s = 0; EC_M[v][1].forEach(function (g) { s += g[0] * g[1]; }); return s; }

  function utf8Bytes(str) {
    var out = [], enc = new TextEncoder().encode(str);
    for (var i = 0; i < enc.length; i++) out.push(enc[i]);
    return out;
  }

  function encodeData(bytes, version) {
    var bits = [];
    function put(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4);                                   // byte mode
    put(bytes.length, version < 10 ? 8 : 16);    // char count
    bytes.forEach(function (b) { put(b, 8); });
    var capacity = dataCodewords(version) * 8;
    put(0, Math.min(4, capacity - bits.length));
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; cw.push(b); }
    for (var pad = 0xec; cw.length < dataCodewords(version); pad ^= 0xec ^ 0x11) cw.push(pad);
    return cw;
  }

  function interleave(cw, version) {
    var ecLen = EC_M[version][0], blocks = [], pos = 0;
    EC_M[version][1].forEach(function (g) {
      for (var i = 0; i < g[0]; i++) { var d = cw.slice(pos, pos + g[1]); pos += g[1]; blocks.push({ d: d, e: rsRemainder(d, ecLen) }); }
    });
    var out = [], maxD = Math.max.apply(null, blocks.map(function (b) { return b.d.length; }));
    for (var i = 0; i < maxD; i++) blocks.forEach(function (b) { if (i < b.d.length) out.push(b.d[i]); });
    for (var k = 0; k < ecLen; k++) blocks.forEach(function (b) { out.push(b.e[k]); });
    return out;
  }

  // ---- matrix ----
  function newMatrix(size) { var m = []; for (var i = 0; i < size; i++) m.push(new Array(size).fill(null)); return m; }

  function drawFunctionPatterns(mod, fn, version) {
    var size = mod.length;
    function set(x, y, dark) { mod[y][x] = dark; fn[y][x] = true; }
    for (var i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var x = c[0] + dx, y = c[1] + dy, dist = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, dist !== 2 && dist !== 4);
      }
    });
    var pos = ALIGN[version];
    for (var a = 0; a < pos.length; a++) for (var b = 0; b < pos.length; b++) {
      if ((a === 0 && b === 0) || (a === 0 && b === pos.length - 1) || (a === pos.length - 1 && b === 0)) continue;
      for (var dy2 = -2; dy2 <= 2; dy2++) for (var dx2 = -2; dx2 <= 2; dx2++) set(pos[b] + dx2, pos[a] + dy2, Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1);
    }
    drawFormat(mod, fn, 0);
    if (version >= 7) {
      var rem = version;
      for (var k = 0; k < 12; k++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      var bits = (version << 12) | rem;
      for (var n = 0; n < 18; n++) {
        var bit = ((bits >>> n) & 1) === 1, aa = size - 11 + (n % 3), bb = Math.floor(n / 3);
        set(aa, bb, bit); set(bb, aa, bit);
      }
    }
  }
  function drawFormat(mod, fn, mask) {
    var size = mod.length;
    var data = (0 << 3) | mask;          // ECC level M = 0b00
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;
    function set(x, y, dark) { mod[y][x] = dark; fn[y][x] = true; }
    function get(i) { return ((bits >>> i) & 1) === 1; }
    for (var a = 0; a <= 5; a++) set(8, a, get(a));
    set(8, 7, get(6)); set(8, 8, get(7)); set(7, 8, get(8));
    for (var b = 9; b < 15; b++) set(14 - b, 8, get(b));
    for (var c = 0; c < 8; c++) set(size - 1 - c, 8, get(c));
    for (var d = 8; d < 15; d++) set(8, size - 15 + d, get(d));
    set(8, size - 8, true);
  }
  function maskBit(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
      default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    }
  }
  function drawCodewords(mod, fn, cw) {
    var size = mod.length, i = 0, total = cw.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j, upward = ((right + 1) & 2) === 0, y = upward ? size - 1 - vert : vert;
          if (!fn[y][x] && i < total) { mod[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
        }
      }
    }
  }
  function applyMask(mod, fn, mask) {
    for (var y = 0; y < mod.length; y++) for (var x = 0; x < mod.length; x++) if (!fn[y][x] && maskBit(mask, x, y)) mod[y][x] = !mod[y][x];
  }
  function penalty(mod) {
    var size = mod.length, p = 0, dark = 0;
    function line(get) {
      for (var a = 0; a < size; a++) {
        var runColor = false, runLen = 0, hist = [0, 0, 0, 0, 0, 0, 0];
        for (var b = 0; b < size; b++) {
          var c = get(a, b);
          if (c === runColor) { runLen++; if (runLen === 5) p += 3; else if (runLen > 5) p++; }
          else { addHist(runLen, hist, size); if (!runColor && hist[1] > 0) p += hist[0] * 40; runColor = c; runLen = 1; }
        }
        p += termHist(runColor, runLen, hist, size);
      }
    }
    function addHist(len, hist, size) { if (hist[0] === 0) len += size; hist.pop(); hist.unshift(len); }
    function finder(h) {
      var n = h[1], core = n > 0 && h[2] === n && h[3] === n * 3 && h[4] === n && h[5] === n;
      return (core && h[0] >= n * 4 && h[6] >= n ? 1 : 0) + (core && h[6] >= n * 4 && h[0] >= n ? 1 : 0);
    }
    function termHist(color, len, hist, size) { if (color) { addHist(len, hist, size); len = 0; } len += size; addHist(len, hist, size); return finder(hist); }
    line(function (a, b) { return mod[a][b]; });
    line(function (a, b) { return mod[b][a]; });
    for (var y = 0; y < size - 1; y++) for (var x = 0; x < size - 1; x++) {
      var c = mod[y][x];
      if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) p += 3;
    }
    for (var yy = 0; yy < size; yy++) for (var xx = 0; xx < size; xx++) if (mod[yy][xx]) dark++;
    var total = size * size;
    p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
    return p;
  }

  function matrix(text) {
    var bytes = utf8Bytes(String(text)), version = 0;
    for (var v = 1; v <= 10; v++) {
      var countBits = v < 10 ? 8 : 16;
      if (4 + countBits + bytes.length * 8 <= dataCodewords(v) * 8) { version = v; break; }
    }
    if (!version) return null;
    var size = version * 4 + 17;
    var mod = newMatrix(size), fn = [];
    for (var i = 0; i < size; i++) fn.push(new Array(size).fill(false));
    drawFunctionPatterns(mod, fn, version);
    drawCodewords(mod, fn, interleave(encodeData(bytes, version), version));
    var best = 0, bestScore = Infinity, bestMod = null;
    for (var mask = 0; mask < 8; mask++) {
      applyMask(mod, fn, mask);
      drawFormat(mod, fn, mask);
      var score = penalty(mod);
      if (score < bestScore) { bestScore = score; best = mask; bestMod = mod.map(function (r) { return r.slice(); }); }
      applyMask(mod, fn, mask);
    }
    void best;
    return bestMod;
  }

  function svg(text, opts) {
    opts = opts || {};
    var m = matrix(text);
    if (!m) return "";
    var size = m.length, border = opts.border == null ? 4 : opts.border, scale = opts.scale || 5;
    var dim = size + border * 2, path = "";
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (m[y][x]) path += "M" + (x + border) + " " + (y + border) + "h1v1h-1z";
    var px = dim * scale;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim + " " + dim + '" width="' + px + '" height="' + px +
      '" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="100%" height="100%" fill="#ffffff"/><path d="' + path + '" fill="#000000"/></svg>';
  }

  window.QR = { svg: svg, matrix: matrix };
})();
