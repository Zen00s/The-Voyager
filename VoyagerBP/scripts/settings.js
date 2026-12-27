// /settings: Jeder Spieler wählt für sich, ob die Mod Deutsch oder Englisch spricht.
import { system, CommandPermissionLevel } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { t, chat, LANGUAGE } from "./lib.js";
import { open, register } from "./debug.js";

const LANGUAGES = [["de", "Deutsch"], ["en", "English"]];
async function show(p) {
  const form = new ActionFormData().title(t("set_title", p)).body(t("set_body", p)); LANGUAGES.forEach(([id, name]) => form.button((p.getDynamicProperty(LANGUAGE) === id ? "§2✔ §r" : "") + name));
  const pick = LANGUAGES[(await open(p, form))?.selection ?? -1]; if (!pick || !p.isValid) return;
  p.setDynamicProperty(LANGUAGE, pick[0]); chat(p, t("set_done"));
}
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => register(customCommandRegistry, "settings", CommandPermissionLevel.Any, show));
