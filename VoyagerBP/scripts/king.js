// Der König des Multiversums: Königssiegel → Kamerafahrt und Portal → eigene Dimension → Kampf in drei Gestalten.
// Phase 1 Weltenweber (acht Universen, jedes ein Angriff), Phase 2 Das Auge, Phase 3 beide verschmolzen.
import { world, system, BlockVolume, EasingType, EntityDamageCause, EquipmentSlot, GameMode, ItemStack } from "@minecraft/server";
import { empowered } from "./gear.js";
import { TAU, ISLAND, WARN, KILL_CAUSES, particle as glint, circle as ring, soundAt, title, alive, t, flat, offset, push, command, shake, cinematic, watching, wait, pick, hash, smooth, yawTo, isMace, realm, travel, travelling, telegraph, impact, surge, decal, cataclysm } from "./lib.js";
import { battles, freedWorlds, fury, haste, nightmare, toughness, victory } from "./progress.js";

// ---------- Einstellungen: hier lässt sich der Kampf leichter oder schwerer machen ----------
const PHASE_HP = [1800, 900];                 // von 3000 Leben (entities/king.json)
const PER_WORLD = 150;                        // so viel Schaden zerstört in Phase 1 ein Universum
const MAX_HIT = 60;                           // höchster Schaden pro Treffer gegen den König
const MACE_MIN = 12;
const DMG = { fire: 14, sun: 16, poison: 4, gravity: 15, ice: 13, storm: 13, void: 18, gaze: 18, sweep: 13, stare: 15, hoop: 14, tear: 14, collapse: 36, fall: 8, portal: 15, rewind: 17, quake: 18, trick: 17, cage: 17 };
const POWER = [1, 1.1, 1.2];                  // Schaden je Gestalt; über 19 tötet nur der Kollaps
const COOLDOWN = [40, 28, 16];                // Pause zwischen Angriffen in Ticks

const KING = "voyager:king", SKY = "voyager:king_sky", PORTAL = "voyager:portal", STATE = "voyager:king_state", SEEN = "voyager:king_seen", AREA = "voyager_king", TAG = "voyager_king";
const ARENA = { x: -500, y: 100, z: -500 }, RADIUS = 44, FLOOR = ARENA.y + 1;
const CENTER = { x: ARENA.x + 0.5, y: FLOOR, z: ARENA.z + 0.5 }, GATE = offset(CENTER, 0, 0, 36);
const PILLARS = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ x: ARENA.x + Math.round(21 * Math.cos((i + 0.5) * Math.PI / 4)), z: ARENA.z + Math.round(21 * Math.sin((i + 0.5) * Math.PI / 4)) }));
const rgb = (r, g, b) => ({ red: r, green: g, blue: b });
// Die acht Universen, Reihenfolge und Farben wie HUES in build/king.js. Sie zerbrechen von hinten nach vorn.
const U = [["fire", rgb(1, .33, .24)], ["sun", rgb(1, .75, .2)], ["poison", rgb(.5, .94, .27)], ["gravity", rgb(.24, .94, .75)], ["ice", rgb(.31, .7, 1)], ["storm", rgb(.41, .39, 1)], ["void", rgb(.78, .35, 1)], ["time", rgb(1, .37, .7)]].map(([name, color], i) => ({ name: String(name), color: /** @type {any} */ (color), i }));
// Die sechs Ursteine: drei erwachen mit dem Auge, alle sechs in der letzten Gestalt. "sky" = welcher Nebel dazu passt.
const STONES = [["space", rgb(.25, .55, 1), 4], ["clock", rgb(.2, 1, .45), 2], ["soul", rgb(1, .55, .15), 1], ["power", rgb(.75, .3, 1), 6], ["mind", rgb(1, .95, .35), 1], ["reality", rgb(1, .15, .2), 0]].map(([name, color, sky], i) => ({ name: String(name), color: /** @type {any} */ (color), sky, i }));
const SOULS = ["wither_skeleton", "stray", "vindicator", "blaze"], MINION = "voyager_minion", SHADE = "voyager:shade_king", GLASS = "minecraft:red_stained_glass";
const TINT = [rgb(.4, .9, 1), rgb(1, .25, .18), rgb(1, .8, .45)], WHITE = rgb(1, 1, 1);

const particle = (id, pos, color = WHITE) => glint(id, pos, color, realm());
const circle = (pos, radius, count, color, y) => ring(pos, radius, count, color, y, realm());
const sound = (id, pos, pitch = 1, volume = 8) => soundAt(realm(), id, pos, pitch, volume);
export const inKingArena = p => p.dimension.id === realm().id && flat(p.location, ARENA) < 120;
const fighters = () => realm().getPlayers().filter(p => inKingArena(p) && alive(p));
/** Kämpfer mit Mindestabstand: stehen Mitspieler dicht zusammen, gilt ein Angriff der ganzen Gruppe statt jedem einzeln. */
const groups = gap => fighters().reduce((list, p) => list.every(q => flat(q.location, p.location) >= gap) ? [...list, p] : list, []);
const state = () => { try { return JSON.parse(String(world.getDynamicProperty(STATE) ?? "null")); } catch { return null; } };
const setState = s => world.setDynamicProperty(STATE, JSON.stringify(s));
const isOpen = () => state()?.open === true;

// ---------- Arena: ein Mosaik aus acht Welten, ringsum schweben die Universen ----------
let arena;
function prepareArena() {
  arena ??= (async () => {
    const areas = world.tickingAreaManager, r = 66;
    if (!areas.hasTickingArea(AREA)) await areas.createTickingArea(AREA, { dimension: realm(), from: { x: ARENA.x - r, y: 0, z: ARENA.z - r }, to: { x: ARENA.x + r, y: 0, z: ARENA.z + r } });
    await new Promise((done, fail) => system.runJob((function* () { try { yield* buildArena(); done(undefined); } catch (e) { fail(e); } })()));
  })().catch(e => { arena = undefined; throw e; });
  return arena;
}
const HUE = ["red", "yellow", "lime", "cyan", "light_blue", "blue", "purple", "magenta"];
function* buildArena() {
  const d = realm(), at = (x, y, z) => ({ x: Math.round(ARENA.x + x), y: Math.round(ARENA.y + y), z: Math.round(ARENA.z + z) });
  const set = (x, y, z, b) => d.setBlockType(at(x, y, z), "minecraft:" + b), fill = (x1, y1, z1, x2, y2, z2, b) => d.fillBlocks(new BlockVolume(at(x1, y1, z1), at(x2, y2, z2)), "minecraft:" + b);
  function* ball(x, y, z, r, b) { for (let i = -Math.ceil(r); i <= r; i++) for (let k = -Math.ceil(r); k <= r; k++) { const h2 = r * r - i * i - k * k; if (h2 < 0) continue; const h = Math.floor(Math.sqrt(h2)); fill(x + i, y - h, z + k, x + i, y + h, z + k, b); yield; } }
  for (let y = 1; y <= 34; y += 3) { fill(-RADIUS - 2, y, -RADIUS - 2, RADIUS + 2, y + 2, RADIUS + 2, "air"); yield; }
  for (let x = -RADIUS - 1; x <= RADIUS + 1; x++) for (let z = -RADIUS - 1; z <= RADIUS + 1; z++) {
    const r = Math.hypot(x, z); if (r > RADIUS + 0.4) continue;
    const turn = ((Math.atan2(z, x) / TAU + r * 0.0022) % 1 + 1) % 1 * 8, world8 = Math.floor(turn), edge = Math.min(turn % 1, 1 - turn % 1) * r * TAU / 8, n = smooth(x / 3 + 7, z / 3 + 7);
    fill(x, -Math.round((1 - (r / (RADIUS + 1)) ** 2) * 16 + smooth(x / 3 + 50, z / 3 + 50) * 7) - 1, z, x, -1, z, smooth(x / 4 + 30, z / 4) > 0.62 ? HUE[world8] + "_terracotta" : "blackstone");
    let b = n > 0.62 ? HUE[world8] + "_concrete" : n > 0.34 ? "polished_deepslate" : "black_concrete";
    if (edge < 0.75) b = "gilded_blackstone";                                              // Grenzen zwischen den Welten
    if (Math.abs(r - 15) < 0.6 || Math.abs(r - 33) < 0.6) b = "gold_block";
    if (r < 12) b = r < 3.4 ? "black_concrete" : r < 4.4 ? "sea_lantern" : r < 8.4 ? (hash(Math.round(turn * 6), 3) > 0.5 ? "orange_concrete" : "red_concrete") : r < 9.4 ? "black_concrete" : "quartz_block"; // Auge in der Mitte
    if (r > RADIUS - 1.6) b = Math.floor(turn * 5) % 2 ? "gold_block" : "crying_obsidian";
    set(x, 0, z, b); yield;
  }
  PILLARS.forEach((p, i) => { const x = p.x - ARENA.x, z = p.z - ARENA.z; // Säulen als Deckung, jede in der Farbe ihrer Welt
    fill(x - 1, 1, z - 1, x + 1, 8, z + 1, "obsidian"); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fill(x + a, 1, z + b, x + a, 8, z + b, HUE[i] + "_concrete");
    fill(x - 1, 9, z - 1, x + 1, 9, z + 1, "gold_block"); fill(x, 10, z, x, 12, z, HUE[i] + "_stained_glass"); set(x, 13, z, "sea_lantern"); });
  yield;
  for (let i = 0; i < 8; i++) { // gläserne Universen mit leuchtendem Kern, durch Lichtfäden mit der Insel verbunden
    const a = (i + 0.5) / 8 * TAU + 0.2, R = 58, y = [4, 22, -4, 15, 28, 0, 19, 9][i], r = 5 + hash(i, 8) * 2;
    yield* ball(Math.cos(a) * R, y, Math.sin(a) * R, r, HUE[i] + "_stained_glass"); yield* ball(Math.cos(a) * R, y, Math.sin(a) * R, r - 1.4, "black_concrete"); yield* ball(Math.cos(a) * R, y, Math.sin(a) * R, r - 2, HUE[i] + "_concrete");
    for (let k = 0; k < 26; k++) { const u = hash(i, k) * TAU, v = Math.acos(hash(k, i, 3) * 2 - 1); set(Math.cos(a) * R + Math.cos(u) * Math.sin(v) * (r - 0.3), y + Math.cos(v) * (r - 0.3), Math.sin(a) * R + Math.sin(u) * Math.sin(v) * (r - 0.3), "sea_lantern"); }
    for (let s = 0; s <= 1; s += 0.03) { const q = RADIUS + 1 + (R - r - RADIUS - 1) * s; set(Math.cos(a) * q, (y - 1) * s * s - 1 - Math.sin(s * Math.PI) * 3, Math.sin(a) * q, Math.round(s * 33) % 4 ? HUE[i] + "_stained_glass" : "sea_lantern"); } yield;
  }
}

// ---------- Königssiegel: Beschwörung des Portals, nur auf der Insel des besiegten Voyager ----------
const onIsland = (pos, id) => id === "minecraft:the_end" && flat(pos, ISLAND) < 60, voyagerWaits = () => world.getDynamicProperty("voyager:open") === true;
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack.typeId !== "voyager:kings_seal" || watching.has(p.id)) return;
  const s = state(), bar = message => p.onScreenDisplay.setActionBar(message);
  if (s?.open) return bar({ translate: "voyager.portal_open", with: [`${Math.round(s.x)} ${Math.round(s.y)} ${Math.round(s.z)}`] });
  if (!onIsland(p.location, p.dimension.id)) return bar(t("portal_place"));
  if (voyagerWaits()) return bar(t("portal_voyager"));
  const spot = portalSpot(p); if (!spot) return bar(t("portal_noroom"));
  const hand = p.getComponent("minecraft:equippable");
  if (p.getGameMode() !== GameMode.Creative) hand.setEquipment(EquipmentSlot.Mainhand, undefined);
  setState({ open: true, n: (s?.n ?? 0) + 1, d: p.dimension.id, ready: false, ...spot });
  summon(p.dimension, spot);
});
/** Freie Stelle auf festem Boden in Blickrichtung, 7 bis 3 Blöcke entfernt. */
function portalSpot(p) {
  const v = p.getViewDirection(), n = Math.hypot(v.x, v.z) || 1, dir = { x: v.x / n, z: v.z / n }, solid = pos => { const b = p.dimension.getBlock(pos); return b && !b.isAir && !b.isLiquid; };
  try {
    for (let d = 7; d >= 3; d--) for (const y of [0, 1, -1, 2, -2]) {
      const at = { x: p.location.x + dir.x * d, y: Math.floor(p.location.y + 0.01) + y, z: p.location.z + dir.z * d };
      if (onIsland(at, p.dimension.id) && flat(at, ISLAND) > 32) continue; // weg von Ausgang und brüchigem Rand
      if (solid(offset(at, 0, -1, 0)) && [0, 1, 2].every(h => p.dimension.getBlock(offset(at, 0, h, 0))?.isAir)) return { ...at, yaw: yawTo(at, p.location) };
    }
  } catch { /* außerhalb der Welt */ }
}
function summon(d, s) {
  const base = { x: s.x, y: s.y, z: s.z }, a = (s.yaw + 90) * Math.PI / 180, n = { x: Math.cos(a), z: Math.sin(a) }, heart = offset(base, 0, 4.5, 0); // n zeigt zum Spieler
  const spark = (id, pos, c) => glint(id, pos, c, d), noise = (id, pitch, volume = 6) => soundAt(d, id, heart, pitch, volume);
  /** Kamera vor dem Portal: `out` nach vorn, `side` zur Seite; rückt näher heran, wenn eine Wand im Weg ist. */
  const cam = (out, side, up) => {
    const to = offset(base, n.x * out - n.z * side, up, n.z * out + n.x * side), from = offset(base, 0, 2.2, 0), v = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, len = Math.hypot(v.x, v.y, v.z), dir = { x: v.x / len, y: v.y / len, z: v.z / len };
    let hit; try { hit = d.getBlockFromRay(from, dir, { maxDistance: len })?.block; } catch { /* nicht geladen */ }
    const k = hit ? Math.max(1.5, Math.hypot(hit.x + 0.5 - from.x, hit.y + 0.5 - from.y, hit.z + 0.5 - from.z) - 1.2) : len; return offset(from, dir.x * Math.min(k, len), dir.y * Math.min(k, len), dir.z * Math.min(k, len));
  };
  const viewers = d.getPlayers().filter(q => alive(q) && Math.hypot(q.location.x - base.x, q.location.y - base.y, q.location.z - base.z) < 48), low = offset(base, 0, 1.8, 0);
  for (const q of viewers) q.addEffect("resistance", 300, { amplifier: 4, showParticles: false });
  cinematic(viewers, cam(5, 3, 1.2), low, [
    [50, cam(4, -4, 2.2), offset(base, 0, 2.6, 0), EasingType.InOutSine],  // nah am Siegel, die acht Sterne erwachen
    [48, cam(11, -9, 9), heart, EasingType.InOutCubic],                    // hinauf und herum, die Sterne kreisen
    [12, cam(15, 0, 3), heart, EasingType.OutExpo],                        // der Raum reißt auf
    [46, cam(12, 4, 2.2), heart, EasingType.InOutSine],
    [44, cam(5.5, 0, 4), heart, EasingType.InCubic],                       // langsam auf das Portal zu
  ]);
  viewers.forEach(q => shake(q, 0.1, 5)); noise("voyager.arrive", 0.8);
  let i = 0; const run = system.runInterval(() => {
    i++; const rise = Math.min(1, i / 60), seal = offset(base, 0, 1 + 3.5 * rise * rise, 0);
    if (i <= 104) {
      const r = i < 60 ? 1 + 4.2 * rise : Math.max(0.3, 5.2 * (1 - ((i - 60) / 44) ** 2));
      U.forEach((u, k) => { if (i < k * 6) return; const b = k / 8 * TAU + i * (0.05 + i * 0.0009), c = offset(seal, -n.z * Math.cos(b) * r, Math.sin(b) * r, n.x * Math.cos(b) * r); spark("glow", c, u.color); if (i % 3 === 0) spark("beam", c, u.color); if (i === k * 6) { noise("voyager.star", 0.7 + k * 0.1, 4); spark("flash", c, u.color); } });
      if (i % 4 === 0) spark("glow", seal, WHITE);
      if (i > 58 && i % 9 === 0) { const u = pick(U), b = Math.random() * TAU; for (let y = 0; y < 22; y += 1.2) spark("beam", offset(base, Math.cos(b) * 4 + Math.sin(y) * 0.5, y, Math.sin(b) * 4), u.color); noise("ambient.weather.lightning.impact", 1.3, 2); viewers.forEach(q => q.isValid && shake(q, 0.3, 0.3)); }
    }
    if (i === 40) noise("voyager.charge", 1.6);
    if (i === 102) { keepPortal(d, s); noise("voyager.portal", 1, 10); U.forEach((u, k) => spark("flash", offset(heart, -n.z * Math.cos(k) * 3, Math.sin(k) * 3, n.x * Math.cos(k) * 3), u.color)); viewers.forEach(q => { if (q.isValid) { shake(q, 1.2, 1); title(q, t("portal"), t("portalS")); } }); }
    if (i > 104 && i % 2 === 0) { const u = pick(U), b = Math.random() * TAU; spark("glow", offset(heart, -n.z * Math.cos(b) * 4.4, Math.sin(b) * 4.4, n.x * Math.cos(b) * 4.4), u.color); }
    if (i >= 200) { system.clearRun(run); const now = state(); if (now?.open) setState({ ...now, ready: true }); }
  }, 1);
  arena = undefined; prepareArena().catch(e => console.error("Multiversum-Arena: " + e));
}
/** Genau ein Portal an dieser Stelle; ersetzt es, falls es verschwunden ist. */
function keepPortal(d, s) {
  if (!d.isChunkLoaded(s)) return;
  const [portal, ...extra] = d.getEntities({ type: PORTAL, location: s, maxDistance: 6 }); extra.forEach(e => e.remove());
  if (!portal) d.spawnEntity(PORTAL, { x: s.x, y: s.y, z: s.z }).setRotation({ x: 0, y: s.yaw });
}
const touches = (p, s) => !watching.has(p.id) && flat(p.location, s) < 1.9 && p.location.y > s.y - 2 && p.location.y < s.y + 8;
// ---------- Kampf ----------
let king, /** @type {any} */ fight, waiting = 0, empty = 0, arriving = false;
const newFight = () => ({ phase: 0, orbs: 8, job: undefined, bag: [], last: "", cooldown: 50, angle: 0, turn: 1, hold: undefined, speed: undefined, yaw: undefined, marks: [], zones: [], tick: 0, count: 0, gems: [], shades: [], glass: [], team: new Set() });
battles.push(() => !!king?.isValid);
const ACTS = ["idle", "cast", "pull", "slam", "gaze", "spin", "close", "roar", "death"]; // Reihenfolge wie in build/king-poses.js
const act = name => king.setProperty("voyager:pose", ACTS.indexOf(name));
const put = (name, value) => { if (king.getProperty("voyager:" + name) !== value) king.setProperty("voyager:" + name, value); };
const tint = () => TINT[fight?.phase ?? 0];
const heart = () => offset(king.location, 0, fight.phase ? 12 : 14, 0);
const nearest = () => fighters().sort((a, b) => flat(a.location, king.location) - flat(b.location, king.location))[0];
const hurt = (p, amount) => p.applyDamage(amount > 19 ? amount : Math.min(19, Math.round(amount * POWER[fight?.phase ?? 0] * fury())), { cause: EntityDamageCause.magic, damagingEntity: king });
const say = key => { for (const p of fighters()) p.onScreenDisplay.setActionBar(t(key)); };
const clamp = (pos, radius = RADIUS - 8) => { const d = flat(pos, CENTER), k = d > radius ? radius / d : 1; return { x: CENTER.x + (pos.x - CENTER.x) * k, y: FLOOR, z: CENTER.z + (pos.z - CENTER.z) * k }; };
const around = (pos, r) => { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; return clamp({ x: pos.x + Math.cos(a) * d, y: FLOOR, z: pos.z + Math.sin(a) * d }, RADIUS - 2); };
const mark = (pos, delay, dmg, color, more = {}) => { telegraph({ ...pos, y: FLOOR }, more.r ?? 3, delay, realm()); fight.marks.push({ ...pos, y: FLOOR, at: fight.tick + delay, r: 3, dmg, color, ...more }); };
/** Blöcke zwischen Auge und Spieler geben Deckung. */
function covered(p, from = heart()) {
  const to = p.getHeadLocation(), d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, len = Math.hypot(d.x, d.y, d.z);
  return len > 0.5 && !!realm().getBlockFromRay(from, { x: d.x / len, y: d.y / len, z: d.z / len }, { maxDistance: len });
}
function shootFrom(from, target, speed) {
  const d = { x: target.x - from.x, y: target.y - from.y, z: target.z - from.z }, n = Math.max(0.1, Math.hypot(d.x, d.y, d.z)), shard = realm().spawnEntity("voyager:star_shard", from), shot = shard.getComponent("minecraft:projectile");
  shot.owner = king; shot.shoot({ x: d.x / n * speed, y: d.y / n * speed, z: d.z / n * speed }); system.runTimeout(() => { if (shard.isValid) shard.remove(); }, 80);
}
/** Druckwelle am Boden, über die man springen kann. */
function* wave(c, color, dmg, step = 0.75, onHit = undefined) {
  const hit = new Set(); sound("voyager.impact", c, 1, 6);
  for (let r = 3; r < RADIUS * 1.7; r += step) {
    surge(c, r, color, FLOOR, realm());
    for (const p of fighters()) if (!hit.has(p.id) && Math.abs(flat(p.location, c) - r) < 0.9 && p.location.y < FLOOR + 0.6) { hit.add(p.id); hurt(p, dmg); p.applyKnockback({ x: 0, z: 0 }, 0.6); onHit?.(p); }
    yield;
  }
}
/** Mehrere Dinge gleichzeitig; ein `yield` = ein Tick. */
function* together(...jobs) { let left = jobs; while (left.length) { left = left.filter(j => !j.next().done); yield; } }
function* later(ticks, job) { yield* wait(ticks); yield* job; }
/** Beschworene Wesen verschwinden lassen. */
const banish = () => { for (const e of realm().getEntities({ tags: [MINION] })) { particle("flash", e.location, STONES[2].color); e.remove(); } };
/** Strahl vom Auge zu einem Punkt. */
const ray = (from, to, color, id = "beam", step = 1.6) => { const n = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z); for (let s = 2; s < n; s += step) particle(id, { x: from.x + (to.x - from.x) * s / n, y: from.y + (to.y - from.y) * s / n, z: from.z + (to.z - from.z) * s / n }, color); };

const ATTACKS = {
  // --- Die acht Universen ---
  *fire({ color }) { // Feuerregen: Kometen auf dich und um dich herum
    for (let i = 0; i < 6 + fight.phase; i++) { act("cast"); for (const p of fighters()) { mark(clamp(p.location, RADIUS), 26, DMG.fire, color, { comet: true, burn: true }); for (let k = 0; k < 2; k++) mark(around(p.location, 13), 22 + k * 5, DMG.fire, color, { comet: true, burn: true }); } sound("voyager.meteor", heart(), 1, 5); yield* wait(19); act("idle"); yield; }
    yield* wait(18);
  },
  *sun({ color }) { // Sonnenstrahlen über den Boden, stell dich dazwischen
    fight.hold = { ...king.location, y: FLOOR }; const n = 7 + fight.phase; let base = Math.random() * TAU;
    for (let round = 0; round < 3 + (fight.phase ? 1 : 0); round++, base += Math.PI / n) {
      act("slam"); const c = king.location, lines = Array.from({ length: n }, (_, k) => base + k / n * TAU), draw = (id, col, y) => lines.forEach(a => { for (let s = 5; s < RADIUS * 1.5; s += 2.2) particle(id, { x: c.x + Math.cos(a) * s, y, z: c.z + Math.sin(a) * s }, col); });
      lines.forEach(a => { for (let s = 5; s < RADIUS * 1.5; s += 2) decal("lane", { x: c.x + Math.cos(a) * s, y: FLOOR + 0.12, z: c.z + Math.sin(a) * s }, 1.5, 24, WARN, realm()); }); yield* wait(24);
      draw("beam", color, FLOOR + 0.6); draw("beam", WHITE, FLOOR + 2); draw("sparks", color, FLOOR + 0.6); impact({ ...c, y: FLOOR }, 7, color, realm()); sound("voyager.gaze", c, 1.3);
      for (const p of fighters()) { const dx = p.location.x - c.x, dz = p.location.z - c.z; if (p.location.y < FLOOR + 5 && lines.some(a => dx * Math.cos(a) + dz * Math.sin(a) > 0 && Math.abs(dz * Math.cos(a) - dx * Math.sin(a)) < 1.3)) { hurt(p, DMG.sun); shake(p, 0.5, 0.3); } }
      yield* wait(12); act("idle"); yield;
    }
    yield* wait(16);
  },
  *poison({ color }) { // Giftwolken, die liegen bleiben
    act("cast"); for (let i = 0; i < 7 + 2 * fight.phase; i++) { const near = pick(fighters()); if (!near) return; const z = { ...around(near.location, 15), r: 4.5, from: fight.tick + 24, to: fight.tick + 190, color }; fight.zones.push(z); telegraph({ ...z, y: FLOOR }, z.r, 24, realm()); sound("voyager.cast", z, 0.6, 3); yield* wait(6); }
    yield* wait(24);
  },
  *gravity({ color }) { // Die Schwerkraft kippt: nur in den Ringen bleibst du am Boden
    const safe = fighters().flatMap(p => [clamp(offset(around(p.location, 1), 7, 0, 3)), clamp(offset(around(p.location, 1), -6, 0, -5))]); act("pull"); say("k_gravity"); sound("voyager.pull", CENTER, 1.2);
    for (let i = 0; i < 55; i++) { if (i % 5 === 0) for (const s of safe) { circle(s, 3.4, 20, color); circle(s, 1.6, 10, WHITE); } if (i % 3 === 0) particle("rise", around(CENTER, RADIUS), color); yield; }
    const up = fighters().filter(p => !safe.some(s => flat(p.location, s) < 3.6)); for (const p of up) { p.addEffect("levitation", 26, { amplifier: 9, showParticles: false }); shake(p, 0.5, 1); }
    yield* wait(30); act("slam"); yield* wait(14);
    for (const p of up) if (p.isValid && alive(p)) { p.addEffect("slow_falling", 80, { showParticles: false }); hurt(p, DMG.gravity); particle("flash", p.location, color); } if (up.length) sound("voyager.impact", CENTER, 0.8);
    yield* wait(22);
  },
  *ice({ color }) { // Frostwellen: wer getroffen wird, ist langsam
    act("slam"); fight.hold = { ...king.location, y: FLOOR }; say("k_jump"); yield* wait(18); const c = { ...king.location }, chill = p => p.addEffect("slowness", 60, { amplifier: 1 });
    yield* together(...Array.from({ length: 3 + fight.phase }, (_, i) => later(i * 26, wave(c, color, DMG.ice, 0.75, chill))));
  },
  *storm({ color }) { // Blitze jagen dir hinterher: nicht stehen bleiben
    act("cast"); for (let i = 0; i < 16 + 4 * fight.phase; i++) { for (const p of fighters()) mark(clamp(p.location, RADIUS), 15, DMG.storm, color, { r: 2.2, bolt: true }); if (i % 8 === 7) act(i % 16 === 7 ? "idle" : "cast"); yield* wait(6); }
    yield* wait(24);
  },
  *void({ color }) { // Sog zum König, dann eine Implosion: weg von ihm!
    fight.hold = clamp(king.location, 22); act("pull"); say("k_void"); sound("voyager.pull", heart(), 0.8);
    for (let i = 0; i < 54; i++) { const c = king.location; if (i % 4 === 0) for (const p of fighters()) if (flat(p.location, c) > 5) push(p, c, -0.42, 0); if (i % 4 === 0) circle(c, 13, 40, WARN); if (i % 3 === 0) circle(c, 30 - i * 0.5, 30, color, FLOOR + 1); yield; }
    yield* wait(16); const c = king.location; for (let r = 2; r <= 13; r += 2.2) circle(c, r, 30, color, FLOOR + 1); particle("flash", offset(c, 0, 3, 0), color); impact({ ...c, y: FLOOR }, 13, color, realm()); sound("voyager.nova", c, 1.3);
    for (const p of fighters()) if (flat(p.location, c) < 13) { hurt(p, DMG.void); push(p, c, 2.2, 0.7); shake(p, 1, 0.6); }
    yield* wait(30);
  },
  *time({ color }) { // Splitter tauchen rund um dich auf und fliegen zurück: lauf durch die Lücke
    for (let round = 0; round < 3 + fight.phase; round++) {
      act("cast"); const rings = groups(8).map(p => ({ c: { ...p.location, y: FLOOR + 1.3 }, gap: Math.random() * TAU }));
      const points = rings.flatMap(({ c, gap }) => Array.from({ length: 13 }, (_, k) => { const a = gap + (k + 2) / 16 * TAU; return { c, from: { x: c.x + Math.cos(a) * 10, y: c.y, z: c.z + Math.sin(a) * 10 } }; }));
      for (let i = 0; i < 22; i++) { if (i % 4 === 0) for (const q of points) particle("glow", q.from, color); yield; }
      for (const q of points) shootFrom(q.from, q.c, 0.75); sound("voyager.cast", king.location, 1.4); yield* wait(16); act("idle"); yield;
    }
    yield* wait(14);
  },
  // --- Das Auge ---
  *gaze() { // Der Blick folgt dir, rastet ein und brennt. Säulen geben Deckung.
    fight.hold = { ...king.location, y: FLOOR }; act("gaze"); say("k_gaze");
    for (let round = 0; round < 3 + fight.phase; round++) {
      let aim; const target = pick(fighters()); if (!target) return;
      for (let i = 0; i < 32; i++) { if (i < 24 && target.isValid) aim = { ...target.location, y: Math.max(FLOOR, target.location.y) }; if (i % 3 === 0) { ray(heart(), aim, WARN, "glow", 2.4); circle(aim, 2.4, 14, WARN); } fight.yaw = yawTo(king.location, aim); yield; }
      const from = heart(); sound("voyager.gaze", from, 1); const hit = new Set();
      for (let i = 0; i < 12; i++) { ray(from, aim, i % 2 ? TINT[1] : WHITE); circle(aim, 1 + i * 0.25, 16, TINT[1]); for (const p of fighters()) if (!hit.has(p.id) && flat(p.location, aim) < 3.2 && p.location.y < FLOOR + 6 && !covered(p, from)) { hit.add(p.id); hurt(p, DMG.gaze); p.setOnFire(3, true); shake(p, 0.8, 0.4); } yield; }
    }
    yield* wait(16);
  },
  *sweep() { // Leuchtturm: Strahlen kreisen knapp über dem Boden
    king.teleport(CENTER); fight.hold = CENTER; fight.yaw = 0; act("spin"); say("k_sweep"); sound("voyager.beam", CENTER, 1); const arms = 2 + (fight.phase > 1 ? 1 : 0), dir = pick([-1, 1]), cool = new Map(); let a = Math.random() * TAU;
    for (let i = 0; i < 150; i++) {
      const live = i > 26; if (live) a += dir * (0.02 + 0.006 * fight.phase);
      if (i % 2 === 0) for (let k = 0; k < arms; k++) { const b = a + k / arms * TAU; for (let s = 4; s < RADIUS; s += live ? 1.7 : 2.6) particle(live ? "beam" : "warn", { x: CENTER.x + Math.cos(b) * s, y: FLOOR + (live ? 0.7 : 0.15), z: CENTER.z + Math.sin(b) * s }, live ? TINT[1] : WARN); }
      if (live) for (const p of fighters()) { const b = Math.atan2(p.location.z - CENTER.z, p.location.x - CENTER.x), r = flat(p.location, CENTER), off = Math.min(...Array.from({ length: arms }, (_, k) => Math.abs(Math.sin((b - a - k / arms * TAU) / 2)) * 2 * r)); if (off < 1 && r > 3 && p.location.y < FLOOR + 0.9 && (cool.get(p.id) ?? 0) < i && !covered(p, offset(CENTER, 0, 1.2, 0))) { cool.set(p.id, i + 20); hurt(p, DMG.sweep); } }
      yield;
    }
    yield* wait(24);
  },
  *stare() { // Die Lider schließen sich. Wer hinsieht, wenn sie aufgehen, verbrennt.
    fight.hold = clamp(king.location, 24); act("close"); fight.closed = true; say("k_stare"); sound("voyager.creak", heart(), 0.7); for (const p of fighters()) p.addEffect("darkness", 60, { showParticles: false });
    for (let i = 0; i < 52; i++) { if (i % 18 === 0) { sound("voyager.heartbeat", heart(), 0.8 + i / 90); if (i) say("k_stare"); } yield; }
    fight.closed = false; const c = heart(); for (let i = 0; i < 4; i++) particle("flash", c, i % 2 ? WHITE : TINT[1]); sound("voyager.gaze", c, 0.7, 10);
    for (const p of fighters()) { const h = p.getHeadLocation(), d = { x: c.x - h.x, y: c.y - h.y, z: c.z - h.z }, n = Math.hypot(d.x, d.y, d.z) || 1, v = p.getViewDirection(); if ((v.x * d.x + v.y * d.y + v.z * d.z) / n > 0.35 && !covered(p, c)) { hurt(p, DMG.stare); p.addEffect("blindness", 60, { showParticles: false }); shake(p, 1, 0.5); } }
    yield* wait(36); // geöffnet und ruhig: gute Gelegenheit
  },
  *tears() { // Blutstränen regnen, erst weit verteilt, dann auf dich
    act("cast"); for (let i = 0; i < 34 + 8 * fight.phase; i++) { const p = pick(fighters()); if (!p) return; mark(i % 4 ? around(p.location, 17) : clamp(p.location, RADIUS), 24, DMG.tear, TINT[1], { comet: true, r: 2.6 }); if (i % 6 === 0) sound("voyager.meteor", p.location, 0.8, 3); yield* wait(4); }
    yield* wait(26);
  },
  *hoops() { // Die Ringe des Auges fallen als Druckwellen zu Boden, abwechselnd von ihm und zu ihm hin
    fight.hold = { ...king.location, y: FLOOR }; act("slam"); say("k_jump"); yield* wait(18); const c = { ...king.location };
    yield* together(...Array.from({ length: 4 + fight.phase }, (_, i) => later(i * 21, wave(c, i % 2 ? TINT[2] : TINT[1], DMG.hoop, i % 2 ? 1 : 0.8))));
  },
  // --- Verschmolzen ---
  *collapse() { // Alle Universen stürzen ineinander: nur hinter einer Säule überlebst du
    king.teleport(CENTER); fight.hold = CENTER; act("pull"); sound("voyager.charge", CENTER, 1, 10);
    for (let i = 0; i < 100; i++) { if (i === 58) act("pull"); if (i % 20 === 0) { say("k_collapse"); fighters().forEach(p => shake(p, 0.15 + i / 200, 1)); } if (i % 2 === 0) { const u = U[(i >> 1) % 8], b = (i >> 1) % 8 / 8 * TAU + i * 0.05, r = 34 * (1 - i / 100) + 2; for (let k = 0; k < 6; k++) particle("beam", offset(heart(), Math.cos(b) * (r + k), k * 0.4 - 1, Math.sin(b) * (r + k)), u.color); } yield; }
    const c = heart(); U.forEach((u, k) => particle("flash", offset(c, Math.cos(k) * 5, Math.sin(k * 2) * 4, Math.sin(k) * 5), u.color)); cataclysm(CENTER, RADIUS, WHITE, realm()); sound("voyager.nova", CENTER, 0.85, 10);
    for (const p of fighters()) if (!covered(p, c)) { hurt(p, DMG.collapse); shake(p, 1.6, 1); }
    act("idle"); yield* wait(84); // erschöpft: beste Gelegenheit für Treffer
  },
  // --- Die sechs Ursteine ---
  *space({ color }) { // Raum: Er springt durch den Raum, und Portale rund um dich feuern quer durch deinen Platz
    for (let round = 0; round < 2 + fight.phase; round++) {
      const target = pick(fighters()); if (!target) return; const b = Math.random() * TAU, to = clamp(offset(target.location, Math.cos(b) * 16, 0, Math.sin(b) * 16));
      particle("flash", heart(), color); king.teleport(to); fight.hold = to; particle("flash", heart(), color); sound("voyager.blink", to, 0.8, 8); act("cast");
      const gates = groups(10).flatMap(p => { const c = clamp(p.location, RADIUS), a = Math.random() * TAU; return [0, 1, 2, 3].map(k => { const w = a + k / 4 * TAU + Math.random() * 0.7; return { x: c.x + Math.cos(w) * 12, z: c.z + Math.sin(w) * 12, dx: -Math.cos(w), dz: -Math.sin(w) }; }); }), line = (g, s, y = 1.3) => ({ x: g.x + g.dx * s, y: FLOOR + y, z: g.z + g.dz * s });
      for (let i = 0; i < 28; i++) { if (i % 3 === 0) for (const g of gates) for (let k = 0; k < 9; k++) { const w = k / 9 * TAU + i * 0.1; particle("beam", offset(line(g, 0, 1.6 + Math.sin(w) * 1.4), -g.dz * Math.cos(w) * 1.4, 0, g.dx * Math.cos(w) * 1.4), color); } if (i % 7 === 0) for (const g of gates) for (let s = 1.5; s < 24; s += 2) particle("warn", line(g, s, 0.15), WARN); yield; }
      sound("voyager.gaze", target.isValid ? target.location : to, 1.5, 6); for (const g of gates) for (let s = 0; s < 24; s += 1.1) particle("beam", line(g, s), s % 3 < 1 ? WHITE : color);
      for (const p of fighters()) if (p.location.y < FLOOR + 4 && gates.some(g => { const x = p.location.x - g.x, z = p.location.z - g.z, s = x * g.dx + z * g.dz; return s > 0 && s < 24 && Math.abs(x * g.dz - z * g.dx) < 1; })) { hurt(p, DMG.portal); shake(p, 0.6, 0.4); }
      yield* wait(14); act("idle"); yield;
    }
    yield* wait(14);
  },
  *clock({ color }) { // Zeit: erst wirst du an die Stelle von vorhin zurückgeworfen, dann bleibt die Zeit stehen
    act("cast"); sound("voyager.clock", CENTER, 1, 10); const ghosts = fighters().map(p => ({ p, at: { ...p.location, y: Math.max(FLOOR, p.location.y) } }));
    for (let i = 0; i < 60; i++) { if (i % 4 === 0) for (const { at } of ghosts) { circle(at, 1.8, 12, color); for (let s = 0.4; s < 1.8; s += 0.45) particle("glow", offset(at, Math.cos(i * 0.105) * s, 0.3, Math.sin(i * 0.105) * s), WHITE); } if (i % 14 === 6) for (const p of fighters()) mark(clamp(p.location, RADIUS), 18, DMG.storm, color, { r: 2.2, bolt: true }); yield; }
    act("idle"); say("k_rewind"); sound("voyager.pull", CENTER, 1.6);
    for (const { p, at } of ghosts) if (p.isValid && alive(p) && inKingArena(p)) { particle("flash", p.location, color); p.teleport(at); particle("flash", at, color); shake(p, 0.6, 0.5); mark(clamp(at, RADIUS), 28, DMG.rewind, color, { r: 4.5 }); }
    yield* wait(44); act("cast"); say("k_stop"); sound("voyager.creak", CENTER, 1.3, 8);
    for (const p of fighters()) p.addEffect("slowness", 30, { amplifier: 9, showParticles: false });
    const points = groups(10).flatMap(p => { const c = { ...p.location, y: FLOOR + 1.3 }, a = Math.random() * TAU; return Array.from({ length: 12 }, (_, k) => { const w = a + k / 16 * TAU; return { c, from: { x: c.x + Math.cos(w) * 12, y: c.y, z: c.z + Math.sin(w) * 12 } }; }); });
    for (let i = 0; i < 30; i++) { if (i % 4 === 0) for (const q of points) particle("beam", q.from, i % 8 ? color : WHITE); yield; }
    for (const q of points) shootFrom(q.from, q.c, 0.6); sound("voyager.shatter", CENTER, 1.4); yield* wait(30);
  },
  *soul({ color }) { // Seele: Er ruft Wesen aus den verschlungenen Welten herbei
    act("pull"); sound("voyager.whisper", heart(), 0.7, 10); const room = 8 - realm().getEntities({ tags: [MINION] }).length, spots = fighters().flatMap(p => Array.from({ length: 1 + fight.phase }, () => clamp(around(p.location, 9)))).slice(0, Math.max(0, room));
    for (let i = 0; i < 50; i++) { if (i % 5 === 0) for (const s of spots) { circle(s, 1.8 - i * 0.025, 12, color); particle("rise", s, color); ray(heart(), s, color, "glow", 5); } yield; }
    for (const s of spots) { const e = realm().spawnEntity("minecraft:" + pick(SOULS), s); e.addTag(MINION); particle("flash", offset(s, 0, 1, 0), color); system.runTimeout(() => { if (e.isValid) { particle("flash", e.location, color); e.remove(); } }, 900); }
    sound("voyager.portal", CENTER, 1.4, 5); yield* wait(40);
  },
  *power({ color }) { // Macht: Jedes zweite Feld der Arena bricht auf, dann die anderen
    king.teleport(CENTER); fight.hold = CENTER; let base = Math.random() * TAU; const N = 12, draw = (id, c, y, step) => { for (let k = 0; k < N; k += 2) for (const f of [0.15, 0.5, 0.85]) for (let s = 5; s < RADIUS; s += step) { const a = base + (k + f) / N * TAU; particle(id, { x: CENTER.x + Math.cos(a) * s, y: FLOOR + y, z: CENTER.z + Math.sin(a) * s }, c); } };
    for (let round = 0; round < 3; round++, base += TAU / N) {
      for (let i = 0; i < 38; i++) { if (i === 20) act("slam"); if (i % 9 === 0) { draw("warn", WARN, 0.15, 3); sound("voyager.heartbeat", CENTER, 0.8 + i / 60, 8); } yield; }
      draw("beam", color, 0.8, 4); draw("beam", WHITE, 2.4, 6); draw("sparks", color, 0.6, 7); sound("voyager.impact", CENTER, 0.7, 10);
      for (const p of fighters()) { const a = ((Math.atan2(p.location.z - CENTER.z, p.location.x - CENTER.x) - base) / TAU % 1 + 1) % 1 * N; shake(p, 0.7, 0.4); if (Math.floor(a) % 2 === 0 && p.location.y < FLOOR + 5) { hurt(p, DMG.quake); p.applyKnockback({ x: 0, z: 0 }, 0.9); } }
      yield* wait(14); act("idle"); yield;
    }
    yield* wait(16);
  },
  *mind({ color }) { // Geist: Trugbilder. Nur beim echten König (goldene Funken) bist du sicher
    const target = pick(fighters()); if (!target) return; const c = clamp(target.location, 18), b = Math.random() * TAU, spots = [0, 1, 2, 3].map(k => clamp(offset(c, Math.cos(b + k * TAU / 4) * 15, 0, Math.sin(b + k * TAU / 4) * 15), RADIUS - 6)), real = Math.floor(Math.random() * 4);
    for (const p of fighters()) p.addEffect("blindness", 16, { showParticles: false }); sound("voyager.blink", c, 0.6, 10);
    spots.forEach((s, k) => { particle("flash", offset(s, 0, 8, 0), color); if (k === real) { king.teleport(s); fight.hold = s; fight.yaw = yawTo(s, c); return; } const e = realm().spawnEntity(SHADE, s); e.setProperty("voyager:full", 1); e.setProperty("voyager:phase", fight.phase); e.setRotation({ x: 0, y: yawTo(s, c) }); fight.shades.push(e); });
    act("gaze"); const far = Math.max(0, ...fighters().map(p => flat(p.location, spots[real]) - 9.5)), time = Math.max(110, Math.min(260, Math.round(30 + far * 4))); // wer weit weg steht, bekommt genug Zeit zum Laufen
    for (let i = 0; i < time; i++) { if (i % 40 === 0) say("k_mind"); if (i % 6 === 0) for (const s of spots) circle(s, 9, 26, color); if (i % 2 === 0) { const a = Math.random() * TAU, r = 3 + Math.random() * 5; particle("rise", offset(spots[real], Math.cos(a) * r, 0, Math.sin(a) * r), TINT[2]); particle("beam", offset(spots[real], Math.cos(a) * r, Math.random() * 9, Math.sin(a) * r), TINT[2]); } yield; }
    for (const s of spots) particle("flash", offset(s, 0, 8, 0), color); dispel(); sound("voyager.nova", c, 1.4, 10); for (const p of fighters()) if (flat(p.location, spots[real]) > 9.5) { hurt(p, DMG.trick); p.addEffect("nausea", 100, { showParticles: false }); shake(p, 1, 0.6); }
    yield* wait(30);
  },
  *reality({ color }) { // Realität: Aus dem Nichts wachsen Mauern um dich, raus durch die Lücke!
    for (let round = 0; round < 3; round++) {
      act("cast"); const cages = groups(11).map(p => clamp(p.location, RADIUS - 5));
      for (const c of cages) { const gap = Math.random() * TAU; for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; if (Math.cos(a - gap) > 0.8) continue; for (let y = 0; y < 3; y++) { const b = realm().getBlock({ x: Math.floor(c.x + Math.cos(a) * 4.6), y: FLOOR + y, z: Math.floor(c.z + Math.sin(a) * 4.6) }); if (b?.isAir) { b.setType(GLASS); fight.glass.push(b.location); } } } mark(c, 44, DMG.cage, color, { r: 5.4 }); }
      sound("voyager.reflect", king.location, 0.7, 8); yield* wait(45); dispel(); sound("voyager.shatter", king.location, 0.8, 8); act("idle"); yield* wait(12);
    }
    yield* wait(12);
  },
  *roar() { fight.hold = { ...king.location, y: FLOOR }; act("roar"); yield* wait(18); transform(); sound("voyager.roar", heart(), 0.6, 10); for (const p of fighters()) { shake(p, 1.2, 1.6); if (flat(p.location, king.location) < 14) push(p, king.location, 1.8, 0.5); } yield* wait(42); },
};
const EYE = ["gaze", "sweep", "stare", "tears", "hoops"];
/** Was er gerade kann: in Phase 1 nur, was seine übrigen Universen hergeben. */
const moves = () => fight.phase === 0 ? U.slice(0, fight.orbs).map(u => u.name) : fight.phase === 1 ? EYE : [...U.map(u => u.name), "gaze", "sweep", "stare", "collapse"];
const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
function nextMove() {
  if (fight.phase && fight.count++ % 2 === 0) { if (!fight.gems.length) fight.gems = shuffle(STONES.slice(0, fight.phase * 3).map(s => s.name)); return fight.gems.pop(); } // jeder zweite Angriff ist ein Urstein
  const can = moves(); fight.bag = fight.bag.filter(m => can.includes(m));
  if (!fight.bag.length) { fight.bag = shuffle([...can]); if (fight.bag.at(-1) === fight.last && fight.bag.length > 1) fight.bag.reverse(); }
  return fight.bag.pop();
}
function begin(name) {
  const u = U.find(x => x.name === name), s = STONES.find(x => x.name === name); fight.last = name; fight.job = ATTACKS[name](u ?? s); put("cast", u ? u.i + 1 : s ? s.i + 9 : 0);
  if (s) { sound("voyager.star", heart(), 0.6 + s.i * 0.1, 10); particle("flash", offset(heart(), 0, 11, 0), s.color); for (const p of fighters()) { fog(p, "u" + s.sky); p.onScreenDisplay.setActionBar(t("k_" + name)); } }
  if (u) for (const p of fighters()) { fog(p, "u" + u.i); if (fight.phase === 0) p.onScreenDisplay.setActionBar(t("k_u" + u.i)); } // der Himmel nimmt die Farbe der Welt an
}
/** Trugbilder und Mauern auflösen. */
function dispel() { for (const e of fight.shades) if (e.isValid) e.remove(); for (const pos of fight.glass) { const b = realm().getBlock(pos); if (b?.typeId === GLASS) b.setType("minecraft:air"); } fight.shades = []; fight.glass = []; }
function finish() { dispel(); fight.job = fight.hold = fight.speed = fight.yaw = undefined; fight.closed = false; act("idle"); put("cast", 0); for (const p of fighters()) fog(p, fight.phase); }
function transform() {
  king.setProperty("voyager:phase", fight.phase); king.triggerEvent("voyager:form" + fight.phase); put("orbs", fight.orbs); keepSky();
  const c = heart(); for (let i = 0; i < 8; i++) particle("flash", offset(c, Math.cos(i * 0.8) * 6, Math.sin(i * 0.8) * 6, 0), fight.phase === 2 ? U[i].color : tint());
}
/** Ein Universum zerbricht: Lichtblitz in seiner Farbe, der Arm fällt schlaff herab, der Angriff ist weg. */
function shatter(u) {
  put("orbs", fight.orbs); const c = offset(heart(), (u.i % 2 ? 1 : -1) * 8, 9 - (u.i >> 1) * 5, 0); sound("voyager.shatter", c, 0.9 + Math.random() * 0.2, 10); for (let i = 0; i < 3; i++) particle("flash", c, i ? u.color : WHITE);
  for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, r = Math.random() * 5; particle("beam", offset(c, Math.cos(a) * r, Math.random() * 8 - 4, Math.sin(a) * r), u.color); }
  for (const p of fighters()) { shake(p, 0.6, 0.5); p.onScreenDisplay.setActionBar({ translate: "voyager.k_broken", with: { rawtext: [{ text: String(fight.orbs) }] } }); }
  if (fight.last === u.name) { finish(); fight.cooldown = 30; }
}
function keepSky() {
  const d = realm(), at = offset(CENTER, 0, 34, 0), [sky, ...extra] = d.getEntities({ type: SKY }); extra.forEach(s => s.remove());
  const phase = fight?.sky ?? (king?.isValid ? king.getProperty("voyager:phase") : 0);
  if (!sky) { if (d.isChunkLoaded(at)) d.spawnEntity(SKY, at); } else if (sky.getProperty("voyager:phase") !== phase) sky.setProperty("voyager:phase", phase);
}
/** Auftritt: beim ersten Betreten je Portal mit Kamerafahrt, bei weiteren Versuchen direkt. */
function entrance() {
  const n = state()?.n, fresh = fighters().filter(p => p.getDynamicProperty(SEEN) !== n); if (!fresh.length) return start();
  arriving = true; fresh.forEach(p => p.setDynamicProperty(SEEN, n));
  cinematic(fresh, offset(CENTER, 40, 34, 40), offset(CENTER, -30, 30, -40), [
    [80, offset(CENTER, -34, 24, 30), offset(CENTER, 0, 16, 0), EasingType.InOutSine],   // Flug durch das Multiversum
    [50, offset(CENTER, -12, 2, 20), offset(CENTER, 0, 13, 0), EasingType.InOutCubic],   // tief über das Mosaik, er erscheint
    [70, offset(CENTER, 15, 7, 25), offset(CENTER, 0, 14, 0), EasingType.InOutSine],     // um ihn herum, seine Universen erwachen
    [12, offset(CENTER, 0, 5, 31), offset(CENTER, 0, 15, 0), EasingType.OutExpo],        // Schnitt auf das Gebrüll
    [48, offset(CENTER, 0, 6, 35), offset(CENTER, 0, 15, 0), EasingType.Linear],
  ]);
  system.runTimeout(() => { arriving = false; if (isOpen() && fighters().length) start(true); }, 100);
}
function start(staged = false) {
  king = realm().spawnEntity(KING, CENTER); fight = newFight(); const freed = freedWorlds(); if (freed) { king.getComponent("minecraft:health").setCurrentValue(PHASE_HP[0] + PER_WORLD * 8 - 75 * freed); system.runTimeout(() => { for (const p of fighters()) p.onScreenDisplay.setActionBar({ translate: "voyager.k_freed", with: [String(freed)] }); }, 130); } // befreite Weltensplitter fehlen ihm
  fight.hold = CENTER; fight.yaw = 0; fight.last = "roar"; sound("voyager.arrive", CENTER, 0.7, 10); for (let i = 0; i < 4; i++) particle("flash", offset(CENTER, 0, 6 + i * 4, 0), tint());
  fight.job = (function* () {
    if (staged) { put("orbs", 0); yield* wait(24); for (const u of U) { put("orbs", u.i + 1); sound("voyager.star", heart(), 0.6 + u.i * 0.1); particle("flash", offset(heart(), (u.i % 2 ? 1 : -1) * 8, 9 - (u.i >> 1) * 5, 0), u.color); yield* wait(9); } yield* wait(8); }
    for (const p of fighters()) title(p, t("k_name"), t(nightmare() ? "nm_fight" : "k_p0")); yield* ATTACKS.roar(); yield* wait(staged ? 30 : 0);
  })();
}
// Stimmung je Spieler: Nebel und Musik
const moods = new Map(), fogs = new Map(); world.afterEvents.playerLeave.subscribe(({ playerId }) => { moods.delete(playerId); fogs.delete(playerId); });
function fog(p, id) { if (fogs.get(p.id) === id) return; fogs.set(p.id, id); command(p, "fog @s remove king"); command(p, `fog @s push voyager:king_${id} king`); }
function mood(p, m) { if (moods.get(p.id) === m) return; moods.set(p.id, m); fog(p, m === "won" ? 0 : Math.max(0, Number(m) - 1)); if (m === "won") p.stopMusic(); else p.playMusic(m ? "voyager.king" + m : "voyager.music0", { loop: true, fade: 0.8 }); }
const hush = () => { for (const p of fighters()) for (const id of ["beam", "charge", "pull"]) command(p, "stopsound @s voyager." + id); };

function tick() {
  if (fight.dying) return; const target = nearest(); if (!target) return;
  const hp = king.getComponent("minecraft:health").currentValue; if (hp <= 0) return; fight.tick++; for (const p of fighters()) fight.team.add(p.id);
  const phase = PHASE_HP.filter(h => hp <= h).length;
  if (phase > fight.phase) {
    fight.phase = phase; fight.marks = []; fight.zones = []; fight.orbs = phase === 2 ? 8 : 0; finish(); hush(); begin("roar"); fight.bag = []; fight.gems = [];
    const awake = phase; system.runTimeout(() => { if (fight?.phase === awake && king?.isValid) say("k_stones" + awake); }, 50);
    for (const p of fighters()) { title(p, t("k_p" + phase), t("k_p" + phase + "S")); p.addEffect("darkness", 45, { showParticles: false }); }
  } else if (!phase) { const orbs = Math.max(1, Math.min(8, Math.ceil((hp - PHASE_HP[0]) / PER_WORLD))); if (fight.last !== "roar" || !fight.job) while (fight.orbs > orbs) { fight.orbs--; shatter(U[fight.orbs]); } }
  if (!fight.job && king.getProperty("voyager:phase") !== phase) transform();

  if (fight.tick % 90 === 0 && Math.random() < 0.5) fight.turn *= -1; fight.angle += 0.009 * fight.turn;
  const goal = fight.hold ?? clamp({ x: target.location.x + Math.cos(fight.angle) * 13, y: 0, z: target.location.z + Math.sin(fight.angle) * 13 }), pos = king.location, v = king.getVelocity();
  const want = { x: goal.x - pos.x, y: goal.y - pos.y, z: goal.z - pos.z }, len = Math.hypot(want.x, want.y, want.z), k = len > 0.01 ? Math.min(0.2 + 0.04 * phase, len * 0.15) / len : 0;
  king.applyImpulse({ x: want.x * k - v.x, y: want.y * k - v.y, z: want.z * k - v.z });
  king.setRotation({ x: 0, y: ((fight.yaw ?? yawTo(pos, target.location)) % 360 + 540) % 360 - 180 });
  if (fight.tick % 5 === 0) put("look", Math.max(0, Math.min(60, Math.round(Math.atan2(11, Math.max(4, flat(pos, target.location))) * 18 / Math.PI) * 10)));

  if (fight.job) { if (fight.job.next().done) { finish(); fight.cooldown = (COOLDOWN[phase] + (phase ? 0 : fight.orbs * 2 - 10)) * haste(); } } else if (--fight.cooldown <= 0) begin(nextMove()); // je weniger Universen, desto wütender

  const struck = new Set(); // überlappende Einschläge treffen jeden nur einmal je Tick
  for (const m of fight.marks) {
    const left = m.at - fight.tick; if (m.comet && left < 20) particle("beam", offset(m, left * 0.35, left * 1.3, 0), m.color);
    if (left > 0) continue; impact(m, m.r, m.color, realm()); particle("flash", offset(m, 0, 1, 0), m.color); if (m.bolt) for (let y = 0; y < 16; y += 1.1) particle("beam", offset(m, Math.sin(y * 2 + m.x) * 0.5, y, 0), m.color); sound("voyager.strike", m, m.bolt ? 1.4 : 1, 3);
    for (const p of fighters()) if (!struck.has(p.id) && flat(p.location, m) < m.r && p.location.y < FLOOR + 5) { struck.add(p.id); hurt(p, m.dmg); if (m.burn) p.setOnFire(3, true); }
  }
  fight.marks = fight.marks.filter(m => fight.tick < m.at);
  const poisoned = new Set();
  for (const z of fight.zones) if (fight.tick >= z.from && (fight.tick - z.from) % 5 === 0) { if ((fight.tick - z.from) % 20 === 0) decal("pool", { ...z, y: FLOOR + 0.12 }, z.r, 40, z.color, realm()); circle(z, z.r, 18, z.color); for (let i = 0; i < 4; i++) particle("glow", offset(around(z, z.r), 0, Math.random() * 2, 0), z.color); if ((fight.tick - z.from) % 20 === 0) for (const p of fighters()) if (!poisoned.has(p.id) && flat(p.location, z) < z.r && p.location.y < FLOOR + 3) { poisoned.add(p.id); hurt(p, DMG.poison); p.addEffect("poison", 40); } }
  fight.zones = fight.zones.filter(z => fight.tick < z.to);
}

// ---------- Taktgeber ----------
system.runInterval(() => { if (king?.isValid && fight) tick(); }, 1);
system.runInterval(() => {
  const s = state(), d = realm(), here = fighters();
  if (s) { // Portal in der Welt des Beschwörers
    const w = world.getDimension(s.d), near = w.getPlayers().filter(p => alive(p) && Math.hypot(p.location.x - s.x, p.location.y - s.y, p.location.z - s.z) < 48);
    if (near.length && s.open) { if (!s.ready && !near.some(p => watching.has(p.id))) setState({ ...s, ready: true }); if (s.ready) { keepPortal(w, s); const sealed = onIsland(s, s.d) && voyagerWaits(); // erst der Voyager, dann der König
      near.filter(p => touches(p, s)).forEach(p => sealed ? p.onScreenDisplay.setActionBar(t("portal_voyager")) : travel(p, prepareArena, GATE, d, offset(CENTER, 0, 8, 0))); } }
    else if (near.length) w.getEntities({ type: PORTAL, location: s, maxDistance: 6 }).forEach(e => e.remove());
  }
  for (const p of world.getAllPlayers()) {
    if (inKingArena(p)) { p.addTag(TAG); mood(p, !s?.open || fight?.dying ? "won" : king?.isValid && fight?.tick > 40 ? fight.phase + 1 : 0); }
    else if (p.hasTag(TAG)) { p.removeTag(TAG); moods.delete(p.id); fogs.delete(p.id); command(p, "fog @s remove king"); p.stopMusic(); }
  }
  for (const p of here) if (p.location.y < ARENA.y - 15) { p.addEffect("slow_falling", 40, { showParticles: false }); p.teleport(offset(GATE, 0, 1, 0)); if (s?.open) p.applyDamage(DMG.fall, { cause: EntityDamageCause.magic }); }
  if (here.length) {
    empty = 0; keepSky(); for (let i = 0; i < 12; i++) particle(i % 4 ? "glow" : "rise", offset(around(CENTER, 40), 0, Math.random() * 16, 0), pick(U).color);
    d.getEntities({ families: ["monster"], excludeFamilies: ["voyager"], excludeTags: [MINION], location: ARENA, maxDistance: 70 }).forEach(e => e.remove()); // im Dunkeln entstandene Monster stören nur
    if (s?.open) {
      const found = d.getEntities({ type: KING, location: ARENA, maxDistance: 200 }); found.slice(1).forEach(b => b.remove());
      if (found[0]) { if (king?.id !== found[0].id || !fight) { king = found[0]; fight = newFight(); } waiting = 0; } else if (!arriving && ++waiting > 5) { waiting = 0; entrance(); }
    } else if (s) { const exit = { ...GATE, yaw: 180 }; keepPortal(d, exit); here.filter(p => touches(p, exit)).forEach(p => travel(p, async () => { }, { x: s.x, y: s.y, z: s.z }, world.getDimension(s.d))); }
  } else if (fight?.dying) empty = 0;
  else if (++empty === 20) { banish(); for (const type of [KING, SKY, PORTAL, SHADE]) d.getEntities({ type, location: ARENA, maxDistance: 200 }).forEach(b => b.remove()); king = fight = undefined; waiting = 0; if (!travelling.size && world.tickingAreaManager.hasTickingArea(AREA)) { arena = undefined; world.tickingAreaManager.removeTickingArea(AREA); } }
}, 10);

world.beforeEvents.entityHurt.subscribe(e => {
  if (e.hurtEntity.typeId !== KING || e.hurtEntity.hasTag("voyager_form") || KILL_CAUSES.includes(e.damageSource.cause)) return;
  const attacker = e.damageSource.damagingEntity;
  if (fight?.dying || attacker?.hasTag(MINION)) { e.cancel = true; return; }
  if (isMace(e.damageSource)) { // Streitkolben wie bei The Voyager: der Schlag trifft den Angreifer
    const damage = Math.max(MACE_MIN, e.damage); e.cancel = true;
    if (attacker) system.run(() => { if (!attacker.isValid || !king?.isValid) return; particle("flash", attacker.location, WARN); sound("voyager.reflect", attacker.location); push(attacker, king.location, 2.2, 0.6); attacker.applyDamage(damage, { cause: EntityDamageCause.magic, damagingEntity: king }); }); return;
  }
  if (fight?.closed) { e.cancel = true; system.run(() => say("k_closed")); return; }
  e.damage = Math.min(MAX_HIT, empowered(e)) / toughness(fighters().length);
  if (fight && king?.id === e.hurtEntity.id && e.damage >= e.hurtEntity.getComponent("minecraft:health").currentValue) { e.cancel = true; system.run(finale); }
});

const FINALE = 246; // Ticks bis zur Explosion, passend zur Pose "death" in build/king-poses.js
/** Tod als Kamerafahrt: seine Universen brechen eins nach dem anderen frei, dann stürzt er in sich zusammen. */
function finale() {
  if (!king?.isValid || !fight || fight.dying) return;
  const b = king, f = fight, c0 = offset(CENTER, 0, 13, 0), up = offset(CENTER, 0, 17, 0); f.marks = []; f.zones = []; finish(); banish(); hush(); f.dying = true;
  realm().getEntities({ type: "voyager:star_shard" }).forEach(s => s.remove()); b.teleport(CENTER); act("death"); sound("voyager.roar", c0, 0.5, 10); sound("voyager.creak", c0, 0.7, 10);
  const viewers = fighters(); for (const p of viewers) { p.addEffect("resistance", 480, { amplifier: 4, showParticles: false }); shake(p, 0.8, 1.5); }
  cinematic(viewers, offset(CENTER, 0, 10, 24), c0, [
    [45, offset(CENTER, 7, 12, 19), c0, EasingType.Linear],                         // nah am Auge
    [95, offset(CENTER, -34, 10, 22), c0, EasingType.InOutSine],                    // weit herum, während die Universen freibrechen
    [70, offset(CENTER, 0, 2, 40), up, EasingType.InOutCubic],                      // von unten: er steigt auf
    [30, offset(CENTER, 0, 4, 30), up, EasingType.OutExpo],                         // Sog
    [14, offset(CENTER, 0, 22, 56), up, EasingType.OutExpo],                        // Explosion wirft die Kamera zurück
    [80, offset(CENTER, 0, 34, 60), c0, EasingType.OutSine],
    [70, offset(CENTER, 0, 6, 44), offset(CENTER, 0, 46, -10), EasingType.InOutSine], // die acht Universen kehren an den Himmel zurück
  ]);
  let i = 0; const run = system.runInterval(() => {
    if (fight !== f || !b.isValid) return system.clearRun(run); i++;
    const lift = Math.max(0, Math.min(1, (i - 150) / 70)), pos = b.location, v = b.getVelocity(); b.applyImpulse({ x: CENTER.x - pos.x - v.x, y: (FLOOR + 5 * lift * lift * (3 - 2 * lift) - pos.y) * 0.5 - v.y, z: CENTER.z - pos.z - v.z }); b.setRotation({ x: 0, y: 0 }); const c = heart();
    if (i < 150 && i % 18 === 1) sound("voyager.heartbeat", c, 0.6 + i / 300, 10);
    if (i >= 36 && i < 148 && (i - 36) % 14 === 0) { const u = U[7 - (i - 36) / 14]; f.orbs = u.i; b.setProperty("voyager:orbs", u.i); const q = offset(c, (u.i % 2 ? 1 : -1) * 8, 8 - (u.i >> 1) * 5, 3); for (let k = 0; k < 3; k++) particle("flash", q, k ? u.color : WHITE); sound("voyager.shatter", q, 0.8 + (7 - u.i) * 0.06, 10); viewers.forEach(p => p.isValid && shake(p, 0.5, 0.5)); }
    for (const u of U) if (f.orbs <= u.i && i > 36 && i < 236 && i % 2 === 0) { const a = u.i / 8 * TAU + i * 0.045, r = i < 200 ? 15 : 15 * (1 - (i - 200) / 46); const q = offset(c, Math.cos(a) * r, Math.sin(a * 2) * 3, Math.sin(a) * r); particle("beam", q, u.color); particle("glow", q, WHITE); } // befreite Universen umkreisen ihn
    if (i > 100 && i < 226 && i % 4 === 0) for (let k = 0; k < Math.min(8, (i - 92) >> 4); k++) { const a = hash(k, 5) * TAU, y = hash(k, 9) * 1.4 - 0.6; for (let s = 5; s < 26; s += 1.8) particle("beam", { x: c.x + Math.cos(a) * s, y: Math.max(FLOOR, c.y + y * s), z: c.z + Math.sin(a) * s }, U[k].color); }
    if (i === 146) sound("voyager.charge", c, 1, 10); if (i === 158) { sound("voyager.death", c, 0.8, 10); f.sky = 2; keepSky(); }
    if (i >= 214 && i % 2 === 0) { const r = 34 * (1 - (i - 214) / (FINALE - 212)); circle(c, r, 40, U[(i >> 1) % 8].color, c.y); circle(c, r * 0.6, 24, WHITE, c.y + r * 0.3); circle(c, r * 0.6, 24, WHITE, c.y - r * 0.3); }
    if (i < FINALE) return; system.clearRun(run);
    for (const p of viewers) if (p.isValid) { p.camera.fade({ fadeColor: WHITE, fadeTime: { fadeInTime: 0.05, holdTime: 0.4, fadeOutTime: 1.6 } }); shake(p, 2.2, 2.2); }
    cataclysm({ ...c, y: FLOOR }, RADIUS, WHITE, realm()); sound("voyager.nova", c, 0.7, 10); b.kill(); // Beute, Erfahrung und Sieg laufen über entityDie
    let j = 0; const after = system.runInterval(() => {
      if (++j < 50 && j % 2) for (const [r, y] of [[j * 1.1, 0], [j * 0.8, j * 0.45], [j * 0.8, -j * 0.3]]) circle(c, r, 48, U[(j >> 1) % 8].color, Math.max(FLOOR + 0.3, c.y + y));
      if (j < 16) particle("flash", offset(c, Math.random() * 20 - 10, Math.random() * 16 - 8, Math.random() * 20 - 10), U[j % 8].color);
      if (j > 50) for (const u of U) { const a = u.i / 8 * TAU, r = 4 + (j - 50) * 0.24, q = offset(c, Math.cos(a) * r, (j - 50) * 0.2, Math.sin(a) * r); particle("beam", q, u.color); if (j % 5 === 0) particle("flash", q, u.color); }
      if (j === 100) { for (const p of viewers) if (p.isValid) p.onScreenDisplay.setActionBar(t("k_free")); sound("beacon.activate", c, 1.4, 10); } if (j > 170) system.clearRun(after);
    }, 1);
  }, 1);
}
world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
  if (deadEntity.typeId !== KING || (king && king.id !== deadEntity.id)) return;
  victory("king", fight?.team ?? fighters().map(p => p.id)); const s = state(), staged = fight?.dying; if (s) setState({ ...s, open: false }); if (fight) dispel(); banish(); king = fight = undefined;
  if (!staged) { hush(); sound("voyager.death", CENTER, 0.8, 10); } keepSky(); for (const p of fighters()) title(p, t("k_win"), t("k_winS"));
});
// Test-Befehl: /scriptevent voyager:king  (Portal ohne Siegel)
system.afterEvents.scriptEventReceive.subscribe(e => {
  if (e.id !== "voyager:king") return; const p = e.sourceEntity?.typeId === "minecraft:player" ? world.getAllPlayers().find(q => q.id === e.sourceEntity.id) : undefined, spot = p && !isOpen() && !inKingArena(p) && portalSpot(p);
  if (spot) { setState({ open: true, n: (state()?.n ?? 0) + 1, d: p.dimension.id, ready: false, ...spot }); summon(p.dimension, spot); }
});
