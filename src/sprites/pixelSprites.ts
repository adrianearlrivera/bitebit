import type { FoodCategory, SpriteName } from '../../shared/types';

export interface SpriteRect {
  x: number;
  y: number;
  w: number;
  fill: string;
}

/**
 * Shared warm 16-bit cream-and-orange pixel palette.
 * '.' represents transparent pixels.
 */
const PALETTE: Record<string, string> = {
  K: '#2C1810', // Espresso outline
  W: '#FFFDF7', // Crisp highlight
  C: '#FDF6E9', // Warm cream
  B: '#F6E7CB', // Butter cream
  T: '#EAD2AC', // Toasted cream
  O: '#E85D04', // Vivid orange
  D: '#C44900', // Burnt orange
  A: '#F48C06', // Tangerine / golden crust
  P: '#FFD8A8', // Peach / milk tea foam
  Y: '#F7C948', // Golden cheese / noodles / star
  G: '#E6A817', // Deep gold / waffle cone
  R: '#D93829', // Tomato / pepperoni / heart red
  S: '#FF7A59', // Salmon / coral
  M: '#F497A9', // Strawberry / naruto pink
  L: '#52B788', // Crisp lettuce / scallion
  E: '#2D6A4F', // Nori / dark green
  N: '#8A624A', // Caramel / milk tea / wood
  H: '#5C3D2E', // Cocoa / coffee / patty / boba pearl
  I: '#CFE8EF', // Glass dome / ice highlight
  V: '#8E837B', // Warm pewter / cloche shadow
  Z: '#DCD4CC', // Warm silver cloche
};

/**
 * Hand-crafted 16x16 pixel art grids for every SpriteName.
 * Every grid is strictly 16 rows x 16 columns with espresso (#2C1810) outlines.
 */
const SPRITE_GRIDS: Record<SpriteName, readonly string[]> = {
  ramen: [
    '......W...W.....',
    '.....W...W..KKKK',
    '......W...KKNNKK',
    '..KKKKKKKKNNKK..',
    '.KYYYYYYNNKKLLK.',
    'KYYWWYYNNKLLLLKK',
    'KYYYYMYYKKYYYYYK',
    'KKKKKKKKKKKKKKKK',
    'KOOOOOOOOOOOOOOK',
    'KOWWOOOOOOOOOOOK',
    'KOPPPPPPPPPPPPDK',
    '.KOOOOOOOOOOOOK.',
    '..KDDDDDDDDDDK..',
    '...KKKKKKKKKK...',
    '....KDDDDDDK....',
    '....KKKKKKKK....',
  ],

  pizza: [
    '....KKKKKKKK....',
    '..KKAAAAAAAAKK..',
    '.KAAWWAAAAAAAADK',
    '.KDDDDDDDDDDDDK.',
    '.KYYYYYYYYYYYYK.',
    '..KYRRYWYYYYYK..',
    '..KYRRYYYYYYYK..',
    '...KYYYYYRRYK...',
    '...KYYYYYRRYK...',
    '....KYYWYYYK....',
    '....KYYYYYYK....',
    '.....KYRRYK.....',
    '.....KYYYYK.....',
    '......KYYK......',
    '......KGGK......',
    '.......KK.......',
  ],

  burger: [
    '................',
    '....KKKKKKKK....',
    '..KKAAAAAAAAKK..',
    '.KAAWAAWAAWAAAK.',
    'KAAAAAAAAAAAAADK',
    'KDDDDDDDDDDDDDDK',
    'KLLWLLLLLLLLLLLK',
    'KYYYYYYYYYYYYYYK',
    'KHHHYYYYHHHHHHHK',
    'KHHHHHHHHHHHHHHK',
    'KKKKKKKKKKKKKKKK',
    'KAAWWAAAAAAAAADK',
    '.KDDDDDDDDDDDDK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],

  coffee: [
    '.....W...W......',
    '....W...W.......',
    '.....W...W......',
    '..KKKKKKKKKK....',
    '.KHHHHHHHHHHK...',
    '.KHHWWWHHHHHK...',
    '.KKKKKKKKKKKKKK.',
    '.KCWWCCCCCCCCKKK',
    '.KCCCCCCCCCCK.CK',
    '.KOOOOOOOOOOK.CK',
    '.KOWWOOOOOOOK.CK',
    '.KCCCCCCCCCCKKK.',
    '.KTTTTTTTTTTK...',
    '..KTTTTTTTTK....',
    '...KKKKKKKK.....',
    '................',
  ],

  bakery: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKAAWWAAKK...',
    '..KAAWAAAAADAK..',
    '.KAAKAAWAAKAAAK.',
    'KAAKAAAAAAAKAAAK',
    'KAAKAAAAAAAADAAK',
    'KDDKAAADDDKADDDK',
    'KDDKDDDDDDKADDDK',
    'KDDK.KKKKK.KDDDK',
    '.KKK.......KKKK.',
    '................',
    '................',
    '................',
    '................',
  ],

  taco: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKLLLLRRKK...',
    '..KLLWLLRRYYLK..',
    '.KLLHHLLRRYLLLK.',
    '.KHHHHHHHHHHHHK.',
    'KKKKKKKKKKKKKKKK',
    'KYYWWYYYYYYYYYYK',
    'KYYYYYGGYYYYYYYK',
    'KYYGYYYYYYYGYYYK',
    'KYYYYYYGYYYYYYGK',
    'KGGGGGGGGGGGGGGK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
  ],

  sushi: [
    '................',
    '................',
    '................',
    '...KKKKKKKKKK...',
    '..KSSWWKKEESSK..',
    '.KSSWSSKKEESSSK.',
    'KSSSOSSKKEESSOSK',
    'KOOOOOOKKEEOOOOK',
    'KKKKKKKKKEEKKKKK',
    '.KCCWWCKKEECCCK.',
    '.KCCCCCKKEECCCK.',
    '.KBBBBBKKEEBBBK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
  ],

  boba: [
    '........KKK.....',
    '........KOK.....',
    '.......KOWK.....',
    '....KKKKOWKK....',
    '...KIIWWOWIIK...',
    '..KKKKKKKKKKKK..',
    '...KPPWWPPPPK...',
    '...KPPPPPPPPK...',
    '...KNNNNNNNNK...',
    '...KNNNNNNNNK...',
    '...KNNNNNNNNK...',
    '...KNHHNKHNNK...',
    '....KHHKKHHK....',
    '....KNHKKHNK....',
    '.....KKKKKK.....',
    '................',
  ],

  icecream: [
    '.......KK.......',
    '......KWWK......',
    '.....KWWCCK.....',
    '....KWWCCCCK....',
    '...KMMWWMMMMK...',
    '..KMMMMMMMMMMK..',
    '..KCCWWCCCCCCK..',
    '...KKKKKKKKKK...',
    '....KAAAGAAK....',
    '....KAGAAAGK....',
    '.....KAGAAK.....',
    '.....KGAAGK.....',
    '......KAGK......',
    '......KGGK......',
    '.......KK.......',
    '................',
  ],

  bento: [
    '................',
    '................',
    '.KKKKKKKKKKKKKK.',
    'KDDDDDDDDDDDDDDK',
    'KDKKKKKKKKKKKKDK',
    'KDKCCWWCKYYYYKDK',
    'KDKCCRRCKYYYYKDK',
    'KDKCCCCCKKKKKKDK',
    'KDKBBBBBKLLSSKDK',
    'KDKBBBBBKLLSSKDK',
    'KDKBBBBBKLLSSKDK',
    'KDKKKKKKKKKKKKDK',
    'KDDDDDDDDDDDDDDK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
  ],

  bar: [
    '.....W...W......',
    '...KKKKKKKK.....',
    '..KWWCCCCCCK....',
    '..KCCCCCCCCK....',
    '..KKKKKKKKKKKK..',
    '..KOWOOOOOOK.KK.',
    '..KOWOOAOOOK..K.',
    '..KOWOOOOOOK..K.',
    '..KOWOOAOOOK..K.',
    '..KOWOOOOOOK.KK.',
    '..KDDDDDDDDKKK..',
    '..KDDDDDDDDK....',
    '..KCCCCCCCCK....',
    '...KKKKKKKK.....',
    '................',
    '................',
  ],

  restaurant: [
    '................',
    '................',
    '......KKKK......',
    '......KWWK......',
    '....KKKKKKKK....',
    '...KZZWWZZZZK...',
    '..KZZWZZZZZZVK..',
    '.KZZWZZZZZZZZVK.',
    '.KZZZZZZZZZZVVK.',
    '.KVVVVVVVVVVVVK.',
    'KKKKKKKKKKKKKKKK',
    'KOOOWOOOOOOOOOOK',
    '.KDDDDDDDDDDDDK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],

  gacha: [
    '................',
    '....KKKKKKKK....',
    '..KKOOOOOOOOKK..',
    '.KOOWWOOOOOOODK.',
    '.KOOWOOOOOOOODK.',
    'KOOOOOOOOOOOOODK',
    'KOOOOOOOOOOOOODK',
    'KKKKKKYYYYKKKKKK',
    'KCCCCKYWWYKCCCCK',
    'KCCCCKYYYYKCCCCK',
    'KCCCCKKKKKKCCCCK',
    '.KCCCCCCCCCCCCK.',
    '.KBBBBBBBBBBBBK.',
    '..KKTTTTTTTTKK..',
    '....KKKKKKKK....',
    '................',
  ],

  heart: [
    '................',
    '..KKKK....KKKK..',
    '.KRRRRK..KRRRRK.',
    'KRWWWRRKKRRRRRRK',
    'KRWWRRRRRRRRRRRK',
    'KRWRRRRRRRRRRRRK',
    'KRRRRRRRRRRRRRDK',
    '.KRRRRRRRRRRRDK.',
    '..KRRRRRRRRRDK..',
    '...KRRRRRRRDK...',
    '....KRRRRRDK....',
    '.....KRRRDK.....',
    '......KRDK......',
    '.......KK.......',
    '................',
    '................',
  ],

  star: [
    '.......KK.......',
    '......KYYK......',
    '......KWYK......',
    '.....KWWYYK.....',
    '.KKKKKYYYYKKKKK.',
    'KYYWWYYYYYYYYYYK',
    '.KYYYYYYYYYYGGK.',
    '..KYYYYYYYYGGK..',
    '...KYYYYYYGGK...',
    '...KYYYYYYGGK...',
    '..KYYYYKKYYGGK..',
    '..KYYYKK.KGGGK..',
    '.KYYYKK...KGGGK.',
    '.KKKK......KKKK.',
    '................',
    '................',
  ],

  compass: [
    '......KKKK......',
    '....KKGGGGKK....',
    '...KGGWWWWGGK...',
    '..KGKCCCCCCKGK..',
    '.KGKCCCCCCKCKGK.',
    '.KGKCCCCCRRCKGK.',
    'KGKCCCCRRWWCCKGK',
    'KGKCKCRROOCKCKGK',
    'KGKCCCHHKKCCCKGK',
    'KGKCCHHCCCCCCKGK',
    '.KGKCHHCCCCCKGK.',
    '.KGKCKCCCCCCKGK.',
    '..KGKBBBBBBKGK..',
    '...KGGGGGGGGK...',
    '....KKGGGGKK....',
    '......KKKK......',
  ],

  sparkles: [
    '.....KK.........',
    '....KYYK........',
    '....KWYK........',
    '...KWWYYK...KK..',
    'KKKWWYYYYKKKAAK.',
    'KYYWWYYYYYYKAAK.',
    'KKKYYYYGGKKKAAK.',
    '...KYYGGK...KK..',
    '....KGGK........',
    '....KGGK..KK....',
    '.....KK..KYYK...',
    '........KWWYYK..',
    '..KK...KYYYYGGK.',
    '.KAAK...KYYGGK..',
    '..KK.....KGGK...',
    '..........KK....',
  ],
};

export const CATEGORY_META: Record<FoodCategory, { label: string; sprite: FoodCategory }> = {
  ramen: { label: 'Ramen', sprite: 'ramen' },
  pizza: { label: 'Pizza', sprite: 'pizza' },
  burger: { label: 'Burgers', sprite: 'burger' },
  coffee: { label: 'Coffee', sprite: 'coffee' },
  bakery: { label: 'Bakery', sprite: 'bakery' },
  taco: { label: 'Tacos', sprite: 'taco' },
  sushi: { label: 'Sushi', sprite: 'sushi' },
  boba: { label: 'Boba', sprite: 'boba' },
  icecream: { label: 'Ice Cream', sprite: 'icecream' },
  bento: { label: 'Bento', sprite: 'bento' },
  bar: { label: 'Drinks', sprite: 'bar' },
  restaurant: { label: 'Diner', sprite: 'restaurant' },
};

const rectCache = new Map<SpriteName, SpriteRect[]>();

/**
 * Run-length merges horizontal spans of identical palette pixels into compact SVG rects.
 */
export function getSpriteRects(name: SpriteName): Array<{ x: number; y: number; w: number; fill: string }> {
  const cached = rectCache.get(name);
  if (cached) return cached;

  const grid = SPRITE_GRIDS[name] ?? SPRITE_GRIDS.restaurant;
  const rects: SpriteRect[] = [];

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    let x = 0;

    while (x < row.length) {
      const ch = row[x];
      const fill = PALETTE[ch];
      if (!fill) {
        x++;
        continue;
      }

      let w = 1;
      while (x + w < row.length && row[x + w] === ch) {
        w++;
      }

      rects.push({ x, y, w, fill });
      x += w;
    }
  }

  rectCache.set(name, rects);
  return rects;
}

/**
 * Serializes a 16x16 pixel sprite to a crisp standalone SVG string (ideal for Leaflet L.divIcon).
 */
export function spriteToSvgString(name: SpriteName, size = 32): string {
  const rects = getSpriteRects(name);
  const body = rects
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${r.fill}"/>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" style="image-rendering:pixelated;display:block">${body}</svg>`;
}
