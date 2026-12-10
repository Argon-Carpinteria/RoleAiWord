import { CLASSES, DICE, diceEffect, CONSUMABLES, ENEMIES, MAPS, ACADEMY_LEVEL, ARENA_LEVEL, SUBCLASS_LEVEL, MAX_LEVEL, xpForLevel } from "./world.js";
import { narrate, summarize } from "./ai.js";

const $ = (id) => document.getElementById(id);
const SLOTS_KEY = "roleaiword.slots";
const SETTINGS_KEY = "roleaiword.settings";
const LEGACY_KEY = "roleaiword.legacy";
const DAY_KEY = "roleaiword.lastDay";

let game = null;     // partida activa
let slotIndex = null;

// ================= Pantallas =================
function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("is-active", s.id === id));
  window.scrollTo(0, 0);
}

// ================= Almacenamiento =================
function readSlots() {
  try { return JSON.parse(localStorage.getItem(SLOTS_KEY) || "[null,null,null]"); }
  catch { return [null, null, null]; }
}
function writeSlots(s) { localStorage.setItem(SLOTS_KEY, JSON.stringify(s)); }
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
  const slots = readSlots();
  slots.forEach((s, i) => {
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
  const seed = Math.floor(Math.random() * 1e9); // mundo distinto en cada partida
  game = {
    name, cls, subclass: null, level: 1, xp: 0,
    stats: { ...base, vitMax: base.vit, manaMax: base.int * 10, enMax: base.ene },
    hp: base.vit, mana: base.int * 10, energy: base.ene,
    map: "ciudad", turn: 1, seed,
    flags: {}, inventory: { pocion_menor: 2, elixir_energia: 1 }, cooldowns: {},
    dice: { ambar: 1 }, diceUsedDay: null,
    summary: "", recent: [], pendingSub: false, combat: null, alive: true,
    lastMessage: "",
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
  if (game.combat) renderCombat();
  else startScene(false);
}

$("btnSave").onclick = () => saveSlot(true);
$("btnMenu").onclick = () => { saveSlot(false); game = null; renderSlots(); show("screenMenu"); };

function setLog(t) { $("log").textContent = t; }

// Reloj: si el iPad va hacia atrás se activa la maldición del Sello del Tiempo Roto.
function checkDayAndCurse() {
  const today = new Date().toISOString().slice(0, 10);
  const last = localStorage.getItem(DAY_KEY);
  if (last && today < last && !game.flags.curse_time) {
    game.flags.curse_time = true;
    setLog("El reloj retrocedió. Sientes el Sello del Tiempo Roto: progresas más lento y los dados cuestan más energía.");
  }
  if (last === null || today > last) localStorage.setItem(DAY_KEY, today);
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

// Escena: la narración viene de Gemini si hay clave; si no, de textos locales.
async function startScene(fromCombat) {
  const s = settings();
  const instr = fromCombat
    ? "El combate terminó. Narra la consecuencia y pregunta qué hacer."
    : `Escena nueva en ${MAPS[game.map].name}. Da un giro inesperado y ofrece decisiones.`;
  $("scene").textContent = "…";
  $("choices").innerHTML = "";
  const local = localScene();
  const ai = await narrate({
    apiKey: s.apiKey, model: s.model || "gemini-2.5-flash-lite",
    summary: game.summary || "Inicio de la aventura.",
    recent: game.recent.slice(-3).join(" | ") || "ninguno",
    instruction: instr,
  });
  const scene = ai || local;
  $("scene").textContent = scene.text;
  renderChoices(scene.choices);
  if (!ai) setLog("Narración local (añade tu clave de Gemini en Ajustes para historias generadas).");
}

// Textos locales: se usan sin clave. Cambian con la semilla y el mapa.
function localScene() {
  const rnd = seeded(game.seed + game.turn);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const map = MAPS[game.map];
  const events = [
    `Un mercader te ofrece un mapa "totalmente real" por tres monedas. Parece sospechoso.`,
    `Un perro con sombrero te sigue desde hace dos calles y finge no conocerte.`,
    `Escuchas una discusión sobre un dragón que, según dicen, se mudó a un sótano.`,
    `Una estatua te guiña el ojo. Tú decides si fingir que no lo has visto.`,
  ];
  return {
    text: `${map.desc}\n\n${pick(events)}`,
    choices: [
      "Investigar con cuidado.",
      "Ignorarlo y seguir tu camino.",
      "Buscar pelea con lo primero que se mueva.",
    ],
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
  free.onclick = () => {
    const t = prompt("¿Qué haces?");
    if (t && t.trim()) resolveChoice(-1, t.trim().slice(0, 200));
  };
  box.append(free);
  // Acciones fijas del juego (combate, dado, ciudad, academia, arena).
  box.append(...gameActions());
}

function gameActions() {
  const out = [];
  const add = (text, fn, cls = "ghost") => {
    const b = document.createElement("button");
    b.className = cls;
    b.textContent = text;
    b.onclick = fn;
    out.push(b);
  };
  add("Buscar combate", () => startCombat(), "primary");
  if (game.dice && Object.keys(game.dice).length && !game.diceDoneToday) {
    add("Lanzar dado de magia (1 vez al día)", () => rollDice());
  }
  if (game.level >= ACADEMY_LEVEL) add("Ir a la Academia (mejorar una habilidad al día)", () => setLog("La Academia abrirá su aula en la siguiente versión."));
  if (game.level >= ARENA_LEVEL) add("Entrar a la Arena (oro necesario)", () => setLog("La Arena llegará en la siguiente versión."));
  if (game.level >= SUBCLASS_LEVEL && !game.subclass) add("Elegir subclase", () => chooseSubclass());
  if (game.map !== "ciudad") add("Volver a la ciudad", () => { game.map = "ciudad"; startScene(false); });
  for (const k of Object.keys(game.inventory)) {
    if (game.inventory[k] > 0 && CONSUMABLES[k]) {
      add(`Usar ${CONSUMABLES[k].name} (${game.inventory[k]})`, () => useItem(k));
    }
  }
  return out;
}

// Decisión narrativa: cambia banderas y, de vez en cuando, lleva a combate.
function resolveChoice(idx, text) {
  game.turn += 1;
  const r = seeded(game.seed + game.turn * 7)();
  game.recent.push(`Turno ${game.turn}: ${text}`);
  if (game.recent.length > 4) game.recent.shift();
  game.flags[`choice_${game.turn}`] = idx;

  // Consecuencias de código (la IA no decide resultados).
  if (r < 0.2) {
    game.map = game.map === "ciudad" ? "bosque" : game.map === "bosque" ? "mina" : game.map === "mina" ? "templo" : "ciudad";
  }
  if (r > 0.75) { game.xp += Math.round(20 * xpMultiplier()); checkLevel(); }
  if (game.turn % 4 === 0) { game.summary = game.summary.slice(-600); updateSummary(); }
  saveSlot(false);
  renderHud();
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
  const today = new Date().toISOString().slice(0, 10);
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

// ================= Combate por turnos =================
function startCombat() {
  const pool = ENEMIES.filter((e) => e.level <= Math.ceil(game.level / 3) + 1);
  const e = pool[Math.floor(Math.random() * pool.length)];
  game.combat = { enemy: { ...e, maxHp: e.hp }, turnDone: false };
  saveSlot(false);
  renderCombat();
}

function renderCombat() {
  const c = game.combat;
  const box = $("combat");
  box.hidden = false;
  $("choices").innerHTML = "";
  $("scene").textContent = `¡${c.enemy.name} aparece! (vida ${Math.max(0, c.enemy.hp)}/${c.enemy.maxHp})`;
  box.innerHTML = `<div class="row" id="combatBtns"></div>`;
  const row = box.querySelector("#combatBtns");
  const btn = (text, fn, cls = "ghost") => { const b = document.createElement("button"); b.className = cls; b.textContent = text; b.onclick = fn; row.append(b); };
  const skills = CLASSES[game.cls].skills;
  btn("Atacar", () => playerAct("attack"), "primary");
  skills.forEach((sk) => btn(`${sk.name} (${sk.cost} energía)`, () => playerAct("skill", sk)));
  btn("Defender", () => playerAct("defend"));
  if (game.inventory.pocion_menor > 0) btn("Poción (1 turno)", () => playerAct("item", "pocion_menor"));
  btn("Huir", () => playerAct("flee"), "danger");
  renderHud();
}

function playerAct(kind, arg) {
  const c = game.combat;
  const s = game.stats;
  let msg = "";
  if (kind === "attack") {
    const dmg = Math.round(s.esg * 2 + Math.random() * 6 + s.fue);
    c.enemy.hp -= dmg;
    msg = `Atacas por ${dmg}.`;
  }
  if (kind === "skill") {
    if (game.energy < arg.cost) return setLog("No tienes energía suficiente.");
    game.energy -= arg.cost;
    if (arg.heal) { game.hp = Math.min(s.vitMax, game.hp + arg.heal); msg = `${arg.name}: recuperas ${arg.heal} de vida.`; }
    if (arg.shield) { game.combat.shield = arg.shield; msg = `${arg.name}: barrera de ${arg.shield}.`; }
    if (arg.power) { const d = Math.round(arg.power * (s.esg + s.mag + s.fue) + Math.random() * 5); c.enemy.hp -= d; msg = `${arg.name} por ${d}.`; }
  }
  if (kind === "defend") { game.combat.shield = Math.round(s.dur * 1.5); msg = "Te cubres con tu escudo."; }
  if (kind === "item") {
    const it = CONSUMABLES[arg];
    game.inventory[arg] -= 1;
    game.hp = Math.min(s.vitMax, game.hp + it.heal);
    msg = `${it.name}: +${it.heal} de vida.`;
  }
  if (kind === "flee") {
    if (Math.random() < 0.5) { game.combat = null; saveSlot(false); return startScene(true); }
    msg = "No logras huir.";
  }
  if (c.enemy.hp <= 0) return endCombat(true, msg);
  enemyAct(msg);
}

function enemyAct(prefix) {
  const c = game.combat;
  let dmg = Math.max(1, c.enemy.atk - Math.round(game.stats.dur / 4));
  if (c.shield) { const absorbed = Math.min(c.shield, dmg); dmg -= absorbed; c.shield = 0; }
  game.hp -= dmg;
  const msg = `${prefix} ${c.enemy.name} te golpea por ${dmg}.`;
  setLog(msg);
  if (game.hp <= 0) return die();
  saveSlot(false);
  renderCombat();
}

function endCombat(won, msg) {
  const c = game.combat;
  game.combat = null;
  const gain = Math.round(c.enemy.maxHp * 0.6 * xpMultiplier());
  game.xp += gain;
  game.recent.push(`Venciste a ${c.enemy.name}.`);
  checkLevel();
  saveSlot(false);
  setLog(`${msg} ¡Victoria! +${gain} XP.`);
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
  const pick = prompt(`Elige subclase:\n${opts.map((o, i) => `${i + 1}. ${o}`).join("\n")}`);
  const n = Number(pick);
  if (n >= 1 && n <= opts.length) {
    game.subclass = opts[n - 1];
    saveSlot(false);
    renderHud();
    setLog(`Te conviertes en ${game.subclass}.`);
  }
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
  legacy.push({ name: game.name, cls: game.cls, level: game.level, date: new Date().toISOString() });
  localStorage.setItem(LEGACY_KEY, JSON.stringify(legacy.slice(-50)));
  const s = readSlots();
  s[slotIndex] = null;
  writeSlots(s);
  game = null;
  alert("Has caído. La ranura se borra: la aventura termina aquí.");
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
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    apiKey: $("apiKey").value.trim(),
    model: $("model").value.trim() || "gemini-2.5-flash-lite",
  }));
  $("settingsStatus").textContent = "Ajustes guardados en este dispositivo.";
};

renderSlots();
show("screenMenu");
