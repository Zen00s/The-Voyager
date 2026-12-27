// Gemeinsamer Fortschritt der Welt: besiegte Bosse, Beute je Spieler, Stärke nach Spielerzahl, Albtraum-Modus.
import { world, system, EquipmentSlot, ItemStack } from "@minecraft/server";
import { t, alive, hud, chat, title } from "./lib.js";

const DONE = "voyager:done", OWED = "voyager:owed", WON = "voyager:won_", NIGHTMARE = "voyager:nightmare", SWITCHES = "voyager:switches";
const PER_PLAYER = 0.5, NIGHT_TOUGH = 1.5, NIGHT_DAMAGE = 1.3; // je zusätzlichem Mitspieler hält der Boss 50 % mehr aus
export const WORLDS = 8, SHARDS = Array.from({ length: WORLDS }, (_, i) => "shard" + i);

export const nightmare = () => world.getDynamicProperty(NIGHTMARE) === true;
/** So viel mehr hält ein Boss aus. Gerechnet wird am Schaden, damit es auch für Mitspieler stimmt, die später kommen oder gehen. */
export const toughness = players => (1 + PER_PLAYER * (Math.max(1, players) - 1)) * (nightmare() ? NIGHT_TOUGH : 1);
export const fury = () => nightmare() ? NIGHT_DAMAGE : 1;
export const haste = () => nightmare() ? 0.65 : 1; // Pausen zwischen den Angriffen

const read = (holder, key) => { try { return JSON.parse(String(holder.getDynamicProperty(key) ?? "[]")); } catch { return []; } };
export const beaten = () => read(world, DONE).map(id => id === "serpent" ? "tides" : id); // bis 3.0 stand hier die Weltenschlange: ihr Sieg zählt weiter
export const isBeaten = id => beaten().includes(id);
export const freedWorlds = () => { const done = beaten(); return SHARDS.filter(s => done.includes(s)).length; };
/** Schalter aus dem Debug-Menü; was dort nicht gesetzt ist, folgt dem Fortschritt. @returns {{ gates: Record<string, boolean>, statues: Record<string, boolean> }} */
export const switches = () => { try { return { gates: {}, statues: {}, ...JSON.parse(String(world.getDynamicProperty(SWITCHES) ?? "{}")) }; } catch { return { gates: {}, statues: {} }; } };
export const setSwitches = value => world.setDynamicProperty(SWITCHES, value && JSON.stringify(value));
/** Steht dieses Standbild (oder die befreite Elaria) im Palast? */
export const shown = id => switches().statues[id] ?? (id === "globe" ? !locked("human") : isBeaten(id === "princess" ? "elaria" : id));
/** Offene Bedingung für ein Tor, oder undefined, wenn es offen ist. */
export function locked(id) {
  const forced = switches().gates[id]; if (forced !== undefined) return forced ? undefined : "gate_off"; const done = beaten(), has = x => done.includes(x);
  if (id === "tides") return has("warden") ? undefined : "need_warden";
  if (id.startsWith("shard")) return has("voyager") ? undefined : "need_voyager";
  if (id === "elaria") return has("king") ? undefined : "need_king";
  if (id === "human") return has("firststar") ? undefined : "need_firststar"; if (id === "above") return has("human") ? undefined : "need_human";
  if (id === "firststar") return ["warden", "tides", "voyager", "king", "elaria", ...SHARDS].every(has) ? pagesFound() >= 6 ? undefined : "need_books" : "need_all";
}
/** Was als Nächstes zu tun ist, als Text-Schlüssel; undefined, wenn alles geschafft ist. */
export function nextGoal() {
  const done = beaten(), has = x => done.includes(x); for (const id of ["warden", "tides", "voyager", "king", "elaria"]) if (!has(id)) return "goal_" + id;
  return freedWorlds() < WORLDS ? "goal_shards" : pagesFound() < 6 ? "goal_books" : ["firststar", "human", "above"].filter(id => !has(id)).map(id => "goal_" + id)[0];
}
export const tellGoal = p => { const goal = nextGoal(); if (goal) chat(p, t(goal)); };
/** Siege von vor 3.0 wurden nicht gespeichert. Was es nur als Beute gibt, beweist sie. */
const PROOF = { voyager: ["voyager:voyager_core", "voyager:void_blade", "voyager:kings_seal", "voyager:king_core"], king: ["voyager:king_core"] };
export function recall(p) {
  const bag = p.getComponent("minecraft:inventory")?.container, done = beaten(); if (!bag || (done.includes("voyager") && done.includes("king"))) return;
  const own = new Set(Array.from({ length: bag.size }, (_, i) => bag.getItem(i)?.typeId)), fresh = Object.keys(PROOF).filter(id => !done.includes(id) && PROOF[id].some(x => own.has(x))); if (fresh.length) world.setDynamicProperty(DONE, JSON.stringify([...done, ...fresh]));
}
const PAGES = "voyager:pages"; export const pagesFound = () => read(world, PAGES).length;
/** Merkt sich, welche der sechs Buchfragmente schon in den Palast gebracht wurden. */
export function collectPages(p) {
  const bag = p.getComponent("minecraft:inventory")?.container, found = read(world, PAGES); if (!bag) return 0; let fresh = 0;
  for (let i = 0; i < bag.size; i++) { const n = storyOf(bag.getItem(i)); if (n && !found.includes(n)) { found.push(n); fresh++; } }
  if (fresh) world.setDynamicProperty(PAGES, JSON.stringify(found)); return fresh;
}
/** Nummer des Fragments (1 bis 6), erkannt am Titel aus story.js. @param {import("@minecraft/server").ItemStack | undefined} item */
export function storyOf(item) {
  if (item?.typeId !== "minecraft:written_book" && item?.typeId !== "minecraft:writable_book") return 0;
  return Number(/^Fragment (\d)\/6$/.exec(item.getComponent("minecraft:book")?.title ?? "")?.[1] ?? 0);
}

// ---------- Beute: jeder bekommt seine eigene, direkt ins Inventar ----------
/** @type {Record<string, { first?: [string, number][], always: [string, number][] }>} */
const LOOT = {
  voyager: { always: [["voyager:void_blade", 1], ["voyager:star_steel", 8], ["voyager:voyager_core", 1], ["minecraft:nether_star", 3]] },
  king: { always: [["voyager:king_core", 1], ["minecraft:nether_star", 8]] },
  warden: { first: [["minecraft:diamond", 6]], always: [["voyager:star_steel", 5], ["minecraft:golden_apple", 2]] },
  tides: { first: [["minecraft:netherite_ingot", 2]], always: [["voyager:star_steel", 8], ["minecraft:nether_star", 2]] },
  shard: { first: [["minecraft:nether_star", 1]], always: [["voyager:star_steel", 3], ["minecraft:diamond", 2]] },
  elaria: { first: [["voyager:stone_glove", 1]], always: [["voyager:star_steel", 12], ["minecraft:enchanted_golden_apple", 1]] },
  firststar: { first: [["voyager:star_crown", 1]], always: [["minecraft:nether_star", 16], ["voyager:star_steel", 24]] },
  orvan: { always: [["voyager:star_lens", 1], ["voyager:star_steel", 3], ["voyager:meteor_iron", 4]] },
  human: { always: [["voyager:star_steel", 16], ["minecraft:enchanted_golden_apple", 2], ["minecraft:totem_of_undying", 1]] },
  above: { always: [["minecraft:nether_star", 32], ["voyager:star_steel", 48], ["minecraft:enchanted_golden_apple", 4]] },
};
/** Ein Boss ist besiegt: Fortschritt merken und jedem Beteiligten seine Beute gutschreiben. @param {Iterable<string>} team Spieler-Kennungen */
export function victory(id, team) {
  const done = beaten(), loot = LOOT[id] ?? LOOT.shard, dark = nightmare(), ids = new Set(team); if (!done.includes(id)) world.setDynamicProperty(DONE, JSON.stringify([...done, id]));
  for (const p of world.getAllPlayers()) {
    if (!ids.has(p.id)) continue; system.runTimeout(() => { if (p.isValid) tellGoal(p); }, 120); const first = !p.getDynamicProperty(WON + id); p.setDynamicProperty(WON + id, true);
    owe(p, [...loot.always, ...(first ? loot.first ?? [] : []), ...(dark ? /** @type {[string, number][]} */ ([["voyager:nightmare_shard", id.startsWith("shard") || id === "orvan" ? 1 : 2]]) : [])]);
  }
}
/** @param {[string, number][]} items */
export const owe = (p, items) => p.setDynamicProperty(OWED, JSON.stringify([...read(p, OWED), ...items]));
/** Beute erst übergeben, wenn der Spieler lebt: sonst läge sie beim Sterben in der Arena. */
function payOut(p) {
  const items = read(p, OWED); if (!items.length || !alive(p)) return; p.setDynamicProperty(OWED, undefined); give(p, items); p.playSound("random.levelup", { volume: 0.7, pitch: 1.2 }); chat(p, t("loot"));
}
/** Direkt ins Inventar; was nicht hineinpasst, fällt vor die Füße. @param {[string, number][]} items */
export function give(p, items) {
  const bag = p.getComponent("minecraft:inventory")?.container;
  for (const [id, count] of items) for (let left = count; left > 0;) {
    const item = new ItemStack(id, 1); item.amount = Math.min(left, item.maxAmount); left -= item.amount; const rest = bag ? bag.addItem(item) : item; if (rest) p.dimension.spawnItem(rest, p.location);
  }
}
system.runInterval(() => {
  for (const p of world.getAllPlayers()) { payOut(p); if (p.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Head)?.typeId === "voyager:star_crown") for (const e of ["regeneration", "night_vision"]) p.addEffect(e, 300, { showParticles: false }); }
}, 40);

// ---------- Albtraumherz: schaltet den Modus für alle Bosse ein und aus ----------
/** Jeder Bereich meldet hier, ob gerade gekämpft wird: mitten im Kampf lässt sich nichts umschalten. @type {(() => boolean)[]} */
export const battles = [];
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack.typeId !== "voyager:nightmare_heart") return;
  if (battles.some(busy => busy())) return hud(p, t("nm_busy"));
  const on = !nightmare(); world.setDynamicProperty(NIGHTMARE, on);
  for (const q of world.getAllPlayers()) { title(q, t(on ? "nm_on" : "nm_off"), t(on ? "nm_onS" : "nm_offS")); q.playSound(on ? "voyager.creak" : "beacon.deactivate", { volume: 1, pitch: 0.8 }); }
});
