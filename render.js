// Dibujo en canvas: mapas por tiles con gradientes, sprites, batalla táctica y HUD de iconos.
import { PALETTE, SPRITES, ICONS } from "./sprites.js";
import { DIST_MAX } from "./world.js";

const TILE = 16;
const MAP_TILES = {
  ciudad: { w: 20, h: 15, top: "#3a2f55", bottom: "#1d1730", floor: "#4a3d68", deco: "sign" },
  bosque: { w: 20, h: 15, top: "#1b3a2b", bottom: "#0c1a13", floor: "#23402f", deco: "tree" },
  mina:   { w: 20, h: 15, top: "#2a2a3a", bottom: "#101018", floor: "#33334a", deco: "wall" },
  templo: { w: 20, h: 15, top: "#2e1f3d", bottom: "#0a0712", floor: "#3b2a50", deco: "wall" },
};

// Paleta de un sprite: convierte la matriz en un canvas pequeño (cacheado).
const cache = new Map();
function spriteCanvas(name, matrix, scale = 1) {
  const key = `${name}-${scale}`;
  if (cache.has(key)) return cache.get(key);
  const h = matrix.length, w = matrix[0].length;
  const c = document.createElement("canvas");
  c.width = w * scale; c.height = h * scale;
  const g = c.getContext("2d");
  matrix.forEach((row, y) => [...row].forEach((ch, x) => {
    const col = PALETTE[ch];
    if (!col) return;
    g.fillStyle = col;
    g.fillRect(x * scale, y * scale, scale, scale);
  }));
  cache.set(key, c);
  return c;
}

function drawSprite(g, name, x, y, scale = 1) {
  const m = SPRITES[name] || ICONS[name];
  if (!m) return;
  g.drawImage(spriteCanvas(name, m, scale), Math.round(x), Math.round(y));
}

// ================= Mapa del mundo =================
// Fondo con gradiente, suelo a tiles con textura por bioma, muros de perímetro
// sólidos y decoración. El héroe se dibuja a 2× (32 px) con sombra al pie.
export function drawMap(canvas, mapId, player, props = []) {
  const g = canvas.getContext("2d");
  const map = MAP_TILES[mapId] || MAP_TILES.ciudad;
  const W = map.w * TILE, H = map.h * TILE;
  canvas.width = W; canvas.height = H;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, map.top);
  sky.addColorStop(1, map.bottom);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // Suelo en tiles con borde suave.
  for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) {
    const even = (tx + ty) % 2 === 0;
    g.fillStyle = even ? map.floor : shade(map.floor, -0.08);
    g.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    // Vetas de tierra según bioma (semilla fija por tile: estable entre frames).
    const v = ((tx * 31 + ty * 17) % 7) - 3;
    if (v > 1) {
      g.fillStyle = "rgba(0,0,0,0.10)";
      g.fillRect(tx * TILE + (v * 3), ty * TILE + ((tx + ty) % 2 ? 4 : 9), 5, 2);
    }
  }
  // Perímetro: muro de piedra alrededor del mapa (fila arriba y abajo).
  for (let tx = 0; tx < map.w; tx++) {
    drawSprite(g, "wall", tx * TILE, 0);
    drawSprite(g, "wall", tx * TILE, H - 8);
  }
  // Antorchas fijas en el interior para dar vida.
  drawSprite(g, "torch", 3 * TILE, 4 * TILE + 4);
  drawSprite(g, "torch", 16 * TILE, 4 * TILE + 4);
  drawSprite(g, "torch", 3 * TILE, 10 * TILE + 4);
  drawSprite(g, "torch", 16 * TILE, 10 * TILE + 4);
  // Props decorativos (árboles, muros, piedras, cofres…).
  props.forEach((p) => {
    if (p.sprite === "chest" && p.open) drawSprite(g, "chestOpen", p.x * TILE, p.y * TILE);
    else drawSprite(g, p.sprite, p.x * TILE, p.y * TILE);
  });
  // Jugador con sombra, a 2× de tamaño sobre el tile.
  shadow(g, player.x * TILE + 8, player.y * TILE + 15, 10);
  drawSprite(g, "hero", player.x * TILE - 8, player.y * TILE - 16, 1);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + 255 * amt));
  const gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + 255 * amt));
  const b = Math.max(0, Math.min(255, (n & 255) + 255 * amt));
  return `rgb(${r | 0},${gg | 0},${b | 0})`;
}

function shadow(g, x, y, r) {
  g.fillStyle = "rgba(0,0,0,0.35)";
  g.beginPath();
  g.ellipse(x, y, r, r / 2.5, 0, 0, Math.PI * 2);
  g.fill();
}

// ================= Batalla táctica =================
// Tamaño lógico fijo; el CSS lo escala a ancho completo manteniendo proporción.
const BW = 320, BH = 190;
function ensureBattleCanvas(canvas) {
  if (canvas.width !== BW || canvas.height !== BH) { canvas.width = BW; canvas.height = BH; }
}
// Posición horizontal del héroe y del enemigo según la distancia de combate.
function combatX(dist) {
  const heroX = 64;
  const enemyBase = 250;
  return { heroX, enemyX: enemyBase - (dist - 1) * 55 };
}

// Estado visual de la animación de batalla (se puebla desde game.js).
export const battleFX = {
  heroOffset: 0, enemyOffset: 0,       // desplazamiento de "acercarse"
  heroHit: 0, enemyHit: 0,             // 0..1 temblor por recibir daño
  floats: [],                            // números flotantes {x,y,vy,text,color,life}
  enemyIntent: null,                     // intención telegrafiada del enemigo
  round: 1,                             // ronda actual de combate
};

export function addFloat(text, color, x, y) {
  battleFX.floats.push({ text, color, x, y, vy: -0.7, life: 1 });
}
export function setEnemyIntent(intent) { battleFX.enemyIntent = intent; }
export function resetEnemyIntent() { battleFX.enemyIntent = null; }

export function drawBattle(canvas, hero, enemy, state = {}) {
  ensureBattleCanvas(canvas);
  const g = canvas.getContext("2d");
  const W = BW, H = BH;
  const dist = enemy.dist || 1;

  // Fondo: cielo degradado + suelo con línea de horizonte.
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#2a1b4a");
  sky.addColorStop(1, "#0d0a16");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#2d2344";
  g.fillRect(0, H * 0.72, W, H * 0.28);
  // Puntos de tierra para dar sensación de suelo.
  g.fillStyle = "rgba(255,255,255,0.05)";
  for (let i = 0; i < 24; i++) g.fillRect((i * 37 + 13) % W, H * 0.75 + (i * 11 % 30), 2, 2);

  const { heroX, enemyX } = combatX(dist);
  const heroPX = heroX + (state.heroOffset || 0);
  const enemyPX = enemyX - (state.enemyOffset || 0);
  const heroShake = state.heroHit ? (Math.random() - 0.5) * 6 : 0;
  const enemyShake = state.enemyHit ? (Math.random() - 0.5) * 6 : 0;
  const floorY = H * 0.72;

  // Sombras y sprites. Golem y quimera son más grandes.
  const sp = enemy.sprite || "slime";
  const big = sp === "golem" || sp === "chimera";
  const escale = big ? 3 : 4;
  const eW = (SPRITES[sp] ? SPRITES[sp][0].length : 12) * escale;
  const eH = (SPRITES[sp] ? SPRITES[sp].length : 8) * escale;
  const heroW = 16 * 2, heroH = 16 * 2;
  shadow(g, heroPX + heroW / 2, floorY + 4, 24);
  shadow(g, enemyPX + eW / 2, floorY + 4, 26);
  drawSprite(g, "hero", heroPX + heroShake, floorY - heroH + 4, 2);
  drawSprite(g, sp, enemyPX + enemyShake, floorY - eH + 4, escale);

  // Escudo del héroe (barrera translúcida encima).
  if (hero.shield && hero.shield > 0) {
    g.globalAlpha = 0.25;
    g.strokeStyle = "#6aa8e0";
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(heroPX + heroW / 2, floorY - heroH / 2, heroW * 0.7, heroH * 0.75, 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  }

  // Barras de vida con cifras, estilo HUD de RPG.
  bar(g, 14, 12, 130, hero.hp / hero.max, "#5ac98a", "Héroe", `${Math.max(0, Math.ceil(hero.hp))}/${hero.max}${hero.shield ? " +" + hero.shield : ""}`);
  bar(g, 176, 12, 130, enemy.hp / enemy.max, "#d65a6a", enemy.name, `${Math.max(0, Math.ceil(enemy.hp))}/${enemy.max}`);

  // Indicador de ronda arriba al centro.
  g.fillStyle = "rgba(0,0,0,0.45)";
  g.fillRect(W / 2 - 42, 8, 84, 16);
  g.fillStyle = "#e0b95a";
  g.font = "bold 11px system-ui";
  g.textAlign = "center";
  g.fillText(`Ronda ${state.round || 1}`, W / 2, 20);
  g.textAlign = "left";

  // Bocadillo de pensamiento del enemigo (intención telegrafiada).
  if (battleFX.enemyIntent) {
    const intent = battleFX.enemyIntent;
    const text = intent.telegraph || "";
    g.font = "11px system-ui";
    const tw = g.measureText(text).width;
    const bx = Math.min(Math.max(8, enemyPX - 10), W - tw - 46);
    const by = floorY - eH - 34;
    // globo
    g.fillStyle = "rgba(20,14,32,0.88)";
    g.strokeStyle = intent.telegraphColor || "#a99bc7";
    g.lineWidth = 1.5;
    roundRect(g, bx, by, tw + 20, 20, 6);
    g.fill();
    g.stroke();
    // colita del globo hacia el enemigo
    g.beginPath();
    g.moveTo(Math.min(Math.max(bx + 16, enemyPX + eW / 2 - 6), bx + tw), by + 20);
    g.lineTo(Math.min(Math.max(bx + 24, enemyPX + eW / 2), bx + tw + 6), by + 20);
    g.lineTo(Math.min(Math.max(bx + 16, enemyPX + eW / 2 - 2), bx + tw - 4), by + 27);
    g.fillStyle = "rgba(20,14,32,0.88)";
    g.fill();
    g.fillStyle = "#f1ebff";
    g.fillText(text, bx + 10, by + 13);
  }

  // Números de daño flotantes.
  for (const f of battleFX.floats) {
    g.globalAlpha = Math.max(0, f.life);
    g.fillStyle = f.color;
    g.font = "bold 13px system-ui";
    g.textAlign = "center";
    g.strokeStyle = "rgba(0,0,0,0.7)";
    g.lineWidth = 3;
    g.strokeText(f.text, f.x, f.y);
    g.fillText(f.text, f.x, f.y);
    g.globalAlpha = 1;
    g.textAlign = "left";
  }
}

// Un paso de animación (se llama con requestAnimationFrame SOLO mientras dura
// una animación; en reposo no hay bucle y el navegador puede ahorrar batería).
export function stepBattleFX(now) {
  let alive = false;
  if (battleFX.heroOffset !== 0) { battleFX.heroOffset *= 0.8; if (Math.abs(battleFX.heroOffset) < 1) battleFX.heroOffset = 0; alive = true; }
  if (battleFX.enemyOffset !== 0) { battleFX.enemyOffset *= 0.8; if (Math.abs(battleFX.enemyOffset) < 1) battleFX.enemyOffset = 0; alive = true; }
  if (battleFX.heroHit > 0) { battleFX.heroHit -= 0.08; if (battleFX.heroHit < 0) battleFX.heroHit = 0; alive = true; }
  if (battleFX.enemyHit > 0) { battleFX.enemyHit -= 0.08; if (battleFX.enemyHit < 0) battleFX.enemyHit = 0; alive = true; }
  for (const f of battleFX.floats) { f.y += f.vy; f.life -= 0.02; if (f.life > 0) alive = true; }
  battleFX.floats = battleFX.floats.filter((f) => f.life > 0);
  return alive;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + r, y, x + w, y, r);
  g.arcTo(x + w, y + h, x + w, y, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.closePath();
}

function bar(g, x, y, w, pct, color, label, value) {
  pct = Math.max(0, Math.min(1, pct));
  g.fillStyle = "rgba(0,0,0,0.5)";
  roundRect(g, x - 2, y - 2, w + 4, 14, 4);
  g.fill();
  const grad = g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, shade(color, -0.15));
  grad.addColorStop(1, color);
  g.fillStyle = grad;
  roundRect(g, x, y, w * pct, 10, 3);
  g.fill();
  g.fillStyle = "#f1ebff";
  g.font = "10px system-ui";
  g.fillText(label, x, y - 5);
  g.textAlign = "right";
  g.fillText(value || "", x + w, y - 5);
  g.textAlign = "left";
}

// Icono de ítem o dado (para listas y el HUD).
export function iconUrl(name) {
  const m = ICONS[name];
  if (!m) return "";
  return spriteCanvas(name, m, 3).toDataURL();
}
