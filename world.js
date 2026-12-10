// Datos del mundo: clases, enemigos, dados de magia, consumibles y textos base.
// Ampliar el juego = añadir entradas aquí, sin tocar la lógica.

export const CLASSES = {
  guerrero: {
    name: "Guerrero", title: "Centinela de hierro",
    base: { vit: 120, dur: 14, esg: 12, mag: 2, fue: 4, int: 6, ene: 40 },
    skills: [
      { id: "golpe_hierro", name: "Golpe de hierro", cost: 10, power: 1.4 },
      { id: "embestida", name: "Embestida ardiente", cost: 18, power: 1.9 },
      { id: "tajo", name: "Tajo circular", cost: 14, power: 1.6 },
    ],
    subclasses: ["Berserker", "Caballero", "Paladín"],
  },
  mago: {
    name: "Mago", title: "Arcanista",
    base: { vit: 80, dur: 6, esg: 4, mag: 14, fue: 2, int: 16, ene: 60 },
    skills: [
      { id: "escarcha", name: "Bola de escarcha", cost: 10, power: 1.5 },
      { id: "rayo", name: "Rayo de tormenta", cost: 18, power: 2.0 },
      { id: "escudo_arcano", name: "Escudo arcano", cost: 12, power: 0, shield: 25 },
    ],
    subclasses: ["Invocador", "Hechicero", "Brujo"],
  },
  curandero: {
    name: "Curandero", title: "Sanadora del alba",
    base: { vit: 100, dur: 8, esg: 6, mag: 12, fue: 2, int: 14, ene: 55 },
    skills: [
      { id: "luz", name: "Luz restauradora", cost: 14, heal: 30 },
      { id: "vigor", name: "Aura de vigor", cost: 12, heal: 12, buff: "vigor" },
      { id: "purificar", name: "Purificación", cost: 10, power: 1.1 },
    ],
    subclasses: ["Sanadora del Alba", "Druida de la Savia", "Mártir Sagrado"],
  },
  defensor: {
    name: "Defensor", title: "Guardián de la muralla",
    base: { vit: 130, dur: 12, esg: 9, mag: 4, fue: 3, int: 5, ene: 45 },
    skills: [
      { id: "muro", name: "Muro de acero", cost: 12, shield: 35 },
      { id: "provocar", name: "Provocar", cost: 8, power: 0.8, taunt: true },
      { id: "contragolpe", name: "Contragolpe", cost: 14, power: 1.3, counter: true },
    ],
    subclasses: ["Guardián Celta", "Guardián Oscuro", "Defensor Clérigo"],
  },
  arquero: {
    name: "Arquero", title: "Cazador del viento",
    base: { vit: 95, dur: 8, esg: 8, mag: 2, fue: 14, int: 6, ene: 50 },
    skills: [
      { id: "perforante", name: "Flecha perforante", cost: 10, power: 1.5 },
      { id: "lluvia", name: "Lluvia de flechas", cost: 20, power: 2.1 },
      { id: "caza", name: "Disparo de caza", cost: 12, power: 1.7 },
    ],
    subclasses: ["Arquero Sónico", "Trampero", "Domador de Mascotas"],
  },
};

export const DICE = [
  { id: "ambar", name: "Dado Ámbar", rarity: "común" },
  { id: "carmesi", name: "Dado Carmesí", rarity: "ofensivo" },
  { id: "esmeralda", name: "Dado Esmeralda", rarity: "curativo" },
  { id: "zafiro", name: "Dado Zafiro", rarity: "utilidad" },
  { id: "obsidiana", name: "Dado Obsidiana", rarity: "riesgo" },
  { id: "aureo", name: "Dado Áureo", rarity: "legendario" },
];

// Efecto según resultado 1-20 (tabla sencilla, ampliable).
export function diceEffect(roll) {
  if (roll <= 4) return { kind: "dano", value: 0, text: "El dado chisporrotea y se apaga: nada ocurre." };
  if (roll <= 10) return { kind: "dano", value: 20, text: "Una chispa de poder: 20 de daño extra." };
  if (roll <= 17) return { kind: "curar", value: 35, text: "Un destello cálido: recuperas 35 de vida." };
  return { kind: "dano", value: 60, text: "¡Explosión arcana! 60 de daño extra." };
}

export const CONSUMABLES = {
  pocion_menor: { name: "Poción menor de vida", heal: 40, cooldownTurns: 1 },
  pocion_mayor: { name: "Poción mayor de vida", heal: 90, cooldownTurns: 1 },
  elixir_energia: { name: "Elixir de energía", energy: 30, cooldownTurns: 2 },
  tonico_mana: { name: "Tónico de maná", mana: 30, cooldownTurns: 2 },
};

export const ENEMIES = [
  { id: "lobo", name: "Lobo de sombravieja", hp: 60, atk: 10, level: 1 },
  { id: "bandido", name: "Bandido bromista", hp: 80, atk: 13, level: 2 },
  { id: "golem", name: "Golem de musgo", hp: 130, atk: 16, level: 3 },
];

export const MAPS = {
  ciudad: { name: "Ciudad de Brasaclara", desc: "Bulliciosa, con una taberna que vende consejos peores que sus cervezas." },
  bosque: { name: "Bosque de Sombravieja", desc: "Los árboles susurran nombres que no son los tuyos." },
  mina: { name: "Mina de Cristal Oscuro", desc: "Brillan pequeñas luces que parecen mirarte." },
  templo: { name: "Templo del Vacío", desc: "Silencio absoluto. Y un reloj que va al revés." },
};

export const ACADEMY_LEVEL = 25;
export const ARENA_LEVEL = 40;
export const SUBCLASS_LEVEL = 20;
export const MAX_LEVEL = 100;

// XP necesaria para pasar al nivel n: 100 × n^1.6
export function xpForLevel(n) { return Math.round(100 * Math.pow(n, 1.6)); }
