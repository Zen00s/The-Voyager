// Acht Weltensplitter: je ein Parkour, ein Reihenfolge-Rätsel, eine Schatztruhe und ein eigener Wächter.
// Jeder besiegte Wächter gibt eine Welt frei und schwächt damit den König (progress.js, king.js).
import { world, system, EasingType, ItemStack } from "@minecraft/server";
import { TAU, WARN, realm, alive, flat, hash, offset, pick, push, shake, soundAt, t, wait, watching, yawTo, particle, circle } from "./lib.js";
import { Stage, builder, keepSky, later, mood, places, rgb, shuffle, together, WHITE } from "./engine.js";

/** Farben wie die acht Universen des Königs. */
export const SHARD_COLORS = [rgb(1, .33, .24), rgb(1, .75, .2), rgb(.5, .94, .27), rgb(.24, .94, .75), rgb(.31, .7, 1), rgb(.41, .39, 1), rgb(.78, .35, 1), rgb(1, .37, .7)];
// [Fels, Boden, Zierde, Parkour, Licht]
const BLOCKS = [["blackstone", "netherrack", "red_nether_brick", "blackstone", "shroomlight"], ["sandstone", "smooth_sandstone", "gold_block", "cut_sandstone", "glowstone"], ["mud", "moss_block", "lime_terracotta", "mossy_cobblestone", "verdant_froglight"], ["end_stone", "end_bricks", "cyan_concrete", "end_bricks", "sea_lantern"], ["blue_ice", "packed_ice", "snow", "packed_ice", "sea_lantern"], ["deepslate", "polished_deepslate", "blue_concrete", "deepslate_tiles", "sea_lantern"], ["obsidian", "crying_obsidian", "purple_concrete", "tinted_glass", "pearlescent_froglight"], ["calcite", "polished_diorite", "pink_concrete", "polished_diorite", "pearlescent_froglight"]];
const HUE = ["red", "yellow", "lime", "cyan", "light_blue", "blue", "purple", "magenta"], POSES = ["cast", "slam", "roar", "death"], LENGTH = 12;

/** Arena liegt in der Mitte, Rätsel und Parkour schließen nach +x an. */
const origin = i => ({ x: -750, y: 100, z: (i - 3.5) * 150 }), START_X = 78, PUZZLE_X = 24;
const step = (i, k) => { const wide = i === 3 ? 1.45 : 1; return { x: Math.round(START_X - 7 - (k + 1) * 3.9 * wide), y: Math.round(Math.sin(k * 0.9 + i)), z: Math.round((hash(k, i + 3) - 0.5) * 4.6) }; };
const PADS = [0, 1, 2, 3, 4].map(k => ({ x: PUZZLE_X + Math.round(Math.cos(k / 5 * TAU) * 4.4), z: Math.round(Math.sin(k / 5 * TAU) * 4.4) }));

// ---------- Die acht Wächter: jeder kämpft auf seine Art ----------
const at = (S, a, r, y = 0) => offset(S.C, Math.cos(a) * r, y, Math.sin(a) * r), hold = (S, f) => f.hold = { ...S.boss.location, y: S.floor };
/** Kurze Vorbereitung mit Pose. */
function* ready(S, f, pose, ticks) { hold(S, f); S.act(pose); yield* wait(ticks); }
const KITS = [
  { // Feuer: Glutfürst. Er hinterlässt brennende Spuren und lässt den Boden aufreißen
    *trail(S, f) { S.say("g0"); S.act("cast"); f.speed = 0.34; for (let i = 0; i < 110; i++) { const p = S.nearest(); if (p) f.hold = S.clamp(p.location); if (i % 9 === 0) S.zone(S.boss.location, 2.4, 8, 110, 2, S.tint); yield; } f.speed = undefined; yield* wait(20); },
    *eruption(S, f) { yield* ready(S, f, "slam", 16); for (let k = 0; k < 4 + f.phase * 2; k++) { for (const p of S.groups(5)) { S.mark(S.clamp(p.location), 24, 9, S.tint, { burn: true, spike: true, r: 2.6, up: 0.8 }); for (let n = 0; n < 2; n++) S.mark(S.around(p.location, 7), 24, 9, S.tint, { burn: true, comet: true }); } yield* wait(20); } yield* wait(20); },
  },
  { // Sonne: Sonnenrad. Strahlen kreisen, nur im Schatten der Obelisken ist man sicher
    *wheel(S, f) { S.say("g1"); f.hold = S.C; f.speed = 0.5; S.act("cast"); let a = Math.random() * TAU; const dir = pick([-1, 1]), cool = new Map(); for (let i = 0; i < 120; i++) { const live = i > 26; if (live) a += dir * 0.03; if (i % 2 === 0) for (let k = 0; k < 3; k++) for (let s = 3; s < S.r; s += live ? 1.6 : 2.6) S.particle(live ? "beam" : "warn", at(S, a + k / 3 * TAU, s, live ? 0.6 : 0.15), live ? S.tint : WARN); if (live) for (const p of S.fighters()) { const b = Math.atan2(p.location.z - S.C.z, p.location.x - S.C.x), r = flat(p.location, S.C); if (S.low(p, 0.9) && r > 2.5 && (cool.get(p.id) ?? 0) < i && [0, 1, 2].some(k => { const q = b - a - k / 3 * TAU; return Math.cos(q) > 0 && Math.abs(Math.sin(q)) * r < 0.9; }) && !S.covered(p, offset(S.C, 0, 1.2, 0))) { cool.set(p.id, i + 18); S.hurt(p, 9); p.setOnFire(2, true); } } yield; } yield* wait(20); },
    *noon(S, f) { S.say("g1b"); yield* ready(S, f, "roar", 10); for (let i = 0; i < 50; i++) { if (i % 10 === 0) { S.sound("heartbeat", S.C, 0.9 + i / 70); S.circle(S.boss.location, 4 + i / 6, 26, S.tint, S.floor + 6); } yield; } const c = offset(S.boss.location, 0, 7, 0); S.act("slam"); S.burst(c, S.tint, 4); S.sound("gaze", c, 1.3); for (const p of S.fighters()) if (!S.covered(p, c)) { S.hurt(p, 14); p.addEffect("blindness", 40, { showParticles: false }); } yield* wait(36); },
  },
  { // Gift: Sporenmutter. Pilzkreise engen den Platz ein, Brut kriecht hervor
    *spores(S, f) { S.say("g2"); S.act("cast"); const free = Math.random() * TAU; for (let k = 0; k < 9; k++) { const a = free + (k + 1) / 10 * TAU; S.zone(at(S, a, 9), 3.6, 20 + k * 5, 150, 3, S.tint, "poison"); S.sound("cast", at(S, a, 9), 0.6, 3); yield* wait(5); } yield* wait(50); },
    *brood(S, f) { yield* ready(S, f, "roar", 18); const room = 6 - f.minions.filter(e => e.isValid).length; for (let k = 0; k < Math.min(room, 2 + S.fighters().length); k++) { const e = realm().spawnEntity("voyager:star_spawn", S.around(S.boss.location, 6)); e.addTag("voyager_minion"); f.minions.push(e); S.particle("flash", e.location, S.tint); } S.sound("whisper", S.heart(), 0.7); yield* wait(40); },
    *burstcloud(S, f) { S.act("slam"); for (let k = 0; k < 8; k++) { const p = pick(S.fighters()); if (!p) return; S.mark(S.clamp(p.location), 18, 8, S.tint, { r: 3, then: m => S.zone(m, 2.6, 4, 80, 3, S.tint, "poison") }); yield* wait(12); } yield* wait(24); },
  },
  { // Schwerkraft: Schwebender Würfel. Er wirft Spieler hoch und lässt Trabanten kreisen
    *lift(S, f) { S.say("g3"); yield* ready(S, f, "roar", 4); const safe = S.groups(6).map(p => S.clamp(offset(S.around(p.location, 1), pick([-6, 6]), 0, pick([-4, 4])))); for (let i = 0; i < 46; i++) { if (i % 5 === 0) for (const s of safe) { S.circle(s, 2.8, 18, S.tint); S.circle(s, 1.2, 8, WHITE); } yield; } const up = S.fighters().filter(p => !safe.some(s => flat(p.location, s) < 3)); up.forEach(p => p.addEffect("levitation", 22, { amplifier: 8, showParticles: false })); yield* wait(28); S.act("slam"); yield* wait(8); for (const p of up) if (p.isValid && alive(p)) { S.hurt(p, 10); shake(p, 0.8, 0.5); p.addEffect("slow_falling", 50, { showParticles: false }); } yield* wait(24); },
    *moons(S, f) { f.hold = S.C; f.speed = 0.5; S.act("cast"); const cool = new Map(); for (let i = 0; i < 130; i++) { for (let k = 0; k < 4; k++) { const r = 4 + k * 3, a = i * (0.075 - k * 0.012) * (k % 2 ? -1 : 1) + k, m = at(S, a, r, 0.9); if (i % 2 === 0) { S.particle("flash", m, S.tint); S.particle("beam", m, WHITE); } if (i > 16) for (const p of S.fighters()) if (flat(p.location, m) < 1.4 && S.low(p, 2.4) && (cool.get(p.id) ?? 0) < i) { cool.set(p.id, i + 18); S.hurt(p, 9); push(p, S.C, 1.2, 0.5); } } yield; } yield* wait(16); },
  },
  { // Frost: Eiskönigin. Wellen mit Lücken und Eiszapfen, die Wege versperren
    *rings(S, f) { S.say("g4"); yield* ready(S, f, "slam", 18); const c = { ...f.hold }, gap = Math.random() * TAU; yield* together(...Array.from({ length: 3 + f.phase }, (_, k) => later(k * 20, S.wave(c, S.tint, 9, { gap: gap + k * 0.9, step: 0.6, onHit: p => p.addEffect("slowness", 50, { amplifier: 1 }) })))); },
    *icicles(S, f) { S.act("cast"); const spin = Math.random() * TAU; for (let k = 0; k < 6; k++) for (let n = 0; n < 4; n++) S.mark(at(S, spin + n / 4 * TAU + k * 0.35, 3 + k * 2), 20 + k * 7, 9, S.tint, { spike: true, r: 2 }); yield* wait(66); for (const p of S.groups(5)) S.mark(S.clamp(p.location), 18, 10, WHITE, { comet: true, r: 3 }); yield* wait(34); },
  },
  { // Sturm: Donnervogel. Er kreist hoch und stürzt sich herab
    *dive(S, f) { S.say("g5"); for (let k = 0; k < 3 + f.phase; k++) { const target = pick(S.fighters()); if (!target) return; const a = Math.random() * TAU; f.speed = 0.7; f.hold = offset(S.clamp(target.location), Math.cos(a) * 9, 8, Math.sin(a) * 9); yield* wait(22); S.act("cast"); const to = S.clamp(target.isValid ? target.location : S.C); for (let i = 0; i < 16; i++) { if (i % 5 === 0) S.circle(to, 3, 16, WARN); yield; } f.speed = 1.3; f.hold = to; S.act("slam"); S.sound("dash", to, 1.3, 6); yield* wait(9); S.slam(to, 3.4); S.sound("impact", to, 1.2); S.burst(to, S.tint, 2); for (const p of S.fighters()) if (flat(p.location, to) < 3.2 && S.low(p, 4)) { S.hurt(p, 11); push(p, to, 1.5, 0.5); } S.act("idle"); yield* wait(14); } f.speed = undefined; },
    *thunder(S, f) { hold(S, f); f.hold.y += 6; S.act("roar"); for (let k = 0; k < 12 + 4 * f.phase; k++) { for (const p of S.groups(4)) S.mark(S.clamp(p.location), 14, 9, S.tint, { bolt: true, r: 2 }); yield* wait(7); } yield* wait(26); },
  },
  { // Leere: Schattengänger. Er verschwindet, taucht hinter dir auf und zieht alle heran
    *stalk(S, f) { S.say("g6"); for (let k = 0; k < 3 + f.phase; k++) { const target = pick(S.fighters()); if (!target) return; S.burst(S.heart(), S.tint, 2); S.sound("blink", S.heart()); const v = target.getViewDirection(), n = Math.hypot(v.x, v.z) || 1, back = S.clamp(offset(target.location, -v.x / n * 3.4, 0, -v.z / n * 3.4)); S.boss.teleport(back); f.hold = back; f.yaw = yawTo(back, target.location); S.act("slam"); for (let i = 0; i < 17; i++) { if (i % 5 === 0) S.circle(back, 4.4, 18, WARN); yield; } S.slam(back, 4.6); S.sound("strike", back, 0.7, 5); for (const p of S.fighters()) if (flat(p.location, back) < 4.6 && S.low(p, 4)) { S.hurt(p, 11); p.addEffect("darkness", 50, { showParticles: false }); } S.act("idle"); yield* wait(12); } },
    *devour(S, f) { S.say("k_void"); f.hold = S.C; f.speed = 0.6; S.act("cast"); S.sound("pull", S.C, 1.1); for (let i = 0; i < 52; i++) { if (i % 4 === 0) { S.circle(S.C, 8, 26, WARN); for (const p of S.fighters()) if (flat(p.location, S.C) > 3) push(p, S.C, -0.3, 0); } yield; } S.burst(offset(S.C, 0, 2, 0), S.tint, 4); S.sound("nova", S.C, 1.5, 6); for (const p of S.fighters()) if (flat(p.location, S.C) < 8) { S.hurt(p, 13); push(p, S.C, 1.8, 0.6); } yield* wait(36); },
  },
  { // Zeit: Uhrmacher. Zeiger fegen über das Zifferblatt, und Einschläge wiederholen sich
    *hands(S, f) { S.say("g7"); f.hold = S.C; f.speed = 0.5; S.act("cast"); S.sound("clock", S.C, 1.1, 8); const cool = new Map(), base = Math.random() * TAU; for (let i = 0; i < 130; i++) { const small = base + i * 0.018, big = base + 2 + Math.floor(i / 10) * 0.42; if (i % 2 === 0) for (const [a, len, c] of [[small, 8, WHITE], [big, S.r, S.tint]]) for (let s = 2; s < len; s += 1.5) S.particle("beam", at(S, a, s, 0.6), c); if (i > 20) for (const p of S.fighters()) { const b = Math.atan2(p.location.z - S.C.z, p.location.x - S.C.x), r = flat(p.location, S.C); if (r > 2 && S.low(p, 0.9) && (cool.get(p.id) ?? 0) < i && [[small, 8], [big, S.r]].some(([a, len]) => r < len && Math.cos(b - a) > 0 && Math.abs(Math.sin(b - a)) * r < 0.9)) { cool.set(p.id, i + 18); S.hurt(p, 9); } } yield; } yield* wait(16); },
    *echo(S, f) { S.say("g7b"); S.act("cast"); const spots = []; for (let k = 0; k < 6; k++) { for (const p of S.groups(4)) { const q = S.clamp(p.location); spots.push(q); S.mark(q, 18, 8, S.tint, { r: 2.6 }); } yield* wait(10); } yield* wait(26); S.act("slam"); S.sound("clock", S.C, 1.5, 8); spots.forEach((q, k) => S.mark(q, 16 + k * 4, 9, WHITE, { r: 2.6, bolt: true })); yield* wait(30 + spots.length * 4); },
  },
];

const shards = SHARD_COLORS.map((color, i) => { const o = origin(i), kit = KITS[i], moves = Object.keys(kit), base = { x: o.x + 0.5, y: o.y + 1, z: o.z + 0.5 };
  /** @type {{ i: number, base: any, solved: boolean, order: number[], done: number, wait: number, show: number, stay: Map<string, any>, phase: number }} */
  const shard = { i, base, solved: false, order: [], done: 0, wait: 0, show: 0, stay: new Map(), phase: 0 };
  const stage = new Stage({
    id: "shard" + i, text: "g", kind: i, entity: "voyager:guardian", at: o, radius: 15, area: [-20, -26, START_X + 8, 26], gate: [START_X, 0, 0], hp: 350, phases: [0.5], heart: 3, tint: [color], speed: [i === 5 ? 0.3 : 0.18, i === 5 ? 0.36 : 0.24], cooldown: [34, 20], music: ["guardian"], fog: "realm_shard" + i, sky: 3, name: "g_name" + i, win: "g_win", poses: POSES,
    build: b => build(b, i), ready: () => shard.solved, within: (p, S) => p.location.x < S.C.x + 14.5, rescue: [0, 1, 10], skyAt: [31, 30, 0], moves: () => moves, attacks: kit,
    drift: (S, p, f) => { const r = [4, 8, 7, 8, 9, 10, 6, 8][i]; return { ...S.clamp(offset(p.location, Math.cos(f.angle * 1.6) * r, 0, Math.sin(f.angle * 1.6) * r)), y: S.floor + [0, 2, 0, 1.5, 0.5, 5, 0.3, 1][i] }; },
    intro: { enter: 14, shots: [[[13, 7, 6], [0, 2, 0]], [44, [-7, 3, 8], [0, 3, 0]], [10, [0, 2, 6], [0, 3.4, 0], EasingType.OutExpo], [30, [0, 2.4, 8], [0, 3, 0], EasingType.Linear]] },
    *arrive(S) { S.f.yaw = 0; S.burst(S.heart(), color, 4); S.sound("portal", S.C, 1.2, 6); for (let k = 0; k < 24; k++) { if (k % 3 === 0) S.circle(S.C, 1 + k / 3, 20, color, S.floor + k * 0.15); yield; } S.act("roar"); S.sound("roar", S.heart(), 0.8 + i * 0.06, 8); yield* wait(30); },
    finale: { ticks: 70, pitch: 1.4, flash: color, rest: 60, shots: [[[0, 3, 8], [0, 3, 0]], [44, [7, 4, 6], [0, 3, 0]], [40, [-9, 7, 9], [0, 3, 0]]], scene(S, k) { if (k % 8 === 0) { S.burst(offset(S.heart(), Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, 0), color, 2); S.sound("shatter", S.C, 0.9 + k / 100, 5); } }, after(S, j) { if (j % 2) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + j * 0.12; S.particle("beam", at(S, a, 3, j * 0.3), color); } if (j === 30) S.say("g_free"); } },
    triumph: S => { S.gate = offset(S.C, 0, 0, 9); }, cleared: S => { S.gate = offset(S.C, START_X, 0, 0); Object.assign(shard, { solved: false, done: 0, order: [] }); shard.stay.clear(); },
  });
  places.push(p => onPath(shard, p)); return { ...shard, shard, stage }; });
/** Die acht Kämpfe; der Mensch (human.js) leiht sich ihre Gestalten. */
export const guardians = shards.map(s => s.stage);
/** Zwischen Startfeld und Rätsel, also noch nicht in der Arena. */
const onPath = (s, p) => p.dimension.id === realm().id && p.location.x > s.base.x + 14 && p.location.x < s.base.x + START_X + 14 && Math.abs(p.location.z - s.base.z) < 30;

function* build({ set, fill, clear, island, ball, hoop }, i) {
  const [rock, ground, trim, , light] = BLOCKS[i]; for (let x = -18; x <= START_X + 8; x += 24) for (let y = -4; y <= 16; y += 5) { fill(x, y, -12, Math.min(START_X + 8, x + 23), y + 4, 12, "air"); yield; } yield* clear(18, 1, 18);
  yield* island(0, 0, 15, 9, rock, (x, z, r) => { const a = Math.atan2(z, x); if (r < 1.5) return light; if (r > 13.8) return trim; return Math.abs(Math.sin(a * 4)) * r < 0.8 || Math.abs(r - 8) < 0.5 ? trim : hash(x, z, i) > 0.8 ? HUE[i] + "_terracotta" : ground; });
  for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 6 * TAU, x = Math.round(Math.cos(a) * 11), z = Math.round(Math.sin(a) * 11), h = 4 + k % 3; fill(x, 1, z, x, h, z, trim); fill(x, 1, z, x, 1, z + 1, trim); set(x, h + 1, z, light); if (i === 0) set(x, h + 2, z, "shroomlight"); else if (i === 2) yield* ball(x, h + 2, z, 1.6, "red_mushroom_block"); else if (i === 6) fill(x, h + 2, z, x, h + 4, z, "purple_stained_glass"); else if (i === 4) fill(x, h + 2, z, x, h + 3, z, "blue_ice"); yield; } // Deckung, je Welt anders gekrönt
  yield* island(PUZZLE_X, 0, 7, 5, rock, (x, z, r) => r > 6 ? trim : r < 1 ? light : ground);
  PADS.forEach((p, k) => { fill(p.x - 1, 0, p.z - 1, p.x + 1, 0, p.z + 1, "polished_blackstone"); set(p.x, 0, p.z, light); }); yield;
  yield* island(START_X, 0, 6, 5, rock, (x, z, r) => r > 5 ? trim : r < 1.2 ? light : ground);
  for (let k = 0; k < LENGTH; k++) if (step(i, k).x > PUZZLE_X + 6) platform({ fill, set }, i, k, true); yield;
  const chest = realm().getBlock(offset(origin(i), PUZZLE_X, 1, -5)); if (chest && chest.typeId !== "minecraft:chest") set(PUZZLE_X, 1, -5, "chest");
  for (let k = 0; k < 5; k++) { const a = hash(k, i) * TAU, x = 30 + k * 11, z = (k % 2 ? 1 : -1) * (15 + hash(i, k) * 6); yield* ball(x, -4 + k * 4, z, 2 + hash(k, i, 2) * 2, k % 2 ? rock : HUE[i] + "_stained_glass"); set(x, -4 + k * 4, z, light); } // schwebende Trümmer der Welt
}
/** Ein Trittstein. In der Welt der Zeit verschwinden sie abwechselnd. */
function platform({ fill, set }, i, k, on) { const s = step(i, k), r = i === 4 ? 1 : k % 3 === 2 ? 0 : 1, b = on ? BLOCKS[i][3] : "air"; fill(s.x - r, s.y, s.z - r, s.x + (r || 1), s.y, s.z + (r || 1), b); if (on) set(s.x, s.y, s.z, k % 3 === 0 ? BLOCKS[i][4] : i === 0 && k % 3 === 1 ? "magma" : b); }

// ---------- Weg zur Arena: Parkour mit der Eigenart der Welt, dann das Rätsel ----------
function parkour(s, { stage }, here, tick) {
  const { i } = s, d = realm(), color = SHARD_COLORS[i];
  if (i === 7 && tick % 6 === 0) { s.phase++; const b = builder(origin(i)); for (let k = 0; k < LENGTH; k++) if (step(i, k).x > PUZZLE_X + 6) platform(b, i, k, k % 3 !== s.phase % 3); } // Zeit: jeder dritte Stein fehlt
  for (const p of here) {
    p.addEffect("night_vision", 400, { showParticles: false }); mood(p, "guardian", "realm_shard" + i); const x = p.location.x - s.base.x, on = x > PUZZLE_X + 7 && x < START_X - 5;
    if (i === 3) { p.addEffect("jump_boost", 30, { amplifier: 2, showParticles: false }); p.addEffect("slow_falling", 30, { showParticles: false }); }
    if (on && i === 2) { const spot = `${Math.round(p.location.x / 2)},${Math.round(p.location.z / 2)}`, last = s.stay.get(p.id); if (last?.spot === spot) { if (++last.n > 5) p.addEffect("poison", 40, { showParticles: false }); } else s.stay.set(p.id, { spot, n: 0 }); } // Gift: nicht stehen bleiben
    if (on && i === 5 && tick % 8 === 0) { const q = { ...p.location }; circle(q, 1.6, 10, WARN, q.y + 0.2, d); system.runTimeout(() => { for (let y = 0; y < 10; y++) particle("beam", offset(q, 0, y, 0), color, d); soundAt(d, "voyager.strike", q, 1.4, 2); if (p.isValid && alive(p) && flat(p.location, q) < 1.5) p.applyDamage(4); }, 24); }
    if (p.location.y < s.base.y - 9) { p.addEffect("slow_falling", 20, { showParticles: false }); p.teleport(offset(s.base, x < PUZZLE_X + 9 ? PUZZLE_X : START_X, 1, 0)); p.playSound("voyager.blink", { volume: 0.5, pitch: 1.4 }); }
  }
  for (let n = 0; n < 5; n++) particle(n ? "glow" : "rise", offset(s.base, 14 + Math.random() * 70, Math.random() * 9 - 3, Math.random() * 16 - 8), color, d);
}
function puzzle(s, { stage }, here, tick) {
  const d = realm(), color = SHARD_COLORS[s.i], pad = k => offset(s.base, PADS[k].x, 0, PADS[k].z), near = here.filter(p => flat(p.location, offset(s.base, PUZZLE_X, 0, 0)) < 9); if (s.solved || !near.length) return;
  if (!s.order.length) { s.order = shuffle([0, 1, 2, 3, 4]).slice(0, 4); s.done = 0; s.show = 0; s.wait = 0; near.forEach(p => p.onScreenDisplay.setActionBar(t("puzzle"))); }
  for (let k = 0; k < 5; k++) circle(pad(k), 1.2, 6, s.order.slice(0, s.done).includes(k) ? rgb(.4, 1, .4) : color, s.base.y + 0.2, d);
  if (s.done === 0 && ++s.wait > 4) { const n = Math.floor((s.wait - 5) / 2); if (n < 4) { if ((s.wait - 5) % 2 === 0) { const c = pad(s.order[n]); for (let y = 0; y < 6; y += 0.6) particle("beam", offset(c, 0, y, 0), WHITE, d); particle("flash", offset(c, 0, 1, 0), color, d); soundAt(d, "voyager.star", c, 0.8 + n * 0.15, 3); } } else if (s.wait > 24) s.wait = 0; else near.forEach(p => p.onScreenDisplay.setActionBar(t("puzzle"))); } // zeigt die Reihenfolge, wiederholt sie nach einer Pause
  for (const p of near) { const k = PADS.findIndex((_, n) => flat(p.location, pad(n)) < 1.3 && p.location.y < s.base.y + 1), was = s.stay.get(p.id + "pad"); if (k === was) continue; s.stay.set(p.id + "pad", k); if (k < 0 || s.order.slice(0, s.done).includes(k)) continue;
    if (k === s.order[s.done]) { s.done++; soundAt(d, "voyager.star", pad(k), 1 + s.done * 0.15, 4); particle("flash", offset(pad(k), 0, 1, 0), rgb(.4, 1, .4), d); if (s.done === 4) return solve(s, stage, near); }
    else { s.done = 0; s.wait = 0; soundAt(d, "voyager.creak", pad(k), 1.4, 3); near.forEach(q => q.onScreenDisplay.setActionBar(t("puzzle_no"))); }
  }
}
function solve(s, stage, near) {
  s.solved = true; stage.gate = offset(stage.C, 11, 0, 0); const { fill, set } = builder(origin(s.i)), d = realm(); fill(14, 0, -1, PUZZLE_X - 6, 0, 1, HUE[s.i] + "_stained_glass"); for (let x = 14; x < PUZZLE_X - 5; x += 2) set(x, 0, 0, BLOCKS[s.i][4]); // Brücke in die Arena
  near.forEach(p => { p.onScreenDisplay.setActionBar(t("puzzle_yes")); shake(p, 0.4, 0.8); }); soundAt(d, "beacon.activate", offset(s.base, PUZZLE_X, 0, 0), 1.2, 6); const mark = "voyager:chest" + s.i; if (world.getDynamicProperty(mark)) return;
  const box = d.getBlock(offset(origin(s.i), PUZZLE_X, 1, -5))?.getComponent("minecraft:inventory")?.container; if (!box) return; world.setDynamicProperty(mark, true); // Schatz: einmal je Welt
  const gift = (id, n) => { const item = new ItemStack("minecraft:" + id, 1); item.amount = Math.min(n, item.maxAmount); box.addItem(item); }; gift("diamond", 6); gift("golden_apple", 3); gift("experience_bottle", 24); gift(["blaze_rod", "gold_ingot", "slime_ball", "shulker_shell", "blue_ice", "trident", "ender_pearl", "netherite_scrap"][s.i], s.i === 5 ? 1 : s.i === 7 ? 4 : 8); box.addItem(new ItemStack("voyager:star_steel", 3));
}
let beat = 0;
system.runInterval(() => {
  beat++; const players = realm().getPlayers().filter(p => alive(p)); if (!players.length) return;
  for (const { shard, stage } of shards) { const here = players.filter(p => onPath(shard, p) && !stage.inside(p)); if (!here.length) continue; stage.used = true; stage.empty = 0; keepSky(offset(shard.base, 31, 30, 0), 3); parkour(shard, { stage }, here, beat); puzzle(shard, { stage }, here, beat); }
}, 10);
