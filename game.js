import { CLASSES, DICE, diceEffect, CONSUMABLES, ENEMIES, MAPS, ACADEMY_LEVEL, ARENA_LEVEL, SUBCLASS_LEVEL, MAX_LEVEL, xpForLevel } from "./world.js";
import { narrate, summarize } from "./ai.js";
import { drawMap, drawBattle } from "./render.js";

const $ = (id) => document.getElementById(id);
const SLOTS_KEY = "roleaiword.slots";
const SETTINGS_KEY = "roleaiword.settings";
const LEGACY_KEY = "roleaiword.legacy";
const DAY_KEY = "roleaiword.lastDay";

// Props decorativos por mapa (posición en tiles).
const PROPS = {
  ciudad: [{ sprite: "tree", x: 2, y: 2 }, { sprite: "tree", x: 16, y: 3 }, { sprite: "chest", x: 9, y: 9 }],
  bosque: [{ sprite: "tree", x: 3, y: 4 }, { sprite: "tree", x: 14, y: 8 }, { sprite: "tree", x: 9, y: 2 }],
  mina: [{ sprite: "wall", x: 5, y: 5 }, { sprite: "wall", x: 13, y: 9 }],
  templo: [{ sprite: "wall", x: 4, y: 3 }, { sprite: "wall", x: 15, y: 10 }, { sprite: "chest", x: 10, y: 6 }],
};

let game = null;
let slotIndex = null;
let battleFlash = null;

// ================= Pantallas =================
function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("is-active", s.id === id));
  window.scrollTo(0, 0);
}

// ================= Almacenamiento =================
// En Safari con "Navegación privada", localStorage.setItem lanza QuotaExceededError
// y mataba la creación de personaje (no se podía hacer nada). Con safeStore los
// fallos de guardado no rompen la partida, solo avisan una vez.
let storageWarned = false;
function safeStore(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (!storageWarned) {
      storageWarned = true;
      setLog("Aviso: el navegador no guarda (¿navegación privada?). La partida vive solo en esta sesión.");
    }
    return false;
  }
}
function readSlots() {
  try { return JSON.parse(localStorage.getItem(SLOTS_KEY) || "[null,null,null]"); }
  catch { return [null, null, null]; }
}
function writeSlots(s) { safeStore(SLOTS_KEY, JSON.stringify(s)); }
function readLegacy() {
  try { return JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]"); } catch { return []; }
}
function settings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"); } catch { return {}; }
}

// ================= Menú de ranuras =================
function renderSlots() {
  const box = $("slots");
  box.innerHTML = "";
  readSlots().forEach((s, i) => {
    const row = document.createElement("div");
    row.className = "slot";
    const info = document.createElement("div");
    info.innerHTML = s
      ? `<strong>${s.name}</strong> · ${CLASSES[s.cls].name} (${s.subclass || "sin subclase"}) · nivel ${s.level}<br><span class="hint">${MAPS[s.map].name} · turno ${s.turn}</span>`
      : `<span class="hint">Ranura ${i + 1} vacía</span>`;
    const btn = document.createElement("button");
    btn.className = s ? "primary" : "ghost";
    btn.textContent = s ? "Continuar" : "Nueva";
    btn.onclick = () => {
      slotIndex = i;
      if (s) { game = s; enterGame(); }
      else { show("screenCreate"); updateClassInfo(); }
    };
    row.append(info, btn);
    box.append(row);
  });
  const legacy = readLegacy();
  if (legacy.length) {
    const p = document.createElement("p");
    p.className = "hint";
    p.textContent = `Cementerio: ${legacy.length} personaje(s) caídos (solo consulta).`;
    box.append(p);
  }
}

// ================= Creación =================
function updateClassInfo() {
  const c = CLASSES[$("cClass").value];
  const b = c.base;
  $("classInfo").textContent = `${c.title}. Vitalidad ${b.vit}, dureza ${b.dur}, esgrima ${b.esg}, magia ${b.mag}, fuerza ${b.fue}, inteligencia ${b.int}, energía ${b.ene}. Subclase en nivel ${SUBCLASS_LEVEL}.`;
}
$("cClass").onchange = updateClassInfo;

$("btnCreate").onclick = () => {
  const name = $("cName").value.trim() || "Viajero";
  const cls = $("cClass").value;
  const base = CLASSES[cls].base;
  game = {
    name, cls, subclass: null, level: 1, xp: 0,
    stats: { ...base, vitMax: base.vit, manaMax: base.int * 10, enMax: base.ene },
    hp: base.vit, mana: base.int * 10, energy: base.ene,
    map: "ciudad", turn: 1, seed: Math.floor(Math.random() * 1e9),
    pos: { x: 9, y: 11 },
    flags: {}, inventory: { pocion_menor: 2, elixir_energia: 1 },
    dice: { ambar: 1 }, diceUsedDay: null, diceDoneToday: false,
    summary: "", recent: [], combat: null, alive: true,
  };
  saveSlot(false);
  enterGame();
};

$("btnBackMenu").onclick = () => show("screenMenu");

// ================= Partida =================
function saveSlot(toast = true) {
  const s = readSlots();
  s[slotIndex] = game;
  writeSlots(s);
  if (toast) setLog("Partida guardada.");
}

function enterGame() {
  show("screenGame");
  checkDayAndCurse();
  renderHud();
  requestAnimationFrame(() => {
    if (game.combat) { renderCombat(); }
    else { drawWorld(); startScene(false); }
  });
  // Corrección de visibilidad para Safari/iPadOS: al volver de Ajustes o de otra
  // pantalla, un canvas que quedó hidden en un turno anterior puede no repintarse.
  // Se fuerza un repintado tras el cambio de sección, cuando el canvas ya es visible
  // en el layout, para que el mapa aparezca siempre.
  setTimeout(() => { if (game && !game.combat) drawWorld(); }, 60);
}

// iPadOS descarta los bitmaps del canvas cuando Safari pasa a segundo plano y
// los devuelve en negro/blanco. Al volver a la app se repinta el mapa o la batalla.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !game) return;
  if (game.combat) drawCombatCanvas();
  else drawWorld();
});

$("btnSave").onclick = () => saveSlot(true);
$("btnMenu").onclick = () => { saveSlot(false); game = null; renderSlots(); show("screenMenu"); };

// Panel de acción libre (sustituye al prompt(), que no funciona en modo app de iPadOS).
$("freeActionSend").onclick = () => {
  const t = $("freeActionText").value.trim();
  $("freeAction").hidden = true;
  if (t) resolveChoice(-1, t.slice(0, 200));
};
$("freeActionCancel").onclick = () => { $("freeAction").hidden = true; };
$("freeActionText").addEventListener("keydown", (ev) => {
  if (ev.key === "Enter") { ev.preventDefault(); $("freeActionSend").click(); }
});

function setLog(t) { $("log").textContent = t; }

// Reloj: si el iPad va hacia atrás se activa la maldición del Sello del Tiempo Roto.
// La fecha se toma LOCAL del iPad (toISODate usa la hora del dispositivo), no UTC:
// a medianoche en España, toISOString().slice(0,10) ya decía "mañana" y el dado
// se gastaba mal alrededor de las 00:00.
function toISODate() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function checkDayAndCurse() {
  const today = toISODate();
  const last = localStorage.getItem(DAY_KEY);
  if (last && today < last && !game.flags.curse_time) {
    game.flags.curse_time = true;
    setLog("El reloj retrocedió. Sientes el Sello del Tiempo Roto: progresas más lento y los dados cuestan más energía.");
  }
  if (last === null || today > last) safeStore(DAY_KEY, today);
  if (game.diceUsedDay !== today) game.diceDoneToday = false;
}

function xpMultiplier() { return game.flags.curse_time ? 0.25 : 1; }

function renderHud() {
  const s = game.stats;
  const pct = (v, m) => Math.max(0, Math.min(100, (v / m) * 100)).toFixed(0);
  $("hud").innerHTML = `
    <div>${game.name} · ${CLASSES[game.cls].name}${game.subclass ? " · " + game.subclass : ""}</div>
    <div>Nivel ${game.level} · XP ${game.xp}/${xpForLevel(game.level)}</div>
    <div>Vida ${game.hp}/${s.vitMax}<div class="bar"><i style="width:${pct(game.hp, s.vitMax)}%"></i></div></div>
    <div>Maná ${game.mana}/${s.manaMax}<div class="bar mana"><i style="width:${pct(game.mana, s.manaMax)}%"></i></div></div>
    <div>Energía ${game.energy}/${s.enMax}<div class="bar stam"><i style="width:${pct(game.energy, s.enMax)}%"></i></div></div>
    <div>${MAPS[game.map].name} · turno ${game.turn}</div>`;
}

// ================= Mundo (exploración con botones) =================
function drawWorld() {
  $("world").hidden = false;
  $("combat").hidden = true;
  drawMap($("world"), game.map, game.pos, PROPS[game.map] || []);
}

const MOVES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
for (const dir of Object.keys(MOVES)) {
  $(dir).onclick = () => move(dir);
}
$("act").onclick = () => interact();

function move(dir) {
  if (game.combat) return;
  const [dx, dy] = MOVES[dir];
  const nx = game.pos.x + dx, ny = game.pos.y + dy;
  const map = { w: 20, h: 15 };
  const blocked = (PROPS[game.map] || []).some((p) => p.x === nx && p.y === ny && p.sprite !== "chest");
  if (nx < 1 || ny < 1 || nx >= map.w - 1 || ny >= map.h - 1 || blocked) return;
  game.pos = { x: nx, y: ny };
  // Al caminar hay una probabilidad de encuentro, como en los RPG clásicos.
  if (Math.random() < 0.12) return startCombat();
  drawWorld();
  saveSlot(false);
}

function interact() {
  if (game.combat) return;
  const chest = (PROPS[game.map] || []).find((p) => p.sprite === "chest" && Math.abs(p.x - game.pos.x) + Math.abs(p.y - game.pos.y) <= 1);
  if (chest) {
    game.inventory.pocion_menor = (game.inventory.pocion_menor || 0) + 1;
    setLog("Encuentras una poción en un cofre.");
    PROPS[game.map] = PROPS[game.map].filter((p) => p !== chest);
    saveSlot(false);
    return drawWorld();
  }
  setLog("No hay nada aquí. Quizá en otra parte.");
}

// ================= Narración =================
async function startScene(fromCombat) {
  const s = settings();
  const instr = fromCombat
    ? "El combate terminó. Narra la consecuencia y pregunta qué hacer."
    : `Escena nueva en ${MAPS[game.map].name}. Da un giro inesperado y ofrece decisiones.`;
  $("scene").textContent = "…";
  $("choices").innerHTML = "";
  const ai = await narrate({
    apiKey: s.apiKey, model: s.model || "gemini-2.5-flash-lite",
    summary: game.summary || "Inicio de la aventura.",
    recent: game.recent.slice(-3).join(" | ") || "ninguno",
    instruction: instr,
  });
  const scene = ai || localScene();
  $("scene").textContent = scene.text;
  renderChoices(scene.choices);
  if (!ai) setLog("Narración local (añade tu clave de Gemini en Ajustes para historias generadas).");
}

function localScene() {
  const rnd = seeded(game.seed + game.turn);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const events = [
    "Un mercader te ofrece un mapa \"totalmente real\" por tres monedas. Parece sospechoso.",
    "Un perro con sombrero te sigue desde hace dos calles y finge no conocerte.",
    "Escuchas una discusión sobre un dragón que, según dicen, se mudó a un sótano.",
    "Una estatua te guiña el ojo. Tú decides si fingir que no lo has visto.",
  ];
  return {
    text: `${MAPS[game.map].desc}\n\n${pick(events)}`,
    choices: ["Investigar con cuidado.", "Ignorarlo y seguir tu camino.", "Buscar pelea con lo primero que se mueva."],
  };
}

function renderChoices(choices) {
  const box = $("choices");
  box.innerHTML = "";
  choices.forEach((text, idx) => {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = () => resolveChoice(idx, text);
    box.append(b);
  });
  const free = document.createElement("button");
  free.className = "ghost";
  free.textContent = "Escribir mi propia acción…";
  // Antes se usaba prompt(); en iPadOS (modo app de pantalla de inicio) prompt()
  // no se muestra y el botón parecía no hacer nada. Ahora la caja de texto vive
  // en la propia página y funciona en Safari normal y en modo app.
  free.onclick = () => {
    const panel = $("freeAction");
    panel.hidden = false;
    const input = $("freeActionText");
    input.value = "";
    input.focus();
  };
  box.append(free);
  if (game.dice && !game.diceDoneToday) {
    addChoice(box, "Lanzar dado de magia (1 vez al día)", () => rollDice());
  }
  if (game.level >= SUBCLASS_LEVEL && !game.subclass) addChoice(box, "Elegir subclase", chooseSubclass);
  if (game.map !== "ciudad") addChoice(box, "Volver a la ciudad", () => { game.map = "ciudad"; game.pos = { x: 9, y: 11 }; drawWorld(); startScene(false); });
  for (const k of Object.keys(game.inventory)) {
    if (game.inventory[k] > 0 && CONSUMABLES[k]) addChoice(box, `Usar ${CONSUMABLES[k].name} (${game.inventory[k]})`, () => useItem(k));
  }
}

function addChoice(box, text, fn) {
  const b = document.createElement("button");
  b.className = "ghost";
  b.textContent = text;
  b.onclick = fn;
  box.append(b);
}

function resolveChoice(idx, text) {
  game.turn += 1;
  const r = seeded(game.seed + game.turn * 7)();
  game.recent.push(`Turno ${game.turn}: ${text}`);
  if (game.recent.length > 4) game.recent.shift();
  game.flags[`choice_${game.turn}`] = idx;
  if (r < 0.2) {
    game.map = game.map === "ciudad" ? "bosque" : game.map === "bosque" ? "mina" : game.map === "mina" ? "templo" : "ciudad";
    game.pos = { x: 9, y: 11 };
  }
  if (r > 0.75) { game.xp += Math.round(20 * xpMultiplier()); checkLevel(); }
  if (game.turn % 4 === 0) updateSummary();
  saveSlot(false);
  renderHud();
  drawWorld();
  startScene(false);
}

async function updateSummary() {
  const s = settings();
  const res = await summarize({
    apiKey: s.apiKey, model: s.model || "gemini-2.5-flash-lite",
    previous: game.summary, events: game.recent.join("\n"),
  });
  if (res) { game.summary = res; saveSlot(false); }
}

// ================= Dados =================
function rollDice() {
  const today = toISODate();
  if (game.diceDoneToday && game.diceUsedDay === today) return setLog("El dado ya descansa hasta mañana.");
  const cost = game.flags.curse_time ? 25 : 10;
  if (game.energy < cost) return setLog(`Te faltan ${cost} de energía para lanzar el dado.`);
  game.energy -= cost;
  const roll = 1 + Math.floor(Math.random() * 20);
  const eff = diceEffect(roll);
  game.diceUsedDay = today;
  game.diceDoneToday = true;
  if (eff.kind === "curar") game.hp = Math.min(game.stats.vitMax, game.hp + eff.value);
  if (eff.kind === "dano" && game.combat) game.combat.enemy.hp -= eff.value;
  saveSlot(false);
  setLog(`Dado de magia: sale un ${roll}. ${eff.text}`);
  renderHud();
  if (game.combat) renderCombat();
}

// ================= Combate =================
function startCombat() {
  const pool = ENEMIES.filter((e) => e.level <= Math.ceil(game.level / 3) + 1);
  const e = pool[Math.floor(Math.random() * pool.length)];
  game.combat = { enemy: { ...e, maxHp: e.hp, sprite: e.id === "golem" ? "boss" : e.id === "bandido" ? "wolf" : "slime" }, shield: 0 };
  saveSlot(false);
  renderCombat();
}

function renderCombat() {
  const c = game.combat;
  $("world").hidden = true;
  $("combat").hidden = false;
  $("choices").innerHTML = "";
  $("scene").textContent = `¡${c.enemy.name} aparece!`;
  const row = $("combatBtns");
  row.innerHTML = "";
  const btn = (text, fn, cls = "ghost") => { const b = document.createElement("button"); b.className = cls; b.textContent = text; b.onclick = fn; row.append(b); };
  btn("Atacar", () => playerAct("attack"), "primary");
  CLASSES[game.cls].skills.forEach((sk) => btn(`${sk.name} (${sk.cost})`, () => playerAct("skill", sk)));
  btn("Defender", () => playerAct("defend"));
  if (game.inventory.pocion_menor > 0) btn("Poción", () => playerAct("item", "pocion_menor"));
  btn("Huir", () => playerAct("flee"), "danger");
  drawCombatCanvas();
  renderHud();
}

function drawCombatCanvas(flash) {
  const c = game.combat;
  // El destello de la animación puede seguir pintando un frame después de que
  // el combate terminó (game.combat = null en endCombat/flee/die). Sin esta
  // guarda, Safari lanza "Cannot read properties of null" en consola.
  if (!c) return;
  drawBattle(
    $("battle"),
    { hp: game.hp, max: game.stats.vitMax },
    { name: c.enemy.name, hp: c.enemy.hp, max: c.enemy.maxHp, sprite: c.enemy.sprite },
    flash || battleFlash,
  );
  battleFlash = null;
}

function flashBattle(color) {
  let a = 0.6;
  const step = () => {
    drawCombatCanvas({ color, alpha: a });
    a -= 0.1;
    if (a > 0) requestAnimationFrame(step);
    else drawCombatCanvas();
  };
  requestAnimationFrame(step);
}

function playerAct(kind, arg) {
  const c = game.combat;
  const s = game.stats;
  let msg = "";
  if (kind === "attack") {
    const dmg = Math.round(s.esg * 2 + Math.random() * 6 + s.fue);
    c.enemy.hp -= dmg;
    msg = `Atacas por ${dmg}.`;
    flashBattle("#ffffff");
  }
  if (kind === "skill") {
    if (game.energy < arg.cost) return setLog("No tienes energía suficiente.");
    game.energy -= arg.cost;
    if (arg.heal) { game.hp = Math.min(s.vitMax, game.hp + arg.heal); msg = `${arg.name}: +${arg.heal} de vida.`; flashBattle("#5ac98a"); }
    if (arg.shield) { c.shield = arg.shield; msg = `${arg.name}: barrera de ${arg.shield}.`; }
    if (arg.power) { const d = Math.round(arg.power * (s.esg + s.mag + s.fue) + Math.random() * 5); c.enemy.hp -= d; msg = `${arg.name} por ${d}.`; flashBattle("#e0b95a"); }
  }
  if (kind === "defend") { c.shield = Math.round(s.dur * 1.5); msg = "Te cubres con tu escudo."; }
  if (kind === "item") {
    const it = CONSUMABLES[arg];
    game.inventory[arg] -= 1;
    game.hp = Math.min(s.vitMax, game.hp + it.heal);
    msg = `${it.name}: +${it.heal} de vida.`;
    flashBattle("#6aa8e0");
  }
  if (kind === "flee") {
    if (Math.random() < 0.5) { game.combat = null; saveSlot(false); drawWorld(); return startScene(true); }
    msg = "No logras huir.";
  }
  if (c.enemy.hp <= 0) return endCombat(msg);
  enemyAct(msg);
}

function enemyAct(prefix) {
  const c = game.combat;
  let dmg = Math.max(1, c.enemy.atk - Math.round(game.stats.dur / 4));
  if (c.shield) { const absorbed = Math.min(c.shield, dmg); dmg -= absorbed; c.shield = 0; }
  game.hp -= dmg;
  setLog(`${prefix} ${c.enemy.name} te golpea por ${dmg}.`);
  if (game.hp <= 0) return die();
  saveSlot(false);
  renderCombat();
}

function endCombat(msg) {
  const c = game.combat;
  game.combat = null;
  const gain = Math.round(c.enemy.maxHp * 0.6 * xpMultiplier());
  game.xp += gain;
  game.recent.push(`Venciste a ${c.enemy.name}.`);
  checkLevel();
  saveSlot(false);
  setLog(`${msg} ¡Victoria! +${gain} XP.`);
  drawWorld();
  startScene(true);
}

// ================= Niveles y subclases =================
function checkLevel() {
  while (game.level < MAX_LEVEL && game.xp >= xpForLevel(game.level)) {
    game.xp -= xpForLevel(game.level);
    game.level += 1;
    const b = CLASSES[game.cls].base;
    game.stats.vitMax += Math.round(b.vit * 0.05);
    game.stats.manaMax += 5;
    game.stats.enMax += 2;
    game.stats.fue += 1; game.stats.esg += 1; game.stats.mag += 1; game.stats.int += 1;
    setLog(`¡Nivel ${game.level}!`);
  }
}

function chooseSubclass() {
  const opts = CLASSES[game.cls].subclasses;
  // Igual que la acción libre: prompt() no funciona en modo app de iPadOS.
  // Se muestran botones en la propia página.
  const box = $("choices");
  box.innerHTML = "";
  box.append(Object.assign(document.createElement("p"), { className: "hint", textContent: "Elige tu subclase:" }));
  opts.forEach((name) => {
    const b = document.createElement("button");
    b.className = "ghost";
    b.textContent = name;
    b.onclick = () => {
      game.subclass = name;
      saveSlot(false);
      renderHud();
      setLog(`Te conviertes en ${game.subclass}.`);
      startScene(false);
    };
    box.append(b);
  });
}

// ================= Objetos =================
function useItem(key) {
  const it = CONSUMABLES[key];
  if (!it) return;
  game.inventory[key] -= 1;
  if (it.heal) game.hp = Math.min(game.stats.vitMax, game.hp + it.heal);
  if (it.energy) game.energy = Math.min(game.stats.enMax, game.energy + it.energy);
  if (it.mana) game.mana = Math.min(game.stats.manaMax, game.mana + it.mana);
  saveSlot(false);
  renderHud();
  setLog(`Usas ${it.name}.`);
  startScene(false);
}

// ================= Muerte permanente =================
function die() {
  game.alive = false;
  const legacy = readLegacy();
  legacy.push({ name: game.name, cls: game.cls, level: game.level, date: toISODate() });
  safeStore(LEGACY_KEY, JSON.stringify(legacy.slice(-50)));
  const s = readSlots();
  s[slotIndex] = null;
  writeSlots(s);
  game = null;
  setLog("Has caído. La ranura se borra: la aventura termina aquí.");
  renderSlots();
  show("screenMenu");
}

// ================= Utilidades =================
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ================= Ajustes =================
$("apiKey").value = settings().apiKey || "";
$("model").value = settings().model || "gemini-2.5-flash-lite";
$("btnSettings").onclick = () => show("screenSettings");
$("btnBackSettings").onclick = () => show(game ? "screenGame" : "screenMenu");
$("btnSaveSettings").onclick = () => {
  const ok = safeStore(SETTINGS_KEY, JSON.stringify({
    apiKey: $("apiKey").value.trim(),
    model: $("model").value.trim() || "gemini-2.5-flash-lite",
  }));
  $("settingsStatus").textContent = ok
    ? "Ajustes guardados en este dispositivo."
    : "El navegador no permite guardar (¿navegación privada?). La clave valdrá solo en esta sesión si la guardas de nuevo al reabrir.";
};

renderSlots();
show("screenMenu");
