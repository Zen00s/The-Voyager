// Handschuh der Ursteine: sechs Kräfte. Benutzen löst aus, Schleichen + Benutzen wechselt den Stein.
import { world, system, EntityDamageCause } from "@minecraft/server";
import { t, alive, offset, particle, circle, push, soundAt, watching } from "./lib.js";
import { rgb } from "./engine.js";

const MODE = "voyager:glove", DAMAGE = 45, NEAR = 12, GLASS = "minecraft:light_blue_stained_glass";
const STONES = [["space", rgb(.25, .55, 1), 60], ["clock", rgb(.2, 1, .45), 300], ["soul", rgb(1, .55, .15), 240], ["power", rgb(.75, .3, 1), 120], ["mind", rgb(1, .95, .35), 400], ["reality", rgb(1, .15, .2), 160]].map(([name, color, cooldown]) => ({ name: String(name), color: /** @type {any} */ (color), cooldown: Number(cooldown) }));
const ready = new Map(), forget = playerId => { for (const k of ready.keys()) if (k.startsWith(playerId + "|")) ready.delete(k); }; world.afterEvents.playerLeave.subscribe(({ playerId }) => forget(playerId));
const foes = (p, r) => p.dimension.getEntities({ families: ["monster"], location: p.location, maxDistance: r });
const POWERS = {
  space(p, color) { // Raum: Sprung an den Punkt, auf den du blickst
    const from = p.getHeadLocation(), v = p.getViewDirection(), d = p.dimension; let best; for (let s = 2; s <= 20; s++) { const at = offset(from, v.x * s, v.y * s - 1.6, v.z * s), foot = d.getBlock(at), head = d.getBlock(offset(at, 0, 1, 0)); if (!foot?.isAir || !head?.isAir) break; best = at; }
    if (!best) return false; particle("flash", p.location, color, d); p.teleport(best); p.addEffect("slow_falling", 40, { showParticles: false }); particle("flash", best, color, d);
  },
  clock(p, color) { // Zeit: Alles um dich steht still, du selbst wirst schneller
    for (const e of foes(p, 16)) { e.addEffect("slowness", 100, { amplifier: 9 }); e.addEffect("weakness", 100, { amplifier: 3 }); } p.addEffect("speed", 120, { amplifier: 1 }); p.addEffect("haste", 120, { amplifier: 1 }); for (let r = 2; r <= 16; r += 2) system.runTimeout(() => { if (p.isValid) circle(p.location, r, 26, color, p.location.y + 0.3, p.dimension); }, r);
  },
  soul(p, color) { // Seele: zieht Lebenskraft aus den Monstern und heilt dich und deine Freunde
    const list = foes(p, NEAR); for (const e of list) { particle("rise", e.location, color, p.dimension); e.applyDamage(12, { cause: EntityDamageCause.magic, damagingEntity: p }); } for (const q of p.dimension.getPlayers({ location: p.location, maxDistance: NEAR })) if (alive(q)) { q.addEffect("instant_health", 1, { amplifier: 1, showParticles: false }); q.addEffect("regeneration", 80, { amplifier: Math.min(3, list.length), showParticles: false }); circle(q.location, 1.4, 12, color, q.location.y + 0.4, p.dimension); }
  },
  power(p, color) { // Macht: Druckwelle
    for (let r = 1; r <= 10; r++) system.runTimeout(() => { if (p.isValid) circle(p.location, r, 10 + r * 4, color, p.location.y + 0.4, p.dimension); }, r); for (const e of foes(p, 10)) { e.applyDamage(DAMAGE, { cause: EntityDamageCause.magic, damagingEntity: p }); try { push(e, p.location, 1.6, 0.7); } catch { /* lässt sich nicht schieben */ } }
  },
  mind(p, color) { p.addEffect("invisibility", 240, { showParticles: false }); p.addEffect("resistance", 240, { amplifier: 1, showParticles: false }); for (let k = 0; k < 14; k++) particle("glow", offset(p.location, Math.cos(k) * 1.2, k * 0.15, Math.sin(k) * 1.2), color, p.dimension); }, // Geist: Monster vergessen dich
  reality(p, color) { // Realität: eine Brücke aus Glas, die nach 12 Sekunden vergeht
    const v = p.getViewDirection(), n = Math.hypot(v.x, v.z) || 1, y = Math.floor(p.location.y + 0.01) - 1, d = p.dimension, made = new Map(); for (let s = 0; s < 16; s += 0.5) for (const w of [-0.7, 0, 0.7]) { const at = { x: Math.floor(p.location.x + v.x / n * s - v.z / n * w), y, z: Math.floor(p.location.z + v.z / n * s + v.x / n * w) }, key = `${at.x},${at.z}`; if (made.has(key)) continue; const b = d.getBlock(at); if (b?.isAir) { b.setType(GLASS); made.set(key, at); if (s % 2 === 0) particle("glow", offset(at, 0.5, 1.2, 0.5), color, d); } }
    if (!made.size) return false; system.runTimeout(() => { for (const at of made.values()) try { const b = d.getBlock(at); if (b?.typeId === GLASS) b.setType("minecraft:air"); } catch { /* nicht geladen */ } }, 240);
  },
};
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack.typeId !== "voyager:stone_glove" || watching.has(p.id) || !alive(p)) return; let mode = Number(p.getDynamicProperty(MODE) ?? 0) % STONES.length; const bar = key => p.onScreenDisplay.setActionBar(t(key));
  if (p.isSneaking) { mode = (mode + 1) % STONES.length; p.setDynamicProperty(MODE, mode); p.playSound("voyager.star", { volume: 0.5, pitch: 0.7 + mode * 0.12 }); return bar("glove_" + STONES[mode].name); }
  const s = STONES[mode], key = p.id + "|" + s.name, left = (ready.get(key) ?? 0) - system.currentTick; if (left > 0) return p.onScreenDisplay.setActionBar({ translate: "voyager.glove_wait", with: [String(Math.ceil(left / 20))] });
  let done; try { done = POWERS[s.name](p, s.color); } catch { done = false; /* Rand der Welt oder nicht geladen */ } if (done === false) return bar("glove_no"); ready.set(key, system.currentTick + s.cooldown); bar("glove_" + s.name); soundAt(p.dimension, "voyager.cast", p.location, 0.8 + mode * 0.1, 2);
});
