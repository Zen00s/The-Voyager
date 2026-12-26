// Elarias Sternenpalast: sichere Basis im Multiversum mit Händler, Trophäen und den Toren zu allen neuen Bossen.
// Hinein und hinaus geht es mit dem Sternenkompass.
import { world, system, EasingType } from "@minecraft/server";
import { TAU, realm, t, flat, offset, title, alive, hash, cinematic, watching, pick, travel, particle, circle, soundAt } from "./lib.js";
import { builder, keepGate, keepSky, mood, places, rgb, stages, touches, Stage, WHITE } from "./engine.js";
import { collectPages, isBeaten, locked, pagesFound, recall, shown, tellGoal } from "./progress.js";
import "./warden.js"; import "./tides.js"; import "./shards.js"; import "./elaria.js"; import "./firststar.js"; import { owns, touch } from "./globe.js";
import { SHARD_COLORS } from "./shards.js";

const AT = { x: 700, y: 100, z: 0 }, C = { x: AT.x + 0.5, y: AT.y + 1, z: AT.z + 0.5 }, R = 34, AREA = "voyager_palace", BUILT = "voyager:palace", HOME = "voyager:home", SEEN = "voyager:seen_palace";
const START = offset(C, 0, 0, 22), KEEPER = offset(C, -12, 0, 23), THRONE = offset(C, 0, 2, -5), GLOBE = offset(C, 0, 3.4, 6), GOLD = rgb(1, .82, .45), BLUE = rgb(.5, .75, 1);
const spot = (deg, r) => offset(C, Math.cos(deg * Math.PI / 180) * r, 0, Math.sin(deg * Math.PI / 180) * r);
/** Tore am Rand; 90° ist der Eingang (Süden). */
const GATES = [["warden", 150], ["tides", 198], ["elaria", 342], ["firststar", 270]].map(([id, deg]) => ({ id: String(id), deg: Number(deg), at: spot(Number(deg), 27) }));
const PADS = SHARD_COLORS.map((color, i) => ({ id: "shard" + i, color, at: spot(12 + i * 8.4, 26) })), EXIT = spot(90, 29);
/** Podeste: ein kleines Standbild je besiegtem Boss. Reihenfolge wie im Modell "trophy" in build/realm-packs.js. */
const TROPHIES = ["warden", "tides", "voyager", "king", "elaria", "firststar"].map((id, i) => ({ id, kind: i, at: offset(C, [-9, -9, -9, 9, 9, 9][i], 2, [-6, 0, 6, -6, 0, 6][i]) }));
const inside = p => p.dimension.id === realm().id && flat(p.location, C) < R + 30; places.push(inside);

function* build() {
  const { set, fill, clear, island, ball, hoop } = builder(AT), marble = (x, z) => (hash(x, z, 4) > 0.86 ? "chiseled_quartz_block" : (x + z) % 2 ? "quartz_block" : "smooth_quartz");
  yield* clear(R + 2, 1, 30);
  yield* island(0, 0, R, 22, (x, z) => hash(x, z) > 0.8 ? "amethyst_block" : hash(z, x) > 0.5 ? "calcite" : "end_stone", (x, z, r) => { const a = Math.atan2(z, x), star = Math.abs(Math.cos(a * 4)) ** 8 * 15; if (r > R - 1) return "gold_block"; if (r > R - 4) return "grass_block"; if (r < 3) return "sea_lantern"; if (r < 4 + star && r < 19) return "lapis_block"; if (Math.abs(r - 19) < 0.6) return "gold_block"; return marble(x, z); });
  hoop(1, R - 0.5, i => i % 9 === 0 ? "sea_lantern" : "polished_diorite"); yield;
  // Säulenrund mit goldenen Ringen und offener Kuppel aus Rippen
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, x = Math.round(Math.cos(a) * 19), z = Math.round(Math.sin(a) * 19); fill(x - 1, 1, z - 1, x + 1, 1, z + 1, "gold_block"); fill(x, 2, z, x, 11, z, "quartz_pillar"); set(x, 6, z, "sea_lantern"); fill(x - 1, 12, z - 1, x + 1, 12, z + 1, "chiseled_quartz_block");
    for (let k = 0; k <= 30; k++) { const u = k / 30 * Math.PI / 2, r = Math.cos(u) * 19; set(Math.cos(a) * r, 13 + Math.sin(u) * 11, Math.sin(a) * r, k % 5 === 4 ? "sea_lantern" : "gold_block"); if (k > 3 && k < 27) for (const s of [-0.13, 0.13]) set(Math.cos(a + s) * r, 13 + Math.sin(u) * 11, Math.sin(a + s) * r, "light_blue_stained_glass"); } yield; }
  hoop(13, 19, i => i % 7 ? "quartz_block" : "gold_block", 150); yield; yield* ball(0, 25, 0, 2.6, "sea_lantern"); for (const [x, y, z] of [[4, 0, 0], [-4, 0, 0], [0, 4, 0], [0, 0, 4], [0, 0, -4]]) set(x, 25 + y, z, "gold_block");
  // Thron der Prinzessin
  fill(-3, 1, -8, 3, 1, -3, "smooth_quartz"); fill(-2, 2, -8, 2, 2, -4, "lapis_block"); fill(-2, 3, -8, 2, 8, -8, "quartz_block"); fill(-1, 3, -7, 1, 7, -7, "blue_stained_glass"); for (const x of [-3, 3]) { fill(x, 1, -8, x, 10, -8, "gold_block"); set(x, 11, -8, "sea_lantern"); } yield;
  // Podeste für die Trophäen
  for (const { at } of TROPHIES) { const x = Math.floor(at.x) - AT.x, z = Math.floor(at.z) - AT.z; fill(x - 1, 1, z - 1, x + 1, 1, z + 1, "polished_deepslate"); set(x, 2, z, "chiseled_quartz_block"); set(x, 1, z, "sea_lantern"); } yield;
  // Beete, Kirschbäume und zwei Brunnen
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, x = Math.round(Math.cos(a) * 31.5), z = Math.round(Math.sin(a) * 31.5); if (z < 26) set(x, 1, z, pick(["pink_petals", "azure_bluet", "cornflower", "allium", "lily_of_the_valley"])); }
  for (const deg of [130, 174, 222, 246, 294, 318]) { const x = Math.round(Math.cos(deg * Math.PI / 180) * 30), z = Math.round(Math.sin(deg * Math.PI / 180) * 30); set(x, 0, z, "grass_block"); yield* ball(x, 7, z, 2.7, "cherry_leaves"); fill(x, 1, z, x, 6, z, "cherry_log"); }
  for (const x of [-7, 7]) { fill(x - 2, 1, 13, x + 2, 1, 17, "quartz_block"); fill(x - 1, 1, 14, x + 1, 1, 16, "water"); fill(x, 1, 15, x, 3, 15, "quartz_pillar"); set(x, 4, 15, "sea_lantern"); } yield;
  // Marktstand des Händlers
  const kx = Math.round(KEEPER.x - C.x), kz = Math.round(KEEPER.z - C.z); for (const [a, b] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) fill(kx + a, 1, kz + b, kx + a, 4, kz + b, "dark_oak_log"); for (let a = -4; a <= 4; a++) fill(kx + a, 5, kz - 3, kx + a, 5, kz + 3, a % 2 ? "blue_wool" : "white_wool"); fill(kx - 2, 1, kz + 2, kx + 2, 1, kz + 2, "barrel"); set(kx, 4, kz, "sea_lantern"); set(kx - 2, 1, kz - 1, "enchanting_table"); set(kx + 2, 1, kz - 1, "anvil"); yield;
  // Torbögen, Splitterfelder und Ausgang
  for (const { deg } of [...GATES, { deg: 90 }]) for (let k = 0; k <= 24; k++) { const u = k / 24 * Math.PI, a = deg * Math.PI / 180, side = Math.cos(u) * 5.4, y = 1 + Math.sin(u) * 10.4, r = deg === 90 ? 30 : 28; set(Math.cos(a) * r - Math.sin(a) * side, y, Math.sin(a) * r + Math.cos(a) * side, k % 6 === 3 ? "sea_lantern" : "polished_blackstone"); } yield;
  const HUE = ["red", "yellow", "lime", "cyan", "light_blue", "blue", "purple", "magenta"]; PADS.forEach(({ at }, i) => { const x = Math.floor(at.x) - AT.x, z = Math.floor(at.z) - AT.z; fill(x - 1, 0, z - 1, x + 1, 0, z + 1, HUE[i] + "_concrete"); set(x, 0, z, "sea_lantern"); set(x, 0, z, HUE[i] + "_stained_glass"); set(x, -1, z, "sea_lantern"); });
}
let ready;
/** Einmal je Welt gebaut: danach gehört der Palast den Spielern, Umbauten bleiben erhalten. */
function prepare() {
  return ready ??= (async () => {
    const areas = world.tickingAreaManager, r = R + 8; if (!areas.hasTickingArea(AREA)) await areas.createTickingArea(AREA, { dimension: realm(), from: { x: AT.x - r, y: 0, z: AT.z - r }, to: { x: AT.x + r, y: 0, z: AT.z + r } });
    if (world.getDynamicProperty(BUILT)) return; await new Promise((done, fail) => system.runJob((function* () { try { yield* build(); done(undefined); } catch (e) { fail(e); } })())); world.setDynamicProperty(BUILT, true);
  })().catch(e => { ready = undefined; throw e; });
}
const visit = p => travel(p, prepare, START, realm(), offset(C, 0, 5, 0));
Stage.leave = visit;
function goHome(p) {
  let to; try { to = JSON.parse(String(p.getDynamicProperty(HOME) ?? "null")); } catch { /* unlesbar */ } const spawn = p.getSpawnPoint() ?? world.getDefaultSpawnLocation(), over = world.getDimension("overworld");
  const place = to ?? { x: spawn.x + 0.5, y: Math.min(300, spawn.y), z: spawn.z + 0.5, d: spawn.dimension?.id ?? over.id }; if (place.y > 310 || place.y < -64) place.y = 100; return travel(p, async () => { }, { x: place.x, y: place.y, z: place.z }, world.getDimension(place.d), { x: place.x, y: place.y + 1, z: place.z + 5 });
}
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack.typeId !== "voyager:star_compass" || watching.has(p.id)) return; if (inside(p)) return void goHome(p);
  if (places.some(at => at(p)) || p.hasTag("voyager_king") || p.hasTag("voyager_arena")) return p.onScreenDisplay.setActionBar(t("compass_busy")); // kein Ausweg mitten im Kampf
  const { x, y, z } = p.location; p.setDynamicProperty(HOME, JSON.stringify({ x, y, z, d: p.dimension.id })); visit(p);
});

const stageOf = id => stages.find(s => s.id === id), told = new Map(); world.afterEvents.playerLeave.subscribe(({ playerId }) => { told.delete(playerId); });
function tour(p) {
  p.setDynamicProperty(SEEN, true); const at = (x, y, z) => offset(C, x, y, z); p.addEffect("resistance", 260, { amplifier: 4, showParticles: false });
  cinematic([p], at(46, 26, 52), at(0, 8, 0), [[80, at(-34, 16, 40), at(0, 9, 0), EasingType.InOutSine], [50, at(-8, 5, 19), at(0, 5, -7), EasingType.InOutCubic], [50, at(8, 4, 10), at(-20, 5, -10), EasingType.InOutSine]]); title(p, t("palace"), t("palaceS"));
  system.runTimeout(() => { if (p.isValid) p.sendMessage(t("palace_help")); }, 190);
}
system.runInterval(() => {
  const d = realm(), here = d.getPlayers().filter(p => inside(p) && alive(p)); if (!here.length) { greeted.clear(); if (ready && ![...world.getAllPlayers()].some(p => inside(p) || watching.has(p.id)) && world.tickingAreaManager.hasTickingArea(AREA) && ++quiet > 40) { quiet = 0; ready = undefined; world.tickingAreaManager.removeTickingArea(AREA); } return; }
  quiet = 0; keepSky(offset(C, 0, 17, 0), 4); keepGate(EXIT, 180); for (const g of GATES) if (!locked(g.id)) keepGate(g.at, g.deg + 90); else vanish("portal", g.at, 3);
  only("star_keeper", KEEPER, 150); if (!shown("princess")) vanish("princess", THRONE, 6); else { const e = only("princess", THRONE, 0); if (e && !e.getProperty("voyager:calm")) e.setProperty("voyager:calm", 1); }
  if (!shown("globe")) vanish("globe", GLOBE, 3); else { const e = only("globe", GLOBE, 0, 3), won = Number(here.some(owns)); if (e && e.getProperty("voyager:owned") !== won) e.setProperty("voyager:owned", won); circle({ ...GLOBE, y: C.y }, 2, 12, won ? GOLD : BLUE, C.y + 0.2, d); for (let y = 0; y < 3; y += 0.8) particle("rise", offset(C, Math.random() - 0.5, y, 6 + Math.random() - 0.5), won ? GOLD : BLUE, d); }
  for (const { id, kind, at } of TROPHIES) if (!shown(id)) vanish("trophy", at, 1.5); else { const e = only("trophy", at, kind < 3 ? -90 : 90, 1.5); if (e && e.getProperty("voyager:kind") !== kind) e.setProperty("voyager:kind", kind); }
  d.getEntities({ families: ["monster"], excludeFamilies: ["voyager"], location: C, maxDistance: R + 20 }).forEach(e => e.remove());
  for (const { color, at, id } of PADS) if (!locked(id)) { circle(at, 1.4, 6, color, C.y + 0.2, d); particle("rise", at, isBeaten(id) ? GOLD : color, d); }
  for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, r = Math.random() * R; particle(i ? "glow" : "rise", offset(C, Math.cos(a) * r, Math.random() * 14, Math.sin(a) * r), pick([GOLD, BLUE, WHITE]), d); }
  for (const id of greeted) if (!here.some(p => p.id === id)) greeted.delete(id);
  for (const p of here) {
    recall(p); if (!greeted.has(p.id)) { greeted.add(p.id); tellGoal(p); }
    p.addEffect("night_vision", 400, { showParticles: false }); mood(p, "palace", "realm_palace"); if (!p.getDynamicProperty(SEEN) && !watching.has(p.id)) tour(p);
    if (p.location.y < AT.y - 14) { p.addEffect("slow_falling", 60, { showParticles: false }); p.teleport(offset(START, 0, 1, 0)); }
    if (touches(p, EXIT)) { goHome(p); continue; }
    const fresh = collectPages(p); if (fresh) { p.sendMessage({ translate: "voyager.pages", with: [String(pagesFound())] }); p.playSound("voyager.star", { volume: 1, pitch: 1 }); }
    const goal = [...GATES, ...PADS].map(g => ({ g, far: flat(p.location, g.at) })).sort((a, b) => a.far - b.far)[0], { g, far } = goal;
    if (shown("globe") && flat(p.location, GLOBE) < 3.2 && p.location.y < C.y + 5) { if (p.isSneaking) touch(p); else if (!watching.has(p.id)) p.onScreenDisplay.setActionBar(t(owns(p) ? "globe_own" : isBeaten("human") ? "globe_above" : "globe_human")); } // schleichen statt berühren: So löst niemand den Kampf aus Versehen aus
    else if (far < 7 && !watching.has(p.id)) { const need = locked(g.id); p.onScreenDisplay.setActionBar(need ? t(need) : { rawtext: [t("gate_" + g.id), { text: isBeaten(g.id) ? " §6✔" : "" }] }); if (!need && far < (g.id.startsWith("shard") ? 1.2 : 1.9) && p.location.y < C.y + 8 && !told.has(p.id)) { told.set(p.id, 1); system.runTimeout(() => told.delete(p.id), 60); stageOf(g.id)?.enter(p); } }
    else if (shown("princess") && flat(p.location, THRONE) < 6) p.onScreenDisplay.setActionBar(t("el_thanks"));
  }
}, 10);
let quiet = 0; const greeted = new Set();
const vanish = (type, at, near) => realm().getEntities({ type: "voyager:" + type, location: at, maxDistance: near }).forEach(e => { particle("flash", e.location, WHITE, realm()); e.remove(); });
/** Genau ein Wesen dieser Art an dieser Stelle. */
function only(type, at, yaw, near = 6) {
  const d = realm(); if (!d.isChunkLoaded(at)) return; const [e, ...extra] = d.getEntities({ type: "voyager:" + type, location: at, maxDistance: near }); extra.forEach(x => x.remove()); if (e) { if (flat(e.location, at) > 0.6) e.teleport(at); return e; }
  const made = d.spawnEntity("voyager:" + type, at); made.setRotation({ x: 0, y: yaw }); soundAt(d, "voyager.star", at, 1.2, 2); return made;
}
