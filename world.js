// Datos del mundo: clases, enemigos, dados de magia, consumibles y textos base.
// Ampliar el juego = añadir entradas aquí, sin tocar la lógica.

export const CLASSES = {
  guerrero: {
    name: "Guerrero", title: "Centinela de hierro",
    base: { vit: 120, dur: 14, esg: 12, mag: 2, fue: 4, int: 6, ene: 40 },
    skills: [
      { id: "golpe_hierro", name: "Golpe de hierro", cost: 10, power: 1.4, range: "melee" },
      { id: "embestida", name: "Embestida ardiente", cost: 18, power: 1.9, range: "melee" },
      { id: "tajo", name: "Tajo circular", cost: 14, power: 1.6, range: "melee", aoe: true },
    ],
    subclasses: ["Berserker", "Caballero", "Paladín"],
  },
  mago: {
    name: "Mago", title: "Arcanista",
    base: { vit: 80, dur: 6, esg: 4, mag: 14, fue: 2, int: 16, ene: 60 },
    skills: [
      { id: "escarcha", name: "Bola de escarcha", cost: 10, power: 1.5, range: "ranged" },
      { id: "rayo", name: "Rayo de tormenta", cost: 18, power: 2.0, range: "ranged" },
      { id: "escudo_arcano", name: "Escudo arcano", cost: 12, power: 0, shield: 25, range: "self" },
    ],
    subclasses: ["Invocador", "Hechicero", "Brujo"],
  },
  curandero: {
    name: "Curandero", title: "Sanadora del alba",
    base: { vit: 100, dur: 8, esg: 6, mag: 12, fue: 2, int: 14, ene: 55 },
    skills: [
      { id: "luz", name: "Luz restauradora", cost: 14, heal: 30, range: "self" },
      { id: "vigor", name: "Aura de vigor", cost: 12, heal: 12, buff: "vigor", range: "self" },
      { id: "purificar", name: "Purificación", cost: 10, power: 1.1, range: "ranged" },
    ],
    subclasses: ["Sanadora del Alba", "Druida de la Savia", "Mártir Sagrado"],
  },
  defensor: {
    name: "Defensor", title: "Guardián de la muralla",
    base: { vit: 130, dur: 12, esg: 9, mag: 4, fue: 3, int: 5, ene: 45 },
    skills: [
      { id: "muro", name: "Muro de acero", cost: 12, shield: 35, range: "self" },
      { id: "provocar", name: "Provocar", cost: 8, power: 0.8, taunt: true, range: "melee" },
      { id: "contragolpe", name: "Contragolpe", cost: 14, power: 1.3, counter: true, range: "melee" },
    ],
    subclasses: ["Guardián Celta", "Guardián Oscuro", "Defensor Clérigo"],
  },
  arquero: {
    name: "Arquero", title: "Cazador del viento",
    base: { vit: 95, dur: 8, esg: 8, mag: 2, fue: 14, int: 6, ene: 50 },
    skills: [
      { id: "perforante", name: "Flecha perforante", cost: 10, power: 1.5, range: "ranged" },
      { id: "lluvia", name: "Lluvia de flechas", cost: 20, power: 2.1, range: "ranged", aoe: true },
      { id: "caza", name: "Disparo de caza", cost: 12, power: 1.7, range: "ranged" },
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
  { id: "lobo", name: "Lobo de sombravieja", hp: 60, atk: 10, level: 1, sprite: "wolf",
    brains: [
      { intent: "Carga furiosa: embiste cuerpo a cuerpo.", telegraph: "¡Sus ojos rojos se encienden y agacha el lomo!", act: "approach-attack", power: 1.4, telegraphColor: "#d65a6a" },
      { intent: "Aullido escalofriante: se prepara para curarse.", telegraph: "Infla el pecho para aullar al cielo.", act: "buff-heal", heal: 12, telegraphColor: "#5ac98a" },
      { intent: "Retrocede y observa: busca tu punto débil.", telegraph: "Corre en círculos a tu alrededor.", act: "retreat-think", telegraphColor: "#a99bc7" },
    ] },
  { id: "bandido", name: "Bandido bromista", hp: 80, atk: 13, level: 2, sprite: "bandido",
    brains: [
      { intent: "Daga venenosa: se acerca para apuñalar.", telegraph: "Gira la daga entre los dedos, sonriendo.", act: "approach-attack", power: 1.2, telegraphColor: "#d65a6a" },
      { intent: "Chiste cruel: intenta desorientarte.", telegraph: "Toma aire para soltar un chiste horrible.", act: "taunt", telegraphColor: "#e0b95a" },
      { intent: "Paso atrás: se cubre con la capa.", telegraph: "Se enrolla la capa en el brazo como escudo.", act: "defend", shield: 8, telegraphColor: "#6aa8e0" },
    ] },
  { id: "araña", name: "Araña de la Mina", hp: 55, atk: 9, level: 2, sprite: "spider",
    brains: [
      { intent: "Escupitajo de telaraña desde lejos.", telegraph: "Abre las quelíceros y acumula seda.", act: "ranged-attack", power: 0.9, telegraphColor: "#d65a6a" },
      { intent: "Trepa fuera de tu alcance.", telegraph: "Chasquea las patas y busca una pared.", act: "retreat-think", telegraphColor: "#a99bc7" },
      { intent: "Salta sobre ti de un brinco.", telegraph: "Encoge las patas traseras como un resorte.", act: "approach-attack", power: 1.3, telegraphColor: "#9b6bd6" },
    ] },
  { id: "golem", name: "Golem de musgo", hp: 130, atk: 16, level: 3, sprite: "golem",
    brains: [
      { intent: "Puño de piedra: un golpe demoledor.", telegraph: "Levanta el brazo lento, muy lento…", act: "approach-attack", power: 1.6, telegraphColor: "#d65a6a" },
      { intent: "Piel de roca: se endurece.", telegraph: "El musgo se le endurece como corteza.", act: "defend", shield: 15, telegraphColor: "#6aa8e0" },
      { intent: "Temblor: golpea el suelo con fuerza.", telegraph: "Alza ambos brazos hacia el cielo.", act: "ranged-attack", power: 1.0, telegraphColor: "#e0b95a" },
    ] },
  { id: "quimera", name: "Quimera del Templo", hp: 150, atk: 18, level: 5, sprite: "chimera",
    brains: [
      { intent: "Aliento de fuego a distancia.", telegraph: "Sus fauces brillan con brasas.", act: "ranged-attack", power: 1.5, telegraphColor: "#e0b95a" },
      { intent: "Zarpazo doble cuerpo a cuerpo.", telegraph: "Ruge y afila las garras en el suelo.", act: "approach-attack", power: 1.7, telegraphColor: "#d65a6a" },
      { intent: "Vuelo rasante para morderte.", telegraph: "Bate las alas y coge altura.", act: "approach-attack", power: 1.9, telegraphColor: "#9b6bd6" },
    ] },
];

export const MAPS = {
  ciudad: { name: "Ciudad de Brasaclara", desc: "Bulliciosa, con una taberna que vende consejos peores que sus cervezas.", next: "bosque", nextLevel: 1 },
  bosque: { name: "Bosque de Sombravieja", desc: "Los árboles susurran nombres que no son los tuyos.", next: "mina", nextLevel: 3 },
  mina: { name: "Mina de Cristal Oscuro", desc: "Brillan pequeñas luces que parecen mirarte.", next: "templo", nextLevel: 5 },
  templo: { name: "Templo del Vacío", desc: "Silencio absoluto. Y un reloj que va al revés.", next: null, nextLevel: 99 },
};

// Distancias de combate: melee = adyacente, ranged = a distancia.
export const DIST_MAX = 3;
export const DIST_LABELS = { 1: "cuerpo a cuerpo", 2: "a media distancia", 3: "alejado" };
export const ACADEMY_LEVEL = 25;
export const ARENA_LEVEL = 40;
export const SUBCLASS_LEVEL = 20;
export const MAX_LEVEL = 100;

// XP necesaria para pasar al nivel n: 100 × n^1.6
export function xpForLevel(n) { return Math.round(100 * Math.pow(n, 1.6)); }
