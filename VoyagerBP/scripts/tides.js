// Thalassor, Gott der Gezeiten: steigt in einer Lichtsäule herab und richtet mit Flut, Lichtspeeren und Dreizack.
// Kniff: Steckt sein Dreizack im Boden, kann man ihn zerschlagen. Dann verliert der Gott seinen Schild und stürzt zu Boden.
import { system, EasingType } from "@minecraft/server";
import { TAU, WARN, KILL_CAUSES, flat, hash, offset, pick, push, realm, shake, smooth, wait, yawTo, decal, telegraph, cataclysm } from "./lib.js";
import { Stage, later, rgb, together, WHITE } from "./engine.js";
import { empowered } from "./gear.js";
import { toughness } from "./progress.js";

const TINT = [rgb(.25, .9, 1), rgb(.35, .6, 1), rgb(1, .82, .4)], GOLD = rgb(1, .82, .4), SAFE = rgb(.3, 1, .5), R = 27;
const SHIELD = 0.45, OPEN = 2.2, SPEAR_HP = 70, SPEAR = "voyager:trident", GAP = 3.4, ARK = 4.5;

/** Eine Flutwelle rollt über die ganze Insel; nur durch die grüne Gasse kommt man durch. */
function* flood(S, a, gap, dmg) {
  const dx = Math.cos(a), dz = Math.sin(a), at = (s, u, y) => offset(S.C, dx * s - dz * u, y, dz * s + dx * u), hit = new Set(); S.sound("charge", at(-R, 0, 0), 1.3, 7);
  for (let s = -R; s <= R; s += 3) if (Math.hypot(s, gap) < R) decal("lane", at(s, gap, 0.14), GAP, 90, SAFE, realm()); for (let i = 0; i < 34; i++) { if (i % 8 === 0) for (let u = -R; u <= R; u += 2.2) if (Math.abs(u - gap) > GAP) S.particle("warn", at(-Math.sqrt(R * R - u * u), u, 0.15), WARN); yield; }
  S.sound("leap", at(-R, 0, 0), 0.5, 10); S.shakeAll(0.3, 2);
  for (let s = -R; s < R; s += 0.62) {
    for (let u = -R; u <= R; u += 1.7) if (Math.abs(u - gap) > GAP && Math.hypot(s, u) < R + 1) { decal("flare", at(s, u, 1.6), 2.3, 9, S.tint, realm()); if (Math.random() < 0.12) S.particle("sparks", at(s, u, 2.4), WHITE); }
    for (const p of S.fighters()) { const x = p.location.x - S.C.x, z = p.location.z - S.C.z, u = z * dx - x * dz; if (!hit.has(p.id) && Math.abs(x * dx + z * dz - s) < 1 && Math.abs(u - gap) > GAP && S.low(p, 5)) { hit.add(p.id); S.hurt(p, dmg); p.applyKnockback({ x: dx * 1.6, z: dz * 1.6 }, 0.6); shake(p, 0.8, 0.5); } } yield;
  }
}
/** Dreizack zurück in die Hand. */
function recall(S, f) { const e = f.spear?.e; f.spear = undefined; f.minions = f.minions.filter(m => m !== e); if (e?.isValid) { S.burst(offset(e.location, 0, 3, 0), S.tint, 2); e.remove(); } S.put("armed", 1); }
function strike(S, f, spear, amount) {
  if (S.f !== f || f.spear !== spear || !spear.e.isValid) return; const at = offset(spear.e.location, 0, 3, 0); spear.hp -= amount; S.particle("sparks", at, WHITE); S.sound("random.anvil_land", at, 1.6, 1.5); if (spear.hp > 0) return;
  S.burst(at, GOLD, 5); S.sound("shatter", at, 0.7, 10); S.shakeAll(0.9, 0.7); f.fallen = true; recall(S, f);
}

export const tides = new Stage({
  id: "tides", entity: "voyager:tide_god", at: { x: 500, y: 100, z: -500 }, radius: R, hp: 1300, phases: [0.66, 0.34], phased: true, heart: 5.6, tint: TINT, speed: [0.24, 0.3, 0.36], cooldown: [34, 24, 15], music: ["tides", "tides", "tides"], fog: "realm_tides", sky: 1,
  poses: ["cast", "throw", "slam", "judge", "stun", "roar", "death"],
  *build({ set, fill, clear, island, ball, hoop }) {
    yield* clear(36, 1, 32);
    yield* island(0, 0, R, 13, (x, z) => smooth(x / 3, z / 3) > 0.55 ? "prismarine_bricks" : "dark_prismarine", (x, z, r) => { const a = Math.atan2(z, x); if (r < 2) return "sea_lantern"; if (r > R - 1 || Math.abs(r - 9) < 0.5 || Math.abs(r - 18) < 0.5) return "gold_block"; if (r > R - 2.6) return "quartz_block"; if (r > 9 && r < 18 && Math.abs(Math.sin(a * 4)) * r < 0.8) return "sea_lantern"; return Math.sin(r * 1.15 + Math.sin(a * 6) * 1.3) > 0.5 ? "prismarine_bricks" : r > 18 ? "dark_prismarine" : "prismarine"; });
    for (let i = 0; i < 12; i++) { // schwebender Säulenkranz mit Bögen und erstarrten Wasserfällen
      const a = (i + 0.5) / 12 * TAU, x = Math.round(Math.cos(a) * 32), z = Math.round(Math.sin(a) * 32); fill(x - 1, -2, z - 1, x + 1, 0, z + 1, "gold_block"); fill(x, 1, z, x, 13, z, "quartz_pillar"); fill(x - 1, 14, z - 1, x + 1, 14, z + 1, "gold_block"); set(x, 15, z, "sea_lantern");
      for (let k = 1; k < 16; k++) { const b = a + k / 16 * TAU / 12, y = 14 + Math.sin(k / 16 * Math.PI) * 3; set(Math.cos(b) * 32, y, Math.sin(b) * 32, k === 8 ? "sea_lantern" : "quartz_block"); } for (let k = -2; k <= 2; k++) { const b = a + k * 0.036; fill(Math.cos(b) * (R + 1.2), -16 + Math.abs(k) * 3, Math.sin(b) * (R + 1.2), Math.cos(b) * (R + 1.2), -1, Math.sin(b) * (R + 1.2), k % 2 ? "light_blue_stained_glass" : "blue_stained_glass"); } yield;
    }
    fill(-1, -8, -41, 1, 22, -39, "gold_block"); fill(-9, 20, -41, 9, 22, -39, "gold_block"); for (const x of [-8, 0, 8]) { fill(x - 1, 22, -41, x + 1, x ? 32 : 37, -39, "sea_lantern"); fill(x, x ? 33 : 38, -40, x, x ? 36 : 42, -40, "gold_block"); yield; } // riesiger Dreizack hinter der Arena
    for (let i = 0; i < 5; i++) { const a = hash(i, 9) * TAU; yield* ball(Math.cos(a) * 42, -8 + i * 6, Math.sin(a) * 42, 2 + hash(i, 4) * 2, pick(["prismarine", "dark_prismarine", "light_blue_stained_glass"])); }
  },
  gate: [0, 0, 21], reach: 47, spawn: [0, 42, -6],
  intro: { enter: 30, shots: [[[0, 3, 24], [0, 26, -6]], [50, [-11, 3, 15], [0, 24, -6]], [44, [7, 2, 11], [0, 9, -6], EasingType.InOutCubic], [14, [0, 3, 3], [0, 8, -6], EasingType.OutExpo], [52, [0, 5, 11], [0, 7, -6], EasingType.Linear]] },
  *arrive(S, staged) { // steigt in einer Lichtsäule vom Himmel herab
    const f = S.f, land = offset(S.C, 0, 1, -6), floor = { ...land, y: S.floor }; f.yaw = 0; f.speed = 0.65; f.hold = land; S.act("judge"); telegraph(floor, 9, 66, realm()); S.sound("star", floor, 0.5, 10); for (let i = 0; i < 66; i++) { if (i % 5 === 0) for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + i * 0.06; decal("pillar", offset(floor, Math.cos(a) * 5, 9 + (i % 3) * 7, Math.sin(a) * 5), 1.4, 14, k % 2 ? GOLD : TINT[0], realm()); } if (staged && i % 22 === 0) S.sound("heartbeat", floor, 0.6 + i / 200, 10); yield; }
    f.speed = undefined; cataclysm(floor, 24, TINT[0], realm()); S.sound("nova", floor, 1.1, 8); S.act("roar"); S.shakeAll(1.2, 1.5); yield* wait(16); S.sound("roar", S.heart(), 0.6, 10); yield* wait(32);
  },
  moves: phase => ["trident", "flood", "spears", ...(phase ? ["fist", "maelstrom"] : []), ...(phase > 1 ? ["deluge", "trident"] : [])],
  drift: (S, target, f) => offset(S.clamp({ x: target.location.x + Math.cos(f.angle) * 8, y: 0, z: target.location.z + Math.sin(f.angle) * 8 }), 0, 1 + Math.sin(f.tick * 0.05) * 0.5, 0),
  tick(S, f) { if (f.tick % 5 === 0) S.particle("rise", S.around(S.boss.location, 3), S.tint); if (f.tick % 30 === 0) decal("pool", { ...S.boss.location, y: S.floor + 0.13 }, 3.4, 44, S.tint, realm()); },
  guard: (S, f) => f.open ? OPEN : SHIELD,
  /** Schläge gegen den Dreizack im Boden. */
  other(S, f, e) {
    if (e.hurtEntity.typeId !== SPEAR || f.spear?.e.id !== e.hurtEntity.id) return false; const { cause, damagingEntity: by } = e.damageSource, spear = f.spear; if (KILL_CAUSES.includes(cause)) return true; e.cancel = true;
    if (f.dying || !by || by.typeId.startsWith("voyager:") || (spear.next.get(by.id) ?? 0) > f.tick) return true; spear.next.set(by.id, f.tick + 8); const amount = Math.min(60, empowered(e)) / toughness(S.fighters().length); system.run(() => strike(S, f, spear, amount)); return true;
  },
  after(S) { S.f.open = S.f.fallen = false; recall(S, S.f); },
  *change(S, f) { f.hold = offset(S.C, 0, 2, 0); f.speed = 0.7; S.act("roar"); S.sound("roar", S.heart(), 0.7 + f.phase * 0.12, 10); yield* wait(54); S.act("slam"); yield* wait(18); yield* S.wave(S.C, S.tint, 11, { reach: R }); },
  attacks: {
    *trident(S, f) { // wirft seinen Dreizack; solange er steckt, zucken Blitze daraus. Zerschlagen!
      const target = pick(S.fighters()); if (!target) return; f.yaw = yawTo(S.boss.location, target.location); f.hold = { ...S.boss.location }; S.act("throw"); S.sound("charge", S.heart(), 1.4, 7); const at = S.clamp(target.location, R - 5); telegraph(at, 4.4, 32, realm()); yield* wait(28); S.put("armed", 0); S.ray(S.heart(), at, S.tint); S.ray(S.heart(), at, WHITE, "glow", 1); yield* wait(4);
      S.slam(at, 4.4); S.sound("impact", at, 0.8, 10); S.shakeAll(0.7, 0.5); for (const p of S.fighters()) if (flat(p.location, at) < 4.4 && S.low(p, 5)) { S.hurt(p, 13); push(p, at, 1.4, 0.6); } f.spear = { e: S.spawn("trident", at), hp: SPEAR_HP, next: new Map() }; f.hold = f.yaw = undefined; S.act("idle"); S.say("td_spear"); let a = Math.random() * TAU;
      for (let i = 0; i < 4 && f.spear; i++, a += 0.6) { const n = 4 + f.phase, rays = Array.from({ length: n }, (_, k) => { const b = a + k / n * TAU; return { x: at.x, z: at.z, dx: Math.cos(b), dz: Math.sin(b), len: 22 }; }), shot = S.lines(rays, 26, 9, S.tint); for (let k = 0; k < 48 && f.spear; k++) { shot.next(); yield; } }
      if (f.fallen) { f.fallen = false; f.open = true; f.hold = { ...S.boss.location, y: S.floor }; S.act("stun"); S.say("td_open"); S.sound("creak", S.heart(), 0.8, 8); for (let i = 0; i < 120; i++) { if (i % 20 === 0) decal("hoop", offset(f.hold, 0, 0.15, 0), 4, 24, GOLD, realm()); if (i % 6 === 0) S.particle("sparks", S.heart(), S.tint); yield; } f.open = false; return; }
      recall(S, f); S.sound("dash", at, 0.8, 8); yield* S.wave(at, S.tint, 10, { reach: 24 });
    },
    *flood(S, f) { // Flutwellen aus wechselnden Richtungen
      f.hold = offset(S.C, 0, 3, 0); S.act("judge"); S.say("td_flood"); const turn = Math.random() * TAU; yield* together(...Array.from({ length: 2 + f.phase }, (_, k) => later(k * 84, flood(S, turn + k * TAU / 4, Math.random() * 18 - 9, 13)))); yield* wait(12);
    },
    *spears(S, f) { // Lichtspeere: erst ein Ring um dich, dann die Mitte
      S.act("cast"); for (let k = 0; k < 3 + f.phase; k++) { for (const p of S.groups(7)) { const c = S.clamp(p.location); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + k * 0.4; S.mark(S.clamp(offset(c, Math.cos(a) * 6, 0, Math.sin(a) * 6), R - 1), 24 + i, 9, i % 2 ? GOLD : S.tint, { r: 2, spike: true, comet: true, pitch: 1.3 }); } S.mark(c, 48, 12, WHITE, { r: 3.6, spike: true, bolt: true, pitch: 0.8 }); } S.sound("star", S.heart(), 0.8 + k * 0.12, 8); yield* wait(44); if (k % 2) S.act("cast"); else S.act("idle"); } yield* wait(24);
    },
    *fist(S, f) { // Faust des Gottes: gewaltige Schläge vom Himmel
      for (let k = 0; k < 3 + f.phase; k++) { const p = pick(S.fighters()); if (!p) return; const at = S.clamp(p.location, R - 4); f.hold = offset(S.clamp(offset(at, 0, 0, -9)), 0, 3, 0); S.act("slam"); S.sound("charge", at, 0.8, 7); S.mark(at, 36, 16, S.tint, { r: 7, bolt: true, comet: true, up: 0.9, pitch: 0.5, then: () => { cataclysm(at, 9, S.tint, realm()); S.sound("impact", at, 0.6, 10); S.shakeAll(0.9, 0.6); } }); yield* wait(42); S.act("idle"); yield* wait(4); }
    },
    *maelstrom(S, f) { // Mahlstrom: zieht alle zur Mitte und birst. Raus aus dem Kreis!
      f.hold = offset(S.C, 0, 4, 0); f.speed = 0.5; S.act("judge"); S.say("td_maelstrom"); S.sound("pull", S.C, 0.8, 10); telegraph(S.C, 11, 96, realm());
      for (let i = 0; i < 96; i++) { if (i % 20 === 0) decal("pool", offset(S.C, 0, 0.2, 0), 11, 40, S.tint, realm()); if (i % 2 === 0) for (let k = 0; k < 4; k++) { const r = 22 * (1 - (i % 48) / 48) + 2, a = k / 4 * TAU + i * 0.11; decal("flare", offset(S.C, Math.cos(a) * r, 1, Math.sin(a) * r), 1.5, 12, k % 2 ? WHITE : S.tint, realm()); } if (i % 4 === 0) for (const p of S.fighters()) if (flat(p.location, S.C) > 3) push(p, S.C, -0.26, 0); yield; }
      S.slam(S.C, 11); cataclysm(S.C, 11, S.tint, realm()); S.sound("nova", S.C, 1.3, 8); for (const p of S.fighters()) if (flat(p.location, S.C) < 11) { S.hurt(p, 15); push(p, S.C, 2, 0.8); shake(p, 1, 0.6); } yield* wait(36);
    },
    *deluge(S, f) { // Sintflut: Alles versinkt, nur in den grünen Kreisen ist es sicher. Danach ist er erschöpft
      f.hold = offset(S.C, 0, 6, 0); S.act("judge"); S.sound("charge", S.C, 0.7, 10); const spin = Math.random() * TAU, arks = [0, 1, 2].map(k => offset(S.C, Math.cos(spin + k / 3 * TAU) * 15, 0, Math.sin(spin + k / 3 * TAU) * 15));
      for (let i = 0; i < 96; i++) { if (i % 24 === 0) S.say("td_deluge"); if (i % 8 === 0) { decal("danger", offset(S.C, 0, 0.1, 0), R, 16, WARN, realm()); for (const q of arks) { decal("danger", offset(q, 0, 0.18, 0), ARK, 16, SAFE, realm()); decal("hoop", offset(q, 0, 0.22, 0), ARK, 16, WHITE, realm()); decal("pillar", offset(q, 0, 9, 0), 0.9, 16, SAFE, realm()); } } if (i % 16 === 0) S.shakeAll(0.15 + i / 200, 0.9); yield; }
      cataclysm(S.C, R, S.tint, realm()); S.sound("nova", S.C, 0.8, 10); for (let i = 0; i < 40; i++) decal("flare", offset(S.around(S.C, R), 0, 3, 0), 4.5, 26, i % 3 ? S.tint : WHITE, realm()); for (const p of S.fighters()) if (!arks.some(q => flat(p.location, q) < ARK)) { S.hurt(p, 26); p.applyKnockback({ x: 0, z: 0 }, 1); shake(p, 1.4, 0.9); }
      S.act("idle"); f.hold = { ...S.C }; yield* wait(70);
    },
  },
  finale: { ticks: 210, pitch: 0.8, flash: rgb(.8, .97, 1), rest: 180, at: (S, i) => offset(S.C, 0, 1 + Math.max(0, i - 60) * 0.05, 0),
    shots: [[[0, 4, 13], [0, 6, 0]], [60, [9, 2, 9], [0, 6, 0]], [70, [-12, 5, 10], [0, 9, 0]], [60, [0, 3, 14], [0, 13, 0], EasingType.InCubic], [30, [0, 14, 34], [0, 12, 0], EasingType.OutExpo], [130, [0, 9, 28], [0, 16, 0], EasingType.OutSine]],
    scene(S, i) { // Risse aus Licht, das Meer steigt ihm entgegen, dann verglüht der Kranz
      const c = S.heart(); if (i === 16) S.say("td_1"); if (i === 105) S.say("td_2"); if (i % 24 === 1) { const a = i * 0.7; S.slam(offset(S.C, Math.cos(a) * 8, 0, Math.sin(a) * 8), 4 + i / 50, i % 48 === 1 ? GOLD : TINT[0]); S.sound("impact", c, 0.7 + i / 300, 8); S.shakeAll(0.2 + i / 300, 0.6); } if (i % 9 === 0) S.particle("sparks", offset(c, Math.random() * 3 - 1.5, Math.random() * 5 - 2, 1), i % 18 ? GOLD : WHITE);
      if (i > 60 && i % 2 === 0) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + i * 0.08, r = 12 * (1 - (i - 60) / 170); decal("flare", offset(S.C, Math.cos(a) * r, 1 + (i - 60) * 0.07, Math.sin(a) * r), 1.8, 16, k % 2 ? TINT[0] : GOLD, realm()); } if (i > 150 && i % 10 === 0) { decal("shock", offset(S.C, 0, 0.2, 0), 24 - (i - 150) * 0.3, 14, GOLD, realm()); S.sound("heartbeat", c, 0.8 + (i - 150) / 80, 10); }
    },
    after(S, j) { if (j < 150 && j % 3 === 0) for (let k = 0; k < 4; k++) { const q = S.around(S.C, R); S.particle(k ? "rise" : "sparks", offset(q, 0, k ? 0 : 3, 0), k % 2 ? GOLD : TINT[0]); } if (j === 60) S.say("td_free"); } },
});
