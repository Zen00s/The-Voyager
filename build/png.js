// Minimaler PNG-Schreiber (RGBA, 8 Bit), ohne Abhängigkeiten.
const zlib = require('zlib'), fs = require('fs'), path = require('path');
const chunk = (t, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), b = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([l, b, c]); };
exports.Img = class { constructor(w, h) { this.w = w; this.h = h; this.d = Buffer.alloc(w * h * 4); }
  set(x, y, r, g, b, a) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; [r, g, b, a].forEach((v, k) => this.d[i + k] = Math.max(0, Math.min(255, Math.round(v)))); }
  get(x, y) { const i = (y * this.w + x) * 4; return this.d.subarray(i, i + 4); }
  save(f) { fs.mkdirSync(path.dirname(f), { recursive: true }); const s = this.w * 4, raw = Buffer.alloc((s + 1) * this.h); for (let y = 0; y < this.h; y++) this.d.copy(raw, y * (s + 1) + 1, y * s, (y + 1) * s);
    const h = Buffer.alloc(13); h.writeUInt32BE(this.w, 0); h.writeUInt32BE(this.h, 4); h[8] = 8; h[9] = 6;
    fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])); } };
exports.rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const H = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
// Wertrauschen; px = Periode in x (für nahtlose Winkel)
exports.noise = (x, y, s, px = 1 << 20) => { const X = Math.floor(x), Y = Math.floor(y), m = v => v * v * (3 - 2 * v), u = m(x - X), v = m(y - Y), w = k => ((k % px) + px) % px;
  return (H(w(X), Y, s) * (1 - u) + H(w(X + 1), Y, s) * u) * (1 - v) + (H(w(X), Y + 1, s) * (1 - u) + H(w(X + 1), Y + 1, s) * u) * v; };
