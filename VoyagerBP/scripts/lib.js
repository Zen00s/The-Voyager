// Gemeinsame Helfer für The Voyager (main.js) und den König (king.js).
import { world, system, MolangVariableMap, EntityDamageCause, EquipmentSlot, GameMode, Player } from "@minecraft/server";

/** Mitte der Voyager-Insel im Ende: zwischen Haupt- und Außeninseln ist nur Leere. */
export const ISLAND = { x: 500, y: 100, z: 500 };
export const WARN = { red: 1, green: .1, blue: .1 };
export const end = () => world.getDimension("the_end");
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const t = (key, p) => speak(p, { translate: "voyager." + key });
export const LANGUAGE = "voyager:lang";
/** Nachricht in der Sprache aus /settings: Jeder Text steht zusätzlich als de.voyager.… und en.voyager.… in den Sprachdateien. Ohne Wahl gilt die Sprache von Minecraft. */
export function speak(p, message) {
  const lang = p?.getDynamicProperty(LANGUAGE); if (!lang) return message;
  return message.rawtext ? { rawtext: message.rawtext.map(part => speak(p, part)) } : message.translate?.startsWith("voyager.") ? { ...message, translate: lang + "." + message.translate } : message;
}
export const hud = (p, message) => p.onScreenDisplay.setActionBar(speak(p, message));
export const chat = (p, message) => p.sendMessage(speak(p, message));
export function particle(id, pos, color = { red: 1, green: 1, blue: 1 }, dimension = end()) {
  const vars = new MolangVariableMap();
  vars.setColorRGB("variable.color", color);
  try { dimension.spawnParticle("voyager:" + id, pos, vars); } catch { /* Chunk nicht geladen: nur Optik */ }
}
export function circle(pos, radius, count, color, y = pos.y + 0.2, dimension = end()) {
  if (color === WARN) decal("danger", { ...pos, y }, radius, 12, WARN, dimension); // rote Warnkreise sind immer auch eine gefüllte Fläche
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2;
    particle("glow", { x: pos.x + Math.cos(a) * radius, y, z: pos.z + Math.sin(a) * radius }, color, dimension);
  }
}
/** Zeichen in beliebiger Größe aus build/fx.js: flach am Boden (rune, fill, danger, lane, hoop, shock, crack, pool) oder stehend (pillar, flare). */
export function decal(id, pos, radius, ticks, color, dimension = end()) {
  const vars = new MolangVariableMap(); vars.setColorRGB("variable.color", color); vars.setFloat("variable.radius", radius); vars.setFloat("variable.life", ticks / 20);
  try { dimension.spawnParticle("voyager:" + id, pos, vars); } catch { /* Chunk nicht geladen: nur Optik */ }
}
/** Ankündigung: Runenkreis in voller Größe, dessen Füllung wächst. Ist er voll, schlägt es ein. */
export function telegraph(pos, radius, ticks, dimension = end()) { const at = offset(pos, 0, 0.1, 0); decal("rune", at, radius, ticks, WARN, dimension); decal("fill", offset(at, 0, 0.04, 0), radius, ticks, WARN, dimension); }
/** Einschlag: Druckring, glühende Risse, Lichtsäule und Funken. */
export function impact(pos, radius, color, dimension = end()) { const at = offset(pos, 0, 0.12, 0); decal("shock", at, radius, 12, color, dimension); decal("crack", offset(at, 0, 0.04, 0), radius, 40, color, dimension); decal("pillar", offset(at, 0, 9, 0), Math.min(2.4, radius * 0.45), 11, color, dimension); particle("sparks", offset(at, 0, 0.6, 0), color, dimension); }
/** Druckwelle, Bild für einen Tick: geschlossener Lichtring mit Flammenwand. Mit `open(winkel)` bleibt eine Lücke. */
export function surge(c, radius, color, y, dimension = end(), open = undefined) {
  if (!open) decal("hoop", { x: c.x, y: y + 0.12, z: c.z }, radius, 5, color, dimension); const n = Math.min(64, Math.round(radius * 2.6) + 6);
  for (let i = 0; i < n; i++) { const a = i / n * TAU; if (!open?.(a)) decal("flare", { x: c.x + Math.cos(a) * radius, y: y + 0.55, z: c.z + Math.sin(a) * radius }, 0.8, 7, color, dimension); }
}
/** Gewaltige Entladung für Finale und stärkste Angriffe: Ringe laufen nacheinander nach außen, Lichtsäulen schießen hoch. */
export function cataclysm(c, radius, color, dimension = end()) {
  for (let k = 0; k < 6; k++) system.runTimeout(() => { const at = offset(c, 0, 0.15 + k * 0.03, 0), white = { red: 1, green: 1, blue: 1 }; decal("shock", at, radius * (0.25 + k * 0.15), 24, k % 2 ? white : color, dimension);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + k * 0.7, r = radius * (0.12 + k * 0.13), spot = offset(at, Math.cos(a) * r, 0, Math.sin(a) * r); decal("pillar", offset(spot, 0, 9, 0), 1.8, 18, i % 2 ? white : color, dimension); decal("crack", spot, 4, 60, color, dimension); particle("sparks", offset(spot, 0, 0.6, 0), color, dimension); } }, k * 5 + 1);
}
export const title = (p, main, sub) => p.onScreenDisplay.setTitle(speak(p, main), { fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 20, subtitle: speak(p, sub) });
export const alive = p => p.isValid && p.getGameMode() !== GameMode.Spectator && (p.getComponent("minecraft:health")?.currentValue ?? 0) > 0;
export const TAU = Math.PI * 2;
/** Fester Zufallswert je Position: die Insel sieht nach jedem Neuaufbau gleich aus. */
export const hash = (x, y, z = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
export const smooth = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), u = x - X, v = z - Z; return (hash(X, Z) * (1 - u) + hash(X + 1, Z) * u) * (1 - v) + (hash(X, Z + 1) * (1 - u) + hash(X + 1, Z + 1) * u) * v; };
export const watching = new Set(); // Spieler in einer Kamerafahrt: so lange zieht das Loch sie nicht ein
const scenes = new Map(), filmed = new Set(); // laufende Fahrt je Spieler; wer schon einmal gefilmt wurde
/** Gibt die Kamera frei. Mehrmals, weil Minecraft Kamerabefehle verschluckt, die mit anderen im selben Tick kommen (MCPE-173524): sonst bliebe sie für immer stehen. */
export function release(p) {
  scenes.delete(p.id); watching.delete(p.id);
  for (const delay of [0, 3, 11, 31, 61]) { const free = () => { if (p.isValid && !watching.has(p.id)) p.camera.clear(); }; if (delay) system.runTimeout(free, delay); else free(); }
}
world.afterEvents.playerSpawn.subscribe(({ player }) => { if (!watching.has(player.id)) release(player); });
world.afterEvents.playerDimensionChange.subscribe(({ player }) => { if (!watching.has(player.id)) release(player); });
world.afterEvents.playerLeave.subscribe(({ playerId }) => { scenes.delete(playerId); watching.delete(playerId); filmed.delete(playerId); });
system.runInterval(() => { for (const p of world.getAllPlayers()) if (filmed.has(p.id) && p.isSneaking && !watching.has(p.id)) { filmed.delete(p.id); release(p); } }, 10); // Notausgang: Schleichen
/** Spielt Kamera-Einstellungen [Dauer in Ticks, Position, Blickpunkt, Übergang] ab. Schleichen bricht für den jeweiligen Spieler ab. */
export function cinematic(players, start, facing, shots) {
  const viewers = new Set(players), scene = {}; // beginnt eine neue Fahrt, endet die alte still
  const show = (p, options) => p.camera.setCamera("minecraft:free", options);
  const drop = () => { for (const p of [...viewers]) if (p.isValid && scenes.get(p.id) !== scene) viewers.delete(p); }, stop = p => { viewers.delete(p); if (p.isValid) release(p); };
  for (const p of viewers) { scenes.set(p.id, scene); filmed.add(p.id); watching.add(p.id); show(p, { location: start, facingLocation: facing }); hud(p, t("skip")); }
  let time = 2;
  for (const [ticks, location, facingLocation, easeType] of shots) {
    system.runTimeout(() => { drop(); for (const p of viewers) if (p.isValid) show(p, { location, facingLocation, easeOptions: { easeTime: ticks / 20, easeType } }); }, time);
    time += ticks;
  }
  const watch = system.runInterval(() => {
    drop();
    for (const p of [...viewers]) if (!p.isValid || p.isSneaking || !alive(p)) stop(p);
    if ((time -= 2) > 0 && viewers.size) return;
    [...viewers].forEach(stop); system.clearRun(watch);
  }, 2);
}
export const offset = (base, x, y, z) => ({ x: base.x + x, y: base.y + y, z: base.z + z });

export const command = (p, line) => { try { p.runCommand(line); } catch { /* nur Optik */ } };
export const shake = (p, power, seconds) => command(p, `camerashake add @s ${power} ${seconds}`);
export function push(p, from, power, up) {
  const d = Math.max(0.1, flat(p.location, from));
  p.applyKnockback({ x: (p.location.x - from.x) / d * power, z: (p.location.z - from.z) / d * power }, up);
}
export function* wait(ticks) { for (let i = 0; i < ticks; i++) yield; }
export const pick = list => list[Math.floor(Math.random() * list.length)];
export const yawTo = (from, to) => Math.atan2(-(to.x - from.x), to.z - from.z) * 180 / Math.PI;
export const KILL_CAUSES = [EntityDamageCause.selfDestruct, EntityDamageCause.override, EntityDamageCause.none]; // damit /kill funktioniert
export const soundAt = (dimension, id, pos, pitch = 1, volume = 4) => { try { dimension.playSound(id, pos, { pitch, volume }); } catch { /* nur Ton */ } };
/** Streitkolbenschlag, egal ob als Sturzangriff oder normal. @param {import("@minecraft/server").EntityDamageSource} source */
export const isMace = ({ cause, damagingEntity: attacker }) => cause === EntityDamageCause.maceSmash || (attacker instanceof Player && attacker.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId === "minecraft:mace");

const REALM = "voyager:multiverse";
// Eigene, leere Dimension. Klappt das nicht, dient die Leere des Endes als Ersatz: dann funktioniert alles wie sonst auch.
system.beforeEvents.startup.subscribe(({ dimensionRegistry }) => { try { dimensionRegistry.registerCustomDimension(REALM); } catch (e) { console.warn("Multiversum-Dimension: " + e); } });
let home; export const realm = () => { if (!home) try { home = world.getDimension(REALM); } catch { home = world.getDimension("the_end"); } return home; };
/** Mit Blende an einen anderen Ort, sobald dort alles gebaut ist. */
export const travelling = new Set();
export async function travel(p, prepare, to, dimension, facing) {
  if (travelling.has(p.id)) return; travelling.add(p.id);
  try {
    p.camera.fade({ fadeColor: { red: 0.85, green: 0.8, blue: 1 }, fadeTime: { fadeInTime: 0.4, holdTime: 1.6, fadeOutTime: 1.2 } }); p.playSound("portal.travel", { volume: 0.4, pitch: 1.3 });
    await prepare(); if (!p.isValid) return;
    p.addEffect("slow_falling", 60, { showParticles: false }); p.teleport(to, { dimension, facingLocation: facing });
  } catch (e) { console.error("Portal: " + e); } finally { travelling.delete(p.id); }
}
