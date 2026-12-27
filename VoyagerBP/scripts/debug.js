// Debug-Menü: /voyager:debug schaltet Tore und Standbilder im Palast, unabhängig vom echten Fortschritt.
import { system, CommandPermissionLevel, CustomCommandStatus, Player } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { t, release, chat } from "./lib.js";
import { locked, shown, switches, setSwitches, SHARDS } from "./progress.js";

const GATES = ["warden", "tides", "elaria", "firststar", ...SHARDS, "human", "above"], STATUES = ["warden", "tides", "voyager", "king", "elaria", "firststar", "princess", "globe"];
const all = (ids, on) => Object.fromEntries(ids.map(id => [id, on]));

/** Solange der Chat noch offen ist, lehnt das Spiel Menüs ab: kurz darauf noch einmal versuchen. */
export async function open(p, form) {
  for (let i = 0; i < 40 && p.isValid; i++) { const answer = await form.show(p); if (answer.cancelationReason !== "UserBusy") return answer.canceled ? undefined : answer; await new Promise(done => system.runTimeout(() => done(undefined), 5)); }
}
async function choose(p, title, ids, label, isOn, save) {
  const before = ids.map(isOn), form = new ModalFormData().title(t(title, p)); ids.forEach((id, i) => form.toggle(label(id), { defaultValue: before[i] }));
  const answer = await open(p, form.submitButton(t("dbg_save", p))); if (!answer) return; const changed = ids.map((id, i) => [id, answer.formValues[i] === true]).filter(([, on], i) => on !== before[i]);
  save(Object.fromEntries(changed)); chat(p, t("dbg_done"));
}
async function menu(p) {
  const answer = await open(p, new ActionFormData().title(t("dbg_title", p)).body(t("dbg_body", p)).button(t("dbg_gates", p)).button(t("dbg_statues", p)).button(t("dbg_on", p)).button(t("dbg_off", p)).button(t("dbg_auto", p)).button(t("dbg_camera", p))); if (!answer) return; const now = switches();
  switch (answer.selection) {
    case 0: return choose(p, "dbg_gates", GATES, id => t("gate_" + id, p), id => !locked(id), more => setSwitches({ ...now, gates: { ...now.gates, ...more } }));
    case 1: return choose(p, "dbg_statues", STATUES, id => t("statue_" + id, p), shown, more => setSwitches({ ...now, statues: { ...now.statues, ...more } }));
    case 2: case 3: { const on = answer.selection === 2; setSwitches({ gates: all(GATES, on), statues: all(STATUES, on) }); break; }
    case 4: setSwitches(undefined); break;
    case 5: release(p);
  }
  chat(p, t("dbg_done"));
}
const start = (p, show) => { if (p instanceof Player) system.run(() => { show(p).catch(e => console.error("Menü: " + e)); }); };
/** Meldet einen Befehl an, der ein Menü öffnet. Er geht ohne Cheats. */
export function register(registry, name, permissionLevel, show) {
  try { registry.registerCommand({ name: "voyager:" + name, description: "The Voyager: " + name, permissionLevel, cheatsRequired: false }, ({ sourceEntity }) => { start(sourceEntity, show); return { status: CustomCommandStatus.Success }; }); } catch (e) { console.warn(`Befehl ${name}: ` + e); }
}
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => register(customCommandRegistry, "debug", CommandPermissionLevel.GameDirectors, menu));
system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => { if (id === "voyager:debug") start(sourceEntity, menu); }); // Ersatzweg, braucht Cheats
