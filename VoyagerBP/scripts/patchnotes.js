// /patchnotes: zeigt jedem Spieler, was in welcher Version neu war. Die Texte stehen in build/patchnotes.js.
import { system, CommandPermissionLevel } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { t } from "./lib.js";
import { open, register } from "./debug.js";

const VERSIONS = ["3.5.0", "3.4.0", "3.3.1", "3.3.0", "3.2.1", "3.2.0", "3.1.0", "3.0.3", "3.0.2", "3.0.1", "3.0.0", "2.2", "2.1.0", "2.0.0", "1.6.0", "1.5.0", "1.4.0", "1.3.0", "1.2", "1.1", "1.0"];
async function show(p) {
  for (;;) {
    const list = new ActionFormData().title(t("pn_title", p)).body(t("pn_body", p)); VERSIONS.forEach(v => list.button("v" + v)); const answer = await open(p, list), version = VERSIONS[answer?.selection ?? -1]; if (!version) return;
    if (!await open(p, new ActionFormData().title("The Voyager v" + version).body(t("pn_" + version.replaceAll(".", "_"), p)).button(t("pn_back", p)))) return;
  }
}
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => register(customCommandRegistry, "patchnotes", CommandPermissionLevel.Any, show));
