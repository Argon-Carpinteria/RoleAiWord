import { CLASSES, DICE, diceEffect, CONSUMABLES, ENEMIES, MAPS, ACADEMY_LEVEL, ARENA_LEVEL, SUBCLASS_LEVEL, MAX_LEVEL, DIST_MAX, DIST_LABELS, xpForLevel } from "./world.js";
import { narrate, summarize } from "./ai.js";
import { drawMap, drawBattle, battleFX, stepBattleFX, addFloat, setEnemyIntent, resetEnemyIntent } from "./render.js";
import { heroPortrait } from "./portrait.js";

const $ = (id) => document.getElementById(id);
const SLOTS_KEY = "roleaiword.slots";
const SETTINGS_KEY = "roleaiword.settings";
const LEGACY_KEY = "roleaiword.legacy";
const DAY_KEY = "roleaiword.lastDay";

// Props decorativos por mapa (posición en tiles). Cada mapa tiene su ambiente:
// ciudad con carteles y antorchas, bosque con árboles y flores, mina con
// paredes de roca, templo con columnas y un cofre al fondo.
const PROPS = {
  ciudad: [
    { sprite: "tree", x: 2, y: 2 }, { sprite: "tree", x: 17, y: 2 },
    { sprite: "sign", x: 9, y: 4 }, { sprite: "chest", x: 9, y: 9 },
    { sprite: "bush", x: 5, y: 7 }, { sprite: "bush", x: 14, y: 6 },
  ],
  bosque: [
    { sprite: "tree", x: 3, y: 4 }, { sprite: "tree", x: 14, y: 8 },
    { sprite: "tree", x: 9, y: 2 }, { sprite: "tree", x: 6, y: 10 },
    { sprite: "tree", x: 16, y: 3 }, { sprite: "flowers", x: 11, y: 6 },
    { sprite: "flowers", x: 5, y: 12 }, { sprite: "rock", x: 12, y: 11 },
    { sprite: "chest", x: 10, y: 6 },
  ],
  mina: [
    { sprite: "wall", x: 5, y: 5 }, { sprite: "wall", x: 13, y: 9 },
    { sprite: "wall", x: 7, y: 12 }, { sprite: "rock", x: 4, y: 8 },
    { sprite: "rock", x: 15, y: 4 }, { sprite: "rock", x: 10, y: 3 },
    { sprite: "torch", x: 8, y: 7 }, { sprite: "chest", x: 17, y: 12 },
  ],
  templo: [
    { sprite: "wall", x: 4, y: 3 }, { sprite: "wall", x: 15, y: 10 },
    { sprite: "wall", x: 6, y: 12 }, { sprite: "torch", x: 10, y: 5 },
    { sprite: "torch", x: 12, y: 5 }, { sprite: "chest", x: 10, y: 6 },
    { sprite: "flowers", x: 3, y: 12 },
  ],
};

let game = null;
let slotIndex = null;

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
  heroPortrait("menuPortrait");
  readSlots().forEach((s, i) => {
    const row = document.createElement("div");
    row.className = "slot";
    const info = document.createElement("div");
    info.innerHTML = s
      ? `<strong>${s.name}</strong> · ${CLASSES[s.cls].name} (${s.subclass || "sin subclase"}) · nivel ${s.level}<br><span class="hint">${MAPS[s.map] ? MAPS[s.map].name : "—"} · turno ${s.turn}</span>`
      : `<span class="hint">Ranura ${i + 1} vacía</span>`;
    const btn = document.createElement("button");
    btn.className = s ? "primary" : "ghost";
    btn.textContent = s ? "Continuar" : "Nueva";
    btn.onclick = () => {
      slotIndex = i;
      if (s) { game = s; enterGame(); }
      else { show("screenCreate"); updateClassInfo(); heroPortrait("createPortrait"); }
    };
    // Borrado de UNA ranura: botón pequeño a la derecha (con confirmación inline).
    if (s) {
      const del = document.createElement("button");
      del.className = "ghost danger small";
      del.textContent = "✕";
      del.title = "Borrar esta partida";
      del.setAttribute("aria-label", "Borrar la partida de la ranura " + (i + 1));
      del.onclick = () => {
        if (del.dataset.confirm === "1") {
          const slots = readSlots();
          slots[i] = null;
          writeSlots(slots);
          renderSlots();
          setLogMenu(`Ranura ${i + 1} borrada.`);
        } else {
          del.dataset.confirm = "1";
          del.textContent = "¿✕?";
          del.classList.add("sure");
          setTimeout(() => { if (del.isConnected) { del.dataset.confirm = ""; del.textContent = "✕"; del.classList.remove("sure"); } }, 2500);
        }
      };
      row.append(info, btn, del);
    } else {
      row.append(info, btn);
    }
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

// Mensajes del menú (no hay #log visible fuera de la partida).
function setLogMenu(t) {
  const el = $("menuMsg");
  if (el) el.textContent = t;
}

// Borrado total: ranuras + cementerio, con confirmación inline en dos pasos.
$("btnWipe").onclick = () => { $("wipeConfirm").hidden = false; };
$("btnWipeNo").onclick = () => { $("wipeConfirm").hidden = true; };
$("btnWipeYes").onclick = () => {
  writeSlots([null, null, null]);
  safeStore(LEGACY_KEY, "[]");
  $("wipeConfirm").hidden = true;
  game = null;
  renderSlots();
  setLogMenu("Todo borrado: ranuras y cementerio.");
};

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
// Guardado con debounce: moverse por el mapa no escribe en localStorage a cada
// paso (que es lo que más se toca en pantalla táctil); se escribe tras una
// pausa de 400 ms sin actividad. saveSlot(true) sigue escribiendo al momento.
let saveTimer = null;
function saveSlotDebounced() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; if (game) saveSlot(false); }, 400);
}
function saveSlot(toast = true) {
  const s = readSlots();
  s[slotIndex] = game;
  writeSlots(s);
  if (toast) setLog("Partida guardada.");
}

function enterGame() {
  // Migración de partidas guardadas con el combate antiguo (sin dist/round/intent):
  // se descarta el combate a medias y se vuelve a exploración, más seguro que
  // intentar adivinar la distancia de un combate del formato viejo.
  if (game.combat && (game.combat.dist === undefined || game.combat.round === undefined)) {
    game.combat = null;
  }
  show("screenGame");
  checkDayAndCurse();
  renderHud();
  requestAnimationFrame(() => {
    if (game.combat) { pickEnemyIntent(); renderCombat(); }
    else { drawWorld(); startScene(false); }
  });
  // Corrección de visibilidad para Safari/iPadOS: al volver de Ajustes o de otra
  // pantalla, un canvas que quedó hidden en un turno anterior puede no repintarse.
  // Se fuerza un repintado tras el cambio de sección, cuando el canvas ya es visible
  // en el layout, para que el mapa aparezca siempre.
  setTimeout(() => { if (game && !game.combat) forceWorldRedraw(); }, 60);
}

// iPadOS descarta los bitmaps del canvas cuando Safari pasa a segundo plano y
// los devuelve en negro/blanco. Al volver a la app se repinta el mapa o la batalla.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !game) return;
  if (game.combat) { battleFX.heroOffset = 0; battleFX.enemyOffset = 0; drawCombatCanvas(); }
  else forceWorldRedraw();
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
// Repintado sucio: si el héroe no se movió ni cambió el mapa, no se redibuja
// (ahorra batería en iPad; el canvas del mundo es 320×240 tiles y es lo más caro).
let lastMapDrawn = null;
function drawWorld() {
  if (!game) return;
  document.body.classList.remove("in-combat");
  $("combat").hidden = true;
  $("world").hidden = false;
  const key = `${game.map}:${game.pos.x},${game.pos.y}`;
  if (lastMapDrawn !== key) {
    drawMap($("world"), game.map, game.pos, PROPS[game.map] || []);
    lastMapDrawn = key;
  }
}
function forceWorldRedraw() { lastMapDrawn = null; drawWorld(); }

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
  if (Math.random() < 0.12) { lastMapDrawn = null; return startCombat(); }
  drawWorld();
  saveSlotDebounced();
}

function interact() {
  if (game.combat) return;
  // Cofres: se abren (sprite abierto) y dan una poción.
  const chest = (PROPS[game.map] || []).find((p) => p.sprite === "chest" && !p.open && Math.abs(p.x - game.pos.x) + Math.abs(p.y - game.pos.y) <= 1);
  if (chest) {
    chest.open = true; // queda abierto para siempre: se ve el hueco vacío
    game.inventory.pocion_menor = (game.inventory.pocion_menor || 0) + 1;
    setLog("El cofre se abre con un crujido: dentro hay una poción menor.");
    lastMapDrawn = null; // el cofre cambia de sprite: repintar sí o sí
    saveSlot(false);
    return drawWorld();
  }
  // Descansar: recupera algo de vida y energía, pero pasa un turno (riesgo).
  setLog("No hay nada aquí. Quizá en otra parte. (Puedes descansar desde las decisiones.)");
}

// Descanso: cura 25% de vida y recupera energía; consume un turno y puede atraer un encuentro.
function rest() {
  if (game.combat) return;
  const s = game.stats;
  const healV = Math.round(s.vitMax * 0.25);
  const healE = Math.round(s.enMax * 0.4);
  game.hp = Math.min(s.vitMax, game.hp + healV);
  game.energy = Math.min(s.enMax, game.energy + healE);
  game.turn += 1;
  setLog(`Descansas junto al fuego: +${healV} de vida, +${healE} de energía. La noche pasa…`);
  saveSlot(false);
  renderHud();
  // Dormir en terreno peligroso tiene riesgo: 30% de encuentro al despertar.
  if (game.map === "ciudad" || Math.random() >= 0.3) { startScene(false); return; }
  lastMapDrawn = null;
  startCombat();
}

// Viajar al siguiente mapa (ciudad → bosque → mina → templo) si tienes nivel.
function travel() {
  const m = MAPS[game.map];
  if (!m.next) return setLog("No hay más allá que explorar… por ahora.");
  if (game.level < m.nextLevel) return setLog(`Ese camino es demasiado peligroso (nivel ${m.nextLevel} recomendado).`);
  const prev = MAPS[game.map].name;
  game.map = m.next;
  game.pos = { x: 9, y: 11 };
  lastMapDrawn = null;
  saveSlot(false);
  renderHud();
  drawWorld();
  setLog(`Caminas de ${prev} a ${MAPS[game.map].name}.`);
  startScene(false);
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
  addChoice(box, "Descansar junto al fuego (cura 25%)", rest);
  addChoice(box, `Viajar a ${MAPS[game.map].next ? MAPS[MAPS[game.map].next].name : "…"} (nivel ${MAPS[game.map].nextLevel}+)`, travel);
  if (game.map !== "ciudad") addChoice(box, "Volver a la ciudad", () => { game.map = "ciudad"; game.pos = { x: 9, y: 11 }; lastMapDrawn = null; drawWorld(); startScene(false); });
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

// ================= Combate táctico =================
// Distancias: 1 = cuerpo a cuerpo, 2 = media distancia, 3 = alejado.
// El enemigo "piensa": cada ronda telegrafía su intención (bocadillo 💭 y texto
// bajo el canvas) ANTES de actuar, para que puedas moverte o defenderte en
// consecuencia. Moverse no gasta el turno de ataque: decide cada acción.
function startCombat() {
  const pool = ENEMIES.filter((e) => e.level <= Math.ceil(game.level / 3) + 1);
  const e = pool[Math.floor(Math.random() * pool.length)];
  const rnd = Math.random();
  const startDist = e.id === "araña" || e.id === "quimera" ? (rnd < 0.6 ? 2 : 3) : (rnd < 0.5 ? 1 : 2);
  game.combat = {
    enemy: { ...e, maxHp: e.hp, sprite: e.sprite || "slime" },
    dist: startDist, round: 1, intent: null, shield: 0,
  };
  saveSlot(false);
  setLog(`¡${e.name} te bloquea el paso!`);
  pickEnemyIntent();
  renderCombat();
}

// Elige la intención del enemigo de su repertorio (brains) y la telegrafía.
function pickEnemyIntent() {
  const c = game.combat;
  const opts = c.enemy.brains || [{ intent: "Ataca sin ton ni son.", telegraph: "Te mira fijamente.", act: "approach-attack", power: 1, telegraphColor: "#d65a6a" }];
  // La intención se elige con semilla por ronda: rejugable y predecible tras cargar.
  const rnd = seeded(game.seed + game.turn * 31 + c.round * 7);
  c.intent = opts[Math.floor(rnd() * opts.length)];
  setEnemyIntent(c.intent);
  $("enemyThought").textContent = `Piensa: ${c.intent.intent}`;
}

// Botones de combate: acciones + controles de movimiento (acercarse/alejarse).
function renderCombat() {
  const c = game.combat;
  if (!c) return;
  document.body.classList.add("in-combat");
  $("world").hidden = true;
  $("combat").hidden = false;
  $("choices").innerHTML = "";
  $("scene").textContent = `¡${c.enemy.name} aparece!`;
  updateDistLabel();

  const row = $("combatBtns");
  row.innerHTML = "";
  const btn = (text, fn, cls = "ghost", title = "") => { const b = document.createElement("button"); b.className = cls; b.textContent = text; if (title) b.title = title; b.onclick = fn; row.append(b); };

  // Ataque básico: melee (a distancia 1), como las skills de contacto.
  const inMelee = c.dist === 1;
  btn(inMelee ? "Atacar" : "Acercarse y atacar", () => playerAct("attack"), "primary",
    inMelee ? "" : "Avanza hasta el enemigo y golpea en el mismo turno");

  // Habilidades de clase: a distancia no gastan acercamiento.
  CLASSES[game.cls].skills.forEach((sk) => {
    const kind = sk.range === "ranged" ? "🎯" : sk.range === "self" ? "✨" : "⚔️";
    btn(`${kind} ${sk.name} (${sk.cost})`, () => playerAct("skill", sk), "ghost",
      sk.range === "ranged" ? "Funciona a cualquier distancia" : sk.range === "self" ? "Sobre ti mismo" : "Solo cuerpo a cuerpo");
  });
  btn("🛡️ Defender", () => playerAct("defend"));
  if (game.inventory.pocion_menor > 0) btn("🧪 Poción", () => playerAct("item", "pocion_menor"));
  btn("🏃 Huir", () => playerAct("flee"), "danger");

  // Movimiento táctico: acercarse / alejarse sin perder el turno de ataque.
  const moveRow = $("combatMove");
  moveRow.innerHTML = "";
  const mk = (text, dir, cls) => {
    const b = document.createElement("button");
    b.className = cls || "";
    b.textContent = text;
    const can = dir === "in" ? c.dist > 1 : c.dist < DIST_MAX;
    b.disabled = !can;
    b.onclick = () => combatMove(dir);
    moveRow.append(b);
  };
  mk("◀ Acercarse", "in");
  mk("Alejarse ▶", "out");
  drawCombatCanvas();
  renderHud();
}

function updateDistLabel() {
  const c = game.combat;
  $("distLabel").textContent = `Distancia: ${DIST_LABELS[c.dist]} (${c.dist}/${DIST_MAX}) · Ronda ${c.round}`;
}

// Moverse en combate: no gasta la acción de ataque del turno.
function combatMove(dir) {
  const c = game.combat;
  if (!c) return;
  if (dir === "in" && c.dist > 1) c.dist -= 1;
  if (dir === "out" && c.dist < DIST_MAX) c.dist += 1;
  else return;
  updateDistLabel();
  drawCombatCanvas();
  saveSlotDebounced();
  setLog(dir === "in" ? "Te acercas." : "Te alejas con cuidado.");
  renderCombat();
}

function drawCombatCanvas() {
  const c = game.combat;
  // Guarda de la animación: el combate puede terminar (null) mientras un frame
  // aún está en cola; sin esto Safari lanza "Cannot read properties of null".
  if (!c) return;
  drawBattle(
    $("battle"),
    { hp: game.hp, max: game.stats.vitMax, shield: c.heroShield || 0 },
    { name: c.enemy.name, hp: c.enemy.hp, max: c.enemy.maxHp, sprite: c.enemy.sprite, dist: c.dist },
    { round: c.round },
  );
}

// Bucle de animación efímero: solo corre mientras haya efectos activos.
let fxRunning = false;
function runFX() {
  if (fxRunning) return;
  fxRunning = true;
  const step = () => {
    if (!game || !game.combat) { fxRunning = false; return; }
    const alive = stepBattleFX();
    drawCombatCanvas();
    if (alive) requestAnimationFrame(step);
    else fxRunning = false;
  };
  requestAnimationFrame(step);
}

// Empuja al héroe hacia el enemigo (acercarse-atacar) y devuelve el golpe animado.
function playerAct(kind, arg) {
  const c = game.combat;
  if (!c) return;
  const s = game.stats;
  let msg = "";
  if (kind === "attack") {
    if (c.dist > 1) {
      // Acercarse y atacar en el mismo turno: la distancia se cierra a 1.
      c.dist = 1;
      battleFX.heroOffset = 55;
      updateDistLabel();
    }
    let dmg = Math.round(s.esg * 2 + Math.random() * 6 + s.fue);
    if (c.enemyShield) { const absorbed = Math.min(c.enemyShield, dmg); dmg -= absorbed; c.enemyShield -= absorbed; if (c.enemyShield <= 0) c.enemyShield = 0; }
    c.enemy.hp -= dmg;
    msg = `Atacas por ${dmg}.`;
    battleFX.enemyHit = 1;
    addFloat(`-${dmg}`, "#f1ebff", 240, 90);
    runFX();
  }
  if (kind === "skill") {
    if (game.energy < arg.cost) return setLog("No tienes energía suficiente.");
    game.energy -= arg.cost;
    if (arg.range === "melee" && c.dist > 1) return setLog(`${arg.name} requiere cuerpo a cuerpo: acércate primero.`);
    if (arg.heal) { game.hp = Math.min(s.vitMax, game.hp + arg.heal); msg = `${arg.name}: +${arg.heal} de vida.`; addFloat(`+${arg.heal}`, "#5ac98a", 100, 90); runFX(); }
    if (arg.shield) { c.heroShield = arg.shield; msg = `${arg.name}: barrera de ${arg.shield}.`; addFloat(`+${arg.shield} 🛡`, "#6aa8e0", 100, 80); runFX(); }
    if (arg.power) {
      const d = Math.round(arg.power * (s.esg + s.mag + s.fue) + Math.random() * 5);
      c.enemy.hp -= d;
      msg = `${arg.name} por ${d}.`;
      battleFX.enemyHit = 1;
      addFloat(`-${d}`, "#e0b95a", 240, 90);
      runFX();
    }
  }
  if (kind === "defend") { c.heroShield = Math.round(s.dur * 1.5); msg = "Te cubres con tu escudo."; addFloat("🛡", "#6aa8e0", 100, 80); runFX(); }
  if (kind === "item") {
    const it = CONSUMABLES[arg];
    game.inventory[arg] -= 1;
    game.hp = Math.min(s.vitMax, game.hp + it.heal);
    msg = `${it.name}: +${it.heal} de vida.`;
    addFloat(`+${it.heal}`, "#5ac98a", 100, 90);
    runFX();
  }
  if (kind === "flee") {
    // Huir a distancia es más fácil: el enemigo necesita alcanzarte.
    const chance = c.dist === 1 ? 0.4 : c.dist === 2 ? 0.6 : 0.8;
    if (Math.random() < chance) { game.combat = null; endCombatUI(); saveSlot(false); drawWorld(); return startScene(true); }
    msg = "No logras huir.";
  }
  if (c.enemy.hp <= 0) return endCombat(msg);
  enemyAct(msg);
}

// El enemigo ejecuta su intención telegrafiada del turno anterior.
function enemyAct(prefix) {
  const c = game.combat;
  const intent = c.intent || {};
  let msg = `${prefix} `;

  const doDamage = (mult, flavor) => {
    let dmg = Math.max(1, Math.round(c.enemy.atk * (mult || 1) - game.stats.dur / 4));
    if (c.heroShield) { const absorbed = Math.min(c.heroShield, dmg); dmg -= absorbed; c.heroShield -= absorbed; if (c.heroShield <= 0) c.heroShield = 0; }
    game.hp -= dmg;
    battleFX.heroHit = 1;
    addFloat(`-${dmg}`, "#d65a6a", 100, 80);
    msg += `${flavor || c.enemy.name} te golpea por ${dmg}.`;
  };

  switch (intent.act) {
    case "approach-attack": {
      if (c.dist > 1) { c.dist -= 1; updateDistLabel(); msg += `Avanza hacia ti. `; }
      doDamage(intent.power, c.enemy.name);
      break;
    }
    case "ranged-attack": {
      // A distancia funciona desde cualquier posición, pero te cubres mejor lejos.
      const cover = c.dist === 3 ? 0.6 : c.dist === 2 ? 0.8 : 1;
      const base = Math.max(1, Math.round(c.enemy.atk * (intent.power || 1) * cover - game.stats.dur / 4));
      let dmg = base;
      if (c.heroShield) { const absorbed = Math.min(c.heroShield, dmg); dmg -= absorbed; c.heroShield -= absorbed; if (c.heroShield <= 0) c.heroShield = 0; }
      game.hp -= dmg;
      battleFX.heroHit = 1;
      addFloat(`-${dmg}`, "#e0b95a", 100, 80);
      msg += `${intent.intent} Recibes ${dmg}.`;
      break;
    }
    case "buff-heal": {
      const before = c.enemy.hp;
      c.enemy.hp = Math.min(c.enemy.maxHp, c.enemy.hp + (intent.heal || 10));
      addFloat(`+${c.enemy.hp - before}`, "#5ac98a", 240, 90);
      msg += `${c.enemy.name} se cura ${c.enemy.hp - before}. ¡Dale caña ya!`;
      break;
    }
    case "taunt": {
      // El insulto no daña, pero te quita energía (rabia).
      game.energy = Math.max(0, game.energy - 6);
      addFloat("-6 ⚡", "#e0b95a", 100, 70);
      msg += `${intent.intent} Pierdes 6 de energía por la rabia.`;
      break;
    }
    case "defend": {
      c.enemyShield = (c.enemyShield || 0) + (intent.shield || 10);
      msg += `${intent.intent} Se cubre (+${intent.shield || 10}).`;
      break;
    }
    case "retreat-think": {
      if (c.dist < DIST_MAX) { c.dist += 1; updateDistLabel(); msg += "Se aleja observándote. "; }
      msg += "Está valorando tu siguiente movimiento.";
      break;
    }
    default: {
      doDamage(1, c.enemy.name);
    }
  }

  setLog(msg);
  runFX();
  if (game.hp <= 0) return die();
  c.round += 1;
  saveSlotDebounced();
  pickEnemyIntent(); // Nueva intención para la siguiente ronda.
  renderCombat();
}

function endCombat(msg) {
  const c = game.combat;
  // El escudo del enemigo amortigua el golpe final si aún le quedaba.
  let gain = Math.round(c.enemy.maxHp * 0.6 * xpMultiplier());
  game.combat = null;
  game.xp += gain;
  game.recent.push(`Venciste a ${c.enemy.name}.`);
  checkLevel();
  saveSlot(false);
  setLog(`${msg} ¡Victoria! +${gain} XP.`);
  endCombatUI();
  drawWorld();
  startScene(true);
}

function endCombatUI() {
  document.body.classList.remove("in-combat");
  $("combat").hidden = true;
  resetEnemyIntent();
  $("enemyThought").textContent = "";
  battleFX.floats = [];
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
