// Grundgerüst für alle Bosse ab 3.0: Arena bauen, Eintritt, Kamerafahrt, Kampf, Absturz, Zurücksetzen, Finale, Beute, Rückweg.
// Jeder Boss ist eine eigene Datei, die `new Stage({...})` mit Aussehen, Angriffen und Bewegung füllt.
import { world, system, BlockVolume, EasingType, EntityDamageCause } from "@minecraft/server";
import { empowered } from "./gear.js";
import { battles, fury, haste, nightmare, toughness, victory } from "./progress.js";
import { TAU, WARN, KILL_CAUSES, realm, particle as glint, circle as ring, soundAt, title, alive, t, flat, offset, push, command, shake, cinematic, watching, wait, pick, yawTo, isMace, travel, telegraph, impact, surge, decal, cataclysm } from "./lib.js";

export const rgb = (red, green, blue) => ({ red, green, blue }), WHITE = rgb(1, 1, 1), MINION = "voyager_minion";
const MAX_HIT = 60, MACE_MIN = 12, SKY = "voyager:realm_sky", EXIT = "voyager:portal", AREA = "voyager_realm_", TAG = "voyager_realm";
/** @type {Stage[]} */
export const stages = [];
/** Mehrere Dinge gleichzeitig; ein `yield` = ein Tick. */
export function* together(...jobs) { let left = jobs; while (left.length) { left = left.filter(j => !j.next().done); yield; } }
export function* later(ticks, job) { yield* wait(ticks); yield* job; }
export const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

/** Werkzeuge zum Bauen, Koordinaten relativ zur Mitte. */
export function builder(at) {
  const d = realm(), pos = (x, y, z) => ({ x: Math.round(at.x + x), y: Math.round(at.y + y), z: Math.round(at.z + z) });
  const set = (x, y, z, b) => d.setBlockType(pos(x, y, z), "minecraft:" + b), fill = (x1, y1, z1, x2, y2, z2, b) => d.fillBlocks(new BlockVolume(pos(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), pos(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2))), "minecraft:" + b);
  function* clear(r, from, to) { for (let y = from; y <= to; y += 3) for (const [a, b] of [[-r, -1], [0, r]]) { fill(-r, y, a, r, Math.min(to, y + 2), b, "air"); yield; } }
  /** Runde Insel mit nach unten spitz zulaufendem Fels. `top(x, z, r)` liefert den Bodenblock. */
  function* island(cx, cz, radius, depth, rock, top, y = 0) { for (let x = -radius; x <= radius; x++) for (let z = -radius; z <= radius; z++) { const r = Math.hypot(x, z); if (r > radius + 0.4) continue; const h = Math.round((1 - (r / (radius + 1)) ** 2) * depth + Math.abs(Math.sin(x * 1.7 + z * 2.3)) * 2); if (h > 0) fill(cx + x, y - h, cz + z, cx + x, y - 1, cz + z, typeof rock === "string" ? rock : rock(x, z, r)); const b = top(x, z, r); if (b) set(cx + x, y, cz + z, b); if (z % 4 === 0) yield; } }
  function* ball(x, y, z, r, b) { for (let i = -Math.ceil(r); i <= r; i++) for (let k = -Math.ceil(r); k <= r; k++) { const h2 = r * r - i * i - k * k; if (h2 < 0) continue; const h = Math.floor(Math.sqrt(h2)); fill(x + i, y - h, z + k, x + i, y + h, z + k, b); if (k % 4 === 0) yield; } }
  /** Ring aus Blöcken, `b(i, winkel)` liefert den Block. */
  const hoop = (y, r, b, n = Math.ceil(r * 7)) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, id = typeof b === "string" ? b : b(i, a); if (id) set(Math.cos(a) * r, y, Math.sin(a) * r, id); } };
  return { d, set, fill, clear, island, ball, hoop };
}

/** Hält genau einen Rückweg oder ein Tor an dieser Stelle. */
export function keepGate(s, yaw = 0) {
  const d = realm(); if (!d.isChunkLoaded(s)) return; const [gate, ...extra] = d.getEntities({ type: EXIT, location: s, maxDistance: 5 }); extra.forEach(e => e.remove());
  if (!gate) d.spawnEntity(EXIT, { x: s.x, y: s.y, z: s.z }).setRotation({ x: 0, y: yaw });
}
export function keepSky(at, kind) {
  const d = realm(), [sky, ...extra] = d.getEntities({ type: SKY, location: at, maxDistance: 20 }); extra.forEach(s => s.remove());
  if (sky) { const s = sky.location; if (Math.hypot(s.x - at.x, s.y - at.y, s.z - at.z) > 0.6) sky.teleport(at); if (sky.getProperty("voyager:kind") !== kind) sky.setProperty("voyager:kind", kind); } else if (d.isChunkLoaded(at)) d.spawnEntity(SKY, at).setProperty("voyager:kind", kind);
}
export const touches = (p, s, r = 1.9) => !watching.has(p.id) && flat(p.location, s) < r && p.location.y > s.y - 2 && p.location.y < s.y + 8;

// Stimmung je Spieler: Nebel und Musik. Alle Orte im Multiversum benutzen dieselbe Stelle, damit nie zwei Stücke gleichzeitig laufen.
const moods = new Map(); world.afterEvents.playerLeave.subscribe(({ playerId }) => { moods.delete(playerId); });
export function mood(p, music, fog) {
  const key = music + "|" + fog, old = moods.get(p.id); if (old === key) return; moods.set(p.id, key); p.addTag(TAG);
  if (old?.split("|")[1] !== fog) { command(p, "fog @s remove realm"); command(p, `fog @s push voyager:${fog} realm`); }
  if (old?.split("|")[0] !== music) { if (music) p.playMusic("voyager." + music, { loop: true, fade: 0.8 }); else p.stopMusic(); }
}
/** @type {((p: import("@minecraft/server").Player) => boolean)[]} */
export const places = []; // wer zu keinem Ort mehr gehört, verliert Musik und Nebel
system.runInterval(() => { for (const p of world.getAllPlayers()) if (p.hasTag(TAG) && !places.some(inside => inside(p))) { p.removeTag(TAG); moods.delete(p.id); command(p, "fog @s remove realm"); p.stopMusic(); } }, 10);

export class Stage {
  /** @param {any} def siehe warden.js als Vorlage */
  constructor(def) {
    /** `look`: die Gestalt, in der er gerade kämpft. Nur der Mensch (human.js) wechselt sie. @type {any} */ this.look = def; this.def = def; this.id = def.id; this.r = def.radius; this.floor = def.at.y + 1; this.C = { x: def.at.x + 0.5, y: this.floor, z: def.at.z + 0.5 }; this.gate = offset(this.C, ...(def.gate ?? [0, 0, def.radius - 6]));
    /** @type {any} */ this.boss = undefined; /** @type {any} */ this.f = undefined; this.won = false; this.waiting = 0; this.empty = 0; this.arriving = false; this.arena = undefined; this.used = false;
    stages.push(this); places.push(p => this.inside(p)); battles.push(() => !!this.boss?.isValid);
  }
  // --- Wer ist da, was sieht und hört man ---
  inside(p) { return p.dimension.id === realm().id && flat(p.location, this.C) < this.r + 26 && (this.def.within?.(p, this) ?? true); }
  fighters() { return realm().getPlayers().filter(p => this.inside(p) && alive(p)); }
  /** Stehen Mitspieler dicht zusammen, gilt ein Angriff der ganzen Gruppe statt jedem einzeln. */
  groups(gap) { return this.fighters().reduce((list, p) => list.every(q => flat(q.location, p.location) >= gap) ? [...list, p] : list, /** @type {import("@minecraft/server").Player[]} */([])); }
  nearest(from = this.boss.location) { return this.fighters().sort((a, b) => flat(a.location, from) - flat(b.location, from))[0]; }
  particle(id, pos, color = WHITE) { glint(id, pos, color, realm()); }
  circle(pos, radius, count, color, y = this.floor + 0.2) { ring(pos, radius, count, color, y, realm()); }
  sound(id, pos = this.C, pitch = 1, volume = 8) { soundAt(realm(), id.includes(".") ? id : "voyager." + id, pos, pitch, volume); }
  say(key) { for (const p of this.fighters()) p.onScreenDisplay.setActionBar(t(key)); }
  ray(from, to, color, id = "beam", step = 1.6) { const n = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) || 1; for (let s = 0; s < n; s += step) this.particle(id, { x: from.x + (to.x - from.x) * s / n, y: from.y + (to.y - from.y) * s / n, z: from.z + (to.z - from.z) * s / n }, color); }
  /** Wuchtiger Schlag auf den Boden. */
  slam(pos, r, color = this.tint) { impact({ ...pos, y: this.floor }, r, color, realm()); }
  burst(pos, color, n = 3) { this.particle("sparks", pos, color); if (n > 3) this.slam(pos, n * 1.6, color); for (let i = 0; i < n; i++) this.particle("flash", offset(pos, i ? Math.random() * 3 - 1.5 : 0, i ? Math.random() * 3 - 1.5 : 0, i ? Math.random() * 3 - 1.5 : 0), i % 2 ? WHITE : color); }
  shakeAll(power, seconds) { for (const p of this.fighters()) shake(p, power, seconds); }
  // --- Boss ---
  act(name) { const n = name === "idle" ? 0 : this.look.poses.indexOf(name) + 1; if (n || name === "idle") this.boss.setProperty("voyager:pose", n); else throw Error("Pose " + name); }
  put(name, value) { if (this.boss.getProperty("voyager:" + name) !== value) this.boss.setProperty("voyager:" + name, value); }
  get tint() { return this.look.tint[Math.min(this.f?.phase ?? 0, this.look.tint.length - 1)]; }
  heart() { return offset(this.boss.location, 0, this.look.heart, 0); }
  hurt(p, amount) { const k = 1 + 0.1 * (this.f?.phase ?? 0); return p.applyDamage(Math.min(amount > 19 ? 60 : 19, Math.round(amount * k * fury())), { cause: EntityDamageCause.magic, damagingEntity: this.boss }); }
  clamp(pos, radius = this.r - 3) { const d = flat(pos, this.C), k = d > radius ? radius / d : 1; return { x: this.C.x + (pos.x - this.C.x) * k, y: this.floor, z: this.C.z + (pos.z - this.C.z) * k }; }
  around(pos, r) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; return this.clamp({ x: pos.x + Math.cos(a) * d, y: 0, z: pos.z + Math.sin(a) * d }, this.r - 1); }
  low(p, h = 0.6) { return p.location.y < this.floor + h; }
  covered(p, from = this.heart()) { const to = p.getHeadLocation(), d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, len = Math.hypot(d.x, d.y, d.z); return len > 0.5 && !!realm().getBlockFromRay(from, { x: d.x / len, y: d.y / len, z: d.z / len }, { maxDistance: len }); }
  // --- Bausteine für Angriffe ---
  /** Einschlag nach `delay` Ticks. Muster: comet (fällt vom Himmel), bolt (Blitz), rock (Brocken); burn, push. */
  mark(pos, delay, dmg, color, more = {}) { telegraph({ ...pos, y: this.floor }, more.r ?? 3, delay, realm()); this.f.marks.push({ ...pos, y: this.floor, at: this.f.tick + delay, r: 3, dmg, color, ...more }); }
  /** Fläche, die liegen bleibt und alle 20 Ticks schadet. */
  zone(pos, r, delay, ticks, dmg, color, effect = undefined) { telegraph({ ...pos, y: this.floor }, r, delay, realm()); this.f.zones.push({ ...pos, y: this.floor, r, from: this.f.tick + delay, to: this.f.tick + delay + ticks, dmg, color, effect }); }
  /** Druckwelle am Boden, über die man springt. `gap`: Winkel einer Lücke. */
  *wave(c, color, dmg, { step = 0.75, reach = this.r * 1.7, gap = undefined, inward = false, onHit = undefined } = {}) {
    const hit = new Set(), open = a => gap !== undefined && Math.cos(a - gap) > 0.8; this.sound("impact", c, 1, 6);
    for (let k = 2; k < reach; k += step) { const r = inward ? reach - k : k; surge(c, r, color, this.floor, realm(), gap === undefined ? undefined : open);
      for (const p of this.fighters()) if (!hit.has(p.id) && Math.abs(flat(p.location, c) - r) < 0.9 && this.low(p) && !open(Math.atan2(p.location.z - c.z, p.location.x - c.x))) { hit.add(p.id); this.hurt(p, dmg); p.applyKnockback({ x: 0, z: 0 }, 0.6); onHit?.(p); } yield; }
  }
  /** Linien am Boden: erst rot, nach `delay` Ticks trifft es. @param {{x:number,z:number,dx:number,dz:number,len:number}[]} lines */
  *lines(lines, delay, dmg, color, width = 1.1, onHit = undefined) {
    const at = (l, s, y) => ({ x: l.x + l.dx * s, y: this.floor + y, z: l.z + l.dz * s });
    for (const l of lines) for (let s = 0; s < l.len; s += width * 1.5) decal("lane", at(l, s, 0.12), width * 1.25, delay, WARN, realm()); yield* wait(delay);
    for (const l of lines) for (let s = 0; s < l.len; s += 1.3) { this.particle("beam", at(l, s, 0.6), color); this.particle("beam", at(l, s, 1.9), s % 3 < 1.3 ? WHITE : color); }
    for (const l of lines) for (let s = 1; s < l.len; s += 3) { decal("flare", at(l, s, 1.4), 1.9, 12, color, realm()); if (s % 2) decal("crack", at(l, s, 0.14), 2, 30, color, realm()); }
    for (const p of this.fighters()) if (this.low(p, 4) && lines.some(l => { const x = p.location.x - l.x, z = p.location.z - l.z, s = x * l.dx + z * l.dz; return s > -0.5 && s < l.len && Math.abs(x * l.dz - z * l.dx) < width; })) { this.hurt(p, dmg); shake(p, 0.6, 0.4); onHit?.(p); }
  }
  shoot(from, target, speed) {
    const d = { x: target.x - from.x, y: target.y - from.y, z: target.z - from.z }, n = Math.max(0.1, Math.hypot(d.x, d.y, d.z)), shard = realm().spawnEntity("voyager:star_shard", from), shot = shard.getComponent("minecraft:projectile");
    shot.owner = this.boss; shot.shoot({ x: d.x / n * speed, y: d.y / n * speed, z: d.z / n * speed }); system.runTimeout(() => { if (shard.isValid) shard.remove(); }, 80);
  }
  /** Zusatzwesen dieses Kampfes; verschwinden beim Aufräumen von selbst. */
  spawn(type, pos, props = {}) { const e = realm().spawnEntity("voyager:" + type, pos); e.addTag(MINION); for (const [k, v] of Object.entries(props)) e.setProperty("voyager:" + k, v); this.f.minions.push(e); return e; }
  // --- Arena und Eintritt ---
  prepare() {
    return this.arena ??= (async () => {
      const areas = world.tickingAreaManager, name = AREA + this.id, r = this.def.reach ?? this.r + 14, o = this.def.at, [x1, z1, x2, z2] = this.def.area ?? [-r, -r, r, r]; // knapp halten: das Spiel erlaubt insgesamt nur 255 Chunks
      if (!areas.hasTickingArea(name)) await areas.createTickingArea(name, { dimension: realm(), from: { x: o.x + x1, y: 0, z: o.z + z1 }, to: { x: o.x + x2, y: 0, z: o.z + z2 } });
      await new Promise((done, fail) => { const build = this.def.build(builder(o), this); system.runJob((function* () { try { yield* build; done(undefined); } catch (e) { fail(e); } })()); });
    })().catch(e => { this.arena = undefined; throw e; });
  }
  enter(p) { return travel(p, () => this.prepare(), this.gate, realm(), offset(this.C, 0, 4, 0)); }
  /** Auftritt: jeder Spieler sieht die Kamerafahrt, bis er den Boss einmal besiegt hat. */
  entrance() {
    const seen = "voyager:seen_" + this.id, fresh = this.fighters().filter(p => !p.getDynamicProperty(seen)), cut = this.def.intro; if (!fresh.length) return this.start();
    this.arriving = true; fresh.forEach(p => { p.setDynamicProperty(seen, true); p.addEffect("resistance", 300, { amplifier: 4, showParticles: false }); }); this.play(fresh, cut.shots); cut.scene?.(this);
    system.runTimeout(() => { this.arriving = false; if (!this.won && this.fighters().length) this.start(true); }, cut.enter);
  }
  /** Kamera-Einstellungen relativ zur Mitte: [Ticks, Position, Blickpunkt, Übergang]; die erste ist der Startpunkt. */
  play(players, shots) { const v = p => offset(this.C, p[0], p[1], p[2]), [first, ...rest] = shots; cinematic(players, v(first[0]), v(first[1]), rest.map(([ticks, at, look, ease = EasingType.InOutSine]) => [ticks, v(at), v(look), ease])); }
  /** Phasenwechsel: kurze Kamerafahrt um den Boss, während er sich verwandelt. Solange ist niemand verletzbar. */
  reveal() {
    const b = this.boss.location, h = this.look.heart, here = this.fighters(), a = Math.random() * TAU, at = (r, y, w) => offset(b, Math.cos(a + w) * r, y, Math.sin(a + w) * r), look = offset(b, 0, h, 0); here.forEach(p => p.addEffect("resistance", 110, { amplifier: 4, showParticles: false }));
    cinematic(here, at(h + 9, 1.5, 0), look, [[26, at(h + 5, h * 0.7, 0.9), look, EasingType.InOutCubic], [22, at(h + 13, h + 5, 1.5), look, EasingType.OutExpo]]); cataclysm({ ...b, y: this.floor }, 16, this.tint, realm());
  }
  start(staged = false) {
    const d = this.look = this.def, at = d.spawn ? offset(this.C, ...d.spawn) : this.C; this.boss = realm().spawnEntity(d.entity, at);
    this.f = { phase: 0, tick: 0, job: undefined, bag: [], last: "", cooldown: 40, angle: Math.random() * TAU, turn: 1, hold: { ...at }, speed: undefined, yaw: 0, marks: [], zones: [], minions: [], team: new Set(), dark: nightmare() };
    if (d.kind !== undefined) this.put("kind", d.kind); d.begin?.(this);
    this.f.job = (function* (S) { yield* d.arrive?.(S, staged) ?? wait(20); for (const p of S.fighters()) title(p, t(S.def.name ?? S.id + "_name"), t(S.f.dark ? "nm_fight" : (S.def.name ?? S.id + "_name") + "S")); yield* wait(staged ? 30 : 10); })(this);
  }
  /** Räumt alles weg, was ein Angriff hinterlässt. */
  clean() { const d = realm(); for (const e of this.f?.minions ?? []) if (e.isValid) { this.particle("flash", e.location, this.tint); e.remove(); } if (this.f) this.f.minions = []; d.getEntities({ tags: [MINION], location: this.C, maxDistance: this.r + 40 }).forEach(e => e.remove()); }
  finish() { const f = this.f; f.job = f.hold = f.speed = f.yaw = undefined; this.look.after?.(this); this.act("idle"); }
  begin(name) { this.f.last = name; this.f.job = this.look.attacks[name](this, this.f); }
  nextMove() {
    const f = this.f, can = this.look.moves(f.phase, this); f.bag = f.bag.filter(m => can.includes(m));
    if (!f.bag.length) { f.bag = shuffle([...can]); if (f.bag.at(-1) === f.last && f.bag.length > 1) f.bag.reverse(); } return f.bag.pop(); // jeder Angriff kommt dran, bevor sich einer wiederholt
  }
  health() { return this.boss.getComponent("minecraft:health").currentValue; }
  tick() {
    const f = this.f, d = this.look, b = this.boss; if (f.dying) return; const target = this.nearest(); if (!target) return b.clearVelocity(); const hp = this.health(); if (hp <= 0) return; f.tick++; for (const p of this.fighters()) f.team.add(p.id);
    const phase = d.phases.filter(h => hp <= h * d.hp).length;
    if (phase > f.phase) { f.phase = phase; f.marks = []; f.zones = []; this.finish(); f.bag = []; f.last = "change"; for (const p of this.fighters()) { title(p, t(`${d.text ?? this.id}_p${phase}`), t(`${d.text ?? this.id}_p${phase}S`)); shake(p, 1, 1.4); } if (d.phased) this.put("phase", phase); f.job = d.change ? d.change(this, f) : wait(40); if (d.reveal) d.reveal(this); else this.reveal(); }
    if (f.tick % 90 === 0 && Math.random() < 0.5) f.turn *= -1; f.angle += 0.009 * f.turn;
    const pos = b.location, v = b.getVelocity(), goal = f.hold ?? d.drift?.(this, target, f) ?? this.clamp({ x: target.location.x + Math.cos(f.angle) * 9, y: 0, z: target.location.z + Math.sin(f.angle) * 9 });
    const want = { x: goal.x - pos.x, y: goal.y - pos.y, z: goal.z - pos.z }, len = Math.hypot(want.x, want.y, want.z), k = len > 0.01 ? Math.min(f.speed ?? d.speed[f.phase] ?? d.speed.at(-1), len * (f.speed ? 0.5 : 0.18)) / len : 0;
    b.applyImpulse({ x: want.x * k - v.x, y: want.y * k - v.y, z: want.z * k - v.z }); b.setRotation({ x: 0, y: ((f.yaw ?? d.yaw ?? yawTo(pos, target.location)) % 360 + 540) % 360 - 180 }); d.tick?.(this, f, target);
    if (f.job) { if (f.job.next().done) { this.finish(); f.cooldown = (d.cooldown[f.phase] ?? d.cooldown.at(-1)) * haste(); } } else if (--f.cooldown <= 0) this.begin(this.nextMove());
    if (f.dark && f.tick % 4 === 0) this.particle("rise", offset(this.around(b.location, 3), 0, Math.random() * d.heart, 0), WARN); // Albtraum: roter Dunst
    this.strikes(f);
  }
  strikes(f) {
    const struck = new Set(), poisoned = new Set(); // überlappende Einschläge treffen jeden nur einmal je Tick
    for (const m of f.marks) {
      const left = m.at - f.tick; if (m.comet && left < 20) this.particle("beam", offset(m, left * 0.35, left * 1.3, 0), m.color); if (m.rock && left < 24 && left > 0) { const u = left / 24, o = m.from ?? m; this.particle("flash", { x: m.x + (o.x - m.x) * u, y: this.floor + Math.sin(u * Math.PI) * 9 + (o.y - this.floor) * u, z: m.z + (o.z - m.z) * u }, m.color); }
      if (left > 0) continue; this.slam(m, m.r, m.color); this.particle("flash", offset(m, 0, 1, 0), m.color); if (m.bolt) for (let y = 0; y < 16; y += 1.1) this.particle("beam", offset(m, Math.sin(y * 2 + m.x) * 0.5, y, 0), m.color); if (m.spike) for (let y = 0; y < 5; y += 0.7) this.particle("beam", offset(m, 0, y, 0), m.color); this.sound("strike", m, m.pitch ?? (m.bolt ? 1.4 : 1), 3); m.then?.(m);
      for (const p of this.fighters()) if (!struck.has(p.id) && flat(p.location, m) < m.r && this.low(p, 5)) { struck.add(p.id); this.hurt(p, m.dmg); if (m.burn) p.setOnFire(3, true); if (m.up) p.applyKnockback({ x: 0, z: 0 }, m.up); }
    }
    f.marks = f.marks.filter(m => f.tick < m.at);
    for (const z of f.zones) { const on = f.tick - z.from; if (on < 0) continue; if (on % 20 === 0) decal("pool", offset(z, 0, 0.12, 0), z.r, 40, z.color, realm()); if (on % 5 === 0) { this.circle(z, z.r, 16, z.color); for (let i = 0; i < 3; i++) this.particle("glow", offset(this.around(z, z.r), 0, Math.random() * 1.6, 0), z.color); } if (on % 20 === 0) for (const p of this.fighters()) if (!poisoned.has(p.id) && flat(p.location, z) < z.r && this.low(p, 3)) { poisoned.add(p.id); this.hurt(p, z.dmg); if (z.effect) p.addEffect(z.effect, 50, { showParticles: false }); } }
    f.zones = f.zones.filter(z => f.tick < z.to);
  }
  // --- Treffer, Finale, Sieg ---
  /** Schaden am Boss, nachdem Rüstungsbonus und Regeln verrechnet sind. */
  share(amount) { return Math.min(MAX_HIT, amount) * (this.look.frail ?? 1) / toughness(this.fighters().length); }
  /** Schaden über einen Körperteil, der ein eigenes Wesen ist. */
  strike(amount) { if (!this.boss?.isValid || !this.f || this.f.dying) return; const left = this.share(amount), hp = this.health(); if (left >= hp) this.defeat(); else this.boss.getComponent("minecraft:health").setCurrentValue(hp - left); }
  /** Streitkolben: Der Schlag trifft den Angreifer. */
  parry(e) { const attacker = e.damageSource.damagingEntity, damage = Math.max(MACE_MIN, e.damage); e.cancel = true; if (attacker) system.run(() => { if (!attacker.isValid || !this.boss?.isValid) return; this.particle("flash", attacker.location, WARN); this.sound("reflect", attacker.location); push(attacker, this.boss.location, 2.2, 0.6); attacker.applyDamage(damage, { cause: EntityDamageCause.magic, damagingEntity: this.boss }); }); }
  toll(e, amount) { const left = this.share(amount); if (this.f && left >= this.health()) { e.cancel = true; system.run(() => this.defeat()); } else e.damage = left; }
  wound(e) {
    const f = this.f, { damageSource: source } = e, attacker = source.damagingEntity; if (KILL_CAUSES.includes(source.cause)) return; if (!f || f.dying || watching.has(attacker?.id ?? "") || attacker?.hasTag(MINION)) { e.cancel = true; return; }
    if (isMace(source)) return this.parry(e); // wie bei allen Bossen
    const factor = this.look.guard?.(this, f, e) ?? 1; if (!factor) { e.cancel = true; return; } this.toll(e, empowered(e) * factor);
  }
  defeat() {
    const f = this.f, b = this.boss; if (!b?.isValid || !f || f.dying) return; if (this.def.spare?.(this, f)) return; // die verdorbene Elaria fällt nicht einfach
    f.marks = []; f.zones = []; this.finish(); if (!this.def.finale.keep) this.clean(); f.dying = true; realm().getEntities({ type: "voyager:star_shard", location: this.C, maxDistance: this.r + 40 }).forEach(s => s.remove());
    const end = this.def.finale, viewers = this.fighters(); viewers.forEach(p => p.addEffect("resistance", end.ticks + 200, { amplifier: 4, showParticles: false })); this.act("death"); this.play(viewers, end.shots);
    let i = 0; const run = system.runInterval(() => {
      if (this.f !== f || !b.isValid) return system.clearRun(run); i++; const at = end.at?.(this, i) ?? this.C, pos = b.location, v = b.getVelocity(); b.applyImpulse({ x: (at.x - pos.x) * 0.12 - v.x, y: (at.y - pos.y) * 0.12 - v.y, z: (at.z - pos.z) * 0.12 - v.z }); b.setRotation({ x: 0, y: 0 }); try { end.scene(this, i, viewers); } catch (e) { console.error("Finale: " + e); } // ein Bildfehler darf den Sieg nicht verhindern
      if (i < end.ticks) return; system.clearRun(run); for (const p of viewers) if (p.isValid) { p.camera.fade({ fadeColor: end.flash ?? WHITE, fadeTime: { fadeInTime: 0.05, holdTime: 0.3, fadeOutTime: 1.5 } }); shake(p, 1.8, 1.8); } this.sound("nova", this.C, end.pitch ?? 1, 10); cataclysm(this.C, this.r, this.tint, realm()); b.kill(); system.runTimeout(() => { if (this.f === f) this.died(); if (b.isValid) b.remove(); }, 30); let j = 0; const after = system.runInterval(() => { end.after?.(this, ++j); if (j > (end.rest ?? 120)) system.clearRun(after); }, 1);
    }, 1);
  }
  died() {
    const f = this.f; if (!this.won) { this.won = true; if (!f?.dying) this.sound("nova", this.C, 1, 10); victory(this.id, f?.team ?? this.fighters().map(p => p.id)); for (const p of world.getAllPlayers()) if (f?.team.has(p.id)) p.setDynamicProperty("voyager:seen_" + this.id, undefined); }
    this.clean(); this.boss = this.f = undefined; for (const p of this.fighters()) title(p, t(this.def.win ?? this.id + "_win"), t(this.def.winS ?? "realm_winS")); this.def.triumph?.(this);
  }
  /** Alle Wesen, die hier der Boss sein können. */
  get kinds() { return [this.def.entity, ...(this.def.forms ?? [])]; }
  slow() {
    const here = this.fighters(), d = realm(), def = this.def;
    if (this.boss && !this.boss.isValid) { if (this.f?.dying) this.died(); else this.boss = this.f = undefined; }
    for (const p of here) {
      p.addEffect("night_vision", 400, { showParticles: false }); mood(p, this.won || this.f?.dying ? "" : this.boss && this.f.tick > 30 ? this.look.music[Math.min(this.f.phase, this.look.music.length - 1)] : "music0", def.fog);
      if (p.location.y < def.at.y - 14) { p.addEffect("slow_falling", 40, { showParticles: false }); p.teleport(def.rescue ? offset(this.C, ...def.rescue) : offset(this.gate, 0, 1, 0)); if (!this.won) p.applyDamage(8, { cause: EntityDamageCause.magic }); }
    }
    if (here.length) {
      this.empty = 0; this.used = true; keepSky(offset(this.C, ...(def.skyAt ?? [0, 30, 0])), typeof def.sky === "function" ? def.sky(this) : def.sky); for (let i = 0; i < 6; i++) this.particle(i % 3 ? "glow" : "rise", offset(this.around(this.C, this.r), 0, Math.random() * 14, 0), pick(def.tint));
      d.getEntities({ families: ["monster"], excludeFamilies: ["voyager"], location: this.C, maxDistance: this.r + 30 }).forEach(e => { if (!e.hasTag(MINION)) e.remove(); });
      if (this.won) { keepGate(this.gate, 180); for (let y = 0; y < 24; y += 1.5) this.particle("beam", offset(this.gate, 0, y, 0), WHITE); // Lichtsäule: der Rückweg ist von überall zu sehen
        here.filter(p => touches(p, this.gate)).forEach(p => (def.onward ?? Stage.leave)?.(p)); }
      else { const found = this.kinds.flatMap(type => d.getEntities({ type, location: this.C, maxDistance: this.r + 60 })); found.filter(e => e.id !== this.boss?.id).forEach(e => e.remove()); if (!this.boss && !this.arriving && def.ready?.(this) !== false && ++this.waiting > 3) { this.waiting = 0; this.entrance(); } }
    } else if (this.f?.dying) this.empty = 0; else if (this.used && ++this.empty === 20) this.reset();
  }
  reset() {
    this.clean(); if (this.boss?.isValid) this.boss.remove(); for (const type of [...this.kinds, SKY, EXIT]) realm().getEntities({ type, location: this.C, maxDistance: this.r + 60 }).forEach(e => e.remove());
    this.boss = this.f = this.arena = undefined; this.won = this.used = this.arriving = false; this.waiting = 0; if (world.tickingAreaManager.hasTickingArea(AREA + this.id)) world.tickingAreaManager.removeTickingArea(AREA + this.id); this.def.cleared?.(this);
  }
}
/** Rückweg in den Palast; palace.js trägt ihn hier ein. @type {((p: import("@minecraft/server").Player) => void) | undefined} */
Stage.leave = undefined;

system.runInterval(() => { for (const s of stages) if (s.f && s.boss?.isValid) s.tick(); }, 1);
system.runInterval(() => { for (const s of stages) s.slow(); }, 10);
/** Himmel, Portale und andere Bilder sind unverletzlich, auch gegen Ersticken; nur /kill wirkt. */
const SCENERY = /^voyager:(\w+_sky|black_hole|portal|trophy|globe|princess|star_keeper|shade_\w+|rift|falling_star)$/;
world.beforeEvents.entityHurt.subscribe(e => { if (SCENERY.test(e.hurtEntity.typeId)) { if (!KILL_CAUSES.includes(e.damageSource.cause)) e.cancel = true; return; } const s = stages.find(s => s.boss && s.boss.id === e.hurtEntity.id); if (s) s.wound(e); else for (const x of stages) if (x.f && x.look.other?.(x, x.f, e)) return; });
world.afterEvents.entityDie.subscribe(({ deadEntity }) => { stages.find(s => s.boss && s.boss.id === deadEntity.id)?.died(); });
