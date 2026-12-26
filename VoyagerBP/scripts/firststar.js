// Der Erste Stern: geheimer Endboss. Er hat alle Welten geboren und prüft, wer sie retten will.
// Kniff: Hier gelten andere Regeln. Teile des Bodens erlöschen, Licht und Schatten tauschen, und vor dem Urknall rettet nur die Nähe zu ihm.
import { EasingType } from "@minecraft/server";
import { TAU, WARN, flat, hash, offset, pick, push, realm, shake, soundAt, wait } from "./lib.js";
import { Stage, builder, later, rgb, together, WHITE } from "./engine.js";

const TINT = [rgb(1, .92, .6), rgb(1, .6, .2), rgb(.6, .75, 1)], DARK = rgb(.35, .15, .6), SECTORS = 8, INNER = 9;
const HUES = [rgb(1, .33, .24), rgb(1, .75, .2), rgb(.5, .94, .27), rgb(.24, .94, .75), rgb(.31, .7, 1), rgb(.41, .39, 1), rgb(.78, .35, 1), rgb(1, .37, .7)], GLASS = ["red", "yellow", "lime", "cyan", "light_blue", "blue", "purple", "magenta"];
const AT = { x: 0, y: 100, z: -700 }, RADIUS = 36;
const sector = (x, z) => Math.floor(((Math.atan2(z, x) / TAU + 1) % 1) * SECTORS);
const tile = (x, z, r) => { const k = sector(x + 0.01, z + 0.01), even = k % 2 === 0; if (r < 1.8) return "pearlescent_froglight"; if (r > RADIUS - 1.4) return "gold_block"; if (Math.abs(r - INNER) < 0.6) return "gold_block"; if (r < INNER) return Math.round(r) % 3 === 0 ? "glowstone" : "quartz_block"; const a = Math.atan2(z, x) / TAU * SECTORS, edge = Math.abs(a - Math.round(a)) * r * TAU / SECTORS; if (edge < 0.7) return "gold_block"; if (Math.abs(r - 23) < 0.6) return GLASS[k] + "_stained_glass"; return even ? (hash(x, z) > 0.9 ? "sea_lantern" : "smooth_quartz") : hash(x, z) > 0.9 ? "crying_obsidian" : "black_concrete"; };
/** Einen Bodenabschnitt erlöschen oder zurückkehren lassen; die Mitte bleibt immer stehen. */
function* paint(k, on) { const { set } = builder(AT); let n = 0; for (let x = -RADIUS; x <= RADIUS; x++) for (let z = -RADIUS; z <= RADIUS; z++) { const r = Math.hypot(x, z); if (r > RADIUS + 0.4 || r <= INNER + 0.6 || sector(x + 0.01, z + 0.01) !== k) continue; set(x, 0, z, on ? tile(x, z, r) : "air"); if (++n % 60 === 0) yield; } }
const inSector = (S, p, k) => flat(p.location, S.C) > INNER && sector(p.location.x - S.C.x, p.location.z - S.C.z) === k, glow = (S, k, color, id = "glow", y = 0.4) => { for (let s = INNER + 2; s < RADIUS; s += 3.4) for (const u of [0.2, 0.5, 0.8]) { const a = (k + u) / SECTORS * TAU; S.particle(id, offset(S.C, Math.cos(a) * s, y, Math.sin(a) * s), color); } };

export const firststar = new Stage({
  id: "firststar", entity: "voyager:first_star", at: AT, radius: RADIUS, hp: 3600, phases: [0.66, 0.33], phased: true, heart: 7, tint: TINT, speed: [0.22, 0.28, 0.34], cooldown: [34, 24, 14], music: ["firststar", "firststar", "firststar"], fog: "realm_firststar", sky: 5,
  poses: ["cast", "open", "close", "spin", "roar", "death"],
  *build({ set, fill, clear, island, ball, hoop }) {
    yield* clear(39, 1, 34); yield* island(0, 0, RADIUS, 1, "white_stained_glass", tile); // dünne Scheibe aus Licht über dem Nichts
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, x = Math.cos(a) * 33, z = Math.sin(a) * 33; for (let y = 1; y <= 12; y++) set(x, y, z, y % 4 === 0 ? "sea_lantern" : y < 3 ? "gold_block" : i % 2 ? "polished_blackstone" : "quartz_pillar"); set(x, 13, z, GLASS[i] + "_concrete"); set(x, 14, z, GLASS[i] + "_stained_glass"); yield; }
    for (let ring = 0; ring < 3; ring++) { const r = 41 + ring * 3, tilt = [0.5, -0.7, 0.25][ring]; for (let k = 0; k < 170; k++) { const a = k / 170 * TAU; set(Math.cos(a) * r, 12 + Math.sin(a + ring * 2) * r * tilt * 0.5, Math.sin(a) * r, k % 17 === 0 ? "sea_lantern" : k % 17 < 9 ? "gold_block" : "white_stained_glass"); } yield; } // goldene Himmelsringe
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; yield* ball(Math.cos(a) * 45, -10 - i * 2, Math.sin(a) * 45, 3, i % 2 ? "black_concrete" : "smooth_quartz"); } hoop(-1, 9.5, "sea_lantern"); hoop(-1, 35, i => i % 3 ? "" : "sea_lantern");
  },
  gate: [0, 0, 31], reach: 56, spawn: [0, 4, 0],
  intro: { enter: 90, shots: [[[0, 40, 0.5], [0, 0, 0]], [80, [-18, 14, 20], [0, 6, 0]], [54, [12, 3, 18], [0, 10, 0], EasingType.InOutCubic], [56, [0, 2.4, 24], [0, 11, 0]], [12, [0, 3, 14], [0, 11, 0], EasingType.OutExpo], [60, [0, 4, 21], [0, 11, 0], EasingType.Linear]] },
  *arrive(S, staged) { const f = S.f; f.yaw = 0; f.gone = new Set(); S.act("close"); const n = staged ? 100 : 30; for (let i = 0; i < n; i++) { const r = 26 * (1 - i / n) + 2; if (i % 2 === 0) HUES.forEach((c, k) => { const a = k / 8 * TAU + i * 0.07; S.particle("beam", offset(S.heart(), Math.cos(a) * r, Math.sin(i * 0.06 + k) * 3, Math.sin(a) * r), c); }); if (i % 24 === 0) S.sound("star", S.heart(), 0.5 + i / 120, 10); yield; } S.act("roar"); S.burst(S.heart(), TINT[0], 8); S.sound("arrive", S.heart(), 1.4, 10); S.shakeAll(1.2, 1.6); yield* wait(44); },
  moves: phase => ["polarity", "vanish", "choir", "ladder", ...(phase ? ["bang", "memory", "orbit"] : []), ...(phase > 1 ? ["vanish", "eclipse"] : [])],
  drift: (S, target, f) => offset(S.C, Math.cos(f.angle) * 5, 4 + Math.sin(f.tick * 0.04) * 1.2, Math.sin(f.angle) * 5),
  tick(S, f) { if (f.tick % 4 === 0) { const k = f.tick / 4, a = k * 0.4; S.particle("glow", offset(S.heart(), Math.cos(a) * 6, Math.sin(k * 0.23) * 4, Math.sin(a) * 6), HUES[k % 8]); } },
  guard(S, f) { return f.shell ? 0.2 : 1; },
  after(S) { S.f.shell = false; },
  *change(S, f) { f.hold = offset(S.C, 0, 6, 0); yield* restore(S, f); S.act("close"); f.shell = true; for (let i = 0; i < 50; i++) { if (i % 2 === 0) S.circle(S.C, 30 - i * 0.5, 30, S.tint, S.floor + 7); yield; } f.shell = false; S.act("roar"); S.burst(S.heart(), S.tint, 8); S.sound("nova", S.heart(), 1.2, 10); yield* S.wave(S.C, S.tint, 13, { reach: RADIUS }); yield* wait(10); },
  attacks: {
    *polarity(S, f) { // Licht und Schatten: Der Himmel verlangt eine Farbe, nur auf den passenden Feldern ist es sicher
      f.hold = offset(S.C, 0, 5, 0); for (let round = 0; round < 2 + f.phase; round++) { const light = Math.random() < 0.5, bad = k => (k % 2 === 0) !== light; S.act("cast"); S.say(light ? "fs_light" : "fs_dark"); S.sound("star", S.C, light ? 1.4 : 0.6, 10); const time = 56 - 8 * f.phase; for (let i = 0; i < time; i++) { if (i % 8 === 0) for (let k = 0; k < SECTORS; k++) if (bad(k) && !f.gone.has(k)) glow(S, k, WARN, "warn", 0.15); yield; }
        for (let k = 0; k < SECTORS; k++) if (bad(k) && !f.gone.has(k)) glow(S, k, light ? DARK : TINT[0], "beam", 1.2); S.sound("strike", S.C, light ? 1.5 : 0.7, 10); for (const p of S.fighters()) if (S.low(p, 5) && flat(p.location, S.C) > INNER && bad(sector(p.location.x - S.C.x, p.location.z - S.C.z))) { S.hurt(p, 15); shake(p, 0.8, 0.5); } for (const p of S.fighters()) if (flat(p.location, S.C) <= INNER) { S.hurt(p, 10); push(p, S.C, 2, 0.5); } yield* wait(16); S.act("idle"); } yield* wait(12); // auch die Mitte ist nicht sicher
    },
    *vanish(S, f) { // Der Boden erlischt: einzelne Felder leuchten rot, verschwinden und kehren später zurück
      S.act("open"); S.say("fs_floor"); const list = [], from = Math.floor(Math.random() * SECTORS), n = 2 + f.phase; for (let k = 0; k < n; k++) list.push((from + k * (n > 3 ? 2 : 3)) % SECTORS); const doomed = [...new Set(list)].filter(k => !f.gone.has(k));
      for (let i = 0; i < 50; i++) { if (i % 7 === 0) for (const k of doomed) glow(S, k, WARN, "warn", 0.15); if (i % 12 === 0) S.sound("creak", S.C, 1 + i / 60, 6); yield; } S.sound("shatter", S.C, 0.8, 10); for (const k of doomed) f.gone.add(k); yield* together(...doomed.map(k => paint(k, false))); for (let i = 0; i < 90; i++) { if (i % 24 === 0) for (const p of S.groups(5)) S.mark(S.clamp(p.location), 22, 12, S.tint, { comet: true, r: 2.8 }); if (i === 60) for (const k of doomed) glow(S, k, TINT[0], "beam"); yield; } yield* restore(S, f);
    },
    *choir(S, f) { // Chor der Welten: acht Strahlen in acht Farben setzen nacheinander ein
      f.hold = offset(S.C, 0, 5, 0); S.act("open"); const spin = Math.random() * TAU, dir = pick([-1, 1]), rounds = 8 + 4 * f.phase; yield* together(...Array.from({ length: rounds }, (_, k) => later(k * 9, (function* () { const a = spin + dir * k / 8 * TAU + (k >> 3) * 0.4; S.sound("star", S.C, 0.6 + (k % 8) * 0.1, 7); yield* S.lines([a, a + Math.PI].map(b => ({ x: S.C.x, z: S.C.z, dx: Math.cos(b), dz: Math.sin(b), len: RADIUS })), 26, 14, HUES[k % 8], 1.7); })()))); yield* wait(14);
    },
    *ladder(S, f) { // Sternenleiter: Kreise aus Licht wandern von innen nach außen, im Takt durchlaufen
      S.act("cast"); const out = Math.random() < 0.5; for (let k = 0; k < 6; k++) { const s = out ? 6 + k * 5 : 31 - k * 5, n = Math.max(5, Math.round(s * 0.9)); for (let q = 0; q < n; q++) { const a = q / n * TAU + k * 0.5; S.mark(offset(S.C, Math.cos(a) * s, 0, Math.sin(a) * s), 24, 13, HUES[(k + q) % 8], { r: 2.1, spike: true, pitch: 0.8 + k * 0.12 }); } yield* wait(13); } yield* wait(30);
    },
    *bang(S, f) { // Urknall: alles außerhalb des goldenen Rings vergeht. Diesmal musst du zu ihm hin
      yield* restore(S, f); f.hold = offset(S.C, 0, 6, 0); S.act("close"); f.shell = true; S.sound("charge", S.C, 1, 10); for (let i = 0; i < 100; i++) { if (i % 20 === 0) S.say("fs_bang"); if (i % 3 === 0) { S.circle(S.C, INNER, 34, TINT[0]); const r = RADIUS * (1 - i / 110); S.circle(S.C, r + 2, 40, S.tint, S.floor + 5); } if (i % 25 === 0) S.shakeAll(0.2 + i / 200, 1); yield; }
      f.shell = false; S.act("roar"); S.sound("nova", S.C, 0.9, 10); for (let k = 0; k < SECTORS; k++) glow(S, k, HUES[k], "beam", 1.4); S.burst(S.heart(), WHITE, 6); for (const p of S.fighters()) if (flat(p.location, S.C) > INNER) { S.hurt(p, 30); shake(p, 1.6, 1); } yield* wait(70); // danach erschöpft
    },
    *memory(S, f) { // Erinnerung: Er leiht sich die Kräfte aller besiegten Wächter
      S.act("spin"); for (let k = 0; k < 4 + f.phase; k++) { const p = pick(S.fighters()); if (!p) return; const c = S.clamp(p.location), hue = HUES[(k * 3) % 8]; S.sound("blink", c, 1.1, 5); if (k % 4 === 0) for (let n = 0; n < 6; n++) S.mark(S.around(c, 8), 20 + n * 3, 12, hue, { comet: true, burn: true }); else if (k % 4 === 1) S.zone(c, 5, 24, 120, 4, hue, "poison"); else if (k % 4 === 2) for (let n = 0; n < 8; n++) { const a = n / 8 * TAU; S.mark(offset(c, Math.cos(a) * 5, 0, Math.sin(a) * 5), 22, 13, hue, { bolt: true, r: 2.1 }); } else { const a = Math.random() * TAU; for (let n = -4; n <= 4; n++) S.mark(offset(c, Math.cos(a) * n * 3, 0, Math.sin(a) * n * 3), 22 + Math.abs(n) * 3, 13, hue, { rock: true, from: S.heart(), r: 2.3 }); } yield* wait(24); } yield* wait(26);
    },
    *orbit(S, f) { // Umlaufbahnen: Planeten ziehen auf drei Bahnen, dazwischen ist Platz
      f.hold = offset(S.C, 0, 5, 0); S.act("spin"); const cool = new Map(), dir = pick([-1, 1]); for (let i = 0; i < 170; i++) { for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 2 + ring; k++) { const r = 12 + ring * 9, a = dir * (ring % 2 ? -1 : 1) * i * (0.05 - ring * 0.009) + k / (2 + ring) * TAU, at = offset(S.C, Math.cos(a) * r, 1, Math.sin(a) * r), hue = HUES[(ring * 3 + k) % 8]; if (i % 2 === 0) { S.particle("flash", at, hue); S.particle("beam", at, WHITE); } if (i > 24) for (const p of S.fighters()) if (flat(p.location, at) < 2.1 && S.low(p, 3) && (cool.get(p.id) ?? 0) < i) { cool.set(p.id, i + 20); S.hurt(p, 13); push(p, at, 1.4, 0.5); } } yield; } yield* wait(14);
    },
    *eclipse(S, f) { // Finsternis: kurz fast blind, nur Druckwellen und fallende Sterne weisen den Weg
      S.say("fs_eclipse"); S.act("close"); for (const p of S.fighters()) p.addEffect("darkness", 150, { showParticles: false }); S.sound("whisper", S.C, 0.6, 10); yield* wait(26); yield* together(...[0, 1, 2, 3].map(k => later(k * 28, S.wave(S.C, HUES[k * 2], 13, { reach: RADIUS + 4, gap: k * 2.1 }))), (function* () { for (let k = 0; k < 9; k++) { for (const p of S.groups(6)) S.mark(S.clamp(p.location), 26, 13, WHITE, { comet: true, r: 2.8 }); yield* wait(13); } })()); yield* wait(20);
    },
  },
  finale: { ticks: 240, pitch: 0.7, flash: WHITE, rest: 220, at: (S, i) => offset(S.C, 0, 4 + Math.min(6, i * 0.04), 0),
    shots: [[[0, 6, 22], [0, 11, 0]], [70, [-20, 10, 14], [0, 12, 0]], [70, [16, 3, 18], [0, 14, 0]], [60, [0, 10, 12], [0, 17, 0], EasingType.InCubic], [40, [0, 24, 44], [0, 14, 0], EasingType.OutExpo], [170, [0, 14, 34], [0, 26, 0], EasingType.OutSine]],
    scene(S, i) { const c = S.heart(); if (i === 20) S.say("fs_1"); if (i === 95) S.say("fs_2"); if (i === 165) S.say("fs_3"); if (i % 28 === 1) { const k = i / 28 | 0; S.burst(c, HUES[k % 8], 3); S.sound("star", c, 0.6 + k * 0.1, 10); } if (i % 2 === 0) HUES.forEach((h, k) => { if (i < k * 24) return; const a = k / 8 * TAU + i * 0.05, r = i > 190 ? 11 * (1 - (i - 190) / 52) : 11; S.particle("beam", offset(c, Math.cos(a) * r, Math.sin(a * 2 + i * 0.03) * 3, Math.sin(a) * r), h); }); if (i === 140) S.sound("charge", c, 0.9, 10); },
    after(S, j) { if (j < 190) HUES.forEach((h, k) => { const a = k / 8 * TAU + j * 0.02, r = 4 + j * 0.16, q = offset(S.C, Math.cos(a) * r, 10 + j * 0.1, Math.sin(a) * r); if (j % 2 === 0) S.particle("beam", q, h); if (j % 12 === 0) S.particle("flash", q, h); }); if (j === 40) S.say("fs_4"); if (j === 120) { S.say("fs_5"); soundAt(realm(), "beacon.activate", S.C, 1.3, 10); } } },
});
function* restore(S, f) { if (!f.gone.size) return; const list = [...f.gone]; f.gone.clear(); yield* together(...list.map(k => paint(k, true))); }
