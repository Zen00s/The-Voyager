// Die verdorbene Elaria: Der Schatten des Königs hat die Prinzessin in seiner Gewalt. Ziel ist, sie zu befreien, nicht sie zu töten.
// Kniff: Sinkt ihre Kraft, erscheinen drei Fesselkristalle. Nur wer die Kristalle zerstört, sprengt eine der drei Ketten.
import { system, EasingType } from "@minecraft/server";
import { TAU, WARN, KILL_CAUSES, realm, flat, hash, offset, pick, push, shake, smooth, t, wait, yawTo } from "./lib.js";
import { Stage, rgb, together, later, WHITE } from "./engine.js";
import { empowered } from "./gear.js";
import { toughness } from "./progress.js";

const TINT = [rgb(1, .2, .45), rgb(.75, .2, 1), rgb(1, .1, .2)], LIGHT = rgb(.7, .85, 1), GOLD = rgb(1, .82, .45), CRYSTAL = "voyager:chain_crystal", CRYSTAL_HP = 60, BIND = 600; // 30 Sekunden Zeit für die Kristalle
const PILLARS = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ x: Math.round(23 * Math.cos((i + 0.5) / 8 * TAU)), z: Math.round(23 * Math.sin((i + 0.5) / 8 * TAU)) }));
/** Die Mauer aus Schatten um sie bricht erst, wenn alle Kristalle zerstört sind. */
function* bound(S, f) {
  const at = f.hold = offset(S.C, 0, 1.5, 0); f.bound = true; f.speed = 0.5; f.yaw = 0; S.act("bound"); S.say("el_bind"); S.sound("creak", S.C, 0.8, 10); S.burst(at, TINT[f.phase], 4); const spin = Math.random() * TAU;
  f.crystals = [0, 1, 2].map(k => { const a = spin + k / 3 * TAU, pos = S.clamp(offset(S.C, Math.cos(a) * 16, 0, Math.sin(a) * 16)); S.burst(offset(pos, 0, 2, 0), TINT[1], 2); return { hp: CRYSTAL_HP, e: S.spawn("chain_crystal", offset(pos, 0, 0.6, 0)) }; });
  for (let i = 0; i < BIND; i++) {
    const left = f.crystals.filter(c => c.e.isValid); if (!left.length) break; const c = S.heart(); if (i % 4 === 0) for (const { e } of left) S.ray(offset(e.location, 0, 1.6, 0), c, TINT[f.phase], "glow", 1.8); if (i % 60 === 0) S.say("el_bind"); if (i > BIND - 100 && i % 20 === 0) S.sound("heartbeat", S.C, 1.3, 10);
    if (i % 34 === 20) for (const p of S.groups(5)) S.mark(S.clamp(p.location), 24, 10, TINT[1], { comet: true, r: 2.8 }); if (i % 90 === 70) for (const { e } of left) for (const p of S.fighters()) if (flat(p.location, e.location) < 5) { S.hurt(p, 7); push(p, e.location, 1.3, 0.4); } yield;
  }
  const broken = !f.crystals.some(c => c.e.isValid); for (const { e } of f.crystals) if (e.isValid) e.remove(); f.crystals = []; f.minions = f.minions.filter(e => e.isValid); f.bound = false; f.speed = undefined;
  if (broken) { f.chains--; S.put("chains", f.chains); S.sound("shatter", S.heart(), 0.8, 10); S.burst(S.heart(), LIGHT, 6); S.shakeAll(1, 1); for (const p of S.fighters()) p.onScreenDisplay.setActionBar(f.chains ? { translate: "voyager.el_chain", with: [String(f.chains)] } : t("el_last")); S.act("stun"); yield* wait(60); if (!f.chains) system.run(() => { f.freed = true; S.defeat(); }); }
  else { S.boss.getComponent("minecraft:health").setCurrentValue(Math.min(S.def.hp, S.health() + 260)); S.say("el_fail"); S.sound("roar", S.heart(), 1.4, 8); yield* wait(20); }
}
const floorLines = (S, n, spin) => Array.from({ length: n }, (_, k) => { const a = spin + k / n * TAU; return { x: S.boss.location.x, z: S.boss.location.z, dx: Math.cos(a), dz: Math.sin(a), len: 40 }; });

export const elaria = new Stage({
  id: "elaria", entity: "voyager:dark_elaria", at: { x: 0, y: 100, z: 700 }, radius: 34, hp: 1500, phases: [0.66, 0.33], phased: true, heart: 2.2, tint: TINT, speed: [0.3, 0.36, 0.44], cooldown: [30, 22, 14], music: ["elaria", "elaria", "elaria"], fog: "realm_elaria", sky: S => S.won ? 4 : 2,
  poses: ["cast", "spin", "sing", "point", "bound", "stun", "roar", "death"],
  *build({ set, fill, clear, island, hoop }) {
    yield* clear(37, 1, 26); const marble = ["black_concrete", "polished_blackstone", "blackstone", "gray_concrete"];
    yield* island(0, 0, 34, 18, (x, z) => smooth(x / 4, z / 4) > 0.55 ? "crying_obsidian" : "blackstone", (x, z, r) => { const a = Math.atan2(z, x), petal = Math.abs(Math.cos(a * 4)) * 15 + 3; if (r < 2.2) return "pearlescent_froglight"; if (r > 32.6) return "gilded_blackstone"; if (Math.abs(r - petal) < 0.8) return "gold_block"; if (r < petal) return smooth(x / 2, z / 2) > 0.58 ? "red_concrete" : "black_concrete"; if (Math.abs(r - 26) < 0.6) return "crying_obsidian"; return marble[Math.floor(hash(x >> 1, z >> 1) * 4)]; }); // zerbrochene Rosette
    PILLARS.forEach((p, i) => { const h = 6 + (i * 5) % 7; fill(p.x - 1, 1, p.z - 1, p.x + 1, 1, p.z + 1, "gilded_blackstone"); fill(p.x, 2, p.z - 1, p.x, h, p.z + 1, "quartz_pillar"); fill(p.x - 1, 2, p.z, p.x + 1, h, p.z, "quartz_pillar"); set(p.x, h + 1, p.z, i % 2 ? "magenta_stained_glass" : "pearlescent_froglight"); if (i % 3 === 0) for (let y = 2; y < h; y++) set(p.x + 1, y, p.z + 1, "crying_obsidian"); }); yield;
    // der Thron des Sternenpalasts, in Schatten versunken: hohe Rückwand mit zersplittertem Rosettenfenster
    fill(-5, 1, -31, 5, 1, -26, "polished_blackstone"); fill(-3, 2, -31, 3, 2, -28, "black_concrete"); for (let x = -9; x <= 9; x++) for (let y = 1; y <= 18; y++) { const r = Math.hypot(x, y - 11); if (r > 9.4 && (y > 11 || Math.abs(x) > 8)) continue; if (hash(x, y, 5) > 0.93) continue; const petal = Math.abs(Math.cos(Math.atan2(y - 11, x) * 4)) * 6; set(x, y, -32, r > 7.6 ? "gilded_blackstone" : r < 1.6 ? "pearlescent_froglight" : Math.abs(r - petal) < 0.7 ? "gold_block" : r < petal ? "red_stained_glass" : "purple_stained_glass"); if (y % 6 === 0 && x === 9) yield; }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { fill(s * (8 + k * 5), 1, -30 + k * 2, s * (8 + k * 5), 9 - k * 2, -30 + k * 2, "polished_blackstone"); set(s * (8 + k * 5), 10 - k * 2, -30 + k * 2, "soul_lantern"); } hoop(12, 37, i => i % 11 < 4 ? pick(["blackstone", "black_concrete", "crying_obsidian"]) : ""); // schwebende Trümmer der Kuppel
  },
  gate: [0, 0, 27], spawn: [0, 3, -26],
  intro: { enter: 20, shots: [[[0, 14, 32], [0, 8, -30]], [60, [-9, 4, 2], [0, 5, -26]], [60, [5, 4, -17], [0, 5, -26], EasingType.InOutCubic], [50, [-1.6, 4.8, -21], [0, 5.2, -26]], [12, [0, 3, -10], [0, 6, -26], EasingType.OutExpo], [44, [0, 3.6, -6], [0, 5, -26], EasingType.Linear]] },
  begin(S) { S.f.chains = 3; S.f.crystals = []; S.put("chains", 3); },
  *arrive(S, staged) { const f = S.f; f.yaw = 0; S.act("bound"); if (staged) { yield* wait(40); S.say("el_1"); yield* wait(56); S.say("el_2"); S.sound("whisper", S.heart(), 0.8); yield* wait(56); } S.act("roar"); for (let i = 0; i < 20; i++) { S.circle(S.boss.location, 5 - i * 0.2, 16, TINT[0], S.floor + 2 + i * 0.12); yield; } S.sound("roar", S.heart(), 1.5, 8); S.burst(S.heart(), TINT[0], 6); S.shakeAll(1, 1.2); S.say("el_3"); yield* wait(34); },
  moves: phase => ["lances", "waltz", "stars", "tears", ...(phase ? ["lullaby", "moon"] : []), ...(phase > 1 ? ["mirrors", "lances"] : [])],
  drift: (S, target, f) => offset(S.clamp(offset(target.location, Math.cos(f.angle * 1.7) * 9, 0, Math.sin(f.angle * 1.7) * 9)), 0, 1.6 + Math.sin(f.tick * 0.07) * 0.5, 0), // schwebend, tänzelnd
  tick(S, f) { if (f.tick % 3 === 0) S.particle("rise", offset(S.boss.location, Math.random() * 1.6 - 0.8, Math.random() * 1.5, Math.random() * 1.6 - 0.8), S.tint); },
  guard(S, f, e) { if (!f.bound) return 1; const by = e.damageSource.damagingEntity; system.run(() => { S.say("el_dont"); if (by?.isValid) { S.particle("flash", by.location, WARN); push(by, S.boss.location, 1, 0.3); } }); return 0; }, // gefesselt: sie trägt keine Schuld
  /** Kraft am Ende: Solange noch Ketten halten, wird sie gebunden statt besiegt. */
  spare(S, f) { if (f.freed || !f.chains) return false; S.boss.getComponent("minecraft:health").setCurrentValue(Math.max(1, S.health())); if (!f.bound) { S.finish(); f.marks = []; f.zones = []; f.job = bound(S, f); } return true; },
  other(S, f, e) {
    if (e.hurtEntity.typeId !== CRYSTAL) return false; const c = f.crystals.find(x => x.e.id === e.hurtEntity.id); if (!c || KILL_CAUSES.includes(e.damageSource.cause)) return false; e.cancel = true; const by = e.damageSource.damagingEntity; if (!by || by.typeId.startsWith("voyager:") || (c.next ?? 0) > f.tick) return true; c.next = f.tick + 8; const amount = Math.min(40, empowered(e)) / toughness(S.fighters().length);
    system.run(() => { if (!c.e.isValid || S.f !== f) return; c.hp -= amount; const pos = offset(c.e.location, 0, 1.4, 0); S.sound("random.anvil_land", pos, 1.8, 1); S.particle("glow", pos, WHITE); if (c.hp > 0) return; S.burst(pos, TINT[1], 4); S.sound("shatter", pos, 1.2, 8); c.e.remove(); }); return true;
  },
  *change(S, f) { S.act("roar"); f.hold = offset(S.C, 0, 4, 0); S.sound("whisper", S.C, 0.7, 10); yield* wait(30); if (f.chains > 3 - f.phase) yield* bound(S, f); },
  after(S) { S.f.still = false; },
  attacks: {
    *lances(S, f) { // Sternenlanzen: erst Kreuz, dann um einen halben Schritt gedreht
      const n = 6 + f.phase; let spin = Math.random() * TAU; f.hold = { ...S.boss.location }; for (let k = 0; k < 3; k++, spin += Math.PI / n) { S.act("point"); S.sound("cast", S.heart(), 1.4, 6); yield* S.lines(floorLines(S, n, spin), 24, 12, S.tint, 1); S.sound("gaze", S.heart(), 1.6, 5); S.act("idle"); yield* wait(12); } yield* wait(10);
    },
    *waltz(S, f) { // Walzer: Sie wirbelt in Dreierschritten über die Tanzfläche, jeder Schritt endet mit einem Schlag
      S.act("spin"); S.say("el_waltz"); f.speed = 0.95; for (let k = 0; k < 6 + 2 * f.phase; k++) { const p = pick(S.fighters()); if (!p) return; const near = k % 3 === 2, to = near ? S.clamp(p.location) : S.clamp(offset(p.location, Math.cos(k * 2.1) * 9, 0, Math.sin(k * 2.1) * 9)); f.hold = offset(to, 0, 0.6, 0); for (let i = 0; i < 16; i++) { if (i % 4 === 0) S.circle(to, near ? 4.4 : 3, 18, near ? WARN : S.tint); S.particle("glow", S.heart(), S.tint); yield; } S.sound("star", to, 0.7 + (k % 3) * 0.2, 6); S.slam(to, near ? 4.4 : 3); if (near) S.sound("strike", to, 1.2, 6); for (const q of S.fighters()) if (flat(q.location, to) < (near ? 4.4 : 3) && S.low(q, 4)) { S.hurt(q, near ? 13 : 9); push(q, to, 1.2, 0.4); } yield* wait(near ? 10 : 3); } f.speed = undefined; yield* wait(14);
    },
    *stars(S, f) { // Sternbild: Punkte verbinden sich zu Linien, die danach explodieren
      f.hold = offset(S.C, 0, 6, 0); f.speed = 0.5; S.act("cast"); S.say("el_stars"); const n = 7 + 2 * f.phase, points = Array.from({ length: n }, (_, k) => k % 2 && S.fighters().length ? S.around(pick(S.fighters()).location, 4) : S.around(S.C, S.r - 5)); for (let k = 0; k < n; k++) { S.particle("flash", offset(points[k], 0, 0.5, 0), LIGHT); S.sound("star", points[k], 0.8 + k * 0.07, 4); yield* wait(5); }
      const lines = points.slice(1).map((b, k) => { const a = points[k], len = Math.max(0.1, flat(a, b)); return { x: a.x, z: a.z, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, len }; }); yield* S.lines(lines, 32, 13, LIGHT, 1.3); points.forEach(p => S.mark(p, 12, 12, S.tint, { r: 3.4 })); S.sound("nova", S.C, 1.6, 5); yield* wait(34);
    },
    *tears(S, f) { // Tränen: Splitterringe um sie herum und Regen auf euch
      S.act("cast"); f.hold = { ...S.boss.location }; for (let k = 0; k < 4 + f.phase; k++) { const c = S.heart(), spin = k * 0.2; for (let n = 0; n < 12; n++) { const a = spin + n / 12 * TAU; S.shoot(offset(c, Math.cos(a), -0.6, Math.sin(a)), offset(c, Math.cos(a) * 10, -1.4, Math.sin(a) * 10), 0.55); } for (const p of S.groups(5)) S.mark(S.clamp(p.location), 22, 11, LIGHT, { comet: true, r: 2.6 }); S.sound("cast", c, 1.2, 5); yield* wait(20); } yield* wait(18);
    },
    *lullaby(S, f) { // Schlaflied: Solange sie singt, darf sich niemand bewegen
      f.hold = offset(S.C, 0, 3, 0); f.speed = 0.6; S.act("sing"); S.say("el_sing"); S.sound("star", S.C, 0.6, 10); for (let i = 0; i < 34; i++) { if (i % 10 === 0) { S.say("el_sing"); S.sound("star", S.C, 0.6 + i / 60, 8); } S.circle(S.C, 3 + i * 0.8, 20, LIGHT, S.floor + 0.6); yield; }
      const spots = new Map(S.fighters().map(p => [p.id, { ...p.location }])), hit = new Map(); f.still = true; for (let i = 0; i < 60; i++) { if (i % 15 === 0) { S.say("el_still"); S.sound("star", S.heart(), 0.8 + (i / 15) * 0.12, 9); } if (i % 5 === 0) S.circle(S.heart(), 2 + (i % 20) / 4, 14, S.tint, S.heart().y); for (const p of S.fighters()) { const was = spots.get(p.id) ?? p.location; if (i > 6 && flat(p.location, was) > 0.35 && (hit.get(p.id) ?? 0) < i) { hit.set(p.id, i + 20); S.hurt(p, 10); p.addEffect("slowness", 20, { amplifier: 2, showParticles: false }); S.particle("flash", offset(p.location, 0, 1, 0), WARN); } if (i % 10 === 0) spots.set(p.id, { ...p.location }); } yield; } f.still = false; S.say("el_move"); yield* wait(26);
    },
    *moon(S, f) { // Spiegelmond: Ringe von außen nach innen und zurück, jeder mit einer Lücke
      f.hold = S.C; f.speed = 0.6; S.act("roar"); S.say("jump"); yield* wait(24); const gap = Math.random() * TAU; yield* together(S.wave(S.C, S.tint, 12, { inward: true, reach: S.r, step: 0.6, gap }), later(34, S.wave(S.C, LIGHT, 12, { gap: gap + 2, reach: S.r, step: 0.7 })), later(68, S.wave(S.C, S.tint, 12, { inward: true, reach: S.r, step: 0.7, gap: gap + 4 }))); yield* wait(16);
    },
    *mirrors(S, f) { // Spiegelbilder am Rand feuern reihum Lanzen durch die Mitte
      S.act("point"); S.say("el_mirror"); const spin = Math.random() * TAU, n = 6, spots = Array.from({ length: n }, (_, k) => S.clamp(offset(S.C, Math.cos(spin + k / n * TAU) * 25, 0, Math.sin(spin + k / n * TAU) * 25))); spots.forEach(s => S.burst(offset(s, 0, 2, 0), S.tint, 2)); S.sound("blink", S.C, 1.2, 8); yield* wait(12);
      for (let k = 0; k < n; k++) { const s = spots[k], p = pick(S.fighters()); if (!p) return; const to = S.clamp(p.location), len = Math.max(0.1, flat(s, to)); for (let y = 0; y < 3; y += 0.6) S.particle("beam", offset(s, 0, y, 0), LIGHT); f.yaw = yawTo(S.boss.location, to); yield* S.lines([{ x: s.x, z: s.z, dx: (to.x - s.x) / len, dz: (to.z - s.z) / len, len: 54 }], 17, 13, k % 2 ? S.tint : LIGHT, 1.2); S.sound("strike", to, 1.5, 4); } yield* wait(18);
    },
  },
  finale: { ticks: 190, pitch: 1.5, flash: rgb(.9, .95, 1), rest: 200, at: S => offset(S.C, 0, 2, 0),
    shots: [[[0, 3, 9], [0, 4, 0]], [60, [-4, 4, 6], [0, 4, 0]], [70, [5, 5, 7], [0, 5, 0]], [60, [0, 4, 5], [0, 4.4, 0], EasingType.InCubic], [120, [0, 3.4, 8], [0, 3, 0], EasingType.OutSine]],
    scene(S, i) { const c = S.heart(); if (i === 12) S.say("el_4"); if (i === 80) S.say("el_5"); if (i % 26 === 1) { S.sound("shatter", c, 0.7 + i / 300, 7); S.burst(c, i % 52 === 1 ? TINT[1] : TINT[2], 3); } if (i % 2 === 0) for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + i * 0.07, r = 1 + i * 0.05; S.particle("beam", offset(c, Math.cos(a) * r, i * 0.02, Math.sin(a) * r), TINT[k % 3]); } if (i > 110 && i % 3 === 0) S.circle(c, 9 * (1 - (i - 110) / 82), 18, LIGHT, c.y); if (i === 110) S.sound("charge", c, 1.5, 7); }, // der Schatten löst sich von ihr
    after(S, j) { if (j === 1) { const e = realm().spawnEntity("voyager:princess", offset(S.C, 0, 0.2, 0)); e.setProperty("voyager:calm", 1); e.setRotation({ x: 0, y: 0 }); S.freed = e; S.sound("star", S.C, 0.8, 8); } if (j < 160 && j % 3 === 0) { S.particle("rise", S.around(S.C, 4), pick([LIGHT, GOLD])); S.circle(S.C, 2.4, 10, LIGHT); } if (j === 24) S.say("el_6"); if (j === 80) S.say("el_7"); if (j === 136) S.say("el_8"); if (j === 195 && S.freed?.isValid) { S.burst(offset(S.C, 0, 1.5, 0), LIGHT, 3); S.freed.remove(); } } },
  cleared(S) { if (S.freed?.isValid) S.freed.remove(); },
});
