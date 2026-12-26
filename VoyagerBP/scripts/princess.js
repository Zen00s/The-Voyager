// Auftakt: Prinzessin Elaria erscheint jedem Spieler einmal in einer Vision hoch über der Oberwelt und bittet um Hilfe.
import { world, system, EasingType } from "@minecraft/server";
import { TAU, WARN, t, particle, circle, soundAt, title, alive, watching, cinematic, offset, shake, pick } from "./lib.js";

const SEEN = "voyager:princess", HEIGHT = 62, LENGTH = 630; // Höhe über dem Boden: der Himmelswürfel (±46) bleibt über den Bäumen und unter den Wolken
/** @type {[number, string?][]} */
const LINES = [[62, "pr_1"], [126, "pr_2"], [198, "pr_3"], [288, "pr_4"], [344, "pr_5"], [402, "pr_6"], [478, "pr_7"], [552, "pr_8"], [610, undefined]]; // ab Tick, passend zu PLEA in build/princess.js
const LIGHT = { red: .7, green: .85, blue: 1 }, GOLD = { red: 1, green: .82, blue: .45 }, WHITE = { red: 1, green: 1, blue: 1 };

/** @param {import("@minecraft/server").Player[]} players */
function vision(players, base) {
  const d = players[0].dimension, at = (x, y, z) => offset(base, x, y, z), spark = (id, pos, color) => particle(id, pos, color, d), sound = (id, pitch = 1, volume = 4) => soundAt(d, id, at(0, 2, 6), pitch, volume);
  const cast = {}, enter = (name, type, pos) => { cast[name] = d.spawnEntity("voyager:" + type, pos); cast[name].setRotation({ x: 0, y: 0 }); }, exit = name => { if (cast[name]?.isValid) cast[name].remove(); };
  try { enter("sky", "vision_sky", at(0, 19.2, 0)); } catch { return; } // Himmel noch nicht geladen: beim nächsten Mal
  let viewers = players; const face = at(0, 1.75, 0);
  for (const p of viewers) { p.setDynamicProperty(SEEN, true); p.addEffect("resistance", LENGTH + 40, { amplifier: 4, showParticles: false }); p.playMusic("voyager.princess", { fade: 0.5 }); p.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: { fadeInTime: 0, holdTime: 0.6, fadeOutTime: 1.6 } }); }
  cinematic(viewers, at(-7, 7, 24), at(0, 2, 0), [
    [58, at(1.5, 1.9, 5.5), at(0, 1.3, 0), EasingType.InOutSine],       // durch die Sterne auf sie zu
    [66, at(1.4, 1.8, 3.3), face, EasingType.InOutSine],
    [70, at(-2.6, 2.1, 4.2), at(0, 1.4, 0), EasingType.InOutSine],      // um sie herum
    [22, at(3.2, 2.6, 6.5), at(-6, 3.6, -14), EasingType.InOutCubic],   // The Voyager taucht hinter ihr auf
    [66, at(2.4, 2.4, 5.6), at(-6, 4, -14), EasingType.Linear],
    [22, at(-4.2, 1.2, 7), at(6, 5.5, -18), EasingType.InOutCubic],     // der König
    [92, at(-3.4, 1, 6), at(6, 6.5, -18), EasingType.Linear],
    [24, at(-1.6, 1.8, 3.8), at(0, 1.5, 0), EasingType.InOutCubic],     // zurück zu ihr
    [50, at(-0.8, 1.8, 3.2), face, EasingType.InOutSine],
    [78, at(0, 1.8, 2.3), at(0, 1.7, 0), EasingType.InOutSine],         // ganz nah: "Bitte hilf uns"
    [14, at(1.5, 1.4, 5), at(0, 2.2, 0), EasingType.OutExpo],           // sie wird entdeckt
    [68, at(3, 3, 13), at(0, 3, 0), EasingType.InSine],
  ]);
  let i = 0; const run = system.runInterval(() => {
    i++; const left = viewers.filter(p => p.isValid && watching.has(p.id)); for (const p of viewers) if (!left.includes(p) && p.isValid) farewell(p); viewers = left;
    if (!viewers.length || i > LENGTH + 20) { system.clearRun(run); viewers.forEach(farewell); return Object.keys(cast).forEach(exit); }
    const [from, line] = LINES.findLast(([tick]) => i >= tick) ?? []; if (line && (i - from) % 20 === 0) viewers.forEach(p => p.onScreenDisplay.setActionBar(t(line)));
    if (i < 20) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i * 0.25, r = 6 * (1 - i / 20); spark("beam", at(Math.cos(a) * r, 1 + r * 0.5, Math.sin(a) * r), k % 2 ? LIGHT : GOLD); } // Sterne sammeln sich
    if (i === 20) { enter("princess", "princess", base); spark("flash", at(0, 1.5, -1), LIGHT); sound("voyager.star", 0.8); }
    if (i === 44) viewers.forEach(p => title(p, t("pr_name"), t("pr_nameS")));
    if (i < 580 && i % 5 === 0) spark("glow", at(Math.random() * 6 - 3, Math.random() * 3.5, Math.random() * 6 - 4), pick([LIGHT, GOLD]));
    if (i === 192) { enter("voyager", "shade_voyager", at(-7, -2, -15)); spark("flash", at(-7, 3, -14), { red: .7, green: .3, blue: 1 }); sound("voyager.roar", 0.8, 3); viewers.forEach(p => shake(p, 0.3, 1.2)); }
    if (i === 280) { enter("king", "shade_king", at(8, -4, -20)); spark("flash", at(8, 5, -18), GOLD); sound("voyager.arrive", 0.8, 3); viewers.forEach(p => shake(p, 0.4, 1.5)); }
    if (i === 398) for (const [name, x, z] of [["voyager", -7, -14], ["king", 8, -18]]) { exit(name); spark("flash", at(x, 4, z), WHITE); }
    if (i === 550) { sound("voyager.roar", 0.55, 5); if (cast.sky.isValid) cast.sky.setProperty("voyager:phase", 1); viewers.forEach(p => shake(p, 0.5, 2.5)); }
    if (i > 550 && i < 600 && i % 2 === 0) circle(at(0, 0, 0), 12 - (i - 550) * 0.22, 18, WARN, base.y + 1.5, d);
    if (i === 590) { spark("flash", at(0, 2, 0), LIGHT); sound("voyager.shatter", 1.2); } // sie zerfällt in Sternenlicht
    if (i > 588 && i < 612) for (let k = 0; k < 3; k++) spark("rise", at(Math.random() * 3 - 1.5, 1 + Math.random() * 2, Math.random() * 3 - 1.5), pick([LIGHT, GOLD, WHITE]));
    if (i === LENGTH - 24) viewers.forEach(p => p.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: { fadeInTime: 1, holdTime: 0.4, fadeOutTime: 1.2 } }));
  }, 1);
}
const farewell = p => { p.stopMusic(); p.sendMessage(t("pr_quest")); };

/** Stelle hoch über dem Spieler; undefined, solange er unter der Erde oder nicht in der Oberwelt ist. */
function stage(p) {
  if (p.dimension.id !== "minecraft:overworld" || watching.has(p.id) || !alive(p)) return;
  const x = Math.floor(p.location.x), z = Math.floor(p.location.z), top = p.dimension.getTopmostBlock({ x, z }); if (!top || p.location.y < top.y - 12) return;
  return { x: x + 0.5, y: Math.min(270, Math.max(top.y, Math.floor(p.location.y)) + HEIGHT), z: z + 0.5 };
}
// Erst wenn der Spieler sich umsieht, ist sein Ladebildschirm sicher vorbei. Wer dann in der Nähe steht, sieht die Vision gemeinsam.
const looks = new Map(); world.afterEvents.playerLeave.subscribe(({ playerId }) => { looks.delete(playerId); });
system.runInterval(() => {
  const ready = world.getAllPlayers().filter(p => { if (p.getDynamicProperty(SEEN)) return false; const { x, y } = p.getRotation(), look = x + " " + y; if (!looks.has(p.id)) looks.set(p.id, look); return looks.get(p.id) !== look; });
  for (const p of ready) try {
    const base = !p.getDynamicProperty(SEEN) && stage(p); if (base) vision(ready.filter(q => !q.getDynamicProperty(SEEN) && stage(q) && Math.hypot(q.location.x - base.x, q.location.z - base.z) < 32), base);
  } catch (e) { console.warn("Vision: " + e); }
}, 20);
// Test-Befehl: /scriptevent voyager:prinzessin  (noch einmal ansehen)
system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
  if (id !== "voyager:prinzessin") return; const p = world.getAllPlayers().find(q => q.id === sourceEntity?.id), base = p && stage(p); if (base) vision([p], base);
});
