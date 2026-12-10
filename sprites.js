// Sprites en pixel art definidos como matrices de caracteres. Cada letra es un color de la paleta.
// Cambiar un sprite es editar su matriz. Los gradientes y formas se añaden en render.js.

export const PALETTE = {
  ".": null,
  "k": "#0d0a16", // contorno
  "w": "#f1ebff", // blanco
  "s": "#f2c9a0", // piel
  "b": "#3d2f6b", // ropa oscura
  "r": "#d65a6a", // rojo
  "g": "#5ac98a", // verde
  "y": "#e0b95a", // oro
  "c": "#6aa8e0", // azul
  "p": "#9b6bd6", // morado
  "m": "#7a6a9a", // gris morado
  "d": "#4a3a2a", // marrón
};

export const SPRITES = {
  hero: [
    "....kkkk....",
    "...kyyyyk...",
    "..kyyssyyk..",
    "..kssssssk..",
    "..kswksswk..",
    "..kssssssk..",
    "...kbbbbk...",
    "..kbbbbbbk..",
    ".kbbbbbbbbk.",
    ".ksbbbbbbsk.",
    "..kbbbbbbk..",
    "...kk..kk...",
  ],
  slime: [
    "............",
    "....kkkk....",
    "...kggggk...",
    "..kgggggggk.",
    ".kgwgggggggk",
    ".kggggggggk.",
    ".kggggggggk.",
    "..kkkkkkkk..",
  ],
  wolf: [
    "............",
    ".kk....kk...",
    ".kmk..kmk...",
    ".kmmkkmmk...",
    "kmmmmmmmmk..",
    "kwmmmmmmmmk.",
    ".kmmmmmmmk..",
    ".kmmmmmmmk..",
    "..kk..kk....",
  ],
  boss: [
    "....kkkkkk....",
    "..kkrrrrrrkk..",
    ".krrrrrrrrrrk.",
    ".krrwkrrkwrrk.",
    ".krrrrrrrrrrk.",
    ".krrrkkkkrrrk.",
    "..krrrrrrrrk..",
    "..krrkkkkrrk..",
    ".krrrrrrrrrrk.",
    ".krkkkkkkkkrk.",
  ],
  chest: [
    "............",
    "..kkkkkkkk..",
    ".kyyyyyyyyk.",
    ".kddddddddk.",
    ".kdyyyyyydk.",
    ".kddddddddk.",
    ".kkkkkkkkkk.",
  ],
  tree: [
    "....gggg....",
    "...gggggg...",
    "..gggggggg..",
    "..gggggggg..",
    "....dddd....",
    "....dddd....",
  ],
  wall: [
    "kkkkkkkkkkkk",
    "kmmmkmmmkmmk",
    "kmmmkmmmkmmk",
    "kkkkkkkkkkkk",
  ],
  spider: [
    "k..k....k..k",
    ".k.k....k.k.",
    "..kkkkkkkk..",
    ".kkppppppkk.",
    "kpkpkrkpkpkp",
    ".k.kppppk.k.",
    "k...kkkk...k",
    ".k..k..k..k.",
  ],
  chimera: [
    "..kkk........",
    ".kyyyk..kk...",
    "kyywyk.kyyk..",
    ".kyyk.kyyyk..",
    "..kkkkyyyk...",
    "...krrrrk....",
    "..krwrrwrk...",
    "..krrrrrrk...",
    "...kk..kk....",
  ],
};

// Iconos de dados, armas e ítems (8x8).
export const ICONS = {
  dice: [
    "..kkkkkk..",
    ".kyyyyyyk.",
    "kyywwyywyk",
    "kywyyyywyk",
    "kyywwwyyyk",
    "kywyyywyyk",
    ".kyyyyyyk.",
    "..kkkkkk..",
  ],
  potion: [
    "...kkk....",
    "...kwk....",
    "..kcccck..",
    ".kcwcccck.",
    ".kcccccck.",
    ".kcccccck.",
    "..kkkkkk..",
  ],
  sword: [
    "......kk..",
    ".....kwk..",
    "....kwk...",
    "...kwk....",
    "..kyk.....",
    ".kyyk.....",
    "kkk.......",
  ],
};
