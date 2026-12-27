// Der Globus im Sternenpalast: erst die Herausforderung (Mensch, dann der Namenlose), danach gehört die Welt dem Sieger.
import { world, system, WeatherType } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { t, travel, watching, chat, speak } from "./lib.js";
import { open } from "./debug.js";
import { isBeaten, locked, switches } from "./progress.js";
import { human } from "./human.js"; import { above } from "./above.js";

const PEACE = "voyager:no_monsters", LIMIT = 29000000, over = () => world.getDimension("overworld");
/** Wer den Namenlosen besiegt hat. Im Debug-Menü eingeschaltet, gehört er jedem. */
export const owns = p => !!p.getDynamicProperty("voyager:won_above") || switches().statues.globe === true;
const busy = new Set();
export function touch(p) {
  if (busy.has(p.id) || watching.has(p.id)) return; if (!owns(p)) return void (isBeaten("human") && !locked("above") ? above : human).enter(p);
  busy.add(p.id); menu(p).catch(e => console.error("Globus: " + e)).finally(() => busy.delete(p.id));
}
const ask = async (p, body, options) => { const form = new ActionFormData().title(t("gl_title", p)).body(t(body, p)); options.forEach(o => form.button(typeof o === "string" ? o : speak(p, o))); return (await open(p, form))?.selection ?? -1; };
/** @type {[string, number][]} */ const TIMES = [["gl_morning", 0], ["gl_noon", 6000], ["gl_evening", 12000], ["gl_night", 18000]];
/** @type {[string, WeatherType][]} */
const SKIES = [["gl_clear", WeatherType.Clear], ["gl_rain", WeatherType.Rain], ["gl_thunder", WeatherType.Thunder]];
async function menu(p) {
  const calm = world.getDynamicProperty(PEACE) === true;
  switch (await ask(p, "gl_body", [t("gl_time"), t("gl_weather"), t(calm ? "gl_mobs_on" : "gl_mobs_off"), t("gl_travel"), t("gl_again")])) {
    case 0: { const pick = TIMES[await ask(p, "gl_time", TIMES.map(x => t(x[0])))]; if (pick) { world.setTimeOfDay(pick[1]); chat(p, t("gl_done")); } break; }
    case 1: { const pick = SKIES[await ask(p, "gl_weather", SKIES.map(x => t(x[0])))]; if (pick) { over().setWeather(pick[1], 24000); chat(p, t("gl_done")); } break; }
    case 2: world.setDynamicProperty(PEACE, !calm); if (!calm) over().getEntities({ families: ["monster"] }).filter(hostile).forEach(e => e.remove()); for (const q of world.getAllPlayers()) chat(q, t(calm ? "gl_mobs_are_on" : "gl_mobs_are_off")); break;
    case 3: return journey(p);
    case 4: { const pick = [human, above][await ask(p, "gl_again", [t("gl_human"), t("gl_above")])]; if (pick && p.isValid) pick.enter(p); }
  }
}
async function journey(p) {
  const friends = world.getAllPlayers().filter(q => q.id !== p.id), n = await ask(p, "gl_travel", [t("gl_spawn"), t("gl_place"), ...friends.map(q => q.name)]); if (n < 0 || !p.isValid) return;
  if (n === 0) { const s = world.getDefaultSpawnLocation(); return land(p, s.x, s.z); }
  if (n > 1) { const q = friends[n - 2]; if (!q?.isValid || q.dimension.id !== over().id) return chat(p, t("gl_away")); const { x, y, z } = q.location; return travel(p, async () => { }, { x, y, z }, q.dimension, { x, y: y + 1, z: z + 4 }); } // Mitspieler im Bosskampf stört niemand
  const answer = await open(p, new ModalFormData().title(t("gl_place", p)).textField("X", "0").textField("Z", "0").submitButton(t("gl_go", p))); if (!answer || !p.isValid) return;
  const [x, z] = answer.formValues.map(v => String(v).trim() === "" ? NaN : Number(String(v).replace(",", "."))); if (![x, z].every(v => Math.abs(v) <= LIMIT)) return chat(p, t("gl_wrong")); return land(p, x, z);
}
/** Lädt das Ziel, sucht den obersten Block und setzt den Spieler sanft darauf ab. */
function land(p, x, z) {
  const spot = { x: Math.floor(x) + 0.5, y: 200, z: Math.floor(z) + 0.5 }, area = "voyager_go_" + p.id, areas = world.tickingAreaManager, look = { x: spot.x, y: 200, z: spot.z + 5 };
  const free = () => { if (areas.hasTickingArea(area)) areas.removeTickingArea(area); };
  return travel(p, async () => { free(); await areas.createTickingArea(area, { dimension: over(), from: { x: spot.x - 1, y: 0, z: spot.z - 1 }, to: { x: spot.x + 1, y: 0, z: spot.z + 1 } }); const top = over().getTopmostBlock({ x: spot.x, z: spot.z }); if (top) spot.y = top.y + 1; look.y = spot.y + 1; p.addEffect("fire_resistance", 300, { showParticles: false }); }, spot, over(), look).finally(() => system.runTimeout(free, 100));
}
// Monster abschalten gilt nur in der Oberwelt. Bosse, benannte Tiere und alles aus dieser Mod bleiben.
const hostile = e => !e.nameTag && !/^(voyager:|minecraft:(wither|warden|ender_dragon)$)/.test(e.typeId);
world.afterEvents.entitySpawn.subscribe(({ entity: e }) => { if (world.getDynamicProperty(PEACE) !== true || !e.isValid || e.dimension.id !== over().id || !hostile(e)) return; if (e.getComponent("minecraft:type_family")?.hasTypeFamily("monster")) e.remove(); });
