// Der Mensch: Er will den Globus für sich und nimmt nacheinander die Gestalt aller Bosse an, vom schwächsten bis zum stärksten.
// Jede Gestalt benutzt Modell und Angriffe des echten Bosses. Nur The Voyager und der König haben hier eigene Angriffe, weil ihre Dateien nicht auf engine.js aufbauen.
import { system, EasingType } from "@minecraft/server";
import { TAU, WARN, cataclysm, circle, flat, hash, offset, pick, push, realm, shake, smooth, t, title, wait, yawTo } from "./lib.js";
import { Stage, later, rgb, together, WHITE } from "./engine.js";
import { warden } from "./warden.js"; import { tides } from "./tides.js"; import { elaria } from "./elaria.js"; import { firststar } from "./firststar.js"; import { guardians, SHARD_COLORS } from "./shards.js"; import { above } from "./above.js";

const TINT = [rgb(.45, .85, 1)], GOLD = rgb(1, .82, .4), R = 30, STONE = rgb(.75, .7, .6);
/** Berge als Deckung, genau dort, wo beim Sternenwächter die Säulen stehen: So klappt auch hier der Trick mit seinem Ansturm. */
const PEAKS = [0, 1, 2, 3, 4, 5].map(i => ({ x: Math.round(17 * Math.cos((i + 0.5) / 6 * TAU)), z: Math.round(17 * Math.sin((i + 0.5) / 6 * TAU)) }));

// ---------- Angriffe für The Voyager und den König ----------
/** Sich ducken hinter einem Berg: Wer im Licht steht, wird getroffen. */
function* blaze(S, f, key, pose, ticks, dmg) {
  f.hold = offset(S.C, 0, 2, 0); f.speed = 0.6; S.act(pose); S.sound("charge", S.C, 0.9, 10); for (let i = 0; i < ticks; i++) { if (i % 24 === 0) { S.say(key); S.shakeAll(0.15 + i / 250, 1); } if (i % 3 === 0) S.circle(S.C, R * (1 - i / ticks) + 1, 36, S.tint, S.floor + 4); yield; }
  cataclysm(S.C, R, S.tint, realm()); S.sound("nova", S.C, 0.9, 10); S.burst(S.heart(), S.tint, 6); for (const p of S.fighters()) if (!S.covered(p)) { S.hurt(p, 24); push(p, S.C, 1.8, 0.6); shake(p, 1.4, 0.9); } yield* wait(44);
}
const VOYAGER = {
  *shards(S) { for (let k = 0; k < 5; k++) { S.act(k % 2 ? "cast_l" : "cast_r"); yield* wait(9); for (const p of S.groups(4)) { const c = S.heart(), a = Math.atan2(p.location.z - c.z, p.location.x - c.x), far = flat(p.location, c); for (let n = -3; n <= 3; n++) S.shoot(offset(c, Math.cos(a + n * 0.16) * 2, 0, Math.sin(a + n * 0.16) * 2), offset(c, Math.cos(a + n * 0.16) * far, p.location.y + 1 - c.y, Math.sin(a + n * 0.16) * far), 0.9); } S.sound("cast", S.heart(), 1, 6); yield* wait(9); } yield* wait(12); },
  *leap(S, f) { for (let k = 0; k < 3; k++) { const p = pick(S.fighters()); if (!p) return; const at = S.clamp(p.location, R - 4); S.act("leap"); S.sound("leap", S.heart(), 0.8, 8); f.speed = 1.1; f.hold = offset(at, 0, 12, 0); S.mark(at, 32, 14, S.tint, { r: 6, up: 0.8, then: () => cataclysm(at, 8, S.tint, realm()) }); yield* wait(24); f.speed = 2; f.hold = at; yield* wait(9); f.speed = undefined; S.act("idle"); yield* S.wave(at, S.tint, 10, { reach: 18 }); } yield* wait(14); },
  *rain(S, f) { f.hold = { ...S.boss.location }; S.act("meteors"); for (let k = 0; k < 7; k++) { for (const p of S.groups(6)) { S.mark(S.clamp(p.location), 24, 12, S.tint, { comet: true, r: 3 }); for (let n = 0; n < 3; n++) S.mark(S.around(p.location, 9), 24 + n * 3, 11, S.tint, { comet: true, r: 2.6 }); } S.sound("meteor", S.C, 1, 6); yield* wait(13); } yield* wait(24); },
  *nova(S, f) { yield* blaze(S, f, "hu_hide", "nova", 96, 24); },
};
const KING = {
  *worlds(S, f) { // Acht Universen hintereinander, jedes schlägt anders ein
    f.hold = offset(S.C, 0, 1, 0); for (let k = 0; k < 8; k++) { const hue = SHARD_COLORS[k]; if (k % 2 === 0) S.act("cast"); for (const p of S.groups(6)) { const c = S.clamp(p.location); if (k % 4 === 0) for (let n = 0; n < 5; n++) S.mark(n ? S.around(c, 7) : c, 22 + n * 2, 12, hue, { comet: true, burn: true }); else if (k % 4 === 1) for (let n = 0; n < 8; n++) S.mark(offset(c, Math.cos(n / 8 * TAU) * 5, 0, Math.sin(n / 8 * TAU) * 5), 22, 12, hue, { bolt: true, r: 2.1 }); else if (k % 4 === 2) S.zone(c, 4.5, 22, 100, 4, hue, "poison"); else for (let n = 0; n < 4; n++) S.mark(offset(c, n * 2.4 - 3.6, 0, 0), 20 + n * 5, 12, hue, { spike: true, up: 0.7, r: 2.2 }); } S.sound("blink", S.C, 0.8 + k * 0.08, 7); yield* wait(19); if (k % 2) S.act("idle"); } yield* wait(24);
  },
  *stare(S, f) { // Das Auge: wegsehen, wenn es aufgeht
    f.hold = offset(S.C, 0, 1, 0); for (let round = 0; round < 2; round++) { S.act("close"); for (let i = 0; i < 52; i++) { if (i % 14 === 0) { S.say("k_stare"); S.sound("heartbeat", S.C, 0.8 + i / 80, 10); } yield; } S.act("gaze"); const c = S.heart(); S.burst(c, WARN, 3); S.sound("gaze", c, 0.8, 10); for (const p of S.fighters()) { const v = p.getViewDirection(), d = { x: c.x - p.location.x, y: c.y - p.location.y - 1.6, z: c.z - p.location.z }, n = Math.hypot(d.x, d.y, d.z) || 1; if ((v.x * d.x + v.y * d.y + v.z * d.z) / n > 0.3) { S.hurt(p, 17); p.addEffect("blindness", 40, { showParticles: false }); shake(p, 1, 0.6); } } yield* wait(16); S.act("idle"); yield* wait(10); }
  },
  *rings(S, f) { S.act("slam"); f.hold = { ...S.C }; yield* wait(18); const gap = Math.random() * TAU; yield* together(...[0, 1, 2, 3].map(k => later(k * 24, S.wave(S.C, SHARD_COLORS[k * 2], 12, { reach: R, gap: k % 2 ? gap + k : undefined })))); yield* wait(14); },
  *collapse(S, f) { yield* blaze(S, f, "hu_hide", "pull", 90, 26); },
};
/** Der Mensch selbst: Steine und Fäuste, mehr hat er nicht. */
const HUMAN = {
  *stones(S) { for (let k = 0; k < 4; k++) { S.act("cast"); for (const p of S.groups(5)) for (let n = 0; n < 2; n++) S.mark(n ? S.around(p.location, 4) : S.clamp(p.location), 26, 5, STONE, { rock: true, from: S.heart(), r: 2.2 }); yield* wait(24); S.act("idle"); yield* wait(6); } },
  *punch(S, f) { for (let k = 0; k < 3; k++) { const p = S.nearest(); if (!p) return; const at = S.clamp(p.location); f.speed = 0.7; f.hold = at; S.act("punch"); for (let i = 0; i < 14; i++) { if (i % 6 === 0) S.circle(at, 2.2, 14, WARN); yield; } S.sound("strike", at, 1.4, 3); for (const q of S.fighters()) if (flat(q.location, at) < 2.2 && S.low(q, 3)) { S.hurt(q, 6); push(q, S.boss.location, 0.9, 0.3); } f.speed = f.hold = undefined; S.act("idle"); yield* wait(12); } },
};

// ---------- Die Gestalten der Reihe nach ----------
const by = (S, high) => { const part = S.health() / S.look.max; S.put("phase", part > 0.66 ? 0 : part > 0.33 ? 1 : high); };
/** Gestalt eines vorhandenen Bosses. `life`: so viel Leben hat sie hier, der Balken startet trotzdem voll. */
const guard = (S, f) => f.changing ? 0 : f.shell ? 0.2 : f.open ? 2 : 1; // beim Verwandeln ist er unverletzlich
const as = (stage, life, phase, moves, more = {}) => ({ ...stage.def, max: stage.def.hp, frail: stage.def.hp / life, phases: [], stage: phase, moves: () => moves, change: undefined, big: true, title: stage.id + "_name", ...more });
const FORMS = /** @type {any[]} */ ([
  ...guardians.map((g, i) => as(g, 260, i < 4 ? 0 : 1, Object.keys(g.def.attacks), { big: false, title: "g_name" + i })),
  as(warden, 600, 1, ["fists", "charge", "boulders", "spikes", "runes"]),
  { entity: "voyager:voyager", max: 1200, frail: 1200 / 900, phases: [], stage: 1, big: true, title: "name", heart: 6, tint: [rgb(.7, .4, 1), rgb(.75, .45, 1)], speed: [0.3], cooldown: [16], music: ["music3"], poses: ["cast_l", "cast_r", "slash", "pull", "nova", "leap", "dash", "beam", "spiral", "meteors", "roar", "death"], moves: () => Object.keys(VOYAGER), attacks: VOYAGER, tick: S => by(S, 2) },
  as(tides, 900, 1, ["trident", "flood", "spears", "fist", "maelstrom"]),
  as(elaria, 900, 1, ["lances", "waltz", "stars", "tears", "lullaby", "moon", "mirrors"]),
  { entity: "voyager:king", max: 3000, frail: 3000 / 1400, phases: [], stage: 1, big: true, title: "k_name", heart: 13, tint: [GOLD, rgb(1, .4, .4)], speed: [0.24], cooldown: [14], music: ["king3"], poses: ["cast", "pull", "slam", "gaze", "spin", "close", "roar", "death"], moves: () => Object.keys(KING), attacks: KING, tick: S => by(S, 2) },
  as(firststar, 1600, 2, ["choir", "ladder", "memory", "orbit", "bang", "eclipse"]),
]).map(look => ({ ...look, guard }));
/** Schlüpft in eine Gestalt: neues Wesen am selben Ort, das alte verschwindet im Lichtblitz. */
function become(S, look) { const old = S.boss, pos = { ...S.clamp(old.location), y: S.floor }; S.boss = realm().spawnEntity(look.entity, pos); S.boss.addTag("voyager_form"); /* main.js und king.js überlassen ihn damit engine.js */ S.look = look; if (look.kind !== undefined) S.put("kind", look.kind); if (look.phased) S.put("phase", look.stage); S.boss.setRotation({ x: 0, y: old.getRotation().y }); old.remove(); }
function* transform(S, f, look) {
  const n = f.form + 1; f.hold = { ...S.clamp(S.boss.location, 12), y: S.floor + 1 }; S.act("roar"); S.sound("charge", S.boss.location, 1.2 + n * 0.02, 8); if (n === 1) S.say("hu_2"); else if (n === 9) S.say("hu_3"); else if (n === FORMS.length) S.say("hu_4");
  for (let i = 0; i < 26; i++) { const r = 8 * (1 - i / 26) + 0.5; for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + i * 0.3; S.particle("beam", offset(S.boss.location, Math.cos(a) * r, 0.5 + i * 0.12, Math.sin(a) * r), k % 2 ? WHITE : look.tint[0]); } yield; }
  become(S, look); f.form = n; f.phase = look.stage; f.gone = new Set(); f.open = f.shell = f.fallen = false; f.bag = []; f.last = ""; const at = S.boss.location; f.hold = { ...at }; // f.gone: Feld für den Ersten Stern
  for (const p of S.fighters()) { p.addEffect("regeneration", 60, { amplifier: 2, showParticles: false }); title(p, t(look.title), { translate: "voyager.hu_step", with: [String(n + 1), String(FORMS.length + 1)] }); } S.act("roar"); S.sound("roar", at, 1.3 - n * 0.04, 10); S.shakeAll(look.big ? 1.1 : 0.5, 0.8);
  if (look.big) S.reveal(); else { S.slam(at, 6); circle(at, 5, 30, look.tint[0], S.floor + 0.4, realm()); } yield* wait(look.big ? 56 : 22); f.changing = false;
}

export const human = new Stage({
  id: "human", entity: "voyager:human", forms: [...new Set(FORMS.map(x => x.entity))], at: { x: 700, y: 100, z: 700 }, radius: R, hp: 200, phases: [], heart: 1.3, tint: TINT, speed: [0.22], cooldown: [26], music: ["music0"], fog: "realm_human", sky: 6, winS: "human_winS",
  poses: ["cast", "punch", "roar", "death"],
  *build({ set, fill, clear, island, ball }) { // Er kämpft auf seiner Landkarte: Kontinente, Meere und kleine Gebirge
    yield* clear(R + 5, 1, 30);
    yield* island(0, 0, R, 16, (x, z, r) => r < 9 ? "magma" : smooth(x / 4, z / 4) > 0.5 ? "stone" : "deepslate", (x, z, r) => { if (r > R - 1.2) return "gold_block"; if (r < 1.5) return "sea_lantern"; const h = smooth(x / 7 + 31, z / 7 + 17) * 0.7 + smooth(x / 3 + 5, z / 3 + 50) * 0.3, cold = Math.abs(z) > 20; if (h < 0.42) return cold ? "packed_ice" : h < 0.32 ? "blue_concrete" : "light_blue_concrete"; if (h < 0.46) return "sandstone"; if (cold) return "snow"; if (h > 0.66) return "stone"; return Math.abs(z) < 6 && x > 0 ? "smooth_sandstone" : hash(x, z) > 0.75 ? "moss_block" : "grass_block"; });
    PEAKS.forEach((p, i) => { const h = 7 + i % 3; for (let y = 1; y <= h; y++) { const r = y < h - 2 ? 1 : 0; fill(p.x - r, y, p.z - r, p.x + r, y, p.z + r, y > h - 3 ? "snow" : y > 3 ? "stone" : "mossy_cobblestone"); } }); yield;
    for (let k = 0; k <= 120; k++) { const a = k / 120 * TAU, y = Math.sin(a) * 40, c = Math.cos(a) * 40; if (y > -30) { set(c, y, 0, k % 10 ? "gold_block" : "sea_lantern"); set(c + Math.sign(c), y, 0, "gold_block"); } if (k % 40 === 0) yield; } // Meridian: Die Arena sitzt in seinem Globus
    yield* ball(-24, 26, -30, 4, "ochre_froglight"); yield* ball(26, 22, -28, 3, "calcite");
  },
  gate: [0, 0, 24], reach: 46, spawn: [0, 0, -6],
  intro: { enter: 20, shots: [[[34, 24, 34], [0, 0, 0]], [70, [-14, 7, 16], [0, 1, -6]], [60, [-2.4, 1.8, -1], [0, 1.4, -6], EasingType.InOutCubic], [60, [1, 1.9, -2.4], [0, 1.5, -6], EasingType.Linear], [44, [0, 2.4, 1], [0, 1.6, -6]]] },
  begin(S) { S.f.form = 0; },
  *arrive(S, staged) { S.f.yaw = 0; if (!staged) return yield* wait(20); yield* wait(60); S.say("hu_0"); S.act("cast"); yield* wait(70); S.act("idle"); S.say("hu_1"); S.sound("star", S.C, 0.6, 8); yield* wait(60); },
  moves: () => Object.keys(HUMAN), attacks: HUMAN,
  drift: (S, target) => { const a = Math.atan2(S.boss.location.z - target.location.z, S.boss.location.x - target.location.x) + 0.2; return S.clamp(offset(target.location, Math.cos(a) * 5, 0, Math.sin(a) * 5)); },
  /** Statt zu fallen, nimmt er die nächste Gestalt an. Erst nach der letzten ist er wieder nur ein Mensch. */
  spare(S, f) {
    if (f.fallen === "human") return false; if (f.changing) return true; f.changing = true; S.finish(); f.marks = []; f.zones = []; S.clean(); const look = FORMS[f.form];
    if (look) f.job = transform(S, f, look); else { become(S, S.def); f.phase = 0; f.fallen = "human"; S.defeat(); } return true;
  },
  guard,
  finale: { ticks: 230, pitch: 1.2, flash: WHITE, rest: 170,
    shots: [[[0, 2.4, 6], [0, 1, 0]], [60, [-3, 1.6, 3], [0, 1.2, 0]], [70, [2.4, 1.4, 2.6], [0, 1.2, 0]], [60, [0, 3, 9], [0, 4, 0], EasingType.InOutCubic], [40, [0, 5, 22], [0, 16, 0], EasingType.InCubic], [130, [0, 2, 12], [0, 26, -8], EasingType.OutSine]],
    scene(S, i) { const c = S.heart(); if (i === 24) S.say("hu_5"); if (i === 100) S.say("hu_6"); if (i === 170) { S.say("hu_7"); S.sound("creak", S.C, 0.5, 10); S.shakeAll(1, 3); } if (i < 150 && i % 5 === 0) S.particle("rise", S.around(c, 2), TINT[0]); if (i > 160 && i % 6 === 0) { for (let y = 0; y < 30; y += 1.6) S.particle("beam", offset(S.C, Math.sin(y + i) * 0.7, y, 0), WHITE); S.circle(S.C, 3 + (i - 160) * 0.3, 34, GOLD, S.floor + 0.3); } },
    after(S, j) { if (j < 160 && j % 4 === 0) { const y = 26, r = Math.min(14, j * 0.12); S.circle(offset(S.C, 0, 0, -8), r, 40, j % 8 ? WHITE : GOLD, S.floor + y); } if (j === 40) S.say("hu_8"); if (j === 60) S.sound("roar", S.C, 0.35, 10); } },
  /** Kein Rückweg: Jemand hat zugesehen. Nach kurzer Zeit zieht er alle hinaus. */
  onward: p => above.enter(p), triumph: S => { system.runTimeout(() => { if (S.won) S.fighters().forEach(p => above.enter(p)); }, 200); },
});
