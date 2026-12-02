// Garden state and its rules. Pure logic: no rendering, no input.
import {
  SEASONS,
  DAYS_PER_SEASON,
  CROPS,
  cropById,
  DECORATIONS,
  decorationById,
} from './crops.js';
import { mulberry32, randInt } from './random.js';

const COLS = 6;
const ROWS = 4;
const PLOT_COUNT = COLS * ROWS;
const RAIN_CHANCE = 0.25;

// Deterministic per-day roll: derived from seed + day + salt so the
// state itself stays a plain serialisable object.
function roll(state, salt) {
  return mulberry32(state.rngSeed * 1000 + state.day * 17 + salt)();
}

// An rng function drawing fresh deterministic values for the current day.
function freshRng(state, saltStart = 100) {
  let n = saltStart;
  return () => roll(state, n++);
}

export function seasonOf(state) {
  return SEASONS[Math.floor((state.day - 1) / DAYS_PER_SEASON) % 4];
}

export function dayOfSeason(state) {
  return ((state.day - 1) % DAYS_PER_SEASON) + 1;
}

// Growth stage of a plot: 0 empty, 1 seed, 2 sprout, 3 mature/ripe.
export function stageOf(plot) {
  if (!plot.cropId) return { stage: 0, mature: false };
  const crop = cropById(plot.cropId);
  const fraction = plot.age / crop.growDays;
  const mature = plot.age >= crop.growDays;
  const stage = mature || fraction >= 0.8 ? 3 : fraction < 0.34 ? 1 : 2;
  return { stage, mature };
}

export function createGame(seed) {
  const state = {
    rngSeed: seed,
    coins: 120,
    day: 1,
    plots: Array.from({ length: PLOT_COUNT }, () => ({
      cropId: null,
      age: 0,
      watered: false,
    })),
    seeds: { turnip: 3, carrot: 2 },
    produce: {},
    decorations: [],
    orders: [],
    harvestedTotal: 0,
    earnedTotal: 0,
  };
  state.orders.push(makeOrder(state, freshRng(state, 200)));
  state.orders.push(makeOrder(state, freshRng(state, 210)));
  return state;
}

export function plant(state, plotIndex, cropId) {
  const plot = state.plots[plotIndex];
  if (!plot || plot.cropId || !cropById(cropId)) return false;
  if ((state.seeds[cropId] ?? 0) <= 0) return false;
  state.seeds[cropId] -= 1;
  plot.cropId = cropId;
  plot.age = 0;
  plot.watered = false;
  return true;
}

export function buySeed(state, cropId) {
  const crop = cropById(cropId);
  if (!crop || state.coins < crop.seedPrice) return false;
  state.coins -= crop.seedPrice;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
  return true;
}

export function waterPlot(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.cropId || plot.watered) return false;
  plot.watered = true;
  return true;
}

export function harvestPlot(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.cropId) return null;
  const { mature } = stageOf(plot);
  if (!mature) return null;
  const cropId = plot.cropId;
  plot.cropId = null;
  plot.age = 0;
  plot.watered = false;
  state.produce[cropId] = (state.produce[cropId] ?? 0) + 1;
  state.harvestedTotal += 1;
  return cropId;
}

export function sellProduce(state, cropId) {
  const crop = cropById(cropId);
  const count = state.produce[cropId] ?? 0;
  if (!crop || count <= 0) return 0;
  const gained = count * crop.sellPrice;
  state.produce[cropId] = 0;
  state.coins += gained;
  state.earnedTotal += gained;
  return gained;
}

export function buyDecoration(state, decorId) {
  const decor = decorationById(decorId);
  if (!decor || state.decorations.includes(decorId)) return false;
  if (state.coins < decor.price) return false;
  state.coins -= decor.price;
  state.decorations.push(decorId);
  return true;
}

// Generate a delivery order: a crop suited to the current season,
// asking for 2-4 units at a 1.5x sell-price reward.
export function makeOrder(state, rng) {
  const season = seasonOf(state);
  const seasonal = CROPS.filter((c) => c.bestSeasons.includes(season));
  const pool = seasonal.length > 0 ? seasonal : CROPS;
  const crop = pool[Math.floor(rng() * pool.length)];
  const count = randInt(rng, 2, 4);
  return { cropId: crop.id, count, reward: Math.round(count * crop.sellPrice * 1.5) };
}

export function deliverOrder(state, orderIndex) {
  const order = state.orders[orderIndex];
  if (!order) return false;
  if ((state.produce[order.cropId] ?? 0) < order.count) return false;
  state.produce[order.cropId] -= order.count;
  state.coins += order.reward;
  state.earnedTotal += order.reward;
  state.orders.splice(orderIndex, 1);
  state.orders.push(makeOrder(state, freshRng(state, 300)));
  return true;
}

// End the day: rain (25%) waters every planted plot before growth;
// otherwise only hand-watered plots age. Returns { rained, newSeason }.
export function advanceDay(state) {
  const oldSeason = seasonOf(state);
  const rained = roll(state, 1) < RAIN_CHANCE;

  for (const plot of state.plots) {
    if (plot.cropId && (plot.watered || rained)) plot.age += 1;
    plot.watered = false;
  }

  state.day += 1;
  const newSeason = seasonOf(state) !== oldSeason;

  while (state.orders.length < 2) {
    state.orders.push(makeOrder(state, freshRng(state, 300 + state.orders.length)));
  }

  return { rained, newSeason };
}
