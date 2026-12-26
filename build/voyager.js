// Erzeugt die drei Gestalten von The Voyager (0 = Entity, 1 = Star, 2 = Void) und die übrigen Modelle.
// Alle Gestalten haben dieselben Knochennamen, damit jede Angriffspose bei jeder passt.
const { Img, rng, noise } = require('./png'); const fs = require('fs'), path = require('path'); const RP = process.argv[2];
const J = (f, o) => { fs.mkdirSync(path.dirname(`${RP}/${f}`), { recursive: true }); fs.writeFileSync(`${RP}/${f}`, JSON.stringify(o, null, 1)); };
const r2 = v => Math.round(v * 100) / 100, tau = Math.PI * 2, cl = v => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const FACES = ['north', 'south', 'east', 'west', 'up', 'down'], TW = 256, TH = 320;
const PATCH = { hot: [2, 258], black: [34, 258], crystal: [66, 258], edge: [98, 258] }; // Sonderfelder unter der Körpertextur, je 28²
const desc = (id, tw, th, w, h, o) => ({ identifier: 'geometry.' + id, texture_width: tw, texture_height: th, visible_bounds_width: w, visible_bounds_height: h, visible_bounds_offset: o });

function model(p) {
  const R = rng(77 + p), rr = (a, b) => a + R() * (b - a), bones = [], B = {};
  const bone = (name, parent, pivot, rotation) => { const b = { name, ...(parent && { parent }), pivot: pivot.map(r2), ...(rotation && { rotation: rotation.map(r2) }), cubes: [] }; bones.push(b); B[name] = b; return b; };
  const box = (bn, x, y, z, w, h, d, o = {}) => { const uv = {}; for (const f of FACES) { const fw = Math.max(1, Math.min(120, Math.round(f === 'east' || f === 'west' ? d : w))), fh = Math.max(1, Math.min(120, Math.round(f === 'up' || f === 'down' ? d : h)));
      uv[f] = o.patch ? { uv: PATCH[o.patch], uv_size: [Math.min(28, fw), Math.min(28, fh)] } : { uv: [(o.streak ? 128 : 0) + Math.floor(R() * (127 - fw)), Math.floor(R() * (255 - fh))], uv_size: [fw, fh] }; }
    B[bn].cubes.push({ origin: [x, y, z].map(r2), size: [w, h, d].map(r2), uv, ...(o.rot && { rotation: o.rot.map(r2), pivot: (o.piv || [x + w / 2, y, z + d / 2]).map(r2) }) }); };
  const ball = (bn, x, y, z, r, patch, n = 10) => { for (let i = 0; i < n; i++) { const y0 = -r + 2 * r * i / n, h = 2 * r / n, w = Math.sqrt(r * r - (y0 + h / 2) ** 2); for (let j = 0; j < 4; j++) box(bn, x - w * .98, y + y0, z - w * .42, w * 1.96, h, w * .84, { patch, rot: [0, 45 * j, 0], piv: [x, y, z] }); } };
  /** Eingerollter Tentakel aus Quadern: Winkel ab "nach oben", positiv = nach +x. */
  const curl = (bn, x, y, z, angle, turn, n, len, w) => { let px = x, py = y, a = angle, s = 1; for (let i = 0; i < n; i++) { const g = i / n, k = w * (1 - g * .85); s = len * (1 - g * .5);
      if (p < 2) box(bn, px - k / 2, py, z - k / 2, k, s + k * .35, k, { rot: [0, 0, a], piv: [px, py, z] }); else if (R() > .12) { const q = k * rr(.9, 1.35); box(bn, px - q / 2, py, z - q / 2, q, q, q, { rot: [rr(-12, 12), rr(-20, 20), a + rr(-14, 14)], piv: [px, py, z] }); }
      if (p < 2 && i % 3 === 1 && i < n - 3) box(bn, px - k * .2, py, z - k * .2, k * .4, k * 1.5, k * .4, { rot: [rr(-20, 20), 0, a - Math.sign(turn) * 65], piv: [px, py, z] });
      px += Math.sin(a * Math.PI / 180) * s; py += Math.cos(a * Math.PI / 180) * s; a += turn * (.55 + g * 1.5); } };
  bone('root', null, [0, 0, 0]); bone('body', 'root', [0, 80, 0]); bone('head', 'body', [0, 114, 0]);
  for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R'; bone('arm' + n, 'body', [s * 27, 106, 0], [0, 0, s * -13]); bone('fore' + n, 'arm' + n, [s * 30, 70, 0], [-14, 0, s * 3]); bone('hand' + n, 'fore' + n, [s * 31.5, 37, 0]); }
  // Rumpf: p1 aufgerissen (der Stern sitzt darin), p2 in Blöcke zerfallen
  if (p === 0) { box('body', -10, 48, -6, 20, 26, 12); box('body', -14, 66, -8, 28, 16, 15); box('body', -19, 78, -8, 38, 16, 17); box('body', -23, 90, -9, 46, 14, 18); box('body', -17, 102, -7, 34, 9, 14); box('body', -9, 109, -6, 18, 8, 12); }
  if (p === 1) { box('body', -8, 56, -4, 16, 14, 9); box('body', -19, 104, -5, 38, 7, 12); box('body', -10, 110, -5, 20, 6, 11); for (const s of [1, -1]) { box('body', s * 20 - 5, 78, -4, 10, 28, 10, { rot: [0, 0, s * 9] }); box('body', s * 13 - 4, 64, -3, 8, 20, 8, { rot: [0, 0, s * 28] }); } }
  const cube = (bn, x, y, z, s, tilt = 9) => box(bn, x - s / 2, y - s / 2, z - s / 2, s, s, s, { rot: [rr(-tilt, tilt), rr(-tilt, tilt), rr(-tilt, tilt)], piv: [x, y, z], ...(R() < .1 && { patch: 'edge' }) });
  if (p === 2) for (let i = 0; i < 95; i++) { const y = rr(44, 114), w = 8 + 19 * Math.sin(cl((y - 40) / 72) * 1.9), x = rr(-w, w), near = Math.hypot(x, y - 98) < 20; cube('body', x, y, near ? rr(5, 10) : rr(-6, 9), near ? rr(5, 8) : rr(5, 13)); }
  // Kopf: hochlodernde Flamme, in p2 eine Krone aus schwebenden Blöcken
  if (p < 2) { box('head', -7, 112, -6, 14, 12, 12); box('head', -9, 121, -7, 18, 13, 14); box('head', -7, 132, -6, 14, 9, 12);
    for (let i = 0; i < 30; i++) { const u = (i % 15) / 14 * 2 - 1, front = i < 15 ? -3 : 3, h = (1 - Math.abs(u) ** 1.4) * 13 + rr(5, 15), x = u * 11, y = 134 - Math.abs(u) * 17, a = u * 44 + rr(-12, 12); box('head', x - 2, y, front - 2, 4, h * .55, 4, { rot: [front, 0, a], piv: [x, y, front] }); const X = x + Math.sin(a * Math.PI / 180) * h * .5, Y = y + Math.cos(a * Math.PI / 180) * h * .5; box('head', X - 1.1, Y, front - 1.1, 2.2, h * .55, 2.2, { rot: [front, 0, a * .2 - u * 16], piv: [X, Y, front] }); }
    for (const s of [1, -1]) for (let i = 0; i < 7; i++) box('head', s * 8 - 1.5, 112 + i * 3.4, rr(-4, 4), 3, rr(7, 12), 3, { rot: [0, 0, s * rr(35, 70)], piv: [s * 8, 112 + i * 3.4, 0] }); }
  else for (let i = 0; i < 44; i++) { const y = 112 + 40 * R() ** 1.2, w = 14 * (1 - (y - 112) / 52); cube('head', rr(-w, w), y, rr(-6, 6), rr(3.5, 9) * (1 - (y - 112) / 80)); }
  for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R', m = (x, w) => s > 0 ? x : -x - w;
    if (p < 2) { box('arm' + n, m(20, 14), 88, -6, 14, 21, 14); box('arm' + n, m(24, 11), 68, -5, 11, 23, 11); box('fore' + n, m(25.5, 10), 48, -5, 10, 24, 10); box('fore' + n, m(27, 8), 35, -4, 8, 15, 8);
      for (let i = 0; i < 44; i++) { const y = rr(40, 108), low = y < 70; box((low ? 'fore' : 'arm') + n, s * rr(24, 36) - 1.2, y, rr(-6, 5), rr(1.6, 3.4), rr(6, 15), rr(1.6, 3), { rot: [rr(-20, 20), 0, s * rr(100, 165)] }); } }
    else for (let i = 0; i < 46; i++) { const y = rr(32, 112), low = y < 70; if (Math.abs(y - 78) < 3 || Math.abs(y - 52) < 2.5) continue; cube((low ? 'fore' : 'arm') + n, s * (30 + rr(-5, 6)), y, rr(-5, 5), rr(4, 11) * (low ? .85 : 1)); }
    box('hand' + n, m(25.5, 12), 28, -3.5, 12, 10, 7);
    [[25.5, 15, 11], [28.7, 19, 4], [31.9, 18, -4], [35, 14, -11]].forEach(([x, l, a]) => { box('hand' + n, m(x, 2.8), 28 - l * .55, -1.6, 2.8, l * .55 + 1, 3.2, { rot: [0, 0, s * a], piv: [s * (x + 1.2), 28, 0] }); box('hand' + n, m(x + .6, 1.6), 28 - l, -3.4, 1.6, l * .5, 2, { rot: [-9, 0, s * a], piv: [s * (x + 1.2), 28, 0] }); });
    box('hand' + n, m(22.4, 2.8), 22, -2, 2.8, 12, 3.4, { rot: [0, 0, s * 26], piv: [s * 25, 33, 0] });
    // Eingerollte Tentakel an Schultern, Seiten und Hüfte
    const big = [1.35, 1.35, 1.6][p]; curl('arm' + n, s * 28, 98, 4, s * 62, s * 17, 13, 6.2 * big, 6 * big); curl('arm' + n, s * 27, 104, 1, s * 30, s * -20, 10, 5 * big, 4.5 * big); curl('body', s * 21, 86, 6, s * 98, s * -15, 14, 6 * big, 5.5 * big); curl('body', s * 14, 64, 5, s * 125, s * -17, 13, 5.4 * big, 5 * big); curl('fore' + n, s * 31, 62, 2, s * 105, s * 19, 10, 4.4 * big, 4 * big); if (p) curl('body', s * 12, 58, -4, s * 150, s * -21, 13, 5.6 * big, 5 * big);
    if (p < 2) for (let i = 0; i < 20; i++) box('body', s * rr(9, 26) - 1.2, rr(76, 112), rr(-9, 2), 2.4, rr(8, 18), 2.4, { rot: [0, 0, s * rr(120, 168)] }); }
  // Tentakel statt Beinen
  [[0, -4, 17, 1, .2], [-9, -3, 14, 0, 1], [9, -3, 14, 1, -1], [-5, 5, 13, 0, .5], [6, 5, 13, 0, -.6], [-16, 1, 11, 0, 1.6], [16, 1, 11, 0, -1.6]].forEach(([x, z, w0, streak, bend], i) => { let par = 'body', y = 60; for (let k = 0; k < 5; k++) { const w = w0 * (1 - k * .19), l = 13, nm = `t${i}_${k}`; bone(nm, par, [x, y, z], [k === 4 ? -10 : -3, 0, bend * (k < 3 ? 9 : -14)]);
    if (p < 2) { box(nm, x - w / 2, y - l, z - w / 2, w, l + 3, w, { streak }); for (let j = 0; j < 2; j++) box(nm, x + rr(-w, w) / 2 - 1, y - l, z - w / 2, 2, rr(8, 14), 2, { rot: [rr(-10, 10), 0, rr(155, 205)] }); } else for (let j = 0; j < 3; j++) cube(nm, x + rr(-w, w) * .4, y - j * 4.4, z + rr(-2, 2), w * rr(.5, .85), 20); par = nm; y -= l; } });
  // Kern: schwarze Kugel, in p1 ein Stern mit dunklem Herzen
  const cz = p === 1 ? -5 : -9, cr = [6, 10, 13][p];
  bone('core', 'body', [0, 98, cz]); // dreht sich um die Blickachse
  if (p === 1) { for (const r of [0, 30, 60]) box('core', -11, 87, cz - 1, 22, 22, 10, { patch: 'hot', rot: [0, 0, r], piv: [0, 98, cz] }); for (let i = 0; i < 12; i++) box('core', -1.6, 98, cz - 1, 3.2, i % 2 ? 24 : 33, 3.2, { patch: 'hot', rot: [0, 0, i * 30], piv: [0, 98, cz] }); ball('core', 0, 98, cz - 9, cr, 'crystal'); }
  else ball('core', 0, 98, cz - 3, cr, 'black');
  const body = JSON.parse(JSON.stringify(bones));

  // Leuchtebene mit denselben Knochen. Nur eine Seite je Fläche: das Material zeichnet ohnehin beidseitig.
  bones.forEach(b => b.cubes = []);
  const plane = (bn, o, s, uv, us, face, rot, piv) => B[bn].cubes.push({ origin: o.map(r2), size: s, uv: { [face]: { uv, uv_size: us } }, ...(rot && { rotation: rot, pivot: piv }) }), Q = [512, 512];
  const hs = [210, 250, 230][p]; bone('halo', 'body', [0, 100, 16]); plane('halo', [-hs / 2, 100 - hs / 2, 16], [hs, hs, 0], [512, 0], Q, 'north');
  [ // Ringe [x, y, z, Durchmesser, Neigung]
    [[0, 128, 6, 150, 13, 0, -8], [-6, 88, 0, 205, 15, 0, 12], [22, 92, 4, 170, 24, 0, -20]],
    [[0, 90, 0, 270, 17, 0, 13], [0, 98, 0, 225, 20, 0, -24], [0, 112, 4, 165, 30, 0, 38]],
    [[0, 104, 4, 235, 22, 0, -22], [0, 84, 0, 270, 13, 0, 11], [0, 98, -4, 130, 24, 0, 30]],
  ][p].forEach(([x, y, z, s, rx, ry, rz], i) => { bone('tilt' + i, 'root', [x, y, z], [rx, ry, rz]); bone('ring' + i, 'tilt' + i, [x, y, z]); plane('ring' + i, [x - s / 2, y, z - s / 2], [s, 0, s], [0, 0], Q, 'up'); });
  const cs = [74, 150, 104][p]; plane('core', [-cs / 2, 98 - cs / 2, cz - (p === 1 ? 3 : 2)], [cs, cs, 0], [0, 512], Q, 'north');
  if (p === 1) { plane('halo', [0, 98 - 70, -5 - 70], [0, 140, 140], [0, 512], Q, 'east'); } // Stern strahlt auch zur Seite
  if (p !== 1) plane('body', [-22, 20, p ? -15 : -12], [44, 80, 0], [512, 512], [280, 512], 'north'); // Lichtader vom Kern herab
  // Schwebende Trümmer kreisen mit den Ringen
  [26, 60, 110].slice(p, p + 1).forEach(n => { for (let i = 0; i < n; i++) { const k = i % 3, [x, y, z] = B['ring' + k].pivot, a = R() * tau, r = rr(p === 2 ? 64 : 48, 118), s = rr(1.5, p === 2 ? 9 : 4.5); const b = body.find(b => b.name === 'ring' + k) || body[body.push({ ...JSON.parse(JSON.stringify(B['ring' + k])), cubes: [] }) - 1]; if (!body.some(b => b.name === 'tilt' + k)) body.splice(body.indexOf(b), 0, { ...B['tilt' + k], cubes: [] });
    const o = [x + Math.cos(a) * r - s / 2, y + rr(-16, 16), z + Math.sin(a) * r - s / 2]; b.cubes.push({ origin: o.map(r2), size: [s, s, s].map(r2), pivot: o.map(v => r2(v + s / 2)), rotation: [rr(0, 90), rr(0, 90), 0].map(r2), uv: Object.fromEntries(FACES.map(f => [f, { uv: PATCH[R() < .22 ? 'crystal' : 'black'].map((v, j) => v + (j ? 0 : 0)), uv_size: [8, 8] }])) }); } });
  // Reihenfolge = Zeichenreihenfolge: Schein und Ringe zuerst
  const back = b => /^(halo|tilt|ring)/.test(b.name), fx = [B.root, { ...B.body, cubes: [] }, ...bones.filter(back), { ...B.body, name: 'vein', parent: 'body' }, ...bones.filter(b => !back(b) && b !== B.root && b !== B.body)], trim = b => b.cubes.length ? b : (({ cubes, ...x }) => x)(b);
  return [{ description: desc('voyager_' + p, TW, TH, 36, 32, [0, 8, 0]), bones: body.map(trim) }, { description: desc('voyager_fx_' + p, 1024, 1024, 36, 32, [0, 8, 0]), bones: fx.map(trim) }];
}
const geometries = [0, 1, 2].flatMap(model); J('models/entity/voyager.geo.json', { format_version: '1.12.0', 'minecraft:geometry': geometries });

// --- Texturen je Gestalt: [Weißglut, Violett, Eisblau] ---
const PAL = [[[240, 238, 255], [128, 78, 255], [92, 172, 255]], [[255, 246, 255], [205, 92, 255], [130, 190, 255]], [[226, 214, 255], [142, 60, 255], [80, 150, 255]]];
PAL.forEach(([hot, vio, ice], p) => { const q = rng(5), t = new Img(TW, TH);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const n = noise(x / 9, y / 14, 4), fiber = noise(x / 2.2, y / 22, 6); t.set(x, y, ...mix([6, 5, 14], [30, 22, 62], cl(n * .5 + fiber * .55 - .2)), 255); if (fiber > .86) t.set(x, y, ...mix([20, 14, 50], vio, (fiber - .86) * 4), 90); }
  for (let y = 0; y < 256; y++) for (let x = 128; x < 256; x++) { const w = Math.sin((x + 2.5 * Math.sin(y / 9)) * 1.1), n = noise(x / 5, y / 30, 9), k = Math.pow(cl(w * .5 + .5), 6) * (.25 + n * .9); t.set(x, y, ...mix([8, 7, 18], mix(hot, n > .5 ? vio : ice, .55), cl(k)), k > .3 ? 30 : 255); }
  for (let i = 0; i < 420; i++) t.set(q() * 256 | 0, q() * 256 | 0, ...mix(hot, q() < .5 ? vio : ice, q() * .9), 4 + q() * 60); // niedriges Alpha = selbstleuchtend
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const n = noise(x / 4, y / 4, 11), e = x < 4 || y < 4; t.set(x, 256 + y, ...mix([255, 255, 255], vio, n * .45), 4); t.set(32 + x, 256 + y, 0, 0, 0, 255); t.set(64 + x, 256 + y, ...mix([44, 10, 96], mix(vio, hot, .4), Math.pow(n, 1.6)), 8); t.set(96 + x, 256 + y, ...(e ? mix(vio, hot, .35) : mix([8, 6, 20], [36, 20, 84], n)), e ? 6 : 255); }
  t.save(`${RP}/textures/voyager/body_${p}.png`);
  const f = new Img(1024, 1024), G = 4; // G: Pixelraster der Ringe, damit sie wie aus Blöcken aussehen
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const dx = (x - 255.5) / 256, dy = (y - 255.5) / 256, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), u = (a / tau + 1) % 1;
    { // Galaxie-Ring: drei Bahnen aus leuchtenden Blöcken, dazwischen Lücken
      const D = Math.hypot((Math.floor(x / G) + .5) * G - 256, (Math.floor(y / G) + .5) * G - 256) / 256, U = (Math.atan2((Math.floor(y / G) + .5) * G - 256, (Math.floor(x / G) + .5) * G - 256) / tau + 1) % 1; let k = 0;
      [[.93, .028, 90, 1], [.86, .02, 70, .8], [.78, .012, 60, .5], [.985, .01, 110, .45]].forEach(([r, w, n, g], j) => { const cell = Math.floor(U * n), on = noise(cell * .37, j * 9, 41 + p) * .7 + noise(cell, j, 15) * .5, e = Math.abs(D - r - (noise(cell, j, 77) - .5) * .02); if (e < w) k = Math.max(k, g * cl(on * 1.7 - .25) * ((U * n) % 1 < .14 ? .35 : 1)); });
      const glow = Math.exp(-(((d - .87) / .07) ** 2)) * (.22 + .25 * noise(u * 9, 2, 5, 9)), arc = .3 + .7 * cl(noise(u * 4, 3, 21, 4) * 1.5 - .1), c = mix(ice, vio, cl(noise(u * 5, 7, 31, 5) * 3 - 1)), A = cl(Math.max(k * k * 1.25, glow * .7) * (arc * 1.25 - .1) * cl((1 - d) / .02)); if (A > .01) f.set(x, y, ...mix(c, hot, cl(k * arc * 1.9 - .75)), A * 255); }
    { // Aura hinter dem Körper
      const n = noise(dx * 5 + 9, dy * 5 + 9, 6) * .6 + noise(dx * 13 + 20, dy * 13 + 20, 7) * .4, ray = Math.pow(noise(u * 40, d * 1.5, 13, 40), 3), k = cl((Math.exp(-d * d * [3.6, 3, 3.4][p]) * (.6 + n * .8) + ray * [.2, .5, .25][p] * Math.exp(-d * 1.6)) * cl((1 - d) / .25)); if (k > .01) f.set(512 + x, y, ...mix(mix(vio, ice, cl(n * 1.9 - .55)), hot, cl(Math.exp(-d * d * 14) * .8)), k * [205, 235, 215][p]); }
    { // Kern: Spiralarme (0), Sternexplosion (1), Lichtring um das Nichts (2)
      const lg = Math.log(d + .05), hole = [.16, .12, .25][p], arms = Math.pow(.5 + .5 * Math.cos(a * 3 + 5.5 * lg), 2.4), fine = Math.pow(.5 + .5 * Math.cos(a * 11 + 20 * lg + 5 * noise(u * 6, d * 6, 12, 6)), 2.5), fall = cl((1 - d) / .8); let k;
      if (p === 1) { const ray = Math.pow(noise(u * 26, 1, 3, 26), 2.2) + Math.pow(Math.abs(Math.cos(a * 4)), 60) * .8 + .7 * Math.pow(Math.abs(Math.cos(a * 2 + .4)), 110); k = cl(Math.exp(-d * d * 22) * 1.5 + ray * Math.pow(fall, 1.6) * .95 + arms * Math.pow(fall, 2.4) * .8); }
      else k = cl(Math.pow(fall, p ? 2.1 : 1.6) * (arms * 1.2 + fine * (.1 + arms * .5)) + Math.exp(-(((d - hole - .03) / (p ? .03 : .045)) ** 2)) * 1.4) * (d < hole ? 0 : 1);
      if (k > .01) f.set(x, 512 + y, ...mix(mix([255, 255, 255], hot, cl(d * 3)), mix(vio, ice, cl(arms * 1.2 - .3)), cl(d * 1.7 - .35)), k * 255); }
    if (x < 280) { // Lichtader: Strähnen, die in S-Kurven vom Kern herabfließen
      const v = y / 512; let k = 0; for (let s = 0; s < 7; s++) { const X = 140 + (s - 3) * (5 + v * 13) + Math.sin(v * 7.2 + s * .16) * (18 + v * 46); k = Math.max(k, Math.exp(-(((x - X) / (4.6 - v * 2.4)) ** 2)) * (.45 + .55 * noise(s * 3, v * 9, 8))); } k *= cl(v * 14) * Math.pow(1 - v, .55); if (k > .02) f.set(512 + x, 512 + y, ...mix(hot, x % 11 < 5 ? vio : ice, cl(v * .9)), k * 240); } }
  f.save(`${RP}/textures/voyager/fx_${p}.png`); });

// --- Sternsplitter ---
const S = (o, s) => ({ origin: o, size: s, uv: Object.fromEntries(FACES.map(f => [f, { uv: [0, 0], uv_size: [8, 8] }])) });
J('models/entity/star_shard.geo.json', { format_version: '1.12.0', 'minecraft:geometry': [{ description: desc('star_shard', 16, 16, 3, 3, [0, 0, 0]), bones: [{ name: 'body', pivot: [0, 4, 0], cubes: [S([-2, 2, -2], [4, 4, 4]), S([-8, 3, -1], [16, 2, 2]), S([-1, -4, -1], [2, 16, 2]), S([-1, 3, -8], [2, 2, 16])] }] }] });
const s = new Img(16, 16); for (let i = 0; i < 256; i++) { const n = noise(i % 16 / 2, (i >> 4) / 2, 2); s.set(i % 16, i >> 4, 200 + n * 55, 215 + n * 40, 255, 6); } s.save(`${RP}/textures/voyager/shard.png`);
const g = new Img(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot(x - 31.5, y - 31.5) / 32; g.set(x, y, 255, 255, 255, 255 * Math.pow(cl(1 - d), 2)); } g.save(`${RP}/textures/particle/voyager_glow.png`);
// Gegenstand: Voyager-Kern 32² aus der Brusttextur, plus Pack-Icon
const src = new Img(1024, 1024); { const z = require('zlib'), b = fs.readFileSync(`${RP}/textures/voyager/fx_0.png`); let o = 8; while (b.toString('latin1', o + 4, o + 8) !== 'IDAT') o += 12 + b.readUInt32BE(o); const raw = z.inflateSync(b.subarray(o + 8, o + 8 + b.readUInt32BE(o))); for (let y = 0; y < 1024; y++) raw.copy(src.d, y * 4096, y * 4097 + 1, (y + 1) * 4097); }
const shrink = (n, bg, zoom) => { const o = new Img(n, n), k = 512 / n * zoom; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let c = [0, 0, 0], a = 0, m = 0; for (let j = 0; j < k; j += 2) for (let i = 0; i < k; i += 2) { const v = src.get(256 + (x - n / 2) * k + i | 0, 768 + (y - n / 2) * k + j | 0), A = v[3] / 255; m++; a += A; for (let e = 0; e < 3; e++) c[e] += v[e] * A; } const d = Math.hypot(x - n / 2 + .5, y - n / 2 + .5) / (n / 2); a /= m; c = c.map(v => v / m); if (bg) o.set(x, y, c[0] + bg[0] * (1 - a), c[1] + bg[1] * (1 - a), c[2] + bg[2] * (1 - a), 255); else if (d < .95) o.set(x, y, ...c.map((v, e) => v + [16, 14, 40][e] * (1 - a)), 255); } return o; };
shrink(32, null, .8).save(`${RP}/textures/items/voyager_core.png`); shrink(256, [8, 6, 20], 1).save(`${RP}/pack_icon.png`);
