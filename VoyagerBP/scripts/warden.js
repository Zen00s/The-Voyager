// Der Sternenwächter: Steinriese der Sterndeuter in ihrer versunkenen Ruine. Erster Boss, schon vor dem Enderdrachen schaffbar.
// Kniff: Sein Stein hält fast alles ab. Locke seinen Ansturm gegen eine Säule, dann liegt der Sternenkern frei.
import { EasingType } from "@minecraft/server";
import { TAU, WARN, flat, hash, offset, pick, push, shake, smooth, wait, yawTo } from "./lib.js";
import { Stage, later, rgb, together, WHITE } from "./engine.js";

const TINT = [rgb(.35, .9, 1), rgb(1, .7, .25)], STONE = rgb(.75, .7, .6), ARMOR = 0.35, OPEN = 2;
const PILLARS = [0, 1, 2, 3, 4, 5].map(i => ({ x: Math.round(17 * Math.cos((i + 0.5) / 6 * TAU)), z: Math.round(17 * Math.sin((i + 0.5) / 6 * TAU)) }));

export const warden = new Stage({
  id: "warden", entity: "voyager:warden", at: { x: -500, y: 100, z: 500 }, radius: 30, hp: 500, phases: [0.5], phased: true, heart: 5, tint: TINT, speed: [0.13, 0.19], cooldown: [38, 24], music: ["warden", "warden"], fog: "realm_warden", sky: 0,
  poses: ["swing", "slam", "throw", "charge", "stun", "roar", "death"],
  *build({ set, fill, clear, island, hoop }) {
    yield* clear(33, 1, 24);
    yield* island(0, 0, 30, 15, (x, z) => smooth(x / 4, z / 4) > 0.5 ? "stone" : "deepslate", (x, z, r) => { const n = smooth(x / 3 + 9, z / 3 + 9), a = Math.atan2(z, x); if (r < 2.4) return "sea_lantern"; if (Math.abs(r - 9) < 0.6 || (r < 9 && Math.abs(Math.sin(a * 3)) * r < 0.7)) return "lapis_block"; if (r < 13) return n > 0.6 ? "mossy_stone_bricks" : n > 0.35 ? "stone_bricks" : "cracked_stone_bricks"; if (r > 28.5) return n > 0.5 ? "mossy_cobblestone" : "chiseled_stone_bricks"; return n > 0.66 ? "moss_block" : n > 0.42 ? "grass_block" : n > 0.25 ? "mossy_stone_bricks" : "stone_bricks"; });
    // Tribünen eines versunkenen Amphitheaters mit Lücken, dazu umgestürzte Säulen und Ranken
    for (let ring = 0; ring < 3; ring++) hoop(1 + ring, 27.5 + ring, (i, a) => Math.sin(a) > 0.75 || hash(Math.round(a * 9), ring) > 0.72 ? "" : pick(["stone_bricks", "mossy_stone_bricks", "cracked_stone_bricks"])); yield;
    PILLARS.forEach((p, i) => { fill(p.x - 1, 1, p.z - 1, p.x + 1, 1, p.z + 1, "chiseled_stone_bricks"); fill(p.x - 1, 2, p.z - 1, p.x + 1, 7 + i % 3, p.z + 1, i % 2 ? "mossy_stone_bricks" : "stone_bricks"); fill(p.x - 1, 8 + i % 3, p.z - 1, p.x + 1, 8 + i % 3, p.z + 1, "polished_andesite"); set(p.x, 9 + i % 3, p.z, "sea_lantern"); }); yield;
    for (const [x, z, dx, dz] of [[-6, -23, 1, 0], [23, 4, 0, 1], [-24, 6, 0, 1]]) for (let k = 0; k < 7; k++) { set(x + dx * k, 1, z + dz * k, "quartz_pillar"); if (k > 4) set(x + dx * k, 2, z + dz * k, "moss_block"); } yield;
    for (let k = 0; k <= 26; k++) { const u = k / 26 * Math.PI; fill(Math.cos(u) * 9, 1 + Math.sin(u) * 14, -28, Math.cos(u) * 9, 2 + Math.sin(u) * 14, -27, k % 5 === 2 ? "sea_lantern" : "chiseled_stone_bricks"); } // großer Bogen hinter ihm
    for (let i = 0; i < 46; i++) { const a = hash(i, 3) * TAU, r = 14 + hash(3, i) * 12, x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r); if (PILLARS.some(p => Math.hypot(p.x - x, p.z - z) < 3)) continue; set(x, 0, z, "grass_block"); set(x, 1, z, pick(["short_grass", "fern", "short_grass", "cornflower"])); }
  },
  spawn: [0, 0, -12],
  intro: { enter: 40, shots: [[[26, 12, 30], [0, 3, 0]], [70, [-16, 5, 14], [0, 3, -12]], [50, [-5, 2, 2], [0, 6, -12], EasingType.InOutCubic], [14, [0, 3, 4], [0, 8, -12], EasingType.OutExpo], [44, [0, 3.5, 7], [0, 7, -12], EasingType.Linear]] },
  *arrive(S, staged) { // zusammengesunkene Statue: erst glimmt der Kern, dann richtet er sich auf
    S.f.yaw = 0; S.act("stun"); if (staged) for (let i = 0; i < 80; i++) { if (i % 16 === 0) { S.sound("heartbeat", S.heart(), 0.7 + i / 200); S.particle("flash", S.heart(), TINT[0]); S.shakeAll(0.15 + i / 300, 0.6); } if (i % 3 === 0) S.particle("rise", offset(S.around(S.boss.location, 5), 0, 0, 0), TINT[0]); yield; }
    S.act("roar"); yield* wait(12); S.sound("roar", S.heart(), 0.7, 10); S.sound("random.explode", S.heart(), 0.6, 4); S.burst(S.heart(), TINT[0]); S.shakeAll(1, 1.4); for (let r = 2; r < 14; r += 2) S.circle(S.boss.location, r, 24, STONE); yield* wait(30);
  },
  moves: phase => phase ? ["fists", "charge", "boulders", "spikes", "runes", "charge"] : ["fists", "charge", "boulders", "spikes"],
  drift(S, target) { const b = S.boss.location, d = flat(target.location, b); return d > 5 ? S.clamp(target.location) : { ...b, y: S.floor }; }, // er läuft auf dich zu
  tick(S, f) { if (f.tick % 14 === 0 && !f.hold) { S.sound("mob.irongolem.walk", S.boss.location, 0.6, 3); S.shakeAll(0.06, 0.2); } },
  guard(S, f, e) { if (f.open) return OPEN; const by = e.damageSource.damagingEntity; if (f.tick % 3 === 0 && by) S.sound("mob.irongolem.hit", S.boss.location, 0.7, 2); return ARMOR; },
  after(S) { S.f.open = false; },
  change: function* (S, f) { f.hold = { ...S.boss.location, y: S.floor }; S.act("roar"); yield* wait(14); S.sound("shatter", S.heart(), 0.7, 10); S.burst(S.heart(), TINT[1], 5); for (const p of S.fighters()) if (flat(p.location, S.boss.location) < 9) push(p, S.boss.location, 1.6, 0.5); yield* S.wave(f.hold, TINT[1], 7, { reach: 30 }); yield* wait(16); },
  attacks: {
    *fists(S, f) { // drei Schläge vor sich: halbe Kreise, also seitlich oder hinter ihn laufen
      for (let k = 0; k < 3 + f.phase; k++) {
        const target = S.nearest(); if (!target) return; f.hold = { ...S.boss.location, y: S.floor }; const yaw = f.yaw = yawTo(f.hold, target.location), a = (yaw + 90) * Math.PI / 180, inside = p => { const d = flat(p.location, f.hold), b = Math.atan2(p.location.z - f.hold.z, p.location.x - f.hold.x); return d < 10 && Math.cos(b - a) > 0.35; };
        S.act(k % 2 ? "slam" : "swing"); for (let i = 0; i < 20; i++) { if (i % 6 === 0) for (let r = 2; r <= 10; r += 2) for (let s = -5; s <= 5; s++) S.particle("warn", offset(f.hold, Math.cos(a + s * 0.23) * r, 0.15, Math.sin(a + s * 0.23) * r), WARN); yield; }
        S.sound("impact", f.hold, 1.1); S.slam(offset(f.hold, Math.cos(a) * 5, 0, Math.sin(a) * 5), 6); for (let r = 3; r <= 10; r += 2) for (let s = -5; s <= 5; s += 2) S.particle("beam", offset(f.hold, Math.cos(a + s * 0.23) * r, 0.8, Math.sin(a + s * 0.23) * r), S.tint); for (const p of S.fighters()) if (inside(p) && S.low(p, 5)) { S.hurt(p, 8); push(p, f.hold, 1.3, 0.4); shake(p, 0.6, 0.4); } S.act("idle"); f.hold = undefined; yield* wait(10);
      }
    },
    *charge(S, f) { // Ansturm: trifft er eine Säule, bleibt er benommen stehen und der Kern liegt frei
      const target = pick(S.fighters()); if (!target) return; S.say("wa_charge"); f.hold = { ...S.boss.location, y: S.floor }; S.act("charge"); S.sound("roar", S.heart(), 1.2, 6); let a = 0;
      for (let i = 0; i < 34; i++) { if (i < 26 && target.isValid) { f.yaw = yawTo(S.boss.location, target.location); a = (f.yaw + 90) * Math.PI / 180; } if (i % 5 === 0) for (let s = 3; s < 40; s += 2) S.particle("warn", offset(S.boss.location, Math.cos(a) * s, 0.15, Math.sin(a) * s), WARN); yield; }
      const hit = new Set(); f.speed = 0.85 + 0.15 * f.phase;
      for (let i = 0; i < 60; i++) {
        const pos = S.boss.location; f.hold = offset({ ...pos, y: S.floor }, Math.cos(a) * 4, 0, Math.sin(a) * 4); if (i % 2 === 0) S.particle("flash", offset(pos, 0, 1, 0), STONE); for (const p of S.fighters()) if (!hit.has(p.id) && flat(p.location, pos) < 3.4 && S.low(p, 6)) { hit.add(p.id); S.hurt(p, 11); push(p, pos, 2, 0.7); }
        const pillar = i > 5 && PILLARS.some(q => flat(pos, offset(S.C, q.x, 0, q.z)) < 3.6), edge = flat(pos, S.C) > S.r - 4; yield; if (!pillar && !edge) continue;
        f.speed = undefined; f.hold = { ...pos, y: S.floor }; S.slam(pos, 7); S.sound("impact", pos, 0.8, 10); S.shakeAll(1, 0.8); if (!pillar) break;
        S.act("stun"); f.open = true; S.say("wa_open"); S.sound("shatter", pos, 0.8, 8); for (let k = 0; k < 90; k++) { if (k % 5 === 0) { S.particle("flash", S.heart(), S.tint); S.circle(pos, 3, 14, S.tint); } yield; } f.open = false; break;
      }
    },
    *boulders(S, f) { // Felsbrocken im hohen Bogen
      S.act("throw"); for (let k = 0; k < 4 + 2 * f.phase; k++) { for (const p of S.groups(6)) for (let n = 0; n < 2 + f.phase; n++) S.mark(n ? S.around(p.location, 8) : S.clamp(p.location), 30, 8, STONE, { rock: true, from: S.heart(), r: 3.2, pitch: 0.7 }); S.sound("leap", S.heart(), 0.8, 5); yield* wait(22); S.act(k % 2 ? "throw" : "idle"); } yield* wait(24);
    },
    *spikes(S, f) { // Steinspitzen brechen in Reihen auf dich zu
      f.hold = { ...S.boss.location, y: S.floor }; S.act("slam"); yield* wait(16); S.slam(f.hold, 6); S.sound("impact", f.hold, 0.7); const c = f.hold, base = S.groups(5).map(p => Math.atan2(p.location.z - c.z, p.location.x - c.x)), rows = f.phase ? base.flatMap(a => [a - 0.45, a, a + 0.45]) : base;
      for (let s = 3; s < 34; s += 2.4) { for (const a of rows) { const at = offset(c, Math.cos(a) * s, 0, Math.sin(a) * s); if (flat(at, S.C) < S.r) S.mark(at, 14, 9, S.tint, { r: 1.9, spike: true, up: 0.7 }); } yield* wait(2); } yield* wait(24);
    },
    *runes(S, f) { // Phase 2: Der Boden zeigt die Rune der Sterndeuter. Zwei Druckwellen, dazwischen Lichtfelder
      f.hold = S.C; f.speed = 0.4; S.act("roar"); S.say("jump"); yield* wait(26); f.speed = undefined; const spin = Math.random() * TAU, lines = [0, 1, 2].map(k => { const a = spin + k / 3 * Math.PI; return { x: S.C.x - Math.cos(a) * 28, z: S.C.z - Math.sin(a) * 28, dx: Math.cos(a), dz: Math.sin(a), len: 56 }; });
      yield* together(S.wave(S.C, TINT[1], 8), later(26, S.lines(lines, 30, 9, TINT[0], 1.3)), later(66, S.wave(S.C, TINT[0], 8))); yield* wait(20);
    },
  },
  finale: { ticks: 150, pitch: 1.2, flash: rgb(.7, .95, 1), rest: 120,
    shots: [[[0, 6, 14], [0, 5, 0]], [50, [9, 3, 9], [0, 6, 0]], [60, [-13, 7, 8], [0, 4, 0]], [40, [0, 3, 16], [0, 8, 0], EasingType.InCubic], [70, [0, 16, 22], [0, 12, 0], EasingType.OutSine]],
    scene(S, i) { const c = S.heart(); if (i % 22 === 1) S.sound("heartbeat", c, 0.6, 8); if (i < 140 && i % 9 === 0) { S.sound("impact", c, 1.3 + Math.random() * 0.3, 3); S.particle("flash", offset(c, Math.random() * 6 - 3, Math.random() * 6 - 4, Math.random() * 4 - 2), i % 2 ? STONE : TINT[0]); } if (i > 60 && i % 2 === 0) for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + i * 0.08; for (let s = 1; s < (i - 60) / 7; s += 1.4) S.particle("beam", offset(c, Math.cos(a) * s, s * 0.6, Math.sin(a) * s), TINT[0]); } if (i === 100) S.sound("charge", c, 1.4, 8); }, // Licht bricht durch die Risse
    after(S, j) { if (j < 60) for (let k = 0; k < 3; k++) { const a = Math.random() * TAU, r = Math.random() * 5; S.particle("rise", offset(S.C, Math.cos(a) * r, j * 0.18, Math.sin(a) * r), k ? TINT[0] : WHITE); } if (j === 60) S.say("wa_free"); } },
});
