// Erzeugt Prinzessin Elaria (Modell, Texturen).  node build/princess.js VoyagerRP     Bewegungen: PLEA und IDLE unten.
// Einheiten: 16 = 1 Block, vorne = -z. Das Licht ist in die Textur gemalt, damit sie auch nachts am Himmel leuchtet.
const { Img, rng, noise } = require('./png'), tau = Math.PI * 2, r2 = v => Math.round(v * 100) / 100 + 0, cl = v => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, k) => a.map(v => v * k), norm = a => mul(a, 1 / (Math.hypot(...a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const FACES = ['north', 'south', 'east', 'west', 'up', 'down'], SHADE = { north: 0, up: 0, east: 1, west: 1, south: 2, down: 2 };
const starry = (deep, a, b) => (x, y) => { const n = noise(x / 6, y / 6, 7), s = noise(x * 7.3, y * 3.7, 9); return s > .93 ? [[255, 255, 255], 1] : [mix(deep, mix(a, b, noise(x / 9 + 40, y / 9, 4)), cl(n * 1.6 - .35)), 0]; };
const MATS = {
  skin: (x, y) => [mix([255, 226, 208], [246, 204, 188], y / 40 + noise(x / 5, y / 5, 2) * .15), 0],
  hair: (x, y) => { const n = noise(x / 1.7, y / 26, 5); return [mix(mix([150, 132, 226], [226, 222, 255], n), [120, 96, 210], cl(y / 31 - .35) * .5), 0]; },
  hairtip: (x, y) => { const n = noise(x / 1.7, y / 26, 6); return noise(x * 5.1, y * 4.3, 3) > .94 ? [[255, 255, 255], 1] : [mix(mix([110, 84, 206], [190, 170, 255], n), [98, 190, 255], cl(y / 31) * .6), 0]; },
  gown: starry([26, 24, 78], [66, 58, 160], [96, 60, 176]), gownlow: starry([22, 18, 66], [44, 96, 176], [134, 70, 190]),
  silk: (x, y) => [mix([244, 240, 255], [196, 190, 238], noise(x / 2.2, y / 20, 8)), 0],
  gold: (x, y) => [mix([255, 224, 134], [206, 146, 58], noise(x / 4, y / 4, 11)), 0],
  light: () => [[214, 246, 255], 1], gem: (x, y) => [mix([255, 255, 255], [120, 214, 255], cl(Math.hypot(x - 11, y - 9) / 16)), 1],
};
const NAMES = Object.keys(MATS), FACE = [128, 0, 56, 64];

const BONES = [['root'], ['body', 'root', [0, 13, 0]], ['head', 'body', [0, 23.6, 0]], ['arml', 'body', [-3.7, 21.6, 0]], ['forel', 'arml', [-3.9, 16.6, 0]], ['armr', 'body', [3.7, 21.6, 0]], ['forer', 'armr', [3.9, 16.6, 0]], ...[0, 1, 2, 3, 4].flatMap(i => [0, 1, 2].map(k => [`hair${i}_${k}`, k ? `hair${i}_${k - 1}` : 'head', [(i - 2) * 1.6, [30, 21, 14][k], 3.7]])), ...[0, 1, 2, 3].map(i => ['skirt' + i, 'body', [0, 13, 0]]), ...[0, 1, 2].map(i => ['veil' + i, 'body', [(i - 1) * 2.4, 22, 2.2]])];
exports.BONES = BONES; exports.MATERIALS = NAMES;
function model(id = 'princess') {
  const B = Object.fromEntries(BONES.map(([name, parent, pivot = [0, 0, 0]]) => [name, { name, ...(parent && { parent }), pivot, cubes: [] }])), R = rng(7);
  const uvOf = (m, f) => ({ uv: [SHADE[f] * 32 + 1, NAMES.indexOf(m) * 32 + 1], uv_size: [30, 30] });
  const box = (bn, x, y, z, w, h, d, m, more = {}) => { if (!MATS[m]) throw Error(m); const c = { origin: [x - w / 2, y, z - d / 2].map(r2), size: [w, h, d].map(r2), uv: Object.fromEntries(FACES.map(f => [f, uvOf(m, f)])), ...more }; B[bn].cubes.push(c); return c; };
  /** Quader von P nach Q, Winkel wie in build/king.js. */
  const limb = (bn, a, b, w, d, m) => { const y = norm(sub(b, a)), x = norm(cross(y, Math.abs(y[2]) > .95 ? [1, 0, 0] : [0, 0, 1])), z = cross(x, y), g = 180 / Math.PI, c = mul(add(a, b), .5), h = Math.hypot(...sub(b, a));
    box(bn, c[0], c[1] - h / 2, c[2], w, h, d, m, { pivot: c.map(r2), rotation: [-Math.atan2(y[2], z[2]) * g, Math.asin(Math.max(-1, Math.min(1, -x[2]))) * g, -Math.atan2(x[1], x[0]) * g].map(r2) }); };
  // Kopf, Haare, Krone
  const head = box('head', 0, 24, 0, 7, 8, 7, 'skin'); head.uv.north = { uv: FACE.slice(0, 2), uv_size: FACE.slice(2) };
  box('head', 0, 31.4, .2, 7.9, 1.4, 7.9, 'hair'); box('head', 0, 32.6, .5, 6.4, .7, 6.2, 'hair'); box('head', 0, 23.6, 3.7, 7.9, 8.4, 1.3, 'hair');
  for (const s of [-1, 1]) { box('head', s * 3.75, 24.4, 1, .8, 7.4, 6, 'hair'); box('head', s * 4.0, 27.2, -.6, .5, 1.5, 1.3, 'skin'); limb('head', [s * .3, 32.3, -3.7], [s * 2.9, 29.6, -3.8], 1.7, .5, 'hair'); limb('head', [s * 2.2, 32.2, -3.75], [s * 3.8, 27.6, -3.75], 1.5, .6, 'hair');
    limb('head', [s * 3.8, 29, -3.3], [s * 4.1, 21, -3.1], 1.2, .9, 'hair'); limb('head', [s * 4.1, 21.4, -3.1], [s * 3.5, 15, -3], 1, .7, 'hairtip'); box('head', s * 4.35, 25.5, -.6, .4, 1.4, .4, 'light'); }
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.65, out = (i - 2) * .55; for (let k = 0; k < 3; k++) { const y = [30, 21, 14][k]; limb(`hair${i}_${k}`, [x + out * k, y + .4, 3.9 + k * .7], [x + out * (k + 1), y - [9, 7, 7 + (i % 2) * 2][k], 4.6 + k * .7], [1.9, 1.8, 1.3][k], [1.2, 1, .7][k], k < 1 ? 'hair' : 'hairtip'); } }
  for (const [x, z, w, d] of [[0, -4, 8.2, .5], [0, 4.2, 8.2, .5], [-4.1, .1, .5, 8.2], [4.1, .1, .5, 8.2]]) box('head', x, 31.6, z, w, .9, d, 'gold');
  for (const [x, h] of [[0, 3.6], [-1.7, 2.4], [1.7, 2.4], [-3.3, 1.7], [3.3, 1.7]]) { box('head', x, 32.4, -4.05, .55, h, .5, 'gold'); box('head', x, 32.2 + h, -4.05, .9, .9, .7, 'gem', { pivot: [x, 32.65 + h, -4.05], rotation: [0, 0, 45] }); }
  for (const s of [-1, 1]) for (const z of [-1.8, .6, 3]) box('head', s * 4.1, 32.4, z, .5, 1.6, .5, 'gold');
  // Oberkörper: hochgeschlossenes Kleid mit Goldborte, Kragen und Sternbrosche
  box('body', 0, 22.6, 0, 2.3, 1.8, 2.3, 'skin'); box('body', 0, 18.4, 0, 6.2, 4.4, 3.5, 'gown'); box('body', 0, 16, 0, 5.2, 2.6, 3.1, 'gown'); box('body', 0, 13, 0, 4.9, 3.2, 3, 'gown'); box('body', 0, 22.3, 0, 5.4, .7, 3.3, 'silk'); box('body', 0, 22.9, 0, 3.3, .6, 3, 'gold');
  box('body', 0, 13.2, -1.6, 1.8, 9.2, .5, 'silk'); for (const s of [-1, 1]) { limb('body', [s * 2.9, 22.4, -1.85], [s * .9, 14, -1.75], .4, .3, 'gold'); box('body', s * 3.3, 21, 0, 2, 1.9, 3.3, 'silk'); }
  box('body', 0, 12.7, 0, 5.4, .8, 3.5, 'gold'); box('body', 0, 20.6, -1.95, 1.3, 1.3, .5, 'gem', { pivot: [0, 21.25, -1.95], rotation: [0, 0, 45] });
  // Arme mit weiten Seidenärmeln
  for (const [s, a, f] of [[-1, 'arml', 'forel'], [1, 'armr', 'forer']]) { const x = s * 3.95; box(a, x, 16.4, 0, 1.8, 5.4, 1.9, 'gown'); box(a, x, 17, 0, 2.1, .5, 2.2, 'gold'); box(f, x, 11.6, 0, 1.5, 5.2, 1.6, 'skin'); box(f, x, 14.4, .1, 2.3, 2.4, 2.4, 'silk'); box(f, x, 12.7, .4, 2.8, 2, 3, 'silk'); box(f, x, 12.4, .4, 3, .4, 3.2, 'gold'); box(f, x, 10.3, 0, 1.3, 1.5, 1.6, 'skin'); box(f, x, 9.4, 0, 1, 1.1, 1.4, 'skin'); box(f, x - s * .7, 10.6, -.6, .5, 1.2, .5, 'skin'); }
  // Rock: vorne offene Sternenhülle über Seide, bodenlang
  const ring = (n, r, dy, m, cut) => { for (let i = 0; i < n; i++) { const a = i / n * tau, sn = Math.sin(a), cs = -Math.cos(a), bn = 'skirt' + (((a / tau * 4 + .5) | 0) % 4); if (cut && Math.abs(((a + Math.PI) % tau) - Math.PI) < cut) continue; // a = 0 zeigt nach vorn
    const P = [[r[0], 13.2], [r[1], 8.8], [r[2], 4.2], [r[3], dy]].map(([q, y]) => [sn * q, y, cs * q * .92]); for (let k = 0; k < 3; k++) panel(bn, P[k], P[k + 1], a, tau * (r[k + 1]) / n * 1.12, Array.isArray(m) ? m[k] : m); if (m !== 'silk') panel(bn, add(P[3], [0, .7, 0]), add(P[3], [0, -.1, 0]), a, tau * r[3] / n * 1.12, 'gold', .75); } };
  /** Stoffbahn um die Körperachse gedreht: Neigung nach außen, dann Drehung um y. */
  const panel = (bn, p, q, a, w, m, d = .5) => { const c = mul(add(p, q), .5), rad = v => v[0] * Math.sin(a) - v[2] * Math.cos(a), h = Math.hypot(rad(q) - rad(p), q[1] - p[1]) + .25, tilt = Math.atan2(rad(q) - rad(p), p[1] - q[1]) * 180 / Math.PI; box(bn, c[0], c[1] - h / 2, c[2], w, h, d, m, { pivot: c.map(r2), rotation: [r2(-tilt), r2(-a * 180 / Math.PI), 0] }); };
  ring(14, [2.4, 4.2, 5.8, 7.2], .3, 'silk'); ring(16, [2.8, 5, 7, 8.7], .9, ['gown', 'gown', 'gownlow'], .5);
  for (let i = 0; i < 3; i++) { const x = (i - 1) * 2.4; limb('veil' + i, [x * .8, 22.4, 2.3], [x * 1.3, 12, 5.2], 2.7, .3, 'silk'); limb('veil' + i, [x * 1.3, 12.2, 5.2], [x * 2, 1, 10.5], 3.6, .3, 'gownlow'); }
  const body = JSON.parse(JSON.stringify(Object.values(B))); Object.values(B).forEach(b => b.cubes = []);
  B.head.cubes.push({ origin: [-15, 14, 6.4], size: [30, 30, 0], uv: { north: { uv: [0, 0], uv_size: [256, 256] } } }); B.root.cubes.push({ origin: [-13, -13, 0], size: [26, 26, 0], uv: { north: { uv: [256, 0], uv_size: [256, 256] } }, pivot: [0, 0, 0], rotation: [90, 0, 0] });
  const trim = l => l.map(b => b.cubes.length ? b : (({ cubes, ...x }) => x)(b)), desc = (id, w, h) => ({ identifier: 'geometry.' + id, texture_width: w, texture_height: h, visible_bounds_width: 6, visible_bounds_height: 6, visible_bounds_offset: [0, 1, 0] });
  return [{ description: desc(id, 256, 320), bones: trim(body) }, { description: desc(id + '_fx', 512, 256), bones: trim(Object.values(B)) }];
}

/** `tone(Farbe, Material)` färbt um: so entsteht aus derselben Vorlage die verdorbene Elaria. */
function textures(RP, id = 'princess', tone = c => c) {
  const im = new Img(256, 320); Object.values(MATS).forEach((f, m) => { for (let s = 0; s < 3; s++) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const [c, glow] = f(x, y); im.set(s * 32 + x, m * 32 + y, ...(glow ? c : mix(c, [40, 30, 92], [0, .16, .3][s] + (y / 31) * .1)), 255 - 250 * glow); } });
  // Gesicht: 8 Pixel je Einheit, große traurige Augen, schräge Brauen, Tränen
  const [X, Y, W, H] = FACE, put = (x, y, c, a = 255) => im.set(X + Math.round(x), Y + Math.round(y), ...c, a), fill = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = f(x, y); if (c) put(x, y, c); } };
  fill(0, 0, W - 1, H - 1, (x, y) => { let c = MATS.skin(x / 2, y / 2)[0]; const blush = Math.max(...[13, 43].map(q => Math.exp(-(((x - q) / 6) ** 2) - ((y - 43) / 3.6) ** 2))); c = mix(c, [255, 142, 150], blush * .55); return mix(c, [196, 150, 176], y < 12 ? (12 - y) / 22 : cl((y - 58) / 12)); });
  for (const s of [-1, 1]) { const cx = 27.5 + s * 12.5, e = (x, y, rx, ry, ox = 0, oy = 0) => ((x - cx - ox) / rx) ** 2 + ((y - 33 - oy) / ry) ** 2;
    fill(0, 18, W - 1, 46, (x, y) => { const d = e(x, y, 7.4, 8.4); if (d > 1) return; if (e(x, y, 7.4, 8.4, 0, 1.9) > 1 && y < 33) return [44, 26, 74]; const i = e(x, y, 5, 6.6, 0, .8); if (i > 1) return mix([255, 255, 255], [204, 206, 240], cl((30 - y) / 6)); if (e(x, y, 1.7, 1.5, -1.8, -2.4) < 1 || e(x, y, 1, 1, 2, 4) < 1) return [255, 255, 255]; if (e(x, y, 2.2, 3, 0, .6) < 1) return [30, 16, 62]; return mix([84, 52, 190], [120, 226, 255], cl((y - 28) / 11)); });
    for (let k = 0; k < 10; k++) for (let t = 0; t < 2; t++) put(cx + s * (k - 4.5), 20.5 + (k / 9) * 3.2 + t, [118, 98, 190]); for (let k = 0; k < 4; k++) put(cx + s * (6.5 + k * .8), 28 - k, [44, 26, 74]); // Brauen innen hochgezogen
    for (let y = 42; y < 55; y++) for (let x = 0; x < 2; x++) put(cx + s * 2 + x, y, y > 51 ? [255, 255, 255] : [164, 226, 255], y > 51 ? 5 : 90); }
  for (let k = -1; k < 1; k++) put(27.5 + k, 43, [232, 172, 164]); fill(23, 50, 32, 54, (x, y) => { const d = ((x - 27.5) / 4.6) ** 2 + ((y - 52) / 2.4) ** 2; return d > 1 ? undefined : d > .42 ? [220, 104, 126] : [122, 36, 66]; });
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { const p = im.get(x, y); if (p[3]) im.set(x, y, ...tone([...p.subarray(0, 3)], x < 96 ? NAMES[y >> 5] : 'face'), p[3]); }
  im.save(`${RP}/textures/voyager/${id}.png`);
  const fx = new Img(512, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const a = (x - 127.5) / 128, b = (y - 127.5) / 128, d = Math.hypot(a, b), u = (Math.atan2(b, a) / tau + 1) % 1; if (d > 1) continue;
    let k = Math.pow(cl(1 - d), 1.7) * .55; for (const [r, w, n] of [[.62, .012, 1], [.7, .02, 48], [.8, .008, 1]]) if (Math.abs(d - r) < w && (u * n) % 1 < (n > 1 ? .55 : 2)) k = Math.max(k, .85); const q = Math.abs(((u * 12) % 1) - .5) * 2; if (d > .62 && d < .98 && 1 - q < (.98 - d) * .5) k = Math.max(k, .8 * cl((.98 - d) * 5)); if (k > .01) fx.set(x, y, ...mix([255, 236, 180], [150, 200, 255], cl(d * 1.3)), k * 225);
    const g = Math.pow(cl(1 - d), 1.5) * .7 + (Math.abs(d - .8) < .012 || Math.abs(d - .55) < .008 ? .6 : 0) + (Math.abs(((u * 8) % 1) - .5) < .02 && d > .55 && d < .8 ? .5 : 0); if (g > .01) fx.set(256 + x, y, ...mix([220, 240, 255], [130, 110, 255], d), cl(g) * 220); } for (let y = 0; y < fx.h; y++) for (let x = 0; x < fx.w; x++) { const p = fx.get(x, y); if (p[3]) fx.set(x, y, ...tone([...p.subarray(0, 3)], 'fx'), p[3]); } fx.save(`${RP}/textures/voyager/${id}_fx.png`);
}
exports.write = (RP, id, tone) => { require('fs').writeFileSync(`${RP}/models/entity/${id}.geo.json`, JSON.stringify({ format_version: '1.12.0', 'minecraft:geometry': model(id) })); textures(RP, id, tone); };

// Bewegungen: PLEA läuft einmal ab dem Erscheinen (1 s nach Beginn der Kamerafahrt in scripts/princess.js), IDLE ständig
const T = 'query.anim_time', rot = o => ({ rotation: o }), pair = (l, f) => { const m = o => Object.fromEntries(Object.entries(o).map(([t, [x, y, z]]) => [t, [x, -y, -z]])); return { arml: rot(l), armr: rot(m(l)), forel: rot(f), forer: rot(m(f)) }; };
const REST = [4, 0, 9], OPEN = [-26, 0, 38], PRAY = [-42, -30, 4], FORE = [-14, 0, 0], FPRAY = [-88, -22, 0];
exports.PLEA = { animation_length: 31, loop: 'hold_on_last_frame', bones: {
  ...pair({ '0.0': [0, 0, 60], '2.5': REST, '5.5': REST, '6.5': OPEN, '8.5': OPEN, '9.3': REST, '18.0': REST, '19.0': OPEN, '21.5': OPEN, '22.6': PRAY, '26.4': PRAY, '27.0': [-100, 0, 30], '31.0': [-120, 0, 40] }, { '0.0': [0, 0, 0], '2.5': FORE, '5.5': FORE, '6.5': [-40, 0, 0], '8.5': [-40, 0, 0], '9.3': FORE, '18.0': FORE, '19.0': [-36, 0, 0], '21.5': [-36, 0, 0], '22.6': FPRAY, '26.4': FPRAY, '27.0': [-30, 0, 0], '31.0': [-20, 0, 0] }),
  head: rot({ '0.0': [24, 0, 0], '2.4': [18, 0, 0], '3.2': [0, 0, 0], '6.5': [-3, 0, 5], '9.0': [0, 0, 0], '9.8': [4, 38, 0], '13.0': [4, 38, 0], '13.8': [-6, -40, 0], '17.8': [-6, -40, 0], '18.8': [0, 0, 0], '22.6': [6, 0, 0], '26.4': [-4, 0, 6], '26.8': [-14, 30, 0], '31.0': [-24, 10, 0] }),
  body: { rotation: { '0.0': [8, 0, 0], '3.0': [0, 0, 0], '22.0': [0, 0, 0], '23.0': [7, 0, 0], '26.4': [8, 0, 0], '27.0': [-8, 0, 0], '31.0': [-12, 0, 0] } },
  root: { position: { '0.0': [0, 14, 0], '3.0': [0, 0, 0], '26.6': [0, 0, 0], '31.0': [0, 24, 0] }, scale: { '0.0': [.02, .02, .02], '1.0': [1, 1, 1], '28.0': [1, 1, 1], '28.8': [.02, 1.6, .02], '29.0': [0, 0, 0] } } } };
const wave = (sp, ph, a) => `math.sin(${T} * ${sp} + ${ph}) * ${a}`;
exports.IDLE = { loop: true, animation_length: 3600, bones: { body: { position: [0, wave(80, 0, .7), 0] }, ...Object.fromEntries([0, 1, 2, 3, 4].flatMap(i => [0, 1, 2].map(k => [`hair${i}_${k}`, { rotation: [`${wave(70, i * 40 - k * 50 + 360, 2 + k * 2)} + ${3 + k * 2}`, 0, wave(56, i * 55 - k * 45 + 360, 2 + k * 2.5)] }]))), ...Object.fromEntries([0, 1, 2, 3].map(i => ['skirt' + i, { rotation: [wave(60, i * 80, 1.6), 0, wave(50, i * 90, 1.6)] }])), ...Object.fromEntries([0, 1, 2].map(i => ['veil' + i, { rotation: [`${wave(64, i * 70, 5)} + 6`, 0, wave(48, i * 60, 4)] }])) } };
if (require.main === module) exports.write(process.argv[2], 'princess');
