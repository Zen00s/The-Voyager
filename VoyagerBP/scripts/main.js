import { world, system, BlockVolume, EasingType, EntityDamageCause } from "@minecraft/server";
import { TAU, ISLAND, WARN, KILL_CAUSES, end, flat, t, particle as glint, circle, soundAt, title, alive, hash, smooth, watching, cinematic, offset, command, shake, push, wait, pick, yawTo, isMace, realm, telegraph, impact, surge, cataclysm } from "./lib.js";
import { battles, fury, haste, nightmare, toughness, victory } from "./progress.js";
import { empowered } from "./gear.js";
import { inKingArena } from "./king.js";
import "./story.js";
import "./princess.js";
import "./palace.js";
import "./gauntlet.js";
import "./debug.js";
import "./patchnotes.js";

// ---------- Einstellungen: hier lässt sich der Kampf leichter oder schwerer machen ----------
const HOLE = { x: 64, y: 130, z: 0 };        // schwarzes Loch über der Hauptinsel
const ARENA = ISLAND;
const RADIUS = 44;                           // groß genug für vier Spieler
const DMG = { blink: 16, ring: 14, singularity: 14, nova: 30, slam: 18, dash: 14, beam: 12, fall: 8 }; // Magie: Rüstung schützt kaum, Schutz-Verzauberung schon. Sternsplitter: entities/star_shard.json
const MAX_HIT = 60;                          // höchster Schaden pro Treffer gegen den Boss (Betten, Kristalle)
const MACE_MIN = 10;                         // so viel bekommt man mindestens zurück, wenn man mit dem Streitkolben zuschlägt
const PHASE_HP = [840, 360];                 // unter 70 % wird er zum Stern, unter 30 % zum Void
const SIZE = [1, 1.3, 1.65];                 // Größe je Gestalt, wie in build/packs.js
const POWER = [1, 1.1, 1.2];                 // Schaden je Gestalt
const EDGE = [RADIUS, 40, 36];               // so weit reicht die Insel je Gestalt noch
const COOLDOWN = [45, 32, 20];               // Pause zwischen Angriffen in Ticks (20 = 1 Sekunde)
const COMBO = [0.2, 0.4, 0.55];              // Chance, dass sofort ein zweiter Angriff folgt

const BOSS = "voyager:voyager", HOLE_ID = "voyager:black_hole", SKY = "voyager:arena_sky", OPEN = "voyager:open", COUNT = "voyager:count", SEEN = "voyager:seen", AREA = "voyager_arena", TAG = "voyager_arena";
const FLOOR = ARENA.y + 1;
const GATE = { x: ARENA.x + 0.5, y: FLOOR, z: ARENA.z + 36.5 };
const LANDING = { ...GATE, z: GATE.z - 6 }; // Ankunft neben dem Ausgang, sonst schickt er einen nach dem Sieg sofort zurück
const CENTER = { x: ARENA.x + 0.5, y: FLOOR, z: ARENA.z + 0.5 };
const PILLARS = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ x: ARENA.x + Math.round(21 * Math.cos((i + 0.5) * Math.PI / 4)), z: ARENA.z + Math.round(21 * Math.sin((i + 0.5) * Math.PI / 4)) }));
const COLORS = [{ red: .55, green: .7, blue: 1 }, { red: .95, green: .65, blue: 1 }, { red: .55, green: .25, blue: 1 }];


const openings = () => Number(world.getDynamicProperty(COUNT) ?? 0);
const isOpen = () => world.getDynamicProperty(OPEN) === true; // ein Voyager wartet; das Loch selbst bleibt auch nach dem Sieg

const particle = (id, pos, color = COLORS[0], dimension = end()) => glint(id, pos, color, dimension);
const sound = (id, pos, pitch = 1, volume = 4) => soundAt(end(), id, pos, pitch, volume);
const inArena = p => flat(p.location, ARENA) < 120;
const fighters = () => end().getPlayers().filter(p => inArena(p) && alive(p));

// ---------- Arena ----------
let arena; // laufender oder fertiger Aufbau
function prepareArena() {
  arena ??= (async () => {
    const areas = world.tickingAreaManager, r = 66;
    if (!areas.hasTickingArea(AREA)) await areas.createTickingArea(AREA, { dimension: end(), from: { x: ARENA.x - r, y: 0, z: ARENA.z - r }, to: { x: ARENA.x + r, y: 0, z: ARENA.z + r } });
    // runJob verteilt die Arbeit auf mehrere Ticks, damit das Spiel nicht hängt
    await new Promise((done, fail) => system.runJob((function* () { try { yield* buildArena(); done(undefined); } catch (e) { fail(e); } })()));
  })().catch(e => { arena = undefined; throw e; });
  return arena;
}
function releaseArena() {
  arena = undefined;
  if (world.tickingAreaManager.hasTickingArea(AREA)) world.tickingAreaManager.removeTickingArea(AREA);
}
const B = Object.fromEntries(["air", "obsidian", "crying_obsidian", "blackstone", "polished_blackstone", "end_stone", "amethyst_block", "pearlescent_froglight", "black_concrete", "purpur_block", "magenta_terracotta", "purple_terracotta", "purple_stained_glass"].map(n => [n, "minecraft:" + n]));
function* buildArena() {
  const d = end();
  const at = (x, y, z) => ({ x: Math.round(ARENA.x + x), y: Math.round(ARENA.y + y), z: Math.round(ARENA.z + z) });
  const set = (x, y, z, block) => d.setBlockType(at(x, y, z), block);
  const fill = (x1, y1, z1, x2, y2, z2, block) => d.fillBlocks(new BlockVolume(at(x1, y1, z1), at(x2, y2, z2)), block);
  function* ball(x, y, z, r, block) {
    for (let i = -Math.ceil(r); i <= r; i++) for (let k = -Math.ceil(r); k <= r; k++) {
      const h2 = r * r - i * i - k * k; if (h2 < 0) continue;
      const h = Math.floor(Math.sqrt(h2)); fill(x + i, y - h, z + k, x + i, y + h, z + k, typeof block === "string" ? block : block(i, k)); yield;
    }
  }
  // Alles über dem Boden leeren (alte Säulen, Bauten aus dem letzten Kampf)
  for (let y = 1; y <= 34; y += 3) { fill(-RADIUS - 2, y, -RADIUS - 2, RADIUS + 2, y + 2, RADIUS + 2, B.air); yield; } // höchstens 32768 Blöcke je Aufruf

  // Zerklüftete Unterseite und gemusterter Boden: eine Galaxie um ein schwarzes Zentrum
  for (let x = -RADIUS - 1; x <= RADIUS + 1; x++) for (let z = -RADIUS - 1; z <= RADIUS + 1; z++) {
    const r = Math.hypot(x, z); if (r > RADIUS + smooth(x / 4, z / 4) * 1.6 - 0.6) continue;
    const depth = Math.round((1 - Math.pow(r / (RADIUS + 2), 1.6)) * 15 + smooth(x / 3 + 50, z / 3 + 50) * 9) + 1, vein = smooth(x / 5 + 90, z / 5 + 90);
    fill(x, -depth, z, x, -1, z, vein > 0.72 ? B.crying_obsidian : vein > 0.4 ? B.end_stone : B.blackstone);
    if (hash(x, z) > 0.965) set(x, -depth - 1, z, B.pearlescent_froglight);
    const swirl = (((Math.atan2(z, x) - Math.log(r + 1) * 1.9) / TAU * 4) % 1 + 1) % 1, n = smooth(x / 3, z / 3);
    let block = n > 0.66 ? B.blackstone : n > 0.3 ? B.obsidian : B.polished_blackstone;
    if (swirl < 0.1) block = B.pearlescent_froglight; else if (swirl < 0.22) block = B.amethyst_block; else if (swirl < 0.32) block = B.crying_obsidian;
    if (Math.abs(r - 30) < 0.6) block = B.purpur_block;
    if (r < 5.6) block = r < 4 ? B.black_concrete : B.pearlescent_froglight;
    if (r > RADIUS - 1.5) block = hash(x, z) > 0.5 ? B.crying_obsidian : B.amethyst_block;
    set(x, 0, z, block); yield;
  }
  // Kristallsäulen: unten massiv als Deckung vor der Supernova
  for (const p of PILLARS) {
    const x = p.x - ARENA.x, z = p.z - ARENA.z;
    fill(x - 1, 1, z - 1, x + 1, 7, z + 1, B.obsidian);
    for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fill(x + i, 1, z + k, x + i, 2 + Math.floor(hash(x + i, z + k) * 5), z + k, B.crying_obsidian);
    fill(x - 1, 8, z, x + 1, 9, z, B.amethyst_block); fill(x, 8, z - 1, x, 10, z + 1, B.amethyst_block);
    fill(x, 8, z, x, 12, z, B.amethyst_block); set(x, 13, z, B.pearlescent_froglight); yield;
  }
  // Riesige Klauen, die sich vom Rand über die Arena krümmen
  for (let c = 0; c < 8; c++) {
    const a = (c + 0.5) / 8 * TAU;
    for (let s = 0; s <= 1; s += 0.02) {
      const r = RADIUS + 2 + 7 * Math.sin(Math.PI * s) - 11 * s * s, y = -5 + 30 * s, twist = a + s * 0.22;
      yield* ball(Math.cos(twist) * r, y, Math.sin(twist) * r, 2.4 * (1 - s) + 1, s > 0.88 ? B.pearlescent_froglight : s > 0.7 ? B.amethyst_block : hash(c, Math.round(s * 33)) > 0.75 ? B.crying_obsidian : B.obsidian);
    }
  }
  // Schräger Asteroidenring
  for (let i = 0; i < 54; i++) {
    const a = i / 54 * TAU + hash(i, 1) * 0.1, r = RADIUS + 12 + hash(i, 2) * 5, y = 6 + Math.sin(a) * 15 + hash(i, 3) * 3, size = 0.4 + hash(i, 4) ** 2 * 2.2;
    yield* ball(Math.cos(a) * r, y, Math.sin(a) * r, size, [B.end_stone, B.obsidian, B.amethyst_block, B.blackstone][i % 4]);
  }
  // Kleiner Ringplanet
  yield* ball(-38, 34, -38, 5, (i, k) => hash(Math.round((i + k) / 2), 7) > 0.5 ? B.magenta_terracotta : B.purple_terracotta);
  for (let a = 0; a < TAU; a += 0.06) for (const r of [7.5, 8.5]) { set(-38 + Math.cos(a) * r, 34 + Math.sin(a) * 2.5, -38 + Math.sin(a) * r, r < 8 ? B.pearlescent_froglight : B.purple_stained_glass); yield; }
}

// ---------- Kamerafahrten ----------
// ---------- Schwarzes Loch ----------
let openDelay = 0;
function openHole(delay) {
  openDelay = system.currentTick + delay;
  world.setDynamicProperty(OPEN, true);
  world.setDynamicProperty(COUNT, openings() + 1); // neues Loch: Kamerafahrt darf wieder laufen
  if (!boss) arena = undefined; // neu bauen, auch wenn seit dem letzten Sieg noch jemand auf der zerbrochenen Insel steht
  prepareArena().catch(e => console.error("Voyager-Arena: " + e));
  system.runTimeout(() => {
    const near = end().getPlayers().filter(p => flat(p.location, HOLE) < 150 && alive(p));
    for (const p of near) title(p, t("open"), t("openS"));
    keepHole(HOLE);
    cinematic(near, offset(HOLE, -58, -48, 44), offset(HOLE, 0, 5, 0), [
      [70, offset(HOLE, -40, -26, 30), offset(HOLE, 0, 5, 0), EasingType.InOutSine],
      [70, offset(HOLE, 6, -12, 40), offset(HOLE, 0, 4, 0), EasingType.InOutSine],
    ]);
    sound("mob.wither.spawn", HOLE, 0.5, 10);
  }, delay);
}
function keepHole(pos) {
  const holes = end().getEntities({ type: HOLE_ID, location: pos, maxDistance: 60 });
  if (!holes.length && end().isChunkLoaded(pos)) end().spawnEntity(HOLE_ID, pos);
  holes.slice(1).forEach(h => h.remove());
}
/** Eigener Himmel: ein bemalter Würfel um die Arena. Die Himmelsfarbe folgt der Gestalt des Bosses. */
function keepSky() {
  const at = { x: CENTER.x, y: FLOOR + 34, z: CENTER.z }, [sky, ...extra] = end().getEntities({ type: SKY });
  extra.forEach(s => s.remove());
  const phase = fight?.sky ?? (boss?.isValid ? boss.getProperty("voyager:phase") : 0);
  if (!sky) { if (end().isChunkLoaded(at)) end().spawnEntity(SKY, at); } else if (sky.getProperty("voyager:phase") !== phase) sky.setProperty("voyager:phase", phase);
}
const entering = new Set();
async function enter(p) {
  if (entering.has(p.id)) return;
  entering.add(p.id);
  try {
    p.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: { fadeInTime: 0.4, holdTime: 1.6, fadeOutTime: 1.2 } });
    p.playSound("portal.travel", { volume: 0.4, pitch: 0.6 });
    await prepareArena();
    if (!p.isValid || p.dimension.id !== "minecraft:the_end") return;
    p.removeEffect("levitation");
    p.addEffect("slow_falling", 60, { showParticles: false });
    p.teleport(LANDING, { facingLocation: { x: CENTER.x, y: FLOOR + 4, z: CENTER.z } });
    if (!isOpen()) p.onScreenDisplay.setActionBar(t("calm"));
  } catch (e) { console.error("Voyager-Eintritt: " + e); } finally { entering.delete(p.id); }
}
function leave(p) {
  p.addEffect("slow_falling", 900, { showParticles: false });
  p.teleport({ x: HOLE.x - 8, y: 100, z: HOLE.z + 22 }); // neben den Lichtstrahl, sonst zieht er einen gleich wieder hinauf
  p.playSound("portal.travel", { volume: 0.4 });
}

// ---------- Kampf ----------
let boss, fight, waiting = 0, empty = 0, arriving = false;
const newFight = () => ({ phase: 0, job: undefined, bag: [], last: "", cooldown: 60, chained: false, angle: 0, turn: 1, hold: undefined, speed: undefined, yaw: undefined, hand: 0, marks: [], tick: 0 });
const team = new Set(); battles.push(() => !!boss?.isValid);
const POSES = ["idle", "cast_l", "cast_r", "slash", "pull", "nova", "leap", "dash", "beam", "spiral", "meteors", "roar", "death"]; // Reihenfolge wie in build/poses.js
const pose = name => boss.setProperty("voyager:pose", POSES.indexOf(name));
const cast = () => pose(fight.hand++ % 2 ? "cast_r" : "cast_l");
const size = () => SIZE[fight.phase], edge = () => EDGE[fight?.phase ?? 0];
// Stärkere Gestalten treffen härter, aber nur Angriffe ab 20 Grundschaden töten auf einen Schlag
const hurt = (p, amount) => p.applyDamage(Math.max(amount, Math.min(19, Math.round(amount * POWER[fight?.phase ?? 0] * fury()))), { cause: EntityDamageCause.magic, damagingEntity: boss });
const chest = () => ({ x: boss.location.x, y: boss.location.y + 6 * size(), z: boss.location.z });
const nearest = () => fighters().sort((a, b) => flat(a.location, boss.location) - flat(b.location, boss.location))[0];
const color = () => COLORS[fight.phase];
const actionBar = key => { for (const p of fighters()) p.onScreenDisplay.setActionBar(t(key)); };
const grounded = p => p.location.y < FLOOR + 0.6;
function clampToArena(pos, radius = edge() - 7) {
  const d = flat(pos, CENTER), k = d > radius ? radius / d : 1;
  return { x: CENTER.x + (pos.x - CENTER.x) * k, y: FLOOR, z: CENTER.z + (pos.z - CENTER.z) * k };
}
/** Schießt einen Splitter auf einen Punkt, seitlich um `spread` (Bogenmaß) versetzt. */
function shoot(target, spread = 0, speed = 1.3) {
  const c = chest(), dx = target.x - c.x, dz = target.z - c.z, len = Math.max(1, Math.hypot(dx, dz)), a = Math.atan2(dz, dx) + spread;
  const dir = { x: Math.cos(a), y: Math.max(-1.2, Math.min(1.2, (target.y - c.y) / len)), z: Math.sin(a) }, n = Math.hypot(dir.x, dir.y, dir.z);
  const shard = end().spawnEntity("voyager:star_shard", { x: c.x + dir.x * 3.2 * size(), y: c.y, z: c.z + dir.z * 3.2 * size() });
  const projectile = shard.getComponent("minecraft:projectile");
  projectile.owner = boss;
  projectile.shoot({ x: dir.x / n * speed, y: dir.y / n * speed, z: dir.z / n * speed });
  system.runTimeout(() => { if (shard.isValid) shard.remove(); }, 80);
}
/** Sichtlinie: Blöcke zwischen Boss und Spieler geben Deckung. */
function hasCover(p) {
  const from = chest(), to = p.getHeadLocation(), d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, len = Math.hypot(d.x, d.y, d.z);
  return len > 0.5 && !!end().getBlockFromRay(from, { x: d.x / len, y: d.y / len, z: d.z / len }, { maxDistance: len });
}
/** Einschlag nach `delay` Ticks, vom ersten Moment an am Boden sichtbar. */
const mark = (pos, delay, more = {}) => { telegraph({ ...pos, y: FLOOR }, 3, delay); fight.marks.push({ ...pos, at: fight.tick + delay, ...more }); };
/** Druckwelle am Boden, über die man springen kann. */
function* shockwave(c, reach, step = 0.75) {
  const hit = new Set();
  sound("voyager.impact", c, 1, 6);
  for (let r = 2; r < reach; r += step) {
    surge(c, r, color(), FLOOR);
    for (const p of fighters()) if (!hit.has(p.id) && Math.abs(flat(p.location, c) - r) < 0.9 && grounded(p)) { hit.add(p.id); hurt(p, DMG.ring); p.applyKnockback({ x: 0, z: 0 }, 0.7); }
    yield;
  }
}

// Jeder Angriff ist ein Generator: ein `yield` = ein Tick warten.
const VOLLEYS = {
  *fan() {
    const side = fight.phase + 2;
    for (let round = 0; round <= fight.phase; round++) {
      cast(); yield* wait(13);
      const target = nearest(); if (!target) return;
      for (let i = -side; i <= side; i++) shoot(target.getHeadLocation(), (i + (round % 2) / 2) * 0.16);
      sound("voyager.cast", chest(), 0.85);
      yield* wait(8);
    }
  },
  *burst() { // schnelle Einzelschüsse, die vorausberechnen, wohin du läufst
    for (let i = 0; i < 6 + 3 * fight.phase; i++) {
      if (i % 3 === 0) { cast(); yield* wait(9); }
      const target = nearest(); if (!target) return;
      const h = target.getHeadLocation(), v = target.getVelocity(), lead = flat(h, boss.location) / 1.7;
      shoot({ x: h.x + v.x * lead, y: h.y, z: h.z + v.z * lead }, 0, 1.7);
      sound("voyager.cast", chest(), 1.15);
      yield* wait(4);
    }
  },
  *star() { // Sternexplosion in alle Richtungen
    for (let round = 0; round < 2 + fight.phase; round++) {
      cast(); yield* wait(13);
      const c = boss.location, count = 14 + 2 * fight.phase;
      for (let i = 0; i < count; i++) { const a = (i + (round % 2) / 2) / count * TAU; shoot({ x: c.x + Math.cos(a) * 12, y: FLOOR + 1, z: c.z + Math.sin(a) * 12 }, 0, 0.9); }
      particle("flash", chest(), color()); sound("voyager.cast", chest(), 0.65, 6);
      yield* wait(8);
    }
  },
};
const ATTACKS = {
  *volley() { yield* VOLLEYS[pick(Object.keys(VOLLEYS))](); },
  *blink() {
    for (let round = 0; round <= fight.phase; round++) {
      const target = nearest(); if (!target) return;
      const v = target.getViewDirection(), side = round % 2 ? -3 : 3; // mal hinter, mal vor dem Spieler
      const spot = clampToArena({ x: target.location.x - v.x * side, y: 0, z: target.location.z - v.z * side });
      fight.hold = boss.location; pose("idle");
      sound("voyager.blink", spot);
      for (let i = 0; i < 18 - 3 * fight.phase; i++) { if (i % 4 === 0) circle(spot, 5 * size(), 26, WARN); yield; }
      particle("flash", chest(), color());
      boss.teleport(spot); fight.hold = spot;
      sound("mob.endermen.portal", spot, 0.5);
      pose("slash"); yield* wait(12);
      for (const p of fighters()) if (flat(p.location, spot) < 5 * size() && p.location.y < FLOOR + 9 * size()) { hurt(p, DMG.blink); shake(p, 0.5, 0.3); push(p, spot, 1.6, 0.5); }
      impact({ ...spot, y: FLOOR }, 5 * size(), color()); sound("voyager.impact", spot, 1.25);
      yield* wait(10);
    }
    yield* wait(26); // verwundbar: bleibt stehen
  },
  *pulse() {
    fight.hold = clampToArena(boss.location, edge() - 12);
    pose("pull"); sound("voyager.pull", chest(), 1, 8);
    for (let i = 0; i < 48; i++) {
      const c = boss.location;
      if (i % 4 === 0) for (const p of fighters()) if (flat(p.location, c) > 3) push(p, c, -0.45, 0);
      if (i % 5 === 0) circle(c, 24 - i * 0.45, 32, color(), FLOOR + 1);
      yield;
    }
    actionBar("jump"); yield* wait(8);
    const c = { ...boss.location };
    yield* shockwave(c, RADIUS * 1.6);
    if (fight.phase === 2) yield* shockwave(c, RADIUS * 1.6, 1);
  },
  *leap() { // springt hoch, verfolgt dich als Schatten und schlägt ein
    for (let round = 0; round < (fight.phase ? 2 : 1); round++) {
      pose("leap"); fight.hold = { ...boss.location, y: FLOOR };
      yield* wait(12);
      let spot = { ...boss.location, y: FLOOR };
      sound("voyager.leap", chest(), 1, 6);
      fight.speed = 1.6;
      for (let i = 0; i < 20; i++) {
        const target = nearest(); if (!target) return;
        if (i < 14) spot = clampToArena(target.location);
        fight.hold = { ...spot, y: FLOOR + 13 };
        if (i % 3 === 0) { circle(spot, 5 * size(), 26, WARN); circle(spot, 2.5, 12, WARN); }
        yield;
      }
      fight.speed = 4; fight.hold = spot;
      yield* wait(6);
      particle("flash", { ...spot, y: FLOOR + 1 }, color()); impact({ ...spot, y: FLOOR }, 6 * size(), color());
      for (const p of fighters()) { shake(p, 1, 0.5); if (flat(p.location, spot) < 5 * size() && p.location.y < FLOOR + 6) { hurt(p, DMG.slam); push(p, spot, 1.8, 0.7); } }
      yield* shockwave(spot, 16);
      pose("idle"); yield* wait(6);
    }
    fight.speed = undefined;
    yield* wait(16);
  },
  *dash() { // rast als Komet quer durch die Arena
    for (let round = 0; round < 2 + fight.phase; round++) {
      const target = nearest(); if (!target) return;
      const from = { ...boss.location }, d = Math.max(1, flat(target.location, from));
      const goal = clampToArena({ x: target.location.x + (target.location.x - from.x) / d * 11, y: 0, z: target.location.z + (target.location.z - from.z) / d * 11 });
      const length = flat(goal, from);
      pose("dash"); fight.hold = from; fight.yaw = yawTo(from, goal); sound("beacon.activate", from, 1.8, 2);
      for (let i = 0; i < 14; i++) {
        if (i % 4 === 0) for (let s = 0; s < length; s += 1.5) particle("warn", { x: from.x + (goal.x - from.x) * s / length, y: FLOOR + 0.15, z: from.z + (goal.z - from.z) * s / length }, WARN);
        yield;
      }
      fight.hold = goal; fight.speed = 1.6; sound("voyager.dash", from, 1, 6);
      const hit = new Set();
      for (let i = 0; i < 34 && flat(boss.location, goal) > 1; i++) {
        particle("flash", chest(), color());
        for (const p of fighters()) if (!hit.has(p.id) && flat(p.location, boss.location) < 3.6 * size() && p.location.y < FLOOR + 8 * size()) { hit.add(p.id); hurt(p, DMG.dash); push(p, boss.location, 1.8, 0.6); shake(p, 0.6, 0.3); }
        yield;
      }
      fight.speed = undefined; pose("idle"); yield* wait(7);
    }
    fight.yaw = undefined; yield* wait(18);
  },
  *singularities() {
    for (let wave = 0; wave < 4 + fight.phase; wave++) {
      cast();
      for (const p of fighters()) mark(clampToArena(p.location, edge()), 26);
      yield* wait(18);
    }
  },
  *meteors() { // Sternenregen über die ganze Arena
    pose("meteors"); fight.hold = clampToArena(boss.location, 14);
    for (let wave = 0; wave < 3; wave++) {
      sound("voyager.meteor", chest(), 1, 8);
      for (let i = 0; i < 11 + 5 * fight.phase; i++) {
        const a = Math.random() * TAU, r = Math.sqrt(Math.random()), near = i % 3 === 0 && pick(fighters());
        mark(near ? clampToArena({ x: near.location.x + Math.cos(a) * r * 5, y: 0, z: near.location.z + Math.sin(a) * r * 5 }, edge() - 2) : { x: CENTER.x + Math.cos(a) * r * (edge() - 3), y: FLOOR, z: CENTER.z + Math.sin(a) * r * (edge() - 3) }, 26 + i * 2, { comet: true });
      }
      yield* wait(40);
    }
  },
  *spiral() { // dreht sich im Zentrum und schleudert Splitter-Spiralen
    boss.teleport(CENTER); fight.hold = CENTER; pose("spiral"); particle("flash", chest(), color());
    yield* wait(16);
    const arms = 2 + fight.phase;
    for (let i = 0; i < 26; i++) {
      for (let k = 0; k < arms; k++) { const a = i * 0.27 * fight.turn + k / arms * TAU; shoot({ x: CENTER.x + Math.cos(a) * 13, y: FLOOR + 1, z: CENTER.z + Math.sin(a) * 13 }, 0, 0.8); }
      if (i % 3 === 0) sound("voyager.cast", chest(), 1.5, 2);
      yield* wait(4);
    }
    fight.turn *= -1; yield* wait(20);
  },
  *beam() { // Laser aus der Brust: drüberspringen oder hinter Säulen
    boss.teleport(CENTER); fight.hold = CENTER; pose("beam");
    const target = nearest(); if (!target) return;
    const beams = fight.phase === 2 ? 2 : 1, ready = new Map(); let yaw = yawTo(CENTER, target.location) - 50 * fight.turn;
    fight.yaw = yaw; actionBar("beam"); sound("beacon.power", CENTER, 1.4, 6);
    for (let i = 0; i < 20; i++) { if (i % 4 === 0) circle(CENTER, 6 - i * 0.25, 20, color(), FLOOR + 5); yield; }
    for (let i = 0; i < 130; i++) {
      yaw += 3 * fight.turn; fight.yaw = yaw;
      if (i === 0) sound("voyager.beam", CENTER, 1, 8);
      for (let b = 0; b < beams; b++) {
        const a = (yaw + 180 * b) * Math.PI / 180, dir = { x: -Math.sin(a), z: Math.cos(a) };
        for (let s = 2 + (i % 2) * 0.6; s < RADIUS; s += 1.2) particle("beam", { x: CENTER.x + dir.x * s, y: FLOOR + 0.5 + Math.max(0, 5 - s) * size(), z: CENTER.z + dir.z * s }, color());
        for (const p of fighters()) {
          const x = p.location.x - CENTER.x, z = p.location.z - CENTER.z, along = x * dir.x + z * dir.z, off = Math.abs(x * dir.z - z * dir.x);
          if (along > 0 && off < 1 && grounded(p) && (ready.get(p.id) ?? 0) <= i && !hasCover(p)) { ready.set(p.id, i + 15); hurt(p, DMG.beam); shake(p, 0.4, 0.3); }
        }
      }
      yield;
    }
    fight.turn *= -1; fight.yaw = undefined; yield* wait(20);
  },
  *nova() {
    boss.teleport(CENTER); fight.hold = CENTER; pose("nova");
    sound("voyager.charge", CENTER, 1, 10);
    for (let i = 0; i < 100; i++) {
      if (i % 20 === 0) { actionBar("nova"); for (const p of fighters()) shake(p, 0.15 + i / 250, 1); }
      if (i % 3 === 0) circle(CENTER, 18 * (1 - i / 100) + 1, 30, color(), chest().y);
      yield;
    }
    for (let i = 0; i < 5; i++) particle("flash", chest(), i % 2 ? WARN : color());
    cataclysm({ ...CENTER, y: FLOOR }, edge(), color()); sound("voyager.nova", CENTER, 1, 10);
    for (const p of fighters()) if (!hasCover(p)) { hurt(p, DMG.nova); shake(p, 1.5, 1); }
    yield* wait(80); // erschöpft: beste Gelegenheit für Treffer
  },
  *roar() { // Auftritt und Phasenwechsel
    fight.hold = { ...boss.location, y: FLOOR }; pose("roar"); yield* wait(15);
    transform();
    sound("voyager.roar", chest(), 1, 10);
    for (let i = 0; i < 3; i++) particle("flash", chest(), color());
    for (const p of fighters()) { shake(p, 1, 1.5); if (flat(p.location, boss.location) < 10) push(p, boss.location, 1.5, 0.5); }
    yield* wait(33);
  },
};
const MOVES = [["volley", "blink", "pulse", "leap", "dash"], ["volley", "blink", "pulse", "leap", "dash", "singularities", "meteors", "spiral", "beam"]];
MOVES[2] = [...MOVES[1], "nova"];

/** Neue Gestalt: Aussehen, Größe, Trefferfläche und Himmel wechseln im Lichtblitz des Gebrülls. */
function transform() {
  boss.setProperty("voyager:phase", fight.phase);
  boss.triggerEvent("voyager:form" + fight.phase);
  keepSky();
  for (let i = 0; i < 6 * fight.phase; i++) { const a = i / (6 * fight.phase) * TAU; particle("flash", offset(chest(), Math.cos(a) * 4, Math.sin(a) * 4, 0), color()); }
}
/** Radius, bis zu dem die Insel in dieser Richtung noch steht. Der Rand am Ausgang bleibt immer. */
function rim(stage, angle) {
  if (Math.abs(angle - Math.PI / 2) < 0.3) return 41;
  let r = RADIUS + 2;
  for (let s = 1; s <= stage; s++) r = Math.min(r, EDGE[s] + 1 - Math.max(0, Math.sin(angle * 3 + s * 1.7)) ** 2 * 5 - hash(Math.round(angle * 18), s) * 1.5);
  return r;
}
/** Der Rand bricht nach zwei Sekunden Warnung weg, Risse ziehen durch den Boden, Säulen verlieren ihre Kronen. */
function crumble(stage) {
  const f = fight, d = end(), gone = [], set = (x, y, z, block) => d.setBlockType({ x: ARENA.x + Math.round(x), y: ARENA.y + y, z: ARENA.z + Math.round(z) }, block);
  const fill = (x, y1, y2, z, r, block) => d.fillBlocks(new BlockVolume({ x: ARENA.x + x - r, y: ARENA.y + y1, z: ARENA.z + z - r }, { x: ARENA.x + x + r, y: ARENA.y + y2, z: ARENA.z + z + r }), block);
  for (let x = -RADIUS - 2; x <= RADIUS + 2; x++) for (let z = -RADIUS - 2; z <= RADIUS + 2; z++) { const r = Math.hypot(x, z), a = Math.atan2(z, x); if (r <= RADIUS + 2 && r > rim(stage, a)) gone.push({ x, z, order: hash(Math.round(a * 5), stage) * 40 - r + hash(x, z) * 3 }); }
  gone.sort((a, b) => a.order - b.order); // ganze Abschnitte stürzen nacheinander ab, von außen nach innen
  for (const p of fighters()) p.onScreenDisplay.setActionBar(t("crumble"));
  sound("voyager.creak", CENTER, 0.7, 10);
  let tick = 0;
  const run = system.runInterval(() => {
    if (fight !== f) return system.clearRun(run); // Kampf vorbei: die Arena wird ohnehin neu gebaut
    if (++tick <= 40) {
      if (tick % 8 === 1) { for (let i = 0; i < 90; i++) { const a = i / 90 * TAU - Math.PI, r = rim(stage, a); particle("warn", { x: CENTER.x + Math.cos(a) * r, y: FLOOR + 0.15, z: CENTER.z + Math.sin(a) * r }, WARN); } fighters().forEach(p => shake(p, 0.25, 0.5)); }
      return;
    }
    const part = gone.splice(0, 28);
    for (const { x, z } of part) fill(x, -30, 0, z, 0, B.air);
    if (part.length && tick % 4 === 0) { const { x, z } = part[0], at = { x: ARENA.x + x, y: FLOOR, z: ARENA.z + z }; particle("flash", at, color()); for (let i = 0; i < 4; i++) particle("rise", offset(at, Math.random() * 4 - 2, -2, Math.random() * 4 - 2), color()); sound("voyager.impact", at, 0.7, 3); }
    if (gone.length) return;
    system.clearRun(run);
    // Schwebende Bruchstücke über der Abbruchkante; innerhalb des Bereichs, den buildArena wieder leert
    for (let i = 0; i < 18 * stage; i++) {
      const a = hash(i, stage, 3) * TAU, r = RADIUS - 2.5 + hash(i, stage, 4) * 2.5, y = 4 + Math.floor(hash(i, stage, 5) * 14), block = [B.obsidian, B.crying_obsidian, B.amethyst_block, B.blackstone][i % 4];
      if (Math.abs(a - Math.PI / 2) > 0.4) for (const [x, k, z] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [0, -1, 0]].slice(0, 3 + i % 4)) set(Math.cos(a) * r + x, y + k, Math.sin(a) * r + z, block);
    }
    for (let c = 0; c < 4 * stage; c++) { // leuchtende Risse, bündig im Boden
      let a = (c + hash(c, stage)) / (4 * stage) * TAU - Math.PI;
      for (let r = 7; r < rim(stage, a) - 1; r += 0.7) { a += (hash(c, Math.round(r * 3), stage) - 0.5) * 0.16; set(Math.cos(a) * r, 0, Math.sin(a) * r, hash(Math.round(r * 2), c) > 0.4 ? B.pearlescent_froglight : B.black_concrete); }
    }
    PILLARS.forEach((p, i) => { if (stage === 2 || i % 2) { fill(p.x - ARENA.x, 7, 13, p.z - ARENA.z, 1, B.air); particle("flash", { x: p.x, y: FLOOR + 8, z: p.z }, color()); } }); // unten bleiben sie als Deckung stehen
    fighters().forEach(p => shake(p, 0.8, 0.6));
  }, 1);
}

function begin(name) { fight.last = name; fight.job = ATTACKS[name](); }
function finish() { fight.job = fight.hold = fight.speed = fight.yaw = undefined; pose("idle"); }
/** Jeder Angriff kommt einmal dran, bevor sich einer wiederholt. */
function nextMove() {
  if (!fight.bag.length) {
    fight.bag = [...MOVES[fight.phase]];
    for (let i = fight.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [fight.bag[i], fight.bag[j]] = [fight.bag[j], fight.bag[i]]; }
    if (fight.bag.at(-1) === fight.last) fight.bag.reverse();
  }
  return fight.bag.pop();
}
/** Auftritt: beim ersten Betreten je Loch mit Kamerafahrt, bei weiteren Versuchen direkt. */
function entrance() {
  const fresh = fighters().filter(p => p.getDynamicProperty(SEEN) !== openings());
  if (!fresh.length) return startBoss();
  arriving = true;
  fresh.forEach(p => p.setDynamicProperty(SEEN, openings()));
  const heart = offset(CENTER, 0, 6, 0);
  cinematic(fresh, offset(CENTER, -36, 40, 34), offset(CENTER, 0, 44, 0), [
    [75, offset(CENTER, 26, 20, 28), heart, EasingType.InOutSine],              // vom schwarzen Loch hinunter über die Arena
    [65, offset(CENTER, -14, 2, 10), offset(CENTER, 0, 7, 0), EasingType.InOutCubic], // tief um den Boss herum, während er entsteht
    [14, offset(CENTER, 0, 4, 12), offset(CENTER, 0, 8, 0), EasingType.OutExpo],     // Schnitt auf das Gebrüll
    [40, offset(CENTER, 0, 5, 15), offset(CENTER, 0, 8, 0), EasingType.Linear],
  ]);
  system.runTimeout(() => { arriving = false; if (isOpen() && fighters().length) startBoss(60); }, 80);
}
function startBoss(delay = 0) {
  boss = end().spawnEntity(BOSS, CENTER);
  fight = newFight(); fight.hold = CENTER; fight.yaw = 0; // blickt zur Kamera
  fight.last = "roar"; fight.job = (function* () { yield* wait(delay); announce(); yield* ATTACKS.roar(); yield* wait(delay ? 25 : 0); })();
  for (let i = 0; i < 4; i++) particle("flash", { ...CENTER, y: FLOOR + 5 });
  sound("voyager.arrive", CENTER, 1, 10);
}
/** Lange Angriffsgeräusche abbrechen, wenn der Angriff endet, bevor sie zu Ende sind. */
function hush() { for (const p of fighters()) for (const id of ["beam", "charge", "pull"]) command(p, "stopsound @s voyager." + id); }
/** Stimmung je Spieler: 0 = Warten auf den Boss, 1 bis 3 = Phase, "won" = Stille nach dem Sieg. */
const moods = new Map();
world.afterEvents.playerLeave.subscribe(({ playerId }) => moods.delete(playerId));
function setMood(p, mood) {
  if (moods.get(p.id) === mood) return;
  moods.set(p.id, mood);
  command(p, "fog @s remove voyager"); command(p, `fog @s push voyager:void${mood === "won" ? 0 : mood} voyager`);
  if (mood === "won") p.stopMusic(); else p.playMusic("voyager.music" + mood, { loop: true, fade: 0.8 });
}
/** Leiser Horror nebenbei: Flüstern im Rücken, Ächzen in der Leere, Herzschlag bei wenig Leben. */
function haunt(p) {
  const v = p.getViewDirection(), behind = offset(p.location, -v.x * 4, 1.5, -v.z * 4);
  if (Math.random() < 0.02) p.playSound(boss?.isValid ? "voyager.whisper" : "voyager.creak", { location: behind, volume: 0.9, pitch: 0.85 + Math.random() * 0.25 });
  if (system.currentTick % 20 < 10 && p.getComponent("minecraft:health").currentValue <= 8) p.playSound("voyager.heartbeat");
}
function announce() { for (const p of fighters()) title(p, t("name"), t(nightmare() ? "nm_fight" : "p0")); }
function tickBoss() {
  if (fight.dying) return;
  const target = nearest(); if (!target) return;
  const hp = boss.getComponent("minecraft:health").currentValue; if (hp <= 0) return;
  fight.tick++; for (const p of fighters()) team.add(p.id);
  const phase = PHASE_HP.filter(h => hp <= h).length;
  if (phase > fight.phase) {
    fight.phase = phase; finish(); hush(); begin("roar"); crumble(phase);
    fight.bag = phase === 2 ? [...MOVES[1], "nova"] : [...MOVES[0], pick(["meteors", "spiral", "beam"])]; // zuerst ein neuer Angriff
    for (const p of fighters()) { title(p, t("p" + phase), t("p" + phase + "S")); p.addEffect("darkness", 50, { showParticles: false }); } // kurz fast schwarz, solange er brüllt
  }
  if (!fight.job && boss.getProperty("voyager:phase") !== phase) transform();

  // Bewegung: Zielpunkt umkreisen oder für einen Angriff stehen bleiben
  if (fight.tick % 90 === 0 && Math.random() < 0.5) fight.turn *= -1;
  fight.angle += (0.012 + 0.006 * phase) * fight.turn;
  const goal = fight.hold ?? clampToArena({ x: target.location.x + Math.cos(fight.angle) * (8 + 2 * phase), y: 0, z: target.location.z + Math.sin(fight.angle) * (8 + 2 * phase) });
  const pos = boss.location, want = { x: goal.x - pos.x, y: goal.y - pos.y, z: goal.z - pos.z }, len = Math.hypot(want.x, want.y, want.z);
  const speed = fight.speed ? Math.min(fight.speed, len * 0.7) : Math.min(0.2 + 0.03 * phase, len * 0.15), k = len > 0.01 ? speed / len : 0, v = boss.getVelocity();
  boss.applyImpulse({ x: want.x * k - v.x, y: want.y * k - v.y, z: want.z * k - v.z });
  boss.setRotation({ x: 0, y: ((fight.yaw ?? yawTo(pos, target.location)) % 360 + 540) % 360 - 180 });

  if (fight.job) {
    if (fight.job.next().done) {
      finish();
      fight.chained = !fight.chained && Math.random() < COMBO[phase]; // manchmal folgt sofort der nächste Angriff
      fight.cooldown = fight.chained ? 6 : COOLDOWN[phase] * haste();
    }
  } else if (--fight.cooldown <= 0) begin(nextMove());

  const struck = new Set(); // überlappende Einschläge treffen jeden nur einmal je Tick
  for (const m of fight.marks) {
    const left = m.at - fight.tick;
    if (m.comet && left < 20) particle("beam", { x: m.x + left * 0.35, y: m.y + left * 1.3, z: m.z }, color());
    if (left <= 0) {
      impact(m, 3, color()); particle("flash", { x: m.x, y: m.y + 1, z: m.z }, color()); sound("voyager.strike", m, 1, 3);
      for (const p of fighters()) if (!struck.has(p.id) && flat(p.location, m) < 3 && p.location.y < FLOOR + 5) { struck.add(p.id); hurt(p, DMG.singularity); }
    }
  }
  fight.marks = fight.marks.filter(m => fight.tick < m.at);
}

// ---------- Taktgeber ----------
system.runInterval(() => { if (boss?.isValid && fight) tickBoss(); }, 1);

system.runInterval(() => {
  const d = end(), players = d.getPlayers(), open = isOpen(), here = fighters();

  if (openings() && system.currentTick >= openDelay) {
    const near = players.filter(p => flat(p.location, HOLE) < 150);
    if (near.length) {
      keepHole(HOLE);
      for (let i = 0; i < 8; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 6; particle("rise", { x: HOLE.x + Math.cos(a) * r, y: 55 + Math.random() * 50, z: HOLE.z + Math.sin(a) * r }); }
    }
    for (const p of near.filter(p => alive(p) && !watching.has(p.id))) {
      if (Math.hypot(p.location.x - HOLE.x, p.location.y - HOLE.y - 5, p.location.z - HOLE.z) < 11) enter(p);
      else if (flat(p.location, HOLE) < 7 && p.location.y < HOLE.y && !p.isSneaking && !p.isGliding) {
        p.addEffect("levitation", 20, { amplifier: 9, showParticles: false });
        p.addEffect("slow_falling", 120, { showParticles: false });
      }
    }
  }

  // Musik und Nebel nur in der Arena; räumt auch nach Tod, Rückweg oder Neuanmeldung auf
  for (const p of world.getAllPlayers()) {
    const inside = p.dimension.id === "minecraft:the_end" && inArena(p);
    if (inside) { p.addTag(TAG); setMood(p, !open || fight?.dying ? "won" : boss?.isValid && fight?.tick > 36 ? fight.phase + 1 : 0); } // 36 Ticks: Musik setzt mit dem Paukenschlag des Auftritts ein
    else if (p.hasTag(TAG)) { p.removeTag(TAG); moods.delete(p.id); command(p, "fog @s remove voyager"); if (!inKingArena(p)) p.stopMusic(); }
  }

  for (const p of here) if (p.location.y < ARENA.y - 15) { // Absturz: zurückholen statt Items in der Leere verlieren
    p.addEffect("slow_falling", 40, { showParticles: false });
    p.teleport({ ...LANDING, y: FLOOR + 1 });
    if (open) p.applyDamage(DMG.fall, { cause: EntityDamageCause.magic });
  }

  if (here.length) {
    empty = 0;
    for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, r = Math.random() * 40; particle(i % 4 ? "glow" : "rise", { x: CENTER.x + Math.cos(a) * r, y: FLOOR + Math.random() * 16, z: CENTER.z + Math.sin(a) * r }, COLORS[(fight?.phase ?? 0)]); }
    keepHole({ x: ARENA.x, y: ARENA.y + 45, z: ARENA.z });
    keepSky();
    d.getEntities({ type: "minecraft:enderman", location: ARENA, maxDistance: 60 }).forEach(e => e.remove());
    if (open) {
      if (!fight?.dying) here.forEach(haunt);
      const found = d.getEntities({ type: BOSS, location: ARENA, maxDistance: 200 });
      found.slice(1).forEach(b => b.remove());
      if (found[0]) { if (boss?.id !== found[0].id || !fight) { boss = found[0]; fight = newFight(); } waiting = 0; }
      else if (!arriving && ++waiting > 7) { waiting = 0; entrance(); } // kurze Ruhe nach der Ankunft
    } else {
      circle(GATE, 2, 14, COLORS[0]); particle("rise", GATE, COLORS[0]);
      for (const p of here) if (!watching.has(p.id) && flat(p.location, GATE) < 1.8 && p.location.y < FLOOR + 4) leave(p);
    }
  } else if (fight?.dying) empty = 0; // Finale zu Ende spielen, auch wenn niemand mehr zusieht
  else if (++empty === 20) { // 10 Sekunden niemand da: Kampf zurücksetzen
    for (const type of [BOSS, SKY]) d.getEntities({ type, location: ARENA, maxDistance: 200 }).forEach(b => b.remove());
    boss = fight = undefined; waiting = 0; team.clear();
    if (!entering.size) releaseArena();
  }
}, 10);

world.beforeEvents.entityHurt.subscribe(e => {
  if (e.hurtEntity.typeId !== BOSS || e.hurtEntity.hasTag("voyager_form")) return; // der Mensch (human.js) nimmt anderswo dieselbe Gestalt an
  if (fight?.dying) { if (!KILL_CAUSES.includes(e.damageSource.cause)) e.cancel = true; return; }
  const { cause, damagingEntity: attacker } = e.damageSource;
  if (isMace(e.damageSource)) { // Streitkolben: kein Schaden am Boss, alles zurück an den Angreifer
    const damage = Math.max(MACE_MIN, e.damage);
    e.cancel = true;
    if (attacker) system.run(() => reflect(attacker, damage));
  } else if (!KILL_CAUSES.includes(cause)) {
    e.damage = Math.min(MAX_HIT, empowered(e)) / toughness(fighters().length);
    // Der tödliche Treffer tötet nicht sofort, sondern startet das Finale
    if (fight && boss?.id === e.hurtEntity.id && e.damage >= e.hurtEntity.getComponent("minecraft:health").currentValue) { e.cancel = true; system.run(finale); }
  }
});
function reflect(p, damage) {
  if (!p.isValid || !boss?.isValid) return;
  particle("flash", p.location, WARN); sound("voyager.reflect", p.location);
  if (p.typeId === "minecraft:player") p.onScreenDisplay.setActionBar(t("mace"));
  push(p, boss.location, 2.2, 0.6);
  p.applyDamage(damage, { cause: EntityDamageCause.magic, damagingEntity: boss }); // genau der eigene Schlag, ohne Verstärkung
}

const FINALE = 212; // Ticks bis zur Explosion, passend zur Pose "death" in build/poses.js
/** Tod als Kamerafahrt: er krümmt sich, Licht bricht aus ihm, er steigt auf, stürzt in sich zusammen und explodiert. */
function finale() {
  if (!boss?.isValid || !fight || fight.dying) return;
  const b = boss, f = fight, heart = offset(CENTER, 0, 10, 0), up = offset(CENTER, 0, 18, 0);
  finish(); hush(); f.dying = true; f.marks = [];
  end().getEntities({ type: "voyager:star_shard" }).forEach(s => s.remove());
  b.teleport(CENTER); pose("death");
  for (let i = 0; i < 5; i++) particle("flash", offset(heart, 0, i * 2 - 4, 0), COLORS[1]);
  sound("voyager.roar", heart, 0.7, 10); sound("voyager.creak", heart, 0.8, 10);
  const viewers = fighters();
  for (const p of viewers) { p.addEffect("resistance", 420, { amplifier: 4, showParticles: false }); shake(p, 0.6, 1.5); }
  cinematic(viewers, offset(CENTER, 0, 3, 16), heart, [
    [55, offset(CENTER, 5, 6, 12), heart, EasingType.Linear],                                 // nah: er krümmt sich um sein Herz
    [70, offset(CENTER, -22, 6, 17), heart, EasingType.InOutSine],                            // herum, während Licht aus ihm bricht
    [65, offset(CENTER, 0, 2, 34), up, EasingType.InOutCubic],                                // von unten: er steigt auf
    [22, offset(CENTER, 0, 3, 26), up, EasingType.OutExpo],                                   // Sog: alles stürzt in ihn hinein
    [14, offset(CENTER, 0, 20, 46), up, EasingType.OutExpo],                                  // die Explosion wirft die Kamera zurück
    [80, offset(CENTER, 0, 30, 54), heart, EasingType.OutSine],
    [60, offset(CENTER, 0, 6, 42), offset(CENTER, 0, 44, 0), EasingType.InOutSine],           // Blick nach oben zum letzten Stern
  ]);
  const ray = (k, from, to) => { // Lichtstrahl aus dem Herzen, k = Nummer der Richtung
    const a = hash(k, 5) * TAU, y = hash(k, 9) * 1.5 - 0.6, c = chest();
    for (let s = from; s < to; s += 1.6) particle("beam", { x: c.x + Math.cos(a) * s, y: Math.max(FLOOR, c.y + y * s), z: c.z + Math.sin(a) * s }, COLORS[k % 3]);
  };
  let i = 0;
  const run = system.runInterval(() => {
    if (fight !== f || !b.isValid) return system.clearRun(run);
    i++;
    const lift = Math.max(0, Math.min(1, (i - 125) / 60)), pos = b.location, v = b.getVelocity();
    b.applyImpulse({ x: CENTER.x - pos.x - v.x, y: (FLOOR + 8 * lift * lift * (3 - 2 * lift) - pos.y) * 0.5 - v.y, z: CENTER.z - pos.z - v.z });
    b.setRotation({ x: 0, y: 0 });
    const c = chest();
    if (i < 55 && i % 6 === 0) particle("flash", offset(c, Math.random() * 8 - 4, Math.random() * 10 - 5, Math.random() * 4), color());
    if (i < 125 && i % 18 === 1) sound("voyager.heartbeat", c, 0.7 + i / 300, 10);
    const rays = Math.min(12, Math.floor((i - 48) / 9));
    if (rays > 0 && i < 190) {
      if (i % 3 === 0) for (let k = 0; k < rays; k++) ray(k, 3, 24);
      if ((i - 48) % 9 === 0 && rays < 12) { sound("voyager.strike", c, 0.6 + rays * 0.05, 8); particle("flash", c, COLORS[1]); viewers.forEach(p => p.isValid && shake(p, 0.2 + rays * 0.03, 0.4)); }
    }
    if (i === 112) sound("voyager.charge", c, 1, 10); // dauert genau bis zur Explosion
    if (i === 124) { sound("voyager.death", c, 1, 10); f.sky = 1; keepSky(); }
    if (i > 100 && i < 195) for (let k = 0; k < 4; k++) { const a = Math.random() * TAU, r = 3 + Math.random() * 14; particle("rise", { x: CENTER.x + Math.cos(a) * r, y: FLOOR + Math.random() * 22, z: CENTER.z + Math.sin(a) * r }, COLORS[k % 3]); } // verschluckte Sterne entkommen
    if (i >= 188 && i % 2 === 0) { const r = 30 * (1 - (i - 188) / (FINALE - 186)); circle(c, r, 36, COLORS[1], c.y); circle(c, r * 0.6, 24, COLORS[2], c.y + r * 0.3); circle(c, r * 0.6, 24, COLORS[2], c.y - r * 0.3); }
    if (i < FINALE) return;
    system.clearRun(run);
    for (const p of viewers) if (p.isValid) { p.camera.fade({ fadeColor: { red: 1, green: 0.96, blue: 1 }, fadeTime: { fadeInTime: 0.05, holdTime: 0.3, fadeOutTime: 1.4 } }); shake(p, 2, 2); }
    cataclysm({ ...CENTER, y: FLOOR }, 26, COLORS[2]); sound("voyager.nova", c, 0.9, 10);
    b.kill(); // Beute, Erfahrung und Sieg laufen über entityDie
    let j = 0;
    const after = system.runInterval(() => {
      if (++j < 45) for (const [r, y] of [[j * 1.1, 0], [j * 0.8, j * 0.45], [j * 0.8, -j * 0.3]]) if (j % 2) circle(c, r, 48, COLORS[(j >> 1) % 3], Math.max(FLOOR + 0.3, c.y + y));
      if (j < 12) particle("flash", offset(c, Math.random() * 16 - 8, Math.random() * 12 - 6, Math.random() * 16 - 8), COLORS[j % 3]);
      if (j > 40) { const star = offset(c, 0, (j - 40) ** 1.35 * 0.09, 0); particle("flash", star, COLORS[0]); particle("glow", offset(star, 0, -1.5, 0), COLORS[0]); } // ein letzter Stern steigt auf
      if (j === 95) { for (const p of viewers) if (p.isValid) p.onScreenDisplay.setActionBar(t("laststar")); sound("beacon.activate", c, 1.6, 10); }
      if (j > 155) system.clearRun(after);
    }, 1);
  }, 1);
}

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
  if (deadEntity.typeId === "minecraft:ender_dragon") openHole(200);
  if (deadEntity.typeId === BOSS && (!boss || boss.id === deadEntity.id)) {
    victory("voyager", team.size ? team : fighters().map(p => p.id)); team.clear();
    world.setDynamicProperty(OPEN, false);
    const staged = fight?.dying;
    boss = fight = undefined;
    for (let i = 0; i < 6; i++) particle("flash", { ...CENTER, y: FLOOR + 3 + i }, COLORS[i % 3]);
    if (!staged) { hush(); sound("voyager.death", CENTER, 1, 10); }
    for (const p of fighters()) { title(p, t("win"), t("winS")); }
  }
});

// ---------- Kerne: werfen ein kleines schwarzes Loch. Schleichen + Benutzen wechselt den Modus ----------
const CORE = { cooldown: 240, reach: 32, radius: 12, ticks: 60, damage: 60, blast: 7, blocks: 6, power: 7, modes: 2 };
const CORES = { "voyager:voyager_core": CORE, "voyager:king_core": { ...CORE, cooldown: 120, radius: 18, blast: 11, damage: 150, modes: 3 } };
const MODES = ["core_mob", "core_bomb", "core_ray"];
const MODE = "voyager:core_bomb";
const TOUGH = new Set(["wither", "ender_dragon", "warden", "elder_guardian"].map(m => "minecraft:" + m)); // sterben nicht sofort, sondern nehmen CORE.damage
const FIXED = /bedrock|obsidian|portal|barrier|command_block|structure|jigsaw|reinforced|border_block|allow|deny/; // reißt die Bombe nie heraus
const coreReady = new Map();
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  const core = CORES[itemStack.typeId]; if (!core) return;
  let mode = Number(p.getDynamicProperty(MODE) ?? 0) % core.modes;
  const tell = key => p.onScreenDisplay.setActionBar(t(key));
  if (p.isSneaking) {
    p.setDynamicProperty(MODE, mode = (mode + 1) % core.modes);
    p.playSound(mode ? "beacon.deactivate" : "beacon.activate", { pitch: 1.2 + mode * 0.3 });
    return tell(MODES[mode]);
  }
  if ((coreReady.get(p.id) ?? 0) > system.currentTick) return;
  if (mode === 1 && (p.dimension.id === realm().id && realm().id !== "minecraft:the_end" || inKingArena(p) || (p.dimension.id === "minecraft:the_end" && flat(p.location, ARENA) < 160))) return tell("core_arena"); // sonst fehlt der Boden im nächsten Kampf
  tell(MODES[mode]);
  coreReady.set(p.id, system.currentTick + core.cooldown);
  p.startItemCooldown("voyager_core", core.cooldown);
  if (mode === 2) return fireRay(p, core);
  const from = p.getHeadLocation(), v = p.getViewDirection(), hit = p.getBlockFromViewDirection({ maxDistance: CORE.reach })?.block;
  const reach = hit ? Math.max(2, Math.hypot(hit.x + 0.5 - from.x, hit.y + 0.5 - from.y, hit.z + 0.5 - from.z) - 2) : CORE.reach * 0.6;
  openRift(p, p.dimension, offset(from, v.x * reach, v.y * reach, v.z * reach), mode === 1, core);
});
/** Blick des Königs: ein Strahl bis zur nächsten Wand, der alle Monster auf dem Weg trifft. */
function fireRay(p, core) {
  const d = p.dimension, from = p.getHeadLocation(), v = p.getViewDirection(), hit = p.getBlockFromViewDirection({ maxDistance: 48 })?.block, reach = hit ? Math.hypot(hit.x + 0.5 - from.x, hit.y + 0.5 - from.y, hit.z + 0.5 - from.z) : 48;
  for (let s = 1.5; s < reach; s += 0.8) particle("beam", offset(from, v.x * s, v.y * s - 0.2, v.z * s), COLORS[Math.floor(s) % 3], d);
  particle("flash", offset(from, v.x * reach, v.y * reach, v.z * reach), COLORS[1], d); soundAt(d, "voyager.gaze", from, 1.2); shake(p, 0.3, 0.3);
  for (const { entity: m } of d.getEntitiesFromRay(from, v, { maxDistance: reach, families: ["monster"], ignoreBlockCollision: true })) m.applyDamage(core.damage, { cause: EntityDamageCause.magic, damagingEntity: p });
}
function openRift(owner, dimension, pos, bomb, core) {
  const rift = dimension.spawnEntity("voyager:rift", pos), say = (id, pitch) => { try { dimension.playSound(id, pos, { pitch, volume: 3 }); } catch { /* nur Ton */ } };
  // Nur Monster: Haustiere, Dorfbewohner und Mitspieler bleiben im Mob-Modus verschont
  const monsters = radius => dimension.getEntities({ location: pos, maxDistance: radius, families: ["monster"], excludeFamilies: ["voyager"] });
  const source = () => owner.isValid ? owner : undefined, tear = bomb ? tearBlocks(dimension, pos) : undefined;
  let left = CORE.ticks; say("voyager.pull", 1.1);
  const run = system.runInterval(() => {
    if (!rift.isValid) { tear?.end(); return system.clearRun(run); }
    if (tear) tear.pull();
    else for (const m of monsters(core.radius)) {
      const d = { x: pos.x - m.location.x, y: pos.y - m.location.y, z: pos.z - m.location.z }, n = Math.max(1, Math.hypot(d.x, d.y, d.z));
      m.applyImpulse({ x: d.x / n * 0.16, y: d.y / n * 0.16 + 0.05, z: d.z / n * 0.16 });
    }
    if (--left > 0) return;
    system.clearRun(run); rift.remove();
    for (let i = 0; i < 3; i++) particle("flash", pos, bomb ? WARN : COLORS[i], dimension);
    say(bomb ? "voyager.nova" : "voyager.impact", 1);
    if (tear) { tear.end(); dimension.createExplosion(pos, CORE.power, { breaksBlocks: true, source: source() }); }
    else for (const m of monsters(core.blast)) m.applyDamage(TOUGH.has(m.typeId) ? core.damage : 10000, { cause: EntityDamageCause.magic, damagingEntity: source() });
  }, 1);
}
/** Reißt die Blöcke ringsum heraus, die nächsten zuerst, und lässt einen Teil davon sichtbar zum Loch fliegen. */
function tearBlocks(dimension, pos) {
  const R = CORE.blocks, spots = [], flying = [];
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) { const r = Math.hypot(x, y, z) + Math.random(); if (r <= R) spots.push({ x, y, z, r }); }
  spots.sort((a, b) => a.r - b.r);
  const step = Math.ceil(spots.length / (CORE.ticks * 0.75));
  return {
    pull() {
      for (const s of spots.splice(0, step)) try {
        const block = dimension.getBlock(offset(pos, s.x, s.y, s.z));
        if (!block || block.isAir || block.isLiquid || FIXED.test(block.typeId) || block.getComponent("minecraft:inventory")) continue; // Truhen nicht leer verschwinden lassen
        const item = flying.length < 120 && Math.random() < 0.4 ? block.getItemStack(1) : undefined, at = block.center();
        block.setType("minecraft:air");
        if (item) flying.push(dimension.spawnItem(item, at));
      } catch { /* außerhalb der Welt oder nicht geladen */ }
      for (const f of flying) if (f.isValid) {
        const d = { x: pos.x - f.location.x, y: pos.y - f.location.y, z: pos.z - f.location.z }, n = Math.max(0.5, Math.hypot(d.x, d.y, d.z));
        f.clearVelocity(); f.applyImpulse({ x: (d.x / n - d.z / n * 0.5) * 0.3, y: d.y / n * 0.3 + 0.04, z: (d.z / n + d.x / n * 0.5) * 0.3 }); // in einer Spirale hinein
      }
    },
    end() { for (const f of flying) if (f.isValid) f.remove(); },
  };
}

// Test-Befehl: /scriptevent voyager:open  (öffnet das Loch ohne Drachen)
system.afterEvents.scriptEventReceive.subscribe(e => { if (e.id === "voyager:open") openHole(0); });
