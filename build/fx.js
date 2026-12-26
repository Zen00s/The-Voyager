// Effekte am Boden und beim Einschlag: Texturen und Partikel.  node build/fx.js VoyagerRP
// Flache Partikel liegen auf dem Boden (emitter_transform_xz). Alle Muster sind rundum gleich aufgebaut, damit sie auch ohne Drehung stimmen.
const fs = require('fs'), { Img, noise, rng } = require('./png'), RP = process.argv[2] + '/', N = 256, TAU = Math.PI * 2;
const clamp = v => Math.max(0, Math.min(1, v)), band = (r, at, w) => clamp(1 - Math.abs(r - at) / w), soft = (r, at, w) => Math.exp(-(((r - at) / w) ** 2));
/** f(r 0..1, Winkel, x, y) -> Deckkraft oder [Deckkraft, Weißanteil] */
function paint(name, f, n = N) { const img = new Img(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + .5) / n * 2 - 1, v = (y + .5) / n * 2 - 1, r = Math.hypot(u, v), out = f(r, Math.atan2(v, u), u, v), [a, white] = Array.isArray(out) ? out : [out, 0], i = (y * n + x) * 4, c = Math.round(200 + 55 * clamp(white)); img.d[i] = img.d[i + 1] = img.d[i + 2] = c; img.d[i + 3] = Math.round(clamp(a) * 255); } img.save(`${RP}textures/particle/voyager_${name}.png`); }
const sector = (a, n) => ((a / TAU * n) % 1 + 1) % 1, glyphs = Array.from({ length: 16 }, (_, k) => { const R = rng(k + 5); return Array.from({ length: 15 }, () => R() > .48); });
// Runenkreis: Doppelring, Schriftband aus 16 Zeichen, Zacken nach innen
paint('rune', (r, a) => { const s = sector(a, 16), k = Math.floor(((a / TAU * 16) % 16 + 16) % 16), col = Math.floor((s - .2) / .2), row = Math.floor((r - .755) / .025), glyph = col >= 0 && col < 3 && row >= 0 && row < 5 && glyphs[k][row * 3 + col] ? 1 : 0, t = Math.abs(sector(a, 8) - .5) * 2, spike = r < .7 && r > .7 - .2 * clamp(t * 5 - 4) ? .9 : 0;
  return [Math.max(band(r, .95, .035) * 1.6, band(r, .71, .02) * 1.4, glyph, spike, soft(r, .95, .06) * .5, r < .95 ? .16 : 0), band(r, .95, .015) + glyph * .5]; });
// Füllung: wächst bis zum Einschlag, vorne eine helle Kante
paint('fill', (r, a) => [r > .99 ? 0 : .26 + .5 * clamp((r - .5) * 2) ** 3 + band(r, .95, .05), band(r, .95, .04) * .8 + .15 * Math.sin(a * 6 + r * 20)]);
paint('spot', r => [clamp((1 - r) * 2.2) * .8, clamp(.5 - r) * .8]);
paint('ring', r => [Math.max(band(r, .92, .05) * 1.5, soft(r, .92, .1) * .6), band(r, .92, .025)]);
paint('hoop', r => [Math.max(band(r, .965, .018) * 1.5, soft(r, .965, .035) * .6), band(r, .965, .009)], 512);
paint('shock', r => [r > .99 ? 0 : clamp((r - .45) / .5) ** 2.4 * .9 + band(r, .93, .05), clamp((r - .75) * 4)]);
// Risse: zackige Strahlen, die nach außen dünner werden
{ const R = rng(9), rays = Array.from({ length: 11 }, (_, k) => ({ a: k / 11 * TAU + R() * .4, len: .6 + R() * .38, bend: R() * 9 })); paint('crack', (r, a) => { let best = 0; for (const c of rays) { const bent = c.a + Math.sin(r * 9 + c.bend) * .12 + (noise(r * 14 + c.bend, 3, 4) - .5) * .5, d = Math.abs(Math.atan2(Math.sin(a - bent), Math.cos(a - bent))) * r, w = .034 * (1 - r / c.len); if (r < c.len && w > 0) best = Math.max(best, clamp(1.4 - d / w), soft(d, 0, w * 3) * .45); } return [Math.max(best, soft(r, 0, .16)), best * .9]; }); }
paint('pool', (r, a) => { const n = noise(Math.cos(a + r * 5) * r * 5 + 9, Math.sin(a + r * 5) * r * 5 + 9, 7); return [r > .97 ? 0 : .3 + n * .45 + band(r, .92, .05) * .8, band(r, .92, .03) + clamp(n * 2 - 1.1)]; });
// Lichtsäule und Flamme: hochkant
paint('pillar', (r, a, x, y) => [soft(x, 0, .22) * clamp((1 - Math.abs(y)) * 3), soft(x, 0, .1)], 128);
paint('flare', (r, a, x, y) => { const up = (1 - y) / 2, w = .42 * (1 - up) ** .7 + .02; return [soft(x + Math.sin(up * 9) * .08 * up, 0, w * .6) * clamp(up < .06 ? up / .06 : 1.15 - up), soft(x, 0, w * .25) * (1 - up)]; }, 128);

const age = 'variable.particle_age / variable.particle_lifetime', R = 'variable.radius';
/** Partikel. `flat`: liegt am Boden. `blend`: deckend, auch auf hellem Boden sichtbar. */
function part(id, tex, { size, alpha = 1, life = 'variable.life', flat = true, blend = true, spin = 0, extra = {}, count = 1 }) {
  const n = tex === 'hoop' ? 512 : tex === 'pillar' || tex === 'flare' ? 128 : tex === 'glow' ? 64 : N;
  fs.writeFileSync(`${RP}particles/${id}.particle.json`, JSON.stringify({ format_version: '1.10.0', particle_effect: { description: { identifier: 'voyager:' + id, basic_render_parameters: { material: blend ? 'particles_blend' : 'particles_add', texture: 'textures/particle/voyager_' + tex } }, components: { 'minecraft:emitter_rate_instant': { num_particles: count }, 'minecraft:emitter_lifetime_once': { active_time: 1 }, 'minecraft:emitter_shape_point': { direction: [0, 1, 0] }, 'minecraft:particle_lifetime_expression': { max_lifetime: life }, 'minecraft:particle_initial_speed': 0, 'minecraft:particle_initial_spin': { rotation: 0, rotation_rate: spin }, 'minecraft:particle_motion_dynamic': {}, 'minecraft:particle_appearance_billboard': { size: Array.isArray(size) ? size : [size, size], facing_camera_mode: flat ? 'emitter_transform_xz' : 'rotate_y', uv: { texture_width: n, texture_height: n, uv: [0, 0], uv_size: [n, n] } }, 'minecraft:particle_appearance_tinting': { color: ['variable.color.r', 'variable.color.g', 'variable.color.b', alpha] }, ...extra } } }, null, 1));
}
part('rune', 'rune', { size: `${R} * math.min(1.0, 0.4 + variable.particle_age * 5.0)`, spin: 24, alpha: '0.8 + 0.2 * math.sin(variable.particle_age * 900)' });
part('fill', 'fill', { size: `${R} * ${age}`, alpha: `0.45 + 0.55 * ${age}` });
part('danger', 'fill', { size: R, alpha: `0.9 * (1 - ${age})` });
part('lane', 'spot', { size: R, alpha: `0.4 + 0.5 * ${age}` });
part('warn', 'spot', { size: 1.4, life: 0.5, alpha: `0.95 * (1 - ${age})` });
part('ring', 'ring', { size: `${R} * 1.08`, alpha: `1 - ${age}` });
part('hoop', 'hoop', { size: `${R} * 1.036`, alpha: `1 - ${age}` });
part('shock', 'shock', { size: `${R} * (0.3 + 1.9 * math.sqrt(${age}))`, alpha: `1 - ${age}`, blend: false });
part('crack', 'crack', { size: `${R} * 1.25`, alpha: `1 - math.pow(${age}, 2)` });
part('pool', 'pool', { size: `${R} * 1.05`, spin: 30, alpha: `math.min(1.0, 3.0 * math.min(${age}, 1 - ${age}))` });
part('pillar', 'pillar', { size: [`${R} * (1 - ${age})`, 11], alpha: 1, flat: false, blend: false });
part('flare', 'flare', { size: [`${R} * 0.55`, `${R} * (0.6 + 0.6 * math.sin(180 * ${age}))`], alpha: `1 - ${age}`, flat: false, blend: false });
part('sparks', 'glow', { size: `0.32 * (1 - ${age})`, life: 'math.random(0.5, 1.1)', count: 16, flat: false, blend: false, extra: { 'minecraft:emitter_shape_sphere': { radius: .4, surface_only: true, direction: 'outwards' }, 'minecraft:emitter_shape_point': undefined, 'minecraft:particle_initial_speed': 'math.random(5, 12)', 'minecraft:particle_motion_dynamic': { linear_acceleration: [0, -12, 0], linear_drag_coefficient: .6 }, 'minecraft:particle_appearance_billboard': { size: [`0.32 * (1 - ${age})`, `0.32 * (1 - ${age})`], facing_camera_mode: 'lookat_xyz', uv: { texture_width: 64, texture_height: 64, uv: [0, 0], uv_size: [64, 64] } } } });
