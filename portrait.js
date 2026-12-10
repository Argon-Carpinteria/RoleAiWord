// Retrato del héroe dibujado en canvas: se usa en el menú y en la creación
// para que el juego tenga presencia visual antes de entrar en la partida.
// El héroe es el sprite de sprites.js ampliado con un marco de oro suave.
import { SPRITES, PALETTE } from "./sprites.js";

function spriteCanvas(matrix, scale) {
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
  return c;
}

// Dibuja el retrato en un contenedor dado (id o elemento).
export function heroPortrait(container) {
  const el = typeof container === "string" ? document.getElementById(container) : container;
  if (!el) return;
  el.innerHTML = "";
  const canvas = document.createElement("canvas");
  canvas.className = "portrait";
  const scale = 4;
  const m = SPRITES.hero;
  canvas.width = m[0].length * scale;
  canvas.height = m.length * scale;
  const g = canvas.getContext("2d");
  // Fondo: degradado morado con halo dorado suave.
  const grad = g.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, "#2a1b4a");
  grad.addColorStop(1, "#14101f");
  g.fillStyle = grad;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(spriteCanvas(m, scale), 0, 0);
  el.append(canvas);
}
