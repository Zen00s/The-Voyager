// @ts-check
// Orvan, der Zähler: Mini-Boss in der Oberwelt, gerufen am Altar der Zählung. Eigene kleine Kampflogik, weil engine.js nur im Multiversum arbeitet.
// Kniff: Er ist nur ein Schatten. Voll verwundbar ist er allein im Licht der Sterne, die er selbst vom Himmel holt.
import { world, system, EasingType, EntityDamageCause } from "@minecraft/server";
import { empowered } from "./gear.js";
import { battles, fury, haste, toughness, victory } from "./progress.js";
import { TAU, WARN, KILL_CAUSES, alive, cataclysm, chat, cinematic, circle, decal, flat, hud, impact, offset, particle, pick, push, shake, soundAt, t, telegraph, title, wait, watching, yawTo } from "./lib.js";
import { mood, places, shuffle } from "./engine.js";
import { PLANTS } from "./plants.js";

/** @typedef {import("@minecraft/server").Player} Player @typedef {import("@minecraft/server").Vector3} Vector3 */
const TYPE = "voyager:orvan", HP = 200, RANGE = 30, LEASH = 28, EYES = 3.6, GONE = 600; // GONE: so viele Ticks ohne Gegner, dann verschwindet er
const DARK = 0.2, MAX_HIT = 30, LIGHT_R = 3.6, LIGHT_LIFE = 260, LIGHT_HITS = 3, MAX_LIGHTS = 2; // DARK: Anteil des Schadens außerhalb des Lichts. Jeder Lichtkreis hält 3 Treffer je Mitspieler, dann braucht es den nächsten
const GOLD = { red: 1, green: 0.85, blue: 0.45 }, PALE = { red: 0.7, green: 0.82, blue: 1 }, WHITE = { red: 1, green: 1, blue: 1 };
const POSES = ["call", "aim", "slam", "count", "death"]; // Reihenfolge wie in build/early.js
/** Der laufende Kampf; es gibt höchstens einen. @type {any} */ let f;

export const counting = () => !!f;
export const inFight = p => !!f && p.dimension.id === f.d.id && flat(p.location, f.C) < RANGE && Math.abs(p.location.y - f.C.y) < 30;
battles.push(counting); places.push(inFight);
/** @returns {Player[]} */ const fighters = () => f.d.getPlayers().filter(p => inFight(p) && alive(p));
const sound = (id, pos, pitch = 1, volume = 4) => soundAt(f.d, id.includes(".") ? id : "voyager." + id, pos, pitch, volume);
const act = name => f.boss.setProperty("voyager:pose", POSES.indexOf(name) + 1);
const speak = key => fighters().forEach(p => chat(p, t(key))), warn = key => fighters().forEach(p => hud(p, t(key)));
const head = () => offset(f.boss.location, 0, EYES, 0);
const LEAVES = [...PLANTS].filter(id => id.includes("leaves"));
/** Bodenhöhe in der Nähe von `y`: Das Gelände ist hier nicht eben. Gesucht wird knapp über den Füßen, damit kein Dach als Boden gilt, nur im Hang weiter oben; Laub zählt nie. */
function floor(x, z, y) { try { const from = f.d.getBlock({ x, y: y + 2, z }), open = !from || from.isAir || from.isLiquid || PLANTS.has(from.typeId), b = f.d.getBlockBelow({ x, y: y + (open ? 2 : 6), z }, { maxDistance: 18, includePassableBlocks: false, includeLiquidBlocks: true, excludeTypes: LEAVES }); return b ? b.y + 1 : y; } catch { return y; } }
const onFloor = pos => ({ x: pos.x, y: floor(pos.x, pos.z, pos.y), z: pos.z });
const leash = pos => { const d = flat(pos, f.C), k = d > LEASH ? LEASH / d : 1; return { x: f.C.x + (pos.x - f.C.x) * k, y: pos.y, z: f.C.z + (pos.z - f.C.z) * k }; };
const around = (pos, r) => { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; return leash(offset(pos, Math.cos(a) * d, 0, Math.sin(a) * d)); };
const lightAt = pos => f.lights.find(l => l.hits > 0 && flat(l, pos) < l.r && Math.abs(l.y - pos.y) < 6), lit = pos => !!lightAt(pos);
const hurt = (p, amount) => p.applyDamage(Math.min(19, Math.round(amount * fury())), { cause: EntityDamageCause.entityAttack, damagingEntity: f.boss }); // normaler Angriff: Rüstung hilft, anders als bei den großen Bossen
/** Ein Stern fällt auf den Warnkreis und bleibt als Lichtkreis liegen. */
function drop(pos, delay, dmg, r = 3) { const at = onFloor(leash(pos)); telegraph(at, r, delay, f.d); f.marks.push({ ...at, at: f.tick + delay, r, dmg }); }

const ATTACKS = {
  /** Er holt Sterne herunter: ausweichen, danach ist jeder Einschlag ein Lichtkreis. */
  *stars() {
    f.hold = f.boss.location; act("call"); sound("charge", head(), 1.5); yield* wait(12);
    for (let k = 0; k < 2 + f.phase; k++) { for (const p of fighters()) drop(p.location, 32, 9); drop(around(f.boss.location, 9), 38, 9); yield* wait(16); }
    yield* wait(26);
  },
  /** Fernrohr: gebündeltes Sternenlicht auf einer angekündigten Bahn, ab Phase 2 drei Bahnen. */
  *beam() {
    const target = pick(fighters()); if (!target) return; const o = f.hold = { ...f.boss.location }; f.yaw = yawTo(o, target.location); act("aim"); warn("or_beam"); sound("charge", head(), 1.9);
    const a = (f.yaw + 90) * Math.PI / 180, rays = (f.phase ? [-0.5, 0, 0.5] : [0]).map(k => ({ x: Math.cos(a + k), z: Math.sin(a + k) }));
    const path = rays.map(ray => { let y = o.y; return Array.from({ length: 13 }, (_, i) => { const at = offset(o, ray.x * (i * 1.8 + 1), 0, ray.z * (i * 1.8 + 1)); y = floor(at.x, at.z, y); return { ...at, y }; }); });
    for (const at of path.flat()) decal("lane", offset(at, 0, 0.12, 0), 1.5, 26, WARN, f.d); yield* wait(26);
    sound("beam", head(), 1.5, 5); for (const at of path.flat()) { decal("flare", offset(at, 0, 1.2, 0), 1.7, 12, PALE, f.d); particle("beam", offset(at, 0, 1, 0), WHITE, f.d); }
    for (const p of fighters()) if (path.some(line => line.some(at => flat(at, p.location) < 1.45 && Math.abs(at.y - p.location.y) < 3))) { hurt(p, 11); shake(p, 0.5, 0.4); }
    yield* wait(14);
  },
  /** Stabstoß um sich herum: kurz zurückweichen. */
  *slam() {
    const at = onFloor(f.boss.location); f.hold = { ...at }; act("slam"); telegraph(at, 5, 22, f.d); sound("leap", at, 0.8); yield* wait(22);
    impact(at, 5, PALE, f.d); sound("impact", at, 1.2, 5); for (const p of fighters()) if (flat(p.location, at) < 5 && Math.abs(p.location.y - at.y) < 4) { hurt(p, 11); push(p, at, 1.3, 0.45); shake(p, 0.6, 0.4); }
    yield* wait(16);
  },
  /** Die Zählung (ab Phase 2): Wer bei null nicht im Licht steht, wird getroffen. Vorher fällt für jeden ein Stern in der Nähe. */
  *count() {
    const asked = new Set(fighters().map(p => p.id)); // wer erst später dazukommt, hatte keinen eigenen Stern
    f.hold = f.boss.location; act("count"); warn("or_count"); sound("clock", head(), 0.8, 6); for (const p of fighters()) drop(around(p.location, 5), 26, 5); yield* wait(32);
    f.safe = true; for (const l of f.lights) l.until = Math.max(l.until, f.tick + 110); // bis null erlischt kein Licht
    for (const n of ["3", "2", "1"]) { for (const p of fighters()) { p.onScreenDisplay.setTitle("§b" + n, { fadeInDuration: 0, stayDuration: 16, fadeOutDuration: 4 }); if (!lit(p.location)) hud(p, t("or_count")); } sound("heartbeat", head(), 1.2); yield* wait(20); }
    cataclysm(f.boss.location, 18, PALE, f.d); sound("nova", head(), 1.6, 5); for (const p of fighters()) if (asked.has(p.id) && !lit(p.location)) { hurt(p, 16); shake(p, 1, 0.8); } f.safe = false; yield* wait(24);
  },
};
/** Auftritt: Ein Stern nach dem anderen geht auf, dann steigt ein Schatten hinter dem Altar hoch. */
function* arrive(first) {
  const { C } = f, at = f.hold; act("call"); if (first.length) speak("or_say1");
  for (let i = 0; i < 9; i++) { const a = (i - 4) / 4; if (i !== 5) particle("flash", offset(C, a * 7, 11 - a * a * 3, 0), PALE, f.d); sound("note.bell", C, 0.7 + i * 0.09, 3); yield* wait(first.length ? 8 : 3); }
  act("slam"); yield* wait(22); impact(at, 6, PALE, f.d); cataclysm(at, 12, PALE, f.d); sound("roar", at, 1.5, 5); for (const p of fighters()) { title(p, t("or_name"), t("or_nameS")); shake(p, 0.8, 0.8); } yield* wait(first.length ? 34 : 20); warn("or_hint"); yield* wait(20);
}
function* change() { f.hold = f.boss.location; act("count"); speak("or_say2"); for (const p of fighters()) { title(p, t("or_p1"), t("or_p1S")); p.addEffect("resistance", 60, { amplifier: 4, showParticles: false }); shake(p, 0.8, 1); } sound("shatter", head(), 0.7, 5); cataclysm(f.boss.location, 14, PALE, f.d); yield* wait(50); yield* ATTACKS.count(); }

/** @param {Vector3} C Mitte, üblicherweise der Altar @param {Player} caller */
export function callOrvan(C, caller) {
  if (f) return false; const d = caller.dimension, dx = C.x - caller.location.x, dz = C.z - caller.location.z, n = Math.hypot(dx, dz) || 1;
  f = { C: { ...C }, d, phase: 0, tick: 0, empty: 0, cooldown: 20, bag: [], last: "", marks: [], lights: [], team: new Set(), hint: 0, errors: 0, y: C.y };
  d.getEntities({ type: TYPE }).forEach(o => o.remove()); // Rest eines Kampfes, den /reload unterbrochen hat
  const at = f.hold = onFloor(offset(C, dx / n * 5, 0, dz / n * 5)); try { f.boss = d.spawnEntity(TYPE, at); } catch (e) { f = undefined; throw e; }
  const here = fighters(), first = here.filter(p => !p.getDynamicProperty("voyager:seen_orvan") && !watching.has(p.id)); here.forEach(p => p.addEffect("resistance", 160, { amplifier: 4, showParticles: false }));
  if (first.length) { first.forEach(p => p.setDynamicProperty("voyager:seen_orvan", true)); const v = (side, up, back) => offset(C, -dx / n * back - dz / n * side, up, -dz / n * back + dx / n * side), top = offset(C, 0, 9, 0), face = offset(at, 0, EYES, 0);
    cinematic(first, v(3, 1.6, 8), top, [[58, v(-2, 2.4, 10), top, EasingType.InOutSine], [26, v(1, 3, 3), face, EasingType.InOutCubic], [34, v(0, 3.4, 1), face, EasingType.Linear]]); }
  f.job = arrive(first); return true;
}
function next() { const can = f.phase ? ["stars", "beam", "slam", "stars", "count"] : ["stars", "beam", "slam"]; if (!f.bag.length) { f.bag = shuffle([...can]); if (f.bag.at(-1) === f.last) f.bag.reverse(); } if (!f.lights.length && f.last !== "stars") return "stars"; return f.bag.pop(); } // ohne Licht kommen immer zuerst Sterne: sonst wäre er unverwundbar
function rest() { f.job = f.hold = f.yaw = undefined; act("idle"); }
/** Niemand mehr da oder sein Chunk ist weg: Er verschwindet. Das Meteoreisen gibt early.js zurück, solange PAID beim Spieler steht. */
function vanish() { const { boss, d } = f; f = undefined; if (boss.isValid) { particle("flash", offset(boss.location, 0, 2, 0), PALE, d); boss.remove(); } }
export const PAID = "voyager:orvan_paid";
/** Beute sofort beim letzten Treffer: Wer die Sterbeszene nicht zu Ende sieht, verliert nichts. */
function win() { for (const p of world.getAllPlayers()) if (f.team.has(p.id)) p.setDynamicProperty(PAID, undefined); victory("orvan", f.team); }

function strikes() {
  const struck = new Set();
  for (const m of f.marks) {
    const left = m.at - f.tick; if (left > 0) { if (left < 18) particle("beam", offset(m, left * 0.4, left * 1.3, 0), GOLD, f.d); continue; }
    impact(m, m.r, GOLD, f.d); sound("strike", m, 1.5, 3); for (const p of fighters()) if (!struck.has(p.id) && flat(p.location, m) < m.r && Math.abs(p.location.y - m.y) < 4) { struck.add(p.id); hurt(p, m.dmg); }
    f.lights.push({ x: m.x, y: m.y, z: m.z, r: LIGHT_R, until: f.tick + LIGHT_LIFE, hits: LIGHT_HITS * fighters().length }); if (f.lights.length > MAX_LIGHTS + fighters().length) f.lights.shift();
  }
  f.marks = f.marks.filter(m => f.tick < m.at); f.lights = f.lights.filter(l => f.tick < l.until && l.hits > 0);
  for (const l of f.lights) { const left = l.until - f.tick; if (left % 20 === 0) { decal("pool", offset(l, 0, 0.12, 0), l.r, 30, GOLD, f.d); decal("pillar", offset(l, 0, 9, 0), 0.7, 26, GOLD, f.d); } if (left % 10 === 0) circle(l, l.r, 14, left < 60 || l.hits < 2 ? PALE : GOLD, l.y + 0.2, f.d); }
}
function tick() {
  if (!f.boss.isValid) return f.dying ? died() : vanish(); if (f.dying) return ending(); const here = fighters(), b = f.boss, pos = b.location;
  if (!here.length) { b.clearVelocity(); if (++f.empty > GONE) vanish(); return; } f.empty = 0; f.tick++; here.forEach(p => f.team.add(p.id));
  if (f.tick % 40 === 1) for (const p of here) { p.addEffect("night_vision", 300, { showParticles: false }); mood(p, "guardian", "realm_warden"); }
  if (!f.phase && b.getComponent("minecraft:health").currentValue <= HP / 2) { f.phase = 1; f.marks = []; f.bag = []; rest(); f.job = change(); }
  const target = here.sort((p, q) => flat(p.location, pos) - flat(q.location, pos))[0], away = Math.max(0.1, flat(target.location, pos)), near = away > 2.2 ? (away - 2.2) / away : 0; // folgt dicht genug, um ihn ins Licht zu locken
  const goal = f.hold ?? leash({ x: pos.x + (target.location.x - pos.x) * near, y: target.location.y, z: pos.z + (target.location.z - pos.z) * near }); if (f.tick % 5 === 0) f.y = floor(goal.x, goal.z, goal.y);
  const want = { x: goal.x - pos.x, y: f.y - pos.y, z: goal.z - pos.z }, len = Math.hypot(want.x, want.y, want.z), k = len > 0.01 ? Math.min(f.phase ? 0.24 : 0.19, len * 0.2) / len : 0, v = b.getVelocity();
  b.applyImpulse({ x: want.x * k - v.x, y: want.y * k - v.y, z: want.z * k - v.z }); b.setRotation({ x: 0, y: f.yaw ?? yawTo(pos, target.location) });
  if (f.job) { if (f.job.next().done) { rest(); f.cooldown = (f.phase ? 26 : 40) * haste(); } } else if (--f.cooldown <= 0) { f.last = next(); f.job = ATTACKS[f.last](); }
  if (f.tick % 4 === 0) particle(lit(pos) ? "sparks" : "glow", offset(pos, Math.random() * 1.6 - 0.8, Math.random() * EYES, Math.random() - 0.5), lit(pos) ? GOLD : PALE, f.d); strikes();
}
// ---------- Treffer und Tod ----------
world.beforeEvents.entityHurt.subscribe(e => {
  if (e.hurtEntity.typeId !== TYPE || KILL_CAUSES.includes(e.damageSource.cause)) return; const by = e.damageSource.damagingEntity;
  if (!f || f.dying || e.hurtEntity.id !== f.boss.id || by?.typeId !== "minecraft:player" || e.damageSource.cause === EntityDamageCause.thorns || !inFight(by) || watching.has(by.id)) { e.cancel = true; return; }
  const light = lightAt(f.boss.location), bright = !!light, left = Math.min(MAX_HIT, empowered(e)) * (bright ? 1 : DARK) / toughness(fighters().length), now = system.currentTick, fight = f;
  if (left >= f.boss.getComponent("minecraft:health").currentValue) { e.cancel = true; system.run(() => { if (f === fight) fall(); }); return; } e.damage = left;
  system.run(() => { if (f !== fight || !f.boss.isValid) return; if (light) { if (!f.safe && --light.hits === 0) { particle("flash", offset(light, 0, 0.6, 0), GOLD, f.d); sound("beacon.deactivate", light, 1.6, 2); } particle("sparks", offset(f.boss.location, 0, 2.4, 0), GOLD, f.d); sound("shatter", f.boss.location, 1.8, 1.5); } else if (by.isValid && now >= f.hint) { f.hint = now + 60; hud(by, t("or_dark")); sound("blink", f.boss.location, 1.4, 1.5); } });
});
function fall() {
  if (f.dying || !f.boss.isValid) return; f.marks = []; rest(); f.dying = 1; act("death"); win(); f.hold = { ...f.boss.location }; const b = f.boss.location, here = fighters(), a = (f.boss.getRotation().y + 90) * Math.PI / 180, at = (r, y, w) => offset(b, Math.cos(a + w) * r, y, Math.sin(a + w) * r);
  here.forEach(p => p.addEffect("resistance", 260, { amplifier: 4, showParticles: false })); sound("death", head(), 1.4, 5);
  cinematic(here, at(5, 2.4, 0.5), head(), [[50, at(4, 3, 0.1), head(), EasingType.InOutSine], [50, at(6, 2, -0.3), offset(b, 0, 5, 0), EasingType.InOutCubic], [70, at(10, 1.8, -0.5), offset(b, 0, 9, 0), EasingType.InOutSine]]);
}
/** Er findet den fehlenden Stern: sich selbst. */
function ending() {
  const b = f.boss, i = f.dying++, at = b.location; b.clearVelocity(); if (i === 40) speak("or_say3");
  if (i === 84) { b.setProperty("voyager:full", 1); sound("note.bell", at, 1.9, 5); particle("flash", offset(at, 0, 5.8, 0), WHITE, f.d); }
  if (i > 90 && i % 2 === 0) for (let k = 0; k < 2; k++) particle("rise", offset(at, Math.random() * 1.6 - 0.8, Math.random() * 3, Math.random() * 0.6 - 0.3), k ? PALE : GOLD, f.d); // die Robe löst sich in Sterne auf
  if (i === 160) { cataclysm(at, 14, GOLD, f.d); sound("star", at, 1.2, 6); died(); }
}
function died(keep = false) {
  if (!f.dying) win(); const { boss, d } = f, here = d.getPlayers().filter(inFight); f = undefined; if (!keep && boss.isValid) boss.remove();
  for (const p of here) title(p, t("or_win"), t("or_winS"));
}
world.afterEvents.entityDie.subscribe(({ deadEntity }) => { if (f && deadEntity.id === f.boss.id) died(true); }); // /kill: Er stirbt schon von selbst
system.runInterval(() => { if (f) try { tick(); } catch (e) { console.warn("Orvan: " + e); if (f && ++f.errors > 40) vanish(); } }, 1); // ein Dauerfehler darf den Altar nicht für immer sperren
