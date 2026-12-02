// Crop and decoration catalogue.

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS_PER_SEASON = 7;

export const CROPS = [
  {
    id: 'turnip',
    name: 'Turnip',
    seedPrice: 10,
    sellPrice: 26,
    growDays: 2,
    bestSeasons: ['Spring', 'Autumn'],
    blurb: 'A humble root that thrives in cool soil.',
  },
  {
    id: 'carrot',
    name: 'Carrot',
    seedPrice: 12,
    sellPrice: 30,
    growDays: 3,
    bestSeasons: ['Spring', 'Autumn', 'Winter'],
    blurb: 'Sweet, orange, and unfussy about the cold.',
  },
  {
    id: 'strawberry',
    name: 'Strawberry',
    seedPrice: 20,
    sellPrice: 55,
    growDays: 3,
    bestSeasons: ['Spring'],
    blurb: 'Delicate berries that beg for spring sunshine.',
  },
  {
    id: 'tomato',
    name: 'Tomato',
    seedPrice: 18,
    sellPrice: 52,
    growDays: 4,
    bestSeasons: ['Summer'],
    blurb: 'Juicy vines that love long, hot days.',
  },
  {
    id: 'corn',
    name: 'Corn',
    seedPrice: 16,
    sellPrice: 48,
    growDays: 4,
    bestSeasons: ['Summer'],
    blurb: 'Tall stalks heavy with golden ears.',
  },
  {
    id: 'sunflower',
    name: 'Sunflower',
    seedPrice: 14,
    sellPrice: 40,
    growDays: 4,
    bestSeasons: ['Summer'],
    blurb: 'Turns its face to follow the summer sun.',
  },
  {
    id: 'pumpkin',
    name: 'Pumpkin',
    seedPrice: 24,
    sellPrice: 78,
    growDays: 5,
    bestSeasons: ['Autumn'],
    blurb: 'A slow, heavy giant of the harvest.',
  },
  {
    id: 'winter-melon',
    name: 'Winter Melon',
    seedPrice: 22,
    sellPrice: 70,
    growDays: 5,
    bestSeasons: ['Winter'],
    blurb: 'Crisp flesh that keeps through the cold.',
  },
];

export function cropById(id) {
  return CROPS.find((c) => c.id === id) ?? null;
}

export const DECORATIONS = [
  {
    id: 'wooden-fence',
    name: 'Wooden Fence',
    price: 30,
    blurb: 'A tidy border that keeps the beds looking sharp.',
  },
  {
    id: 'flower-border',
    name: 'Flower Border',
    price: 45,
    blurb: 'Colourful blooms that lift the whole garden.',
  },
  {
    id: 'scarecrow',
    name: 'Scarecrow',
    price: 80,
    blurb: 'Watches over the crops and the crows alike.',
  },
  {
    id: 'stone-lantern',
    name: 'Stone Lantern',
    price: 120,
    blurb: 'A quiet glow for the evening garden.',
  },
  {
    id: 'bird-bath',
    name: 'Bird Bath',
    price: 95,
    blurb: 'Fresh water for the garden\'s feathered friends.',
  },
];

export function decorationById(id) {
  return DECORATIONS.find((d) => d.id === id) ?? null;
}
