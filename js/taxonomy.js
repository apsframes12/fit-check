// Fit Check — what kinds of clothes exist and how they behave.
// slot:     where the piece goes in an outfit
// warmth:   0 (barely there) to 5 (winter coat)
// formality 1 athletic/lounge, 2 casual, 3 smart casual, 4 business casual, 5 formal
// wash:     wears before it goes in the hamper (0 = never, e.g. shoes)

export const SLOTS = ['layer', 'mid', 'top', 'bottom', 'shoes', 'accessory'];
export const SLOT_LABEL = { top: 'Top', mid: 'Mid layer', layer: 'Outer layer', bottom: 'Bottom', shoes: 'Shoes', accessory: 'Accessory' };

export const KINDS = {
  // tops
  'tee':            { slot: 'top', label: 'T-shirt',          warmth: 1, formality: 2, wash: 1, clip: 'a t-shirt' },
  'graphic tee':    { slot: 'top', label: 'Graphic tee',      warmth: 1, formality: 2, wash: 1, clip: 'a graphic t-shirt with a print' },
  'tank':           { slot: 'top', label: 'Tank top',         warmth: 0, formality: 1, wash: 1, clip: 'a sleeveless tank top' },
  'athletic top':   { slot: 'top', label: 'Athletic top',     warmth: 1, formality: 1, wash: 1, clip: 'an athletic dri-fit workout shirt' },
  'long sleeve':    { slot: 'top', label: 'Long sleeve tee',  warmth: 2, formality: 2, wash: 1, clip: 'a long sleeve t-shirt' },
  'polo':           { slot: 'top', label: 'Polo',             warmth: 1, formality: 3, wash: 1, clip: 'a polo shirt with a collar' },
  'button-up':      { slot: 'top', label: 'Button-up',        warmth: 2, formality: 4, wash: 1, clip: 'a button-up shirt' },
  'dress shirt':    { slot: 'top', label: 'Dress shirt',      warmth: 2, formality: 5, wash: 1, clip: 'a white formal dress shirt' },
  'henley':         { slot: 'top', label: 'Henley',           warmth: 2, formality: 2, wash: 1, clip: 'a henley shirt' },
  'jersey':         { slot: 'top', label: 'Jersey',           warmth: 1, formality: 1, wash: 1, clip: 'a sports jersey' },
  // mid layers
  'hoodie':         { slot: 'mid', label: 'Hoodie',           warmth: 3, formality: 2, wash: 3, clip: 'a hoodie' },
  'crewneck':       { slot: 'mid', label: 'Crewneck',         warmth: 3, formality: 2, wash: 3, clip: 'a crewneck sweatshirt' },
  'sweater':        { slot: 'mid', label: 'Sweater',          warmth: 3, formality: 3, wash: 3, clip: 'a knit sweater' },
  'quarter-zip':    { slot: 'mid', label: 'Quarter-zip',      warmth: 3, formality: 3, wash: 3, clip: 'a quarter-zip pullover' },
  'cardigan':       { slot: 'mid', label: 'Cardigan',         warmth: 2, formality: 3, wash: 3, clip: 'a cardigan' },
  'overshirt':      { slot: 'mid', label: 'Overshirt',        warmth: 2, formality: 2, wash: 3, clip: 'a flannel overshirt' },
  // outer layers
  'jacket':         { slot: 'layer', label: 'Light jacket',   warmth: 2, formality: 2, wash: 8, clip: 'a light jacket or windbreaker' },
  'denim jacket':   { slot: 'layer', label: 'Denim jacket',   warmth: 3, formality: 2, wash: 10, clip: 'a denim jacket' },
  'varsity jacket': { slot: 'layer', label: 'Varsity jacket', warmth: 3, formality: 2, wash: 10, clip: 'a varsity letterman jacket' },
  'fleece':         { slot: 'layer', label: 'Fleece',         warmth: 3, formality: 2, wash: 6, clip: 'a fleece jacket' },
  'puffer':         { slot: 'layer', label: 'Puffer',         warmth: 5, formality: 2, wash: 12, clip: 'a puffer jacket' },
  'vest':           { slot: 'layer', label: 'Vest',           warmth: 2, formality: 2, wash: 10, clip: 'a puffer vest' },
  'rain jacket':    { slot: 'layer', label: 'Rain jacket',    warmth: 2, formality: 2, wash: 12, clip: 'a rain jacket' },
  'coat':           { slot: 'layer', label: 'Coat',           warmth: 5, formality: 4, wash: 15, clip: 'a long wool overcoat' },
  'blazer':         { slot: 'layer', label: 'Blazer / suit jacket', warmth: 2, formality: 5, wash: 8, clip: 'a blazer suit jacket' },
  // bottoms
  'jeans':          { slot: 'bottom', label: 'Jeans',         warmth: 3, formality: 2, wash: 4, clip: 'a pair of jeans' },
  'chinos':         { slot: 'bottom', label: 'Chinos',        warmth: 2, formality: 3, wash: 3, clip: 'a pair of chino pants' },
  'dress pants':    { slot: 'bottom', label: 'Dress pants',   warmth: 2, formality: 5, wash: 3, clip: 'a pair of formal dress pants' },
  'cargos':         { slot: 'bottom', label: 'Cargo pants',   warmth: 3, formality: 2, wash: 3, clip: 'a pair of cargo pants' },
  'joggers':        { slot: 'bottom', label: 'Joggers',       warmth: 3, formality: 2, wash: 2, clip: 'a pair of joggers' },
  'sweatpants':     { slot: 'bottom', label: 'Sweatpants',    warmth: 3, formality: 1, wash: 2, clip: 'a pair of sweatpants' },
  'shorts':         { slot: 'bottom', label: 'Shorts',        warmth: 0, formality: 2, wash: 2, clip: 'a pair of casual shorts' },
  'athletic shorts':{ slot: 'bottom', label: 'Athletic shorts', warmth: 0, formality: 1, wash: 1, clip: 'a pair of athletic gym shorts' },
  // shoes
  'sneakers':       { slot: 'shoes', label: 'Sneakers',       warmth: 0, formality: 2, wash: 0, clip: 'a pair of sneakers' },
  'running shoes':  { slot: 'shoes', label: 'Running shoes',  warmth: 0, formality: 1, wash: 0, clip: 'a pair of running shoes' },
  'boots':          { slot: 'shoes', label: 'Boots',          warmth: 1, formality: 3, wash: 0, clip: 'a pair of boots' },
  'loafers':        { slot: 'shoes', label: 'Loafers',        warmth: 0, formality: 4, wash: 0, clip: 'a pair of loafers' },
  'dress shoes':    { slot: 'shoes', label: 'Dress shoes',    warmth: 0, formality: 5, wash: 0, clip: 'a pair of formal leather dress shoes' },
  'slides':         { slot: 'shoes', label: 'Slides',         warmth: 0, formality: 1, wash: 0, clip: 'a pair of slides sandals' },
  // accessories
  'cap':            { slot: 'accessory', label: 'Cap',        warmth: 0, formality: 1, wash: 0, clip: 'a baseball cap', acc: 'head' },
  'beanie':         { slot: 'accessory', label: 'Beanie',     warmth: 1, formality: 2, wash: 0, clip: 'a knit beanie hat', acc: 'head' },
  'watch':          { slot: 'accessory', label: 'Watch',      warmth: 0, formality: 3, wash: 0, clip: 'a wrist watch', acc: 'wrist' },
  'belt':           { slot: 'accessory', label: 'Belt',       warmth: 0, formality: 4, wash: 0, clip: 'a leather belt', acc: 'waist' },
  'tie':            { slot: 'accessory', label: 'Tie',        warmth: 0, formality: 5, wash: 0, clip: 'a necktie', acc: 'neck' },
  'chain':          { slot: 'accessory', label: 'Chain',      warmth: 0, formality: 2, wash: 0, clip: 'a necklace chain', acc: 'neck2' },
  'sunglasses':     { slot: 'accessory', label: 'Sunglasses', warmth: 0, formality: 2, wash: 0, clip: 'a pair of sunglasses', acc: 'eyes' },
  'bag':            { slot: 'accessory', label: 'Bag / backpack', warmth: 0, formality: 2, wash: 0, clip: 'a backpack or bag', acc: 'bag' },
};

export const KIND_LIST = Object.keys(KINDS);
export const kindsFor = slot => KIND_LIST.filter(k => KINDS[k].slot === slot);

export const STYLES = ['clean', 'streetwear', 'athletic', 'preppy', 'classic', 'vintage', 'old money', 'techwear'];
export const STYLE_CLIP = {
  clean: 'minimal clean basic clothing', streetwear: 'streetwear hype clothing', athletic: 'athletic sportswear',
  preppy: 'preppy clothing', classic: 'classic timeless menswear', vintage: 'vintage retro clothing',
  'old money': 'old money quiet luxury clothing', techwear: 'technical outdoor techwear',
};
// styles that clash when worn together
export const STYLE_CLASH = [['athletic', 'old money'], ['athletic', 'preppy'], ['techwear', 'preppy'], ['streetwear', 'old money']];

export const FORMALITY_LABEL = ['', 'Athletic', 'Casual', 'Smart casual', 'Business casual', 'Formal'];
export const WARMTH_LABEL = ['Barely there', 'Light', 'Medium-light', 'Medium', 'Warm', 'Heavy'];

export function defaultsFor(kind) {
  const k = KINDS[kind] || KINDS.tee;
  return { slot: k.slot, warmth: k.warmth, formality: k.formality, wash_after: k.wash };
}
