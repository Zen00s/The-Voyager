// @ts-check
// Spielanfang: Sternschnuppen mit Meteoreisen und der Altar der Zählung mit Elarias Aufträgen.
import { world, system, Direction, EntityDamageCause, EquipmentSlot, GameMode, ItemStack, Player } from "@minecraft/server";
import { alive, chat, decal, flat, hud, impact, offset, soundAt, t, title, watching } from "./lib.js";
import { callOrvan, counting, inFight, PAID } from "./orvan.js";
import { PLANTS } from "./plants.js";
import { dropStar, ground, isNight } from "./story.js";
import { give, isBeaten, pagesFound, storyOf, tellGoal } from "./progress.js";

const EMBER = { red: 1, green: 0.55, blue: 0.2 }, LIGHT = { red: 0.5, green: 0.88, blue: 1 };
const text = (key, ...values) => ({ translate: "voyager." + key, with: values.map(String) });

// ---------- Sternschnuppen: nachts fällt alle 2 bis 3 Minuten eine in der Nähe jedes Spielers ----------
const FIRST = [300, 900], PAUSE = [2400, 3600], NEAR = 30, FAR = 58; // Ticks und Blöcke
const HOT = 600, LIFE = 3600, REACH = 2.6, SHARE = 12; // so lange glüht sie, so lange liegt sie; Griffweite; wer so nah ist, bekommt auch etwas
/** @type {Map<string, number>} */ const due = new Map();
/** @type {Map<import("@minecraft/server").Entity, number>} */ const fallen = new Map(); // Sternschnuppe -> Tick des Einschlags
const between = (/** @type {number[]} */ [a, b]) => Math.round(a + Math.random() * (b - a));

/** Natürlicher Boden in Laufweite; verändert wird dort nichts. */
function landing(p) {
  const d = p.dimension; let roof = d.getTopmostBlock({ x: Math.floor(p.location.x), z: Math.floor(p.location.z) }); for (let i = 0; roof && i < 24 && PLANTS.has(roof.typeId); i++) roof = roof.below(); // Baumkronen sind kein Dach
  if (!roof || roof.y - p.location.y > 12) return; // unter der Erde sieht man sie nicht
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2, r = NEAR + Math.random() * (FAR - NEAR), x = Math.floor(p.location.x + Math.cos(a) * r), z = Math.floor(p.location.z + Math.sin(a) * r);
    if (!d.isChunkLoaded({ x, y: 64, z })) continue; const y = ground(d, x, z); if (y !== undefined) return { x, y, z };
  }
}
function shoot(p) {
  const d = p.dimension, target = landing(p); if (!target) return false;
  const at = { x: target.x + 0.5, y: target.y + 1, z: target.z + 0.5 };
  if (!dropStar(d, target, undefined, () => { fallen.set(d.spawnEntity("voyager:meteor", at), system.currentTick); impact(at, 3, EMBER, d); soundAt(d, "random.explode", at, 1.4, 3); }, true)) return false;
  for (const q of d.getPlayers()) if (flat(q.location, at) < FAR * 1.5) { due.set(q.id, system.currentTick + between(PAUSE)); if (watching.has(q.id) || inFight(q)) continue; hud(q, t("meteor")); q.playSound("beacon.activate", { volume: 0.6, pitch: 1.9 }); } // wer sie sieht, wartet auch auf die nächste
  return true;
}
function collect(meteor, landed) {
  const at = { ...meteor.location }, d = meteor.dimension, quick = system.currentTick - landed <= HOT, count = quick ? 3 : 1; fallen.delete(meteor); meteor.remove();
  impact(at, 2.4, EMBER, d); soundAt(d, "random.levelup", at, 1.5, 1);
  for (const p of d.getPlayers()) {
    if (!alive(p) || flat(p.location, at) > SHARE) continue; give(p, [[IRON, count]]); hud(p, text(quick ? "meteor_quick" : "meteor_late", count));
    if (!p.getDynamicProperty(HINT)) { p.setDynamicProperty(HINT, true); chat(p, t("altar_hint")); }
    if (p.getDynamicProperty(QUEST) === 1) p.setDynamicProperty(SPARKS, sparks(p) + 1);
  }
}
/** Ein Fehler bei einem Spieler darf die anderen nicht aufhalten. @param {(p: Player) => void} step */
function each(step) { for (const p of world.getAllPlayers()) try { step(p); } catch (e) { console.warn("Voyager-Spielanfang: " + e); } }
function meteors() {
  const now = system.currentTick, night = isNight();
  for (const [meteor, landed] of fallen) {
    if (!meteor.isValid) { fallen.delete(meteor); continue; } const hot = now - landed <= HOT, at = meteor.location;
    if (now - landed > LIFE || (!night && !hot)) { meteor.remove(); fallen.delete(meteor); continue; }
    if (!hot && meteor.getProperty("voyager:hot")) meteor.setProperty("voyager:hot", 0);
    if (meteor.dimension.getPlayers().some(p => alive(p) && flat(p.location, at) < REACH && Math.abs(p.location.y - at.y) < 4)) collect(meteor, landed);
  }
  each(p => {
    if (p.dimension.id !== "minecraft:overworld" || !alive(p) || watching.has(p.id) || inFight(p)) return; // dort stehen Untertitel und Warnungen an derselben Stelle
    const next = [...fallen].filter(([m, landed]) => m.dimension.id === p.dimension.id && now - landed <= HOT && flat(m.location, p.location) < FAR * 1.5).sort(([a], [b]) => flat(a.location, p.location) - flat(b.location, p.location))[0];
    if (next) hud(p, text("meteor_hot", Math.round(flat(next[0].location, p.location)), Math.ceil((HOT - now + next[1]) / 20)));
    if (!night) due.delete(p.id); else if (!due.has(p.id)) due.set(p.id, now + between(FIRST)); else if (now >= (due.get(p.id) ?? 0)) shoot(p);
  });
}
world.afterEvents.playerLeave.subscribe(({ playerId }) => { due.delete(playerId); used.delete(playerId); });

// ---------- Altar der Zählung: ein Auftrag nach dem anderen, für jeden Spieler einzeln ----------
const ALTAR = "voyager:altar", QUEST = "voyager:quest", SPARKS = "voyager:sparks", CALLED = "voyager:quest_called", HINT = "voyager:meteor_hint"; // QUEST: 0 = noch nie gesprochen, 1 bis 4 = läuft, 5 = alle geschafft
const sparks = p => Number(p.getDynamicProperty(SPARKS) ?? 0);
function belongings(p) {
  const bag = p.getComponent("minecraft:inventory")?.container, worn = p.getComponent("minecraft:equippable");
  return [...Array.from({ length: bag?.size ?? 0 }, (_, i) => bag?.getItem(i)), ...[EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet].map(slot => worn?.getEquipment(slot))];
}
const forged = p => belongings(p).some(item => item?.typeId.startsWith("voyager:crater_")), /* Fragmente im Palast zählen für alle: Wer dort schon ist, braucht keine neue Ruine. */ explored = p => pagesFound() > 0 || belongings(p).some(item => storyOf(item) > 0);
/** @type {Record<number, { done: (p: Player) => boolean, state: (p: Player) => unknown[], gift: [string, number][] }>} */
const QUESTS = {
  1: { done: p => sparks(p) >= 3, state: p => [sparks(p)], gift: [["voyager:meteor_iron", 4], ["minecraft:experience_bottle", 8]] },
  2: { done: p => forged(p) && explored(p), state: p => [forged(p), explored(p)].map(ok => ok ? "✔" : "✘"), gift: [["voyager:star_steel", 3], ["minecraft:golden_apple", 1]] },
  3: { done: p => p.getDynamicProperty("voyager:won_orvan") === true, state: () => [], gift: [["minecraft:golden_apple", 2], ["minecraft:experience_bottle", 16]] },
  4: { done: () => isBeaten("warden"), state: () => [], gift: [["voyager:star_steel", 4]] },
};
/** @type {Map<string, number>} */ const used = new Map(); // gegen doppeltes Auslösen durch Klick und Schleichen
/** @param {Player} p @param {import("@minecraft/server").Entity} altar */
function listen(p, altar) {
  if (!altar.isValid || !alive(p) || inFight(p) || (used.get(p.id) ?? 0) > system.currentTick) return; used.set(p.id, system.currentTick + 60);
  const at = altar.location, d = altar.dimension, number = Number(p.getDynamicProperty(QUEST) ?? 0), quest = QUESTS[number];
  if (number >= CALL && !quest?.done(p) && p.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId === IRON) return summon(p, altar);
  decal("rune", offset(at, 0, 0.1, 0), 2.6, 50, LIGHT, d); decal("pillar", offset(at, 0, 9, 0), 0.9, 30, LIGHT, d); p.playSound("voyager.whisper", { volume: 0.7, pitch: 1.3 });
  const start = n => { chat(p, t("quest" + n)); chat(p, text(`quest${n}_todo`, ...QUESTS[n].state(p))); };
  if (!number) { p.setDynamicProperty(QUEST, 1); title(p, t("altar_name"), t("altar_nameS")); chat(p, t("altar_hello")); return start(1); }
  if (!quest) { chat(p, t("altar_rest")); return tellGoal(p); }
  if (!quest.done(p)) return start(number);
  p.setDynamicProperty(QUEST, number + 1); chat(p, t(`quest${number}_done`)); give(p, quest.gift); impact(at, 2.6, LIGHT, d); p.playSound("random.levelup", { volume: 0.7, pitch: 1.2 });
  if (QUESTS[number + 1]) system.runTimeout(() => { if (p.isValid) start(number + 1); }, 60);
}
const IRON = "voyager:meteor_iron", PRICE = 2, CALL = 3; // ab dem dritten Auftrag lässt sich Orvan rufen, danach immer wieder
function summon(p, altar) {
  const hand = p.getComponent("minecraft:equippable"), iron = hand.getEquipment(EquipmentSlot.Mainhand), at = altar.location, say = key => hud(p, t(key)), d = altar.dimension; if (counting()) return say("or_busy"); if (d.id !== "minecraft:overworld") return say("or_place"); if (!isNight()) return say("or_day"); if (iron.amount < PRICE) return say("or_iron");
  let roof = d.getTopmostBlock({ x: Math.floor(at.x), z: Math.floor(at.z) }); for (let i = 0; roof && i < 24 && PLANTS.has(roof.typeId); i++) roof = roof.below(); if (roof && roof.y > at.y) return say("or_place");
  if (!callOrvan(at, p) || p.getGameMode() === GameMode.Creative) return; if (iron.amount > PRICE) { iron.amount -= PRICE; hand.setEquipment(EquipmentSlot.Mainhand, iron); } else hand.setEquipment(EquipmentSlot.Mainhand, undefined);
  p.setDynamicProperty(PAID, true); // bleibt stehen, bis Orvan besiegt ist: auch nach Verlassen oder Neustart kommt das Eisen zurück
}
/** Aus der Hand auf den angesehenen Boden stellen. */
function place(p) {
  const hand = p.getComponent("minecraft:equippable"); if (hand?.getEquipment(EquipmentSlot.Mainhand)?.typeId !== ALTAR) return; // schon etwas anderes in der Hand: das darf nicht verschwinden
  const hit = p.getBlockFromViewDirection({ maxDistance: 6, includeLiquidBlocks: false, includePassableBlocks: false }), spot = hit?.face === Direction.Up ? hit.block.above() : undefined, free = b => b && (b.isAir || PLANTS.has(b.typeId));
  const at = spot && { x: spot.x + 0.5, y: spot.y, z: spot.z + 0.5 };
  if (!at || p.dimension.id === "voyager:multiverse" || !free(spot) || !free(spot?.above()) || p.dimension.getEntities({ type: ALTAR, location: at, maxDistance: 1.5 }).length) return hud(p, t("altar_place"));
  const altar = p.dimension.spawnEntity(ALTAR, at); altar.setRotation({ x: 0, y: Math.round(p.getRotation().y / 90) * 90 + 180 });
  if (p.getGameMode() !== GameMode.Creative) hand.setEquipment(EquipmentSlot.Mainhand, undefined);
  impact(at, 2.6, LIGHT, p.dimension); soundAt(p.dimension, "beacon.activate", at, 1.4, 1); used.set(p.id, system.currentTick + 20);
}
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => { if (itemStack.typeId === ALTAR) place(p); });
world.beforeEvents.playerInteractWithEntity.subscribe(e => { if (e.target.typeId !== ALTAR) return; e.cancel = true; const { player, target } = e; system.run(() => { if (player.isValid) listen(player, target); }); });
/** Schlagen = abbauen, wie bei einem Block. Nicht im Kampf gegen Orvan: Da trifft man ihn leicht aus Versehen. */
function pickUp(p, altar) {
  if (!(p instanceof Player) || !altar.isValid || altar.typeId !== ALTAR || inFight(p)) return; const at = offset(altar.location, 0, 0.5, 0), d = altar.dimension; altar.remove();
  d.spawnItem(new ItemStack(ALTAR, 1), at); soundAt(d, "dig.stone", at, 0.8, 1);
}
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => pickUp(damagingEntity, hitEntity));
world.beforeEvents.entityHurt.subscribe(({ hurtEntity, damageSource: { cause, damagingEntity } }) => { if (hurtEntity.typeId === ALTAR && cause === EntityDamageCause.entityAttack) system.run(() => pickUp(damagingEntity, hurtEntity)); }); // zweiter Weg, falls das Spiel Schläge auf Unverwundbare nicht als Treffer meldet
/** Schleichen am Altar geht auch: Ob das Spiel einen Klick auf eigene Wesen immer meldet, ist nicht dokumentiert. */
const crouched = new Set();
function altars() {
  each(p => {
    if (watching.has(p.id)) crouched.add(p.id); // Schleichen beendet hier die Kamerafahrt
    else if (!p.isSneaking) crouched.delete(p.id);
    else if (!crouched.has(p.id)) { crouched.add(p.id); const altar = p.dimension.getEntities({ type: ALTAR, location: p.location, maxDistance: 2.2 })[0]; if (altar) listen(p, altar); }
    if (!counting() && p.getDynamicProperty(PAID) && alive(p)) { p.setDynamicProperty(PAID, undefined); give(p, [[IRON, PRICE]]); chat(p, t("or_back")); }
    const number = Number(p.getDynamicProperty(QUEST) ?? 0); if (system.currentTick % 40 < 10 && p.getDynamicProperty(CALLED) !== number && QUESTS[number]?.done(p)) { p.setDynamicProperty(CALLED, number); chat(p, t("altar_ready")); }
  });
}
system.runInterval(() => { for (const step of [meteors, altars]) try { step(); } catch (e) { console.warn("Voyager-Spielanfang: " + e); } }, 10);

// Test-Befehle: /scriptevent voyager:schnuppe   lässt sofort eine Sternschnuppe fallen, auch am Tag
//               /scriptevent voyager:orvan      ruft Orvan vor dir, auch am Tag und ohne Altar
system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity: p }) => { if (!(p instanceof Player)) return; if (id === "voyager:schnuppe") shoot(p); if (id === "voyager:orvan") callOrvan(offset(p.location, 0, 0, 3), p); });
