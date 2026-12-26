// Der Namenlose: allerletzter Boss, außerhalb des Omniversums. Die Arena ist seine offene Hand, man sieht nur Gesicht, Schultern und die zweite Hand.
// Kniff: Sein Gesicht spürt kaum etwas. Wirklich treffen kann man ihn über die Hand, wenn sie am Boden liegt.
import { system, EasingType } from "@minecraft/server";
import { empowered } from "./gear.js";
import { TAU, WARN, KILL_CAUSES, cataclysm, flat, hash, isMace, offset, pick, push, realm, shake, wait, watching } from "./lib.js";
import { Stage, later, rgb, together, WHITE } from "./engine.js";
import { SHARD_COLORS } from "./shards.js";

const GOLD = rgb(1, .88, .55), TINT = [GOLD, rgb(.8, .6, 1), rgb(1, .55, .4)], SAFE = rgb(.4, 1, .5), R = 26, BASE = [0, -2, -56], HAND = ["slam", "hover", "crack"];
const base = S => offset(S.C, BASE[0], BASE[1] + Math.sin(S.f.tick * 0.02) * 0.8, BASE[2]);
/** Die zweite Hand: ein eigenes Wesen, das seine Treffer an ihn weitergibt. */
const grip = (f, at, speed = 1.2, pose = undefined) => { f.grip = { at, speed }; if (pose !== undefined && f.hand?.isValid) f.hand.setProperty("voyager:pose", HAND.indexOf(pose) + 1); };
/** Seine Hand liegt offen da: 1 = normaler Schaden, 2 = gebrochen und doppelt. */
function* window(S, f, open, ticks) { f.open = open; S.say(open > 1 ? "ab_crack" : "ab_open"); for (let i = 0; i < ticks; i++) { if (i % 10 === 0 && f.hand?.isValid) S.circle({ ...f.hand.location, y: S.floor }, 6, 26, SAFE, S.floor + 0.3); yield; } f.open = 0; }
const COMMANDS = {
  kneel: p => p.isSneaking, jump: p => p.location.y > 101.35 || p.isOnGround === false, still: p => { const v = p.getVelocity(); return Math.hypot(v.x, v.z) < 0.06; },
  look: (p, S) => { const c = S.heart(), v = p.getViewDirection(), d = { x: c.x - p.location.x, y: c.y - p.location.y - 1.6, z: c.z - p.location.z }; return (v.x * d.x + v.y * d.y + v.z * d.z) / Math.hypot(d.x, d.y, d.z) > 0.8; },
};

export const above = new Stage({
  id: "above", entity: "voyager:the_one", at: { x: 700, y: 100, z: -700 }, radius: R, hp: 4000, frail: 0.5, phases: [0.66, 0.33], heart: 13, tint: TINT, speed: [0.3], cooldown: [26, 18, 10], music: ["above"], fog: "realm_above", sky: 7, yaw: 0, winS: "above_winS",
  poses: ["command", "stare", "close", "weak", "roar", "death"],
  *build({ set, fill, clear, island, ball }) { // seine Handfläche: links Licht, rechts Weltall, die Handlinien sind aus Gold
    yield* clear(40, 1, 34); const skin = (x, z) => x < 0 ? (hash(x, z) > 0.9 ? "chiseled_quartz_block" : hash(z, x) > 0.5 ? "smooth_quartz" : "calcite") : hash(x, z) > 0.94 ? "sea_lantern" : hash(z, x) > 0.8 ? "crying_obsidian" : hash(x + 9, z) > 0.4 ? "black_concrete" : "obsidian";
    const crease = (x, z) => Math.abs(z - 9 - Math.sin(x * 0.13) * 4) < 0.7 && x > -19 || Math.abs(z + 2 + x * 0.28 + Math.sin(x * 0.2) * 2) < 0.7 && Math.abs(x) < 21 || Math.abs(Math.hypot(x + 24, z + 14) - 21) < 0.6;
    yield* island(0, 0, 27, 8, (x, z) => skin(x, z), (x, z, r) => r < 2.2 ? "pearlescent_froglight" : r > 26 ? "gold_block" : crease(x, z) ? "gold_block" : skin(x, z));
    for (const [i, x] of [-19, -7, 6, 18].entries()) { const L = [15, 19, 18, 13][i]; for (let k = 0; k <= 9; k++) { const u = k / 9, bend = u * 2.1; yield* ball(x * (1 + u * 0.12), -4 + (1 - Math.cos(bend)) * L * 0.72, 24 - Math.abs(x) * 0.35 + Math.sin(bend) * L * 0.8, 4.2 - u * 1.4, k === 4 || k === 8 ? "gold_block" : x < 0 ? "smooth_quartz" : "black_concrete"); } } // vier Finger, nach oben gekrümmt
    for (let k = 0; k <= 9; k++) { const u = k / 9; yield* ball(-24 - Math.sin(u * 2) * 11, -5 + u * u * 17, -10 + u * 17, 4.6 - u * 1.4, k === 5 || k === 9 ? "gold_block" : "smooth_quartz"); } // Daumen
    for (let k = 0; k <= 11; k++) { const u = k / 11; yield* ball(u * 5, -7 - u * 24, -25 - u * 22, 8 - u * 1.5, k % 4 === 3 ? "gold_block" : k % 2 ? "smooth_quartz" : "calcite"); } // Unterarm, verliert sich in seinem Licht
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 31 + (i % 5) * 1.8; if (Math.sin(a) < 0.2 && Math.cos(a) > -0.6) { set(Math.cos(a) * r, 3 + (i * 7) % 15, Math.sin(a) * r, i % 3 ? "gold_block" : "sea_lantern"); fill(Math.cos(a) * r, 2 + (i * 7) % 15, Math.sin(a) * r, Math.cos(a) * r, 2 + (i * 7) % 15, Math.sin(a) * r, "quartz_block"); } }
  },
  gate: [0, 0, 19], reach: 60, area: [-42, -70, 42, 46], spawn: BASE, rescue: [0, 1, 12],
  intro: { enter: 40, shots: [[[70, 46, 74], [0, 0, -20]], [110, [-46, 22, 52], [0, 10, -46]], [70, [0, 3, 22], [0, 6, -50], EasingType.InOutCubic], [50, [0, 2.4, 14], [0, 14, -50]], [16, [0, 5, -20], [0, 13, -50], EasingType.InExpo], [70, [0, 2, 24], [0, 16, -50], EasingType.OutCubic]] },
  *arrive(S, staged) {
    const f = S.f; S.act("close"); if (staged) { yield* wait(70); S.say("ab_0"); S.sound("creak", S.C, 0.4, 10); yield* wait(80); S.say("ab_1"); } else yield* wait(20);
    S.act("roar"); S.sound("roar", S.heart(), 0.45, 10); S.sound("nova", S.heart(), 0.5, 10); S.shakeAll(1.8, 2.4); for (let i = 0; i < 40; i++) { if (i % 4 === 0) { const h = S.heart(); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + i * 0.05, r = 6 + i * 1.1; S.particle("flash", offset(h, Math.cos(a) * r, Math.sin(a) * r, 3), SHARD_COLORS[k % 8]); } } yield; } f.grip = undefined;
  },
  reveal(S) { const here = S.fighters(); here.forEach(p => p.addEffect("resistance", 120, { amplifier: 4, showParticles: false })); S.play(here, [[[-16, 6, 4], [0, 12, -50]], [40, [10, 9, -14], [0, 13, -50], EasingType.InOutCubic], [30, [0, 4, 20], [0, 15, -50], EasingType.OutExpo]]); cataclysm(S.C, 20, S.tint, realm()); },
  *change(S, f) { S.act("roar"); S.sound("roar", S.heart(), 0.4 + f.phase * 0.1, 10); S.sound("shatter", S.heart(), 0.5, 10); S.shakeAll(1.8, 2); yield* wait(74); grip(f, offset(S.C, 0, 0, -8), 2, "crack"); S.act("weak"); f.weak = true; yield* window(S, f, 2, 130); f.weak = false; S.act("command"); yield* wait(20); },
  moves: phase => ["palm", "sweep", "command", "genesis", ...(phase ? ["gaze", "erase", "echo"] : []), ...(phase > 1 ? ["close", "palm"] : [])],
  drift: base,
  tick(S, f) {
    if (!f.hand?.isValid) { f.hand = S.spawn("one_hand", offset(S.C, 27, 9, -14)); f.hand.setRotation({ x: 0, y: 0 }); }
    const h = f.hand, pos = h.location, v = h.getVelocity(), to = f.grip?.at ?? offset(S.C, 28, 8 + Math.sin(f.tick * 0.05) * 1.5, -12 + Math.sin(f.tick * 0.03) * 4), d = { x: to.x - pos.x, y: to.y - pos.y, z: to.z - pos.z }, len = Math.hypot(d.x, d.y, d.z), k = len > 0.01 ? Math.min(f.grip?.speed ?? 0.7, len * 0.45) / len : 0;
    h.applyImpulse({ x: d.x * k - v.x, y: d.y * k - v.y, z: d.z * k - v.z }); if (f.tick % 6 === 0) S.particle("rise", offset(S.around(S.C, R), 0, Math.random() * 3, 0), pick(SHARD_COLORS));
  },
  guard: (S, f) => f.weak ? 1 : 0.4,
  /** Treffer auf die Hand. Sie selbst nimmt keinen Schaden. */
  other(S, f, e) {
    if (e.hurtEntity.id !== f.hand?.id) return false; const { cause, damagingEntity: by } = e.damageSource; if (KILL_CAUSES.includes(cause)) return true; if (by?.typeId !== "minecraft:player" || watching.has(by.id) || f.dying) { e.cancel = true; return true; }
    if (isMace(e.damageSource)) { S.parry(e); return true; } if (f.tick - (f.struck ?? -99) < 10) { e.cancel = true; return true; } f.struck = f.tick; // wie im Spiel: kurz unverwundbar nach jedem Treffer
    const amount = empowered(e) * (f.open === 2 ? 2 : f.open ? 1 : 0.25), at = e.hurtEntity.location; e.damage = 1; system.run(() => { if (S.f !== f) return; f.hand?.getComponent?.("minecraft:health")?.setCurrentValue(1000); S.particle(f.open ? "sparks" : "glow", offset(at, 0, 3, 0), f.open === 2 ? WHITE : GOLD); S.sound("strike", at, f.open ? 1.5 : 0.7, 2); S.strike(amount); }); return true;
  },
  after(S) { const f = S.f; f.grip = undefined; f.open = 0; f.weak = false; if (f.hand?.isValid) f.hand.setProperty("voyager:pose", 0); },
  attacks: {
    *palm(S, f) { // Die Hand jagt dich und schlägt auf. Nach dem letzten Schlag bleibt sie liegen
      S.say("ab_slam"); const rounds = 3 + f.phase; for (let k = 0; k < rounds; k++) { const p = pick(S.fighters()); if (!p) return; let at = S.clamp(p.location, R - 5); for (let i = 0; i < 24 - 4 * f.phase; i++) { if (p.isValid) at = S.clamp(p.location, R - 5); grip(f, offset(at, 0, 15, 0), 1.8, "hover"); yield; }
        S.act("command"); S.mark(at, 20 - 2 * f.phase, 19, S.tint, { r: 7, up: 0.7, then: () => { cataclysm(at, 10, S.tint, realm()); S.shakeAll(1, 0.6); S.sound("impact", at, 0.5, 10); } }); yield* wait(14 - 2 * f.phase); grip(f, at, 4, "slam"); yield* wait(6); yield* S.wave(at, S.tint, 13, { reach: 24, step: 0.85 }); S.act("idle"); } yield* window(S, f, 1, 90 - 10 * f.phase); yield* wait(8);
    },
    *sweep(S, f) { // Er wischt über seine Handfläche: nur eine Bahn bleibt frei
      S.say("ab_sweep"); for (let k = 0; k < 3 + f.phase; k++) { const free = Math.floor(Math.random() * 3), side = k % 2 ? 1 : -1, lanes = [-17, 0, 17].filter((_, i) => i !== free), z = pick(lanes), delay = 40 - 6 * f.phase; S.act("command"); grip(f, offset(S.C, side * 34, 0.5, z), 2.6, "slam"); for (let s = -20; s <= 20; s += 4) S.particle("beam", offset(S.C, s, 0.4, [-17, 0, 17][free]), SAFE); yield* together(S.lines(lanes.map(l => ({ x: S.C.x - side * -30, z: S.C.z + l, dx: -side, dz: 0, len: 60 })), delay, 18, S.tint, 8.4, p => push(p, offset(p.location, side, 0, 0), 1.8, 0.6)), later(delay - 5, (function* () { grip(f, offset(S.C, -side * 34, 0.5, z), 6); S.sound("dash", S.C, 0.5, 10); S.shakeAll(0.6, 0.5); yield* wait(12); })())); S.act("idle"); yield* wait(6); } yield* wait(12);
    },
    *command(S, f) { // Sein Wort ist Gesetz. Wer nicht gehorcht, wird bestraft
      const list = Object.keys(COMMANDS); let last = ""; for (let k = 0; k < 3 + f.phase; k++) { const order = pick(list.filter(o => o !== last)), time = 46 - 8 * f.phase; last = order; S.act("command"); S.sound("arrive", S.heart(), 0.5 + k * 0.08, 10); S.shakeAll(0.4, 0.4); for (const p of S.fighters()) p.onScreenDisplay.setTitle({ translate: "voyager.ab_do_" + order }, { fadeInDuration: 0, stayDuration: time, fadeOutDuration: 4 });
        for (let i = 0; i < time; i++) { if (i % 6 === 0) S.circle(S.C, R * (1 - i / time) + 1, 40, WARN); yield; } S.sound("strike", S.C, 0.6, 10); for (const p of S.fighters()) { const good = COMMANDS[order](p, S); S.particle("flash", offset(p.location, 0, 1, 0), good ? SAFE : WARN); if (good) continue; for (let y = 0; y < 16; y++) S.particle("beam", offset(p.location, 0, y, 0), GOLD); S.hurt(p, 19); shake(p, 1, 0.6); } S.act("idle"); yield* wait(12); } yield* wait(14);
    },
    *genesis(S, f) { // Er wirft mit Welten. Die letzte ist so groß, dass nur der Rand hilft
      S.act("command"); S.say("ab_worlds"); for (let k = 0; k < 6 + 2 * f.phase; k++) { const hue = SHARD_COLORS[k % 8]; for (const p of S.groups(6)) S.mark(S.clamp(p.location), 28, 17, hue, { rock: true, comet: true, from: S.heart(), r: 4, up: 0.6 }); for (let n = 0; n < 3 + f.phase; n++) S.mark(S.around(S.C, R - 3), 28 + n * 3, 15, hue, { rock: true, from: S.heart(), r: 3.4 }); S.sound("meteor", S.C, 0.7 + k * 0.05, 8); yield* wait(16 - 2 * f.phase); if (k === 2) S.act("idle"); }
      S.say("ab_big"); S.act("command"); S.mark(S.C, 56, 24, GOLD, { r: 17, comet: true, up: 1, pitch: 0.4, then: () => { cataclysm(S.C, 20, GOLD, realm()); S.sound("nova", S.C, 0.6, 10); S.shakeAll(1.6, 1.2); } }); for (let i = 0; i < 56; i++) { const y = (56 - i) * 0.8; for (let n = 0; n < 5; n++) { const a = n / 5 * TAU + i * 0.2; S.particle(n % 2 ? "flash" : "beam", offset(S.C, Math.cos(a) * 5, y + 3, Math.sin(a) * 5), SHARD_COLORS[(n + i) % 8]); } yield; } yield* S.wave(S.C, GOLD, 13, { reach: R }); yield* wait(10);
    },
    *gaze(S, f) { // Das dritte Auge: Der Strahl jagt dich und lässt die Handfläche glühen
      S.act("stare"); S.say("ab_gaze"); S.sound("gaze", S.heart(), 0.5, 10); const spots = S.groups(10).slice(0, 3).map(p => ({ p, at: S.clamp(offset(p.location, pick([-9, 9]), 0, pick([-9, 9]))) })), cool = new Map(); yield* wait(18);
      for (let i = 0; i < 130; i++) { for (const s of spots) { if (!s.p.isValid || !S.inside(s.p)) { const q = pick(S.fighters()); if (!q) return; s.p = q; } const d = flat(s.p.location, s.at), pace = 0.23 + 0.02 * f.phase, k = d > 0.1 ? Math.min(pace, d) / d : 0; s.at = S.clamp({ x: s.at.x + (s.p.location.x - s.at.x) * k, y: 0, z: s.at.z + (s.p.location.z - s.at.z) * k }, R); if (i % 2 === 0) { S.ray(offset(S.heart(), 0, 11, 10), s.at, i % 4 ? WHITE : GOLD, "beam", 2.4); S.circle(s.at, 2.4, 14, WARN); } if (i % 16 === 0) S.zone(s.at, 2.6, 6, 90, 5, GOLD); for (const p of S.fighters()) if (flat(p.location, s.at) < 2.3 && (cool.get(p.id) ?? 0) <= i) { cool.set(p.id, i + 12); S.hurt(p, 13); p.setOnFire(3, true); } } yield; } yield* wait(16);
    },
    *erase(S, f) { // Auslöschung: Nur im wandernden Schatten seiner Hand bleibt etwas übrig
      S.act("close"); S.sound("charge", S.heart(), 0.6, 10); let at = S.around(S.C, 12), goal = S.around(S.C, 16); const time = 140 - 15 * f.phase; for (let i = 0; i < time; i++) { if (i % 24 === 0) { S.say("ab_erase"); S.sound("heartbeat", S.C, 0.7 + i / 160, 10); S.shakeAll(0.2 + i / 200, 1); } const d = flat(at, goal); if (d < 1) goal = S.around(S.C, 17); else at = { x: at.x + (goal.x - at.x) / d * 0.12, y: S.floor, z: at.z + (goal.z - at.z) / d * 0.12 }; grip(f, offset(at, 0, 11, 0), 1.6, "hover"); if (i % 3 === 0) { S.circle(at, 6, 32, SAFE); S.circle(S.C, R * (1 - i / time) + 6, 44, S.tint, S.floor + 9); } yield; }
      S.act("roar"); S.sound("nova", S.C, 0.5, 10); S.shakeAll(2, 1.4); cataclysm(S.C, R, WHITE, realm()); for (let k = 0; k < 60; k++) { const q = S.around(S.C, R); if (flat(q, at) > 6) for (let y = 0; y < 12; y += 2) S.particle("beam", offset(q, 0, y, 0), k % 2 ? WHITE : S.tint); } for (const p of S.fighters()) if (flat(p.location, at) > 6.2) { S.hurt(p, 32); shake(p, 2, 1); } yield* wait(20);
      grip(f, at, 3, "crack"); S.act("weak"); f.weak = true; yield* window(S, f, 2, 130 - 15 * f.phase); f.weak = false; // danach ist er erschöpft
    },
    *echo(S, f) { // Echo: Er erinnert sich an alle, die ihr besiegt habt
      S.act("command"); S.say("ab_echo"); const n = 5 + f.phase; for (let k = 0; k < n; k++) { const hue = SHARD_COLORS[(k * 3) % 8], a = Math.random() * TAU, p = pick(S.fighters()); if (!p) return; const c = S.clamp(p.location);
        if (k % 5 === 0) yield* S.lines([0, 1, 2, 3].map(q => { const b = a + q * Math.PI / 4; return { x: S.C.x - Math.cos(b) * R, z: S.C.z - Math.sin(b) * R, dx: Math.cos(b), dz: Math.sin(b), len: R * 2 }; }), 30, 16, hue, 1.7); else if (k % 5 === 1) for (let q = 0; q < 10; q++) S.mark(offset(c, Math.cos(a + q / 10 * TAU) * 5.5, 0, Math.sin(a + q / 10 * TAU) * 5.5), 24, 16, hue, { bolt: true, r: 2.3 }); else if (k % 5 === 2) yield* S.wave(S.C, hue, 15, { reach: R, gap: a, inward: true }); else if (k % 5 === 3) { const h = offset(S.heart(), 0, 0, 14); for (const q of S.groups(4)) for (let m = -4; m <= 4; m++) S.shoot(offset(h, m, 0, 0), offset(q.location, m * 1.6, 1, 0), 1.3); S.sound("cast", h, 0.7, 8); } else for (let q = -5; q <= 5; q++) S.mark(offset(c, Math.cos(a) * q * 3.4, 0, Math.sin(a) * q * 3.4), 22 + Math.abs(q) * 2, 16, hue, { spike: true, up: 0.8, r: 2.3 }); if (k === 2) S.act("idle"); yield* wait(20 - 3 * f.phase); } yield* wait(28);
    },
    *close(S, f) { // Er schließt die Faust: Der Rand wird tödlich, während in der Mitte Sterne einschlagen
      S.act("close"); S.say("ab_close"); S.sound("creak", S.C, 0.4, 10); grip(f, offset(S.C, 0, 22, 0), 1.5, "hover"); let r = R; for (let i = 0; i < 230; i++) { if (i < 70) r = R - i * 0.2; if (i % 2 === 0) S.circle(S.C, r, 44, WARN, S.floor + (i % 6) * 0.5); if (i > 30 && i % 12 === 0) for (const p of S.fighters()) if (flat(p.location, S.C) > r) { S.hurt(p, 10); push(p, S.C, -1.2, 0.3); } if (i > 50 && i % 24 === 0) for (const p of S.groups(5)) S.mark(S.clamp(p.location, r), 26, 16, pick(SHARD_COLORS), { comet: true, r: 3.2 }); if (i % 40 === 0) S.shakeAll(0.4, 1.4); yield; } S.act("idle"); yield* wait(16);
    },
  },
  finale: { ticks: 280, pitch: 0.5, flash: WHITE, rest: 260, keep: true, at: S => offset(S.C, ...BASE),
    shots: [[[0, 3, 18], [0, 14, -50]], [80, [-18, 8, 6], [0, 13, -50]], [80, [14, 10, -12], [0, 14, -50]], [60, [0, 12, -24], [0, 15, -50], EasingType.InOutCubic], [60, [0, 14, 40], [0, 14, -50], EasingType.OutCubic], [60, [40, 34, 70], [0, 12, -40]], [150, [10, 12, 44], [0, 26, -40], EasingType.InOutSine]],
    scene(S, i) { const c = S.heart(); for (const [at, key] of [[20, "ab_2"], [90, "ab_3"], [160, "ab_4"], [225, "ab_5"]]) if (i === at) S.say(key); if (i % 34 === 1) { const k = i / 34 | 0; S.particle("flash", offset(c, 0, 0, 10), SHARD_COLORS[k % 8]); S.sound("star", c, 0.5 + k * 0.08, 10); S.shakeAll(0.5, 0.8); } if (i % 2 === 0) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + i * 0.03, r = 26 - i * 0.05; S.particle("beam", offset(c, Math.cos(a) * r, Math.sin(a) * r, 6), SHARD_COLORS[k]); } if (i === 200) S.sound("charge", c, 0.5, 10); },
    after(S, j) { if (j < 220 && j % 2 === 0) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + j * 0.02, r = 4 + j * 0.2; S.particle(j % 12 ? "beam" : "flash", offset(S.C, Math.cos(a) * r, 12 + j * 0.08, -40 + Math.sin(a) * r), SHARD_COLORS[k]); } if (j === 60) S.say("ab_6"); if (j === 150) S.say("ab_7"); } },
});
