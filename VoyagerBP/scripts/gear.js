// Sternenrüstung: jedes getragene Teil verstärkt die eigenen Treffer und schwächt die Angriffe der Bosse ab. Kraterrüstung schwächt sie nur ab, halb so stark.
import { world, EquipmentSlot } from "@minecraft/server";

const DAMAGE = 0.1, SHIELD = 0.08, CRATER = 0.04; // je Teil; voll angelegt +40 % Schaden und 32 % weniger Schaden durch Bosse
const SLOTS = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet];
const pieces = (e, set) => { const worn = e?.typeId === "minecraft:player" ? e.getComponent("minecraft:equippable") : undefined; return worn ? SLOTS.filter(s => worn.getEquipment(s)?.typeId.startsWith(`voyager:${set}_`)).length : 0; };

/** Schaden eines Treffers einschließlich Rüstungsbonus. Die Bosse rufen das selbst auf, vor ihrer Schadensgrenze. @param {import("@minecraft/server").EntityHurtBeforeEvent} e */
export const empowered = e => e.damage * (1 + DAMAGE * pieces(e.damageSource.damagingEntity, "star"));

world.beforeEvents.entityHurt.subscribe(e => {
  const { hurtEntity: target, damageSource: { damagingEntity: attacker } } = e;
  if (target.typeId === "minecraft:player") { if (attacker?.typeId.startsWith("voyager:")) e.damage *= 1 - SHIELD * pieces(target, "star") - CRATER * pieces(target, "crater"); }
  else if (!target.typeId.startsWith("voyager:")) e.damage = empowered(e);
});
