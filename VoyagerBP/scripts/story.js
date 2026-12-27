// Nachts fallen Sterne vom Himmel; wo einer einschlägt, liegt eine Ruine der Sterndeuter.
// Fünf Strukturen in der Oberwelt und ein Monolith im End, jede mit einem Buchfragment.
import { world, system, Difficulty, ItemStack, MolangVariableMap } from "@minecraft/server";
import { hud, chat, speak } from "./lib.js";

const CELL = 320;     // höchstens eine Ruine je 320 x 320 Blöcke
const RADIUS = 6;     // Platzbedarf ab Mitte
const TRIES = 10;     // geprüfte Stellen je Durchgang (alle 2 Sekunden)
const SLOPE = 5;      // erlaubter Höhenunterschied auf dem Bauplatz
const PAGES = [4, 5, 5, 5, 5, 5]; // Seiten je Fragment, wie in build/story-texts.js
const BUILT = 5;      // Wert für fertige Felder
const NIGHT = [13000, 23000];
const STAR = { chance: 0.07, pause: 1200, ticks: 100, height: 96, drift: 35 }; // im Schnitt nach 30 s Nacht, danach mindestens 60 s Pause
// Nur auf unberührtem Gelände bauen, nie auf Gebäude, Wege, Felder oder Baumstämme
const names = list => new Set(list.split(" ").map(b => "minecraft:" + b));
const GROUND = names("grass_block dirt coarse_dirt dirt_with_roots podzol mycelium sand red_sand gravel clay mud stone andesite diorite granite tuff calcite coal_ore copper_ore iron_ore snow moss_block hardened_clay orange_terracotta yellow_terracotta red_terracotta brown_terracotta white_terracotta light_gray_terracotta end_stone");
const PLANTS = names("air short_grass tall_grass fern large_fern snow_layer deadbush dandelion poppy azure_bluet blue_orchid cornflower oxeye_daisy allium lily_of_the_valley red_tulip orange_tulip white_tulip pink_tulip pink_petals wildflowers bush firefly_bush sweet_berry_bush leaf_litter short_dry_grass tall_dry_grass sunflower lilac rose_bush peony brown_mushroom red_mushroom vine oak_leaves birch_leaves spruce_leaves jungle_leaves acacia_leaves dark_oak_leaves cherry_leaves mangrove_leaves pale_oak_leaves azalea_leaves azalea_leaves_flowered");

const hash = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

/** Oberster Bodenblock ohne Pflanzen, oder undefined, wenn dort kein natürlicher Boden ist. */
function ground(dimension, x, z) {
  let block = dimension.getTopmostBlock({ x, z });
  for (let i = 0; block && i < 24 && PLANTS.has(block.typeId); i++) block = block.below();
  return block && GROUND.has(block.typeId) ? block.y : undefined;
}
/** Bodenhöhe des Bauplatzes, false = ungeeignet, undefined = noch nicht geladen. */
function site(dimension, x, z) {
  for (const i of [-RADIUS, RADIUS]) for (const k of [-RADIUS, RADIUS]) if (!dimension.isChunkLoaded({ x: x + i, y: 64, z: z + k })) return undefined;
  let low = Infinity, high = -Infinity;
  for (let i = -RADIUS; i <= RADIUS; i += 2) for (let k = -RADIUS; k <= RADIUS; k += 2) {
    const y = ground(dimension, x + i, z + k); if (y === undefined) return false;
    low = Math.min(low, y); high = Math.max(high, y);
  }
  return high - low <= SLOPE ? Math.round((low + high) / 2) : false;
}

function build(dimension, x, y, z, index) {
  const set = (i, j, k, block) => dimension.setBlockType({ x: Math.round(x + i), y: Math.round(y + j), z: Math.round(z + k) }, "minecraft:" + block);
  const noise = (i, k) => hash(Math.round(x + i), Math.round(z + k), index);
  const pick = (i, k, ...blocks) => blocks[Math.floor(noise(i * 3 + 1, k * 7 + 2) * blocks.length)];
  const column = (i, k, from, to, block) => { for (let j = from; j <= to; j++) set(i, j, k, typeof block === "function" ? block(j) : block); };
  /** Runder Platz: ebnet den Boden, stützt ihn nach unten ab und räumt darüber frei. */
  const floor = (radius, block) => {
    for (let i = -radius; i <= radius; i++) for (let k = -radius; k <= radius; k++) {
      const r = Math.hypot(i, k); if (r > radius + 0.3) continue;
      column(i, k, -5, -1, "stone"); set(i, 0, k, block(r, i, k)); column(i, k, 1, 9, "air");
    }
  };
  const swirl = (r, i, k) => (((Math.atan2(k, i) - Math.log(r + 1) * 1.9) / Math.PI / 2 * 3) % 1 + 1) % 1; // Spirale wie in der Arena
  const barrel = (i, j, k) => {
    set(i, j, k, "barrel");
    const block = dimension.getBlock({ x: Math.round(x + i), y: Math.round(y + j), z: Math.round(z + k) });
    block?.getComponent("minecraft:inventory")?.container?.addItem(fragment(index));
    block?.getComponent("minecraft:inventory")?.container?.addItem(new ItemStack("voyager:star_steel", 4 + Math.floor(Math.random() * 3)));
  };
  STRUCTURES[index]({ set, noise, pick, column, floor, swirl, barrel });
}

function fragment(index) {
  const item = new ItemStack("minecraft:writable_book"), book = item.getComponent("minecraft:book");
  book.setContents(Array.from({ length: PAGES[index] }, (_, p) => ({ translate: `voyager.story${index + 1}.${p + 1}` })));
  book.signBook(`Fragment ${index + 1}/${STRUCTURES.length}`, "✦");
  return item;
}

const STRUCTURES = [
  function observatory({ set, noise, pick, column, floor, barrel }) { // Verfallene Sternwarte
    const brick = (i, k) => pick(i, k, "stone_bricks", "stone_bricks", "cracked_stone_bricks", "mossy_stone_bricks");
    floor(5, (r, i, k) => r > 4.3 ? brick(i, k) : noise(i, k) > 0.85 ? "amethyst_block" : "polished_deepslate");
    for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) {
      const r = Math.hypot(i, k); if (r < 4.4 || r > 5.4 || (k === -5 && Math.abs(i) < 2)) continue;
      column(i, k, 1, 2 + Math.floor((i + 5) * 0.5 + noise(i, k) * 3), j => brick(i + j, k));
    }
    column(0, 0, 1, 2, "chiseled_stone_bricks"); // Fernrohr, zum Himmel gerichtet
    [[0, 3, 0], [1, 4, 0], [2, 5, 0], [3, 6, 0], [4, 7, 0]].forEach(([i, j, k], n) => { set(i, j, k, n === 4 ? "pearlescent_froglight" : "copper_block"); if (n < 4) set(i, j + 1, k, "copper_block"); });
    barrel(-2, 1, 1); set(-3, 1, -1, "soul_lantern");
  },
  function launchpad({ set, noise, column, floor, swirl, barrel }) { // Startplatz des Reisenden
    floor(6, (r, i, k) => r < 1.6 ? "black_concrete" : swirl(r, i, k) < 0.18 ? "pearlescent_froglight" : r > 5.4 ? "polished_blackstone_bricks" : noise(i, k) > 0.7 ? "cracked_polished_blackstone_bricks" : "polished_blackstone");
    for (const [i, k] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) for (let j = 1; j <= 7; j++) { // geneigte Pylone
      const lean = Math.floor(j / 3), a = i - Math.sign(i) * lean, b = k - Math.sign(k) * lean;
      if (i > 0 && k > 0 && j > 3) break; // einer ist abgebrochen
      set(a, j, b, j === 7 ? "pearlescent_froglight" : j === 6 ? "amethyst_block" : "polished_blackstone_bricks");
    }
    column(0, 0, 1, 1, "soul_campfire"); barrel(4, 1, 0);
  },
  function crater({ set, noise, barrel }) { // Einschlag der Rückkehr
    for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) {
      const r = Math.hypot(i, k) + noise(i, k) * 0.8; if (r > 6.4) continue;
      const top = r > 5.2 ? 1 : -Math.round((1 - (r / 5.2) ** 2) * 4), n = noise(k, i);
      for (let j = top - 2; j < top; j++) set(i, j, k, "blackstone");
      set(i, top, k, n > 0.8 ? "crying_obsidian" : n > 0.68 && r < 4 ? "magma" : n > 0.4 ? "obsidian" : "blackstone");
      for (let j = top + 1; j <= 9; j++) set(i, j, k, "air");
    }
    for (const [i, k, h] of [[-2, -1, 4], [2, -2, 6], [1, 3, 3]]) for (let j = -4; j <= h - 3; j++) set(i + (j > 0 ? Math.sign(i) : 0), j, k, j === h - 3 ? "pearlescent_froglight" : "amethyst_block");
    barrel(0, -3, 0);
  },
  function circle({ set, noise, column, floor, swirl, barrel }) { // Steinkreis mit dem Bild des Lochs
    floor(6, (r, i, k) => swirl(r, i, k) < 0.15 ? "amethyst_block" : noise(i, k) > 0.6 ? "gravel" : "coarse_dirt");
    for (let n = 0; n < 8; n++) {
      const a = n / 8 * Math.PI * 2, i = Math.round(Math.cos(a) * 5.4), k = Math.round(Math.sin(a) * 5.4), h = n === 5 ? 1 : 4 + Math.floor(noise(i, k) * 2);
      column(i, k, 1, h, j => j === h ? "crying_obsidian" : "blackstone");
    }
    for (let i = -1; i <= 1; i++) for (let j = 4; j <= 6; j++) for (let k = -1; k <= 1; k++) if (Math.abs(i) + Math.abs(j - 5) + Math.abs(k) < 3) set(i, j, k, "black_concrete");
    for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) { const r = Math.hypot(i, k); if (r > 1.9 && r < 3.3) set(i, 5, k, r < 2.5 ? "pearlescent_froglight" : "magenta_stained_glass"); }
    column(0, 0, 1, 1, "chiseled_polished_blackstone"); barrel(0, 2, 0);
  },
  function statue({ set, pick, column, floor, barrel }) { // Standbild des Voyagers
    floor(5, (r, i, k) => r > 4.2 ? "polished_blackstone_bricks" : pick(i, k, "polished_blackstone", "polished_blackstone", "blackstone"));
    for (let i = -2; i <= 2; i++) for (let k = -1; k <= 1; k++) column(i, k, 1, 1, "polished_blackstone_bricks");
    for (const i of [-1, 0, 1]) { column(i, 0, 2, 4, i ? "blackstone" : "obsidian"); }
    for (let i = -2; i <= 2; i++) column(i, 0, 5, 7, "obsidian");
    set(0, 6, -1, "pearlescent_froglight"); set(-1, 6, -1, "black_stained_glass"); set(1, 6, -1, "black_stained_glass"); // das Loch in der Brust
    for (const s of [-1, 1]) { column(s * 3, 0, 5, 7, "obsidian"); column(s * 4, 0, 3, 5, "obsidian"); set(s * 4, 2, -1, "blackstone"); set(s, 11, 0, "end_rod"); }
    column(0, 0, 8, 8, "obsidian"); for (const i of [-1, 0, 1]) column(i, 0, 9, 10, "obsidian"); // Kopf mit Krone
    barrel(0, 1, -2); set(-2, 1, -2, "soul_lantern"); set(2, 1, -2, "soul_lantern");
  },
  function monolith({ set, column, barrel }) { // Warnung im End; Obsidian und Endstein kann der Drache nicht zerstören
    for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { column(i, k, -4, 0, "obsidian"); column(i, k, 1, 4, "air"); }
    for (const k of [-1, 0, 1]) { column(0, k, 1, 9 + (k === 0 ? 1 : 0), "obsidian"); column(1, k, 1, 2, "obsidian"); }
    column(0, 0, 4, 7, "crying_obsidian"); set(1, 2, 0, "obsidian"); barrel(1, 1, 0);
  },
];
const MONOLITH = STRUCTURES.length - 1;

/** Baut an dieser Stelle, falls möglich. Reihenfolge der Fragmente = Reihenfolge, in der die Ruinen entstehen. */
function place(dimension, x, z, index) {
  const y = site(dimension, x, z);
  if (typeof y === "number") build(dimension, x, y, z, index);
  return y;
}
function nextFragment() {
  const n = Number(world.getDynamicProperty("voyager:story") ?? 0);
  world.setDynamicProperty("voyager:story", (n + 1) % MONOLITH);
  return n;
}
const keyOf = (x, z) => `voyager:ruin:${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
/** Sucht in Blickrichtung nach einem Bauplatz, damit man den Stern sieht und auf die Ruine zuläuft. */
function findSite(p, tries, ignoreCells) {
  const view = p.getViewDirection(), ahead = Math.atan2(view.z, view.x);
  for (let i = 0; i < tries; i++) {
    const a = ahead + (Math.random() - 0.5) * 1.6, r = 40 + Math.random() * 28;
    const x = Math.floor(p.location.x + Math.cos(a) * r), z = Math.floor(p.location.z + Math.sin(a) * r);
    if (!ignoreCells && world.getDynamicProperty(keyOf(x, z)) === BUILT) continue;
    const y = site(p.dimension, x, z);
    if (typeof y === "number") return { x, y, z };
  }
}
const near = (dimension, pos, distance) => dimension.getPlayers().filter(p => Math.hypot(p.location.x - pos.x, p.location.z - pos.z) < distance);
const tell = (players, key) => players.forEach(p => hud(p, { translate: key }));
const noise3 = (dimension, id, pos, options) => { try { dimension.playSound(id, pos, options); } catch { /* nur Ton */ } };
function spark(dimension, id, pos, red, green, blue) {
  const vars = new MolangVariableMap(); vars.setColorRGB("variable.color", { red, green, blue });
  try { dimension.spawnParticle("voyager:" + id, pos, vars); } catch { /* Chunk nicht geladen: nur Optik */ }
}

/** Lässt einen Stern auf den Bauplatz stürzen. Gibt false zurück, wenn die Flugbahn nicht geladen ist. */
function dropStar(dimension, target, index, land = undefined) {
  let from;
  for (let i = 0, a = Math.random() * 8; i < 8 && !from; i++, a++) {
    const start = { x: target.x + 0.5 + Math.cos(a * Math.PI / 4) * STAR.drift, y: target.y + STAR.height, z: target.z + 0.5 + Math.sin(a * Math.PI / 4) * STAR.drift };
    if (dimension.isChunkLoaded(start)) from = start;
  }
  if (!from) return false;
  const star = dimension.spawnEntity("voyager:falling_star", from);
  const step = { x: (target.x + 0.5 - from.x) / STAR.ticks, y: (target.y + 1 - from.y) / STAR.ticks, z: (target.z + 0.5 - from.z) / STAR.ticks };
  const yaw = Math.atan2(-step.x, step.z) * 180 / Math.PI; // Schweif zeigt entgegen der Flugrichtung
  star.setRotation({ x: 0, y: yaw });
  const watchers = near(dimension, target, 140);
  if (!land) { tell(watchers, "voyager.star"); watchers.forEach(p => p.playSound("beacon.activate", { volume: 0.8, pitch: 1.6 })); }
  let tick = 0;
  const flight = system.runInterval(() => {
    tick++;
    if (star.isValid && tick < STAR.ticks) {
      // Sollposition statt nur Tempo: gleicht Luftwiderstand aus
      const v = star.getVelocity(), pos = star.location, to = { x: from.x + step.x * (tick + 1), y: from.y + step.y * (tick + 1), z: from.z + step.z * (tick + 1) };
      star.applyImpulse({ x: to.x - pos.x - v.x, y: to.y - pos.y - v.y, z: to.z - pos.z - v.z });
      star.setRotation({ x: 0, y: yaw });
      if (tick % 2 === 0) spark(dimension, "glow", { x: pos.x + Math.random() * 2 - 1, y: pos.y + 4, z: pos.z + Math.random() * 2 - 1 }, 0.7, 0.85, 1);
      if (tick % 20 === 0) noise3(dimension, "beacon.ambient", pos, { volume: 6, pitch: 1 + tick / STAR.ticks });
      return;
    }
    system.clearRun(flight);
    if (star.isValid) star.remove();
    if (dimension.isChunkLoaded(target)) land ? land() : impact(dimension, target, index);
  }, 1);
  return true;
}
/** Blitz, Druckwelle und Knall eines Einschlags. */
function blast(dimension, target) {
  const center = { x: target.x + 0.5, y: target.y + 2, z: target.z + 0.5 };
  for (let i = 0; i < 4; i++) spark(dimension, "flash", { ...center, y: center.y + i * 2 }, 1 - i * 0.12, 0.9 - i * 0.15, 1);
  for (let ring = 1; ring <= 5; ring++) system.runTimeout(() => {
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; spark(dimension, ring % 2 ? "glow" : "rise", { x: center.x + Math.cos(a) * ring * 2.6, y: center.y, z: center.z + Math.sin(a) * ring * 2.6 }, 0.7, 0.6, 1); }
  }, ring * 2);
  noise3(dimension, "random.explode", center, { volume: 6, pitch: 0.5 }); noise3(dimension, "beacon.deactivate", center, { volume: 4, pitch: 0.7 });
  for (const p of near(dimension, target, 90)) try { p.runCommand("camerashake add @s 0.5 0.8"); } catch { /* nur Optik */ }
}
function impact(dimension, target, index) {
  blast(dimension, target);
  // Platz neu prüfen: in den fünf Sekunden kann dort jemand gebaut haben oder stehen
  const y = site(dimension, target.x, target.z);
  if (typeof y !== "number" || near(dimension, target, 9).length) return;
  build(dimension, target.x, y, target.z, index ?? nextFragment());
  if (index === undefined) world.setDynamicProperty(keyOf(target.x, target.z), BUILT);
  tell(near(dimension, target, 100), "voyager.near");
}

// ---------- Sternensturm: seltene Nächte, in denen viele Sterne fallen und Sternenbrut mitbringen ----------
const STORM = { chance: 0.15, firstDay: 3, near: 10, stars: 0.55 }, BROOD = "voyager:star_spawn", ROLLED = "voyager:storm_day";
let stormEnd = 0, raging = false, forced = false;
const isNight = () => { const time = world.getTimeOfDay(); return time >= NIGHT[0] && time <= NIGHT[1]; };
const announce = (key, sub) => world.getAllPlayers().filter(p => p.dimension.id === "minecraft:overworld").forEach(p => { p.onScreenDisplay.setTitle(speak(p, { translate: key }), { fadeInDuration: 20, stayDuration: 60, fadeOutDuration: 20, subtitle: speak(p, { translate: sub }) }); p.playSound("voyager.whisper", { volume: 1, pitch: 0.7 }); });
function storm() {
  const day = world.getDay(), night = isNight(), over = world.getDimension("overworld");
  if (night && !raging && day >= STORM.firstDay && world.getDynamicProperty(ROLLED) !== day) { world.setDynamicProperty(ROLLED, day); if (Math.random() < STORM.chance) stormEnd = system.currentTick + NIGHT[1] - world.getTimeOfDay(); } // einmal je Nacht würfeln
  const on = system.currentTick < stormEnd && (night || forced); if (on && !raging) announce("voyager.storm", "voyager.stormS");
  if (!on && raging) { announce("voyager.storm_end", "voyager.storm_endS"); over.getEntities({ type: BROOD }).forEach(e => { spark(over, "flash", e.location, 0.8, 0.7, 1); e.remove(); }); forced = false; stormEnd = 0; }
  raging = on; if (!on) return;
  for (const p of over.getPlayers()) {
    if (Math.random() > STORM.stars) continue; const a = Math.random() * Math.PI * 2, r = 16 + Math.random() * 34, x = Math.floor(p.location.x + Math.cos(a) * r), z = Math.floor(p.location.z + Math.sin(a) * r); if (!over.isChunkLoaded({ x, y: 64, z })) continue;
    const top = over.getTopmostBlock({ x, z }); if (!top || top.isLiquid) continue; const target = { x, y: top.y, z }, home = { ...p.location };
    dropStar(over, target, undefined, () => {
      blast(over, target); if (!raging || world.getDifficulty() === Difficulty.Peaceful || over.getEntities({ type: BROOD, location: home, maxDistance: 80 }).length >= STORM.near) return;
      for (let i = Math.random() < 0.35 ? 2 : 1; i > 0; i--) over.spawnEntity(BROOD, { x: x + 0.5 + i * 0.6, y: top.y + 1.2, z: z + 0.5 });
    });
  }
}
let nextStar = 0;
function nightSky(p) {
  const time = world.getTimeOfDay();
  if (time < NIGHT[0] || time > NIGHT[1] || system.currentTick < nextStar || Math.random() > STAR.chance) return;
  const target = findSite(p, TRIES);
  if (target && dropStar(p.dimension, target)) nextStar = system.currentTick + STAR.pause;
}
system.runInterval(() => {
  try { storm(); } catch (e) { console.warn("Voyager-Sturm: " + e); }
  for (const p of world.getAllPlayers()) try {
    if (p.dimension.id === "minecraft:overworld") {
      nightSky(p);
    } else if (p.dimension.id === "minecraft:the_end" && !world.getDynamicProperty("voyager:monolith") && Math.hypot(p.location.x, p.location.z) < 130) {
      for (const [x, z] of [[62, 34], [62, -34], [-58, 0], [0, 58], [0, -58], [-42, 42]]) if (typeof place(p.dimension, x, z, MONOLITH) === "number") { world.setDynamicProperty("voyager:monolith", true); break; }
    }
  } catch (e) { console.warn("Voyager-Ruine: " + e); }
}, 40);

// Test-Befehle: /scriptevent voyager:stern 1   lässt sofort einen Stern fallen, auch am Tag (Zahl 1 bis 5 = Ruine)
//               /scriptevent voyager:sturm     Sternensturm für eine Minute, auch am Tag
//               /scriptevent voyager:ruine 1   baut ohne Stern, 14 Blöcke vor dir (1 bis 6)
system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity: p }) => {
  if (id === "voyager:sturm") { forced = true; stormEnd = system.currentTick + 1200; return; }
  if (!p || (id !== "voyager:ruine" && id !== "voyager:stern")) return;
  const choice = last => Math.min(last, Math.max(1, parseInt(message) || 1)) - 1;
  let ok;
  if (id === "voyager:stern") {
    const target = findSite(p, 60, true);
    ok = target && dropStar(p.dimension, target, choice(MONOLITH));
  } else {
    const v = p.getViewDirection(), n = Math.hypot(v.x, v.z) || 1;
    ok = typeof place(p.dimension, Math.floor(p.location.x + v.x / n * 14), Math.floor(p.location.z + v.z / n * 14), choice(STRUCTURES.length)) === "number";
  }
  if (!ok) for (const p of world.getAllPlayers()) chat(p, { translate: "voyager.noroom" });
});
