// Werkstatt für die Modelle ab 3.0: Quader, Ketten, Kugeln, Leuchtebenen und Texturen. Einheit = 1 Block, vorne = +z (umgerechnet auf Bedrock).
const { Img, rng, noise } = require('./png'), fs = require('fs'), tau = Math.PI * 2, S = 16;
const r2 = v => Math.round(v * 100) / 100 + 0, cl = v => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * cl(t)), add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, k) => a.map(v => v * k), len = a => Math.hypot(...a), norm = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const FACES = ['north', 'south', 'east', 'west', 'up', 'down'], CELL = 64, COLS = 4;
const curve = (P, n) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n * (P.length - 1), i = Math.min(P.length - 2, t | 0), u = t - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; return b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3)); });
// Materialien: (x, y) in 0..63 -> [Farbe, Leuchten 0..1]; der Rand der Kachel ist die Kante des Quaders
const edgeOf = (x, y) => Math.min(x, 63 - x, y, 63 - y);
const mat = {
  solid: (c, em = 1) => (x, y) => [mul(c, .84 + .16 * noise(x / 5, y / 5, 5)), em],
  stone: (base, dark, moss) => (x, y) => { const n = noise(x / 9, y / 9, 3) * .6 + noise(x / 3, y / 3, 4) * .4, crack = Math.abs(noise(x / 11 + 9, y / 11, 8) - .5) < .025; let c = mix(dark, base, n * 1.5 - .15); if (crack) c = mul(dark, .55); if (moss && noise(x / 8 + 40, y / 8, 6) + (20 - y) / 90 > .64) c = mix(moss, mul(moss, .6), noise(x / 2, y / 2, 7)); return [mul(c, edgeOf(x, y) < 3 ? 1.18 : 1), 0]; },
  rune: (base, dark, glow) => (x, y) => { const X = Math.floor(x / 4), Y = Math.floor(y / 4), on = (X === 7 || X === 8) && Y > 2 && Y < 13 || (Y === 4 || Y === 10) && X > 3 && X < 12 || Math.abs(X - 7.5) + Math.abs(Y - 7) < 3.1 && Math.abs(X - 7.5) + Math.abs(Y - 7) > 1.9; return on ? [mix(glow, [255, 255, 255], noise(x / 4, y / 4, 2) * .5), 1] : [mix(dark, base, noise(x / 7, y / 7, 3) * 1.4), 0]; },
  plate: (base, edge, em = .7) => (x, y) => { const e = edgeOf(x, y), n = noise(x / 8, y / 8, 3); return e < 5 ? [mix(edge, base, n * .3), em] : [mix(base, mul(base, 1.9), n * (1 - y / 130)), .1]; },
  scale: (a, b, glow) => (x, y) => { const row = Math.floor(y / 9), X = (x + (row % 2) * 8) % 16 - 8, Y = y % 9, d = Math.hypot(X, Y - 1) / 9; return d > .93 ? [mix(glow, a, .35), .8] : [mix(b, a, d + noise(x / 4, y / 4, 6) * .4), .12]; },
  galaxy: (deep, a, b) => (x, y) => noise(x * 3.3, y * 2.1, 9) > .95 ? [[255, 255, 255], 1] : [mix(deep, mix(a, b, noise(x / 16 + 70, y / 16, 4)), cl(noise(x / 9, y / 9, 7) * 2.2 - .7)), .6],
  veins: (base, vein, w = .05) => (x, y) => { const n = Math.abs(noise(x / 10, y / 10, 12) - .5); return n < w ? [mix(vein, [255, 255, 255], .25), 1] : [mix(base, mul(base, .6), noise(x / 5, y / 5, 8)), .1]; },
  crystal: c => (x, y) => { const f = Math.abs(((x + y * .6) / 21) % 1 - .5) * 2, n = noise(x / 12, y / 12, 6); return [mix(mul(c, .45), mix(c, [255, 255, 255], .7), f * .7 + n * .5 - (edgeOf(x, y) < 3 ? -.4 : .15)), .85]; },
  cloth: (a, b, trim) => (x, y) => { if (trim && y > 56) return [mix(trim, mul(trim, .7), noise(x / 4, y / 4, 2)), .2]; const fold = .5 + .5 * Math.sin(x / 5 + noise(x / 12, y / 24, 4) * 3); return [mix(mix(a, b, fold), mul(a, .5), y / 170 + noise(x / 3, y / 3, 5) * .2), 0]; },
};
/** Baut ein Modell. bones: [Name, Eltern, Drehpunkt]; mats: Material je Name; build(k) setzt Quader und Leuchtebenen. */
function forge(RP, id, { bones, mats, build, fx: glow, size = [8, 8], seed = 5, file = id }) {
  const names = Object.keys(mats), TH = Math.ceil(names.length / COLS) * CELL, R = rng(seed), C = p => [p[0] * S, p[1] * S, -p[2] * S], piv = Object.fromEntries(bones.map(([n, , p = [0, 0, 0]]) => [n, p]));
  const make = () => Object.fromEntries(bones.map(([name, parent, p = [0, 0, 0]]) => [name, { name, ...(parent && { parent }), pivot: C(p).map(r2), cubes: [] }])), B = make(), F = make();
  const uvOf = (m, w, h) => { const i = names.indexOf(m); if (i < 0) throw Error(id + ': Material ' + m); const W = Math.max(14, Math.min(62, w * 2.2)), H = Math.max(14, Math.min(62, h * 2.2)), big = Math.min(w, h) > 5; const [a, b] = big ? [62, 62] : [W, H]; return { uv: [i % COLS * CELL + 1 + Math.floor(R() * (62 - a)), Math.floor(i / COLS) * CELL + 1 + Math.floor(R() * (62 - b))], uv_size: [r2(a), r2(b)] }; };
  const k = { R, rr: (a, b) => a + R() * (b - a), tau, add, mul, sub, norm, cross, curve, piv };
  /** Quader von P nach Q. Drehung als Bedrock-Winkel wie in build/king.js. */
  k.limb = (bn, P, Q, w, d, m, roll = 0) => {
    if (!B[bn]) throw Error(id + ': Knochen ' + bn); const a = C(P), b = C(Q), y = norm(sub(b, a)), ref = Math.abs(y[2]) > .95 ? [1, 0, 0] : [0, 0, 1]; let x = norm(cross(y, ref)), z = cross(x, y); if (roll) { const c = Math.cos(roll), s = Math.sin(roll), X = add(mul(x, c), mul(z, s)); z = add(mul(z, c), mul(x, -s)); x = X; }
    const g = 180 / Math.PI, ry = Math.asin(Math.max(-1, Math.min(1, -x[2]))), rx = Math.atan2(y[2], z[2]), rz = Math.atan2(x[1], x[0]), s = [w * S, len(sub(b, a)), d * S], c = mul(add(a, b), .5);
    B[bn].cubes.push({ origin: sub(c, mul(s, .5)).map(r2), size: s.map(r2), pivot: c.map(r2), rotation: [-rx * g, ry * g, -rz * g].map(r2), uv: Object.fromEntries(FACES.map(f => [f, uvOf(m, f === 'east' || f === 'west' ? s[2] : s[0], f === 'up' || f === 'down' ? s[2] : s[1])])) }); };
  k.box = (bn, x, y, z, w, h, d, m, turn = 0) => k.limb(bn, [x, y - h / 2, z], [x, y + h / 2, z], w, d, m, turn);
  k.cube = (bn, at, s, m) => { const y = norm([k.rr(-1, 1), k.rr(-1, 1), k.rr(-1, 1)]); k.limb(bn, sub(at, mul(y, s / 2)), add(at, mul(y, s / 2)), s, s, m); };
  k.chain = (bn, pts, w, d, m) => { for (let i = 0; i < pts.length - 1; i++) { const u = i / Math.max(1, pts.length - 2); k.limb(typeof bn === 'function' ? bn(u) : bn, pts[i], add(pts[i + 1], mul(sub(pts[i + 1], pts[i]), .12)), typeof w === 'function' ? w(u) : w, typeof d === 'function' ? d(u) : d, typeof m === 'function' ? m(i) : m); } };
  k.ball = (bn, [x, y, z], r, m, n = 6, q = 3) => { for (let i = 0; i < n; i++) { const y0 = -r + 2 * r * i / n, h = 2 * r / n, w = Math.sqrt(r * r - (y0 + h / 2) ** 2); for (let j = 0; j < q; j++) k.limb(bn, [x, y + y0, z], [x, y + y0 + h, z], w * 1.92, w * 2 * Math.tan(Math.PI / q / 2) * .98, typeof m === 'function' ? m(i, j) : m, Math.PI / q * j); } };
  k.spike = (bn, a, dir, l, w, m, tip = m) => { const d = norm(dir); k.limb(bn, a, add(a, mul(d, l * .5)), w, w, m); k.limb(bn, add(a, mul(d, l * .42)), add(a, mul(d, l * .8)), w * .62, w * .62, m); k.limb(bn, add(a, mul(d, l * .74)), add(a, mul(d, l)), w * .3, w * .3, tip); };
  k.ring = (bn, c, r, tilt, n, w, m) => { const N = norm([Math.sin(tilt[1]), Math.cos(tilt[1]) * Math.cos(tilt[0]), Math.sin(tilt[0])]), u = norm(cross(N, [0, 0, 1])), v = cross(u, N), at = b => add(c, add(mul(u, Math.cos(b) * r), mul(v, Math.sin(b) * r))); for (let i = 0; i < n; i++) k.limb(bn, at(i / n * tau), at((i + .94) / n * tau), w, w, typeof m === 'function' ? m(i) : m); return at; };
  /** Leuchtebene: art 0 = Runenring, 1 = Strahlen, 2 = weicher Schein, 3 = Stern. */
  k.glow = (bn, at, s, art, face = 'north') => { const c = C(at), q = s * S, o = { north: [[-q, -q, 0], [q * 2, q * 2, 0]], east: [[0, -q, -q], [0, q * 2, q * 2]], up: [[-q, 0, -q], [q * 2, 0, q * 2]] }[face]; F[bn].cubes.push({ origin: add(c, o[0]).map(r2), size: o[1].map(r2), uv: { [face]: { uv: [(art % 2) * 256, (art >> 1) * 256], uv_size: [256, 256] } } }); };
  build(k); const trim = l => l.map(b => b.cubes.length ? b : (({ cubes, ...x }) => x)(b)), desc = (n, w, h) => ({ identifier: 'geometry.' + n, texture_width: w, texture_height: h, visible_bounds_width: size[0], visible_bounds_height: size[1], visible_bounds_offset: [0, r2(size[1] / 2 - 1), 0] });
  fs.writeFileSync(`${RP}/models/entity/${id}.geo.json`, JSON.stringify({ format_version: '1.12.0', 'minecraft:geometry': [{ description: desc(id, COLS * CELL, TH), bones: trim(Object.values(B)) }, { description: desc(id + '_fx', 512, 512), bones: trim(Object.values(F)) }] }));
  const im = new Img(COLS * CELL, TH); Object.values(mats).forEach((f, i) => { for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const [c, em] = f(x, y); im.set(i % COLS * CELL + x, Math.floor(i / COLS) * CELL + y, ...c, 255 - 250 * em); } }); im.save(`${RP}/textures/voyager/${file}.png`); // niedriges Alpha = selbstleuchtend
  if (glow) halo(`${RP}/textures/voyager/${file}_fx.png`, ...glow); return Object.values(B).reduce((n, b) => n + b.cubes.length, 0);
}
/** Die vier Leuchtbilder eines Wesens in seinen zwei Farben. */
function halo(path, a, b) {
  const im = new Img(512, 512); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const dx = (x - 127.5) / 128, dy = (y - 127.5) / 128, d = Math.hypot(dx, dy), u = (Math.atan2(dy, dx) / tau + 1) % 1; if (d > 1) continue; const put = (X, Y, c, q) => { if (q > .01) im.set(X + x, Y + y, ...c, cl(q) * 235); };
    let q = Math.exp(-(((d - .88) / .07) ** 2)) * .2; for (const [r, w, n] of [[.94, .018, 1], [.86, .024, 40], [.74, .012, 1], [.66, .02, 24]]) if (Math.abs(d - r) < w && (n === 1 || (u * n) % 1 > .38)) q = Math.max(q, .85); if (Math.abs(((u * 8) % 1) - .5) < .025 && d > .66 && d < .94) q = .9; put(0, 0, mix(a, [255, 255, 255], q > .8 ? .35 : 0), q);
    put(256, 0, mix(b, a, 1 - d), Math.pow(noise(u * 36, 1, 5, 36), 2.4) * Math.pow(cl(1 - d), 1.2) * 1.4 + Math.exp(-d * d * 10) * .35); put(0, 256, mix(a, b, d), Math.pow(cl(1 - d), 2.1) * .62);
    const ray = Math.exp(-Math.abs(dx) * 24) * cl(1 - Math.abs(dy)) + Math.exp(-Math.abs(dy) * 24) * cl(1 - Math.abs(dx)); put(256, 256, mix([255, 255, 255], a, d * 1.8), (Math.exp(-d * d * 12) * .8 + ray * .8) * cl((1 - d) / .3)); }
  im.save(path);
}
module.exports = { forge, mat, mix, noise, halo, cl };
