// Dibujo en canvas: mapas por tiles con gradientes, sprites, batalla y HUD de iconos.
import { PALETTE, SPRITES, ICONS } from "./sprites.js";

const TILE = 16;
const MAP_TILES = {
  ciudad: { w: 20, h: 15, top: "#3a2f55", bottom: "#1d1730", floor: "#4a3d68", deco: "tree" },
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

// Fondo con gradiente y sombra en el suelo.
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
  }
  // Bordes del mapa.
  for (let tx = 0; tx < map.w; tx++) { drawSprite(g, "wall", tx * TILE, 0); drawSprite(g, "wall", tx * TILE, H - 4 * 4); }
  // Props decorativos.
  props.forEach((p) => drawSprite(g, p.sprite, p.x * TILE, p.y * TILE));
  // Jugador con sombra.
  shadow(g, player.x * TILE + 8, player.y * TILE + 14, 10);
  drawSprite(g, "hero", player.x * TILE + 2, player.y * TILE - 4, 1);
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

// Escena de batalla: fondo degradado, héroe y enemigo, barras y destellos.
export function drawBattle(canvas, hero, enemy, flash = null) {
  const g = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#2a1b4a");
  sky.addColorStop(1, "#0d0a16");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#2d2344";
  g.fillRect(0, H * 0.7, W, H * 0.3);

  shadow(g, 80, 130, 26);
  shadow(g, 240, 130, 30);
  drawSprite(g, "hero", 56, 74, 4);
  const enemyName = enemy.sprite || "slime";
  drawSprite(g, enemyName, 200, enemyName === "boss" ? 56 : 78, enemyName === "boss" ? 4 : 5);

  bar(g, 16, 14, 120, hero.hp / hero.max, "#5ac98a", "Héroe");
  bar(g, 184, 14, 120, enemy.hp / enemy.max, "#d65a6a", enemy.name);

  if (flash) {
    g.globalAlpha = Math.max(0, flash.alpha);
    g.fillStyle = flash.color;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  }
}

function bar(g, x, y, w, pct, color, label) {
  g.fillStyle = "rgba(0,0,0,0.5)";
  g.fillRect(x, y, w, 10);
  const grad = g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, shade(color, -0.15));
  grad.addColorStop(1, color);
  g.fillStyle = grad;
  g.fillRect(x, y, w * Math.max(0, Math.min(1, pct)), 10);
  g.fillStyle = "#f1ebff";
  g.font = "10px system-ui";
  g.fillText(label, x, y - 3);
}

// Icono de ítem o dado (para listas y el HUD).
export function iconUrl(name) {
  const m = ICONS[name];
  if (!m) return "";
  return spriteCanvas(name, m, 3).toDataURL();
}
