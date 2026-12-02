// Deterministic composed scenes for screenshots (?shot=name). Each scene
// mutates a fresh state/ui into a posed tableau by setting fields directly.
// Pure data only: no DOM, so this file is importable in node for tests.
import { makeOrder } from './garden.js';
import { mulberry32 } from './random.js';

function clearPlots(state) {
  for (const p of state.plots) {
    p.cropId = null;
    p.age = 0;
    p.watered = false;
  }
}

function plot(state, i, cropId, age, watered = false) {
  const p = state.plots[i];
  p.cropId = cropId;
  p.age = age;
  p.watered = watered;
}

// Ages chosen so stageOf() lands on the wanted stage:
//   stage 1 = just planted (age 0), stage 2 = roughly half-grown,
//   stage 3 / mature = age >= growDays.
function sceneGarden(state, ui) {
  state.day = 5; // Spring, day 5
  clearPlots(state);

  const watered = (i) => i % 2 === 0;
  for (const i of [0, 1, 2, 6, 7, 12, 13, 18]) plot(state, i, 'turnip', 2, watered(i)); // mature
  for (const i of [3, 4, 8, 9, 10, 14]) plot(state, i, 'carrot', 2, watered(i)); // stage 2
  for (const i of [5, 11, 15, 16, 17]) plot(state, i, 'strawberry', 2, watered(i)); // growing
  plot(state, 19, 'turnip', 0, false); // fresh seeds
  plot(state, 20, 'carrot', 0, false);
  plot(state, 21, 'strawberry', 0, false);
  // plots 22, 23 stay empty

  state.coins = 240;
  state.seeds = { turnip: 2, tomato: 3, pumpkin: 1 };
  state.produce = { carrot: 2 };
  state.decorations = ['wooden-fence', 'flower-border'];

  ui.tool = 'water';
  ui.selectedPlot = 1; // dry planted turnip bed
  ui.message = 'The spring garden is thriving.';
}

function sceneWatering(state, ui) {
  state.day = 10; // Summer, day 10
  clearPlots(state);

  const watered = (i) => i % 2 === 0;
  const tomatoAges = [2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 4]; // last one mature
  for (let i = 0; i < 12; i++) plot(state, i, 'tomato', tomatoAges[i], watered(i));
  const cornAges = [2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 3, 2];
  for (let i = 0; i < 12; i++) plot(state, 12 + i, 'corn', cornAges[i], watered(12 + i));

  state.produce = { tomato: 1 };

  ui.tool = 'water';
  ui.selectedPlot = 1; // dry tomato bed
  ui.message = 'Water every crop before the day ends.';
}

function sceneHarvest(state, ui) {
  state.day = 19; // Autumn, day 19
  clearPlots(state);

  const watered = (i) => i % 3 === 0;
  for (let i = 0; i < 8; i++) plot(state, i, 'pumpkin', 5, watered(i)); // mature
  for (let i = 0; i < 6; i++) plot(state, 8 + i, 'corn', 4, watered(8 + i)); // mature
  for (let i = 0; i < 6; i++) plot(state, 14 + i, 'carrot', 2, watered(14 + i)); // stage 2
  for (let i = 0; i < 4; i++) plot(state, 20 + i, 'carrot', 3, watered(20 + i)); // mature

  state.coins = 380;
  state.produce = { pumpkin: 3, corn: 2, tomato: 4 };
  state.orders = [
    makeOrder(state, mulberry32(11)),
    makeOrder(state, mulberry32(22)),
  ];

  ui.tool = 'harvest';
  ui.selectedPlot = 0; // mature pumpkin
  ui.message = 'Harvest day! Fill the orders for bonus coins.';
}

function sceneAutumn(state, ui) {
  state.day = 21; // Autumn, day 21
  clearPlots(state);

  const watered = (i) => i % 2 === 1;
  for (let i = 0; i < 6; i++) plot(state, i, 'pumpkin', 5, watered(i)); // mature
  const carrotAges = [2, 3, 2, 3, 2, 3, 2, 3, 3];
  for (let i = 0; i < 9; i++) plot(state, 6 + i, 'carrot', carrotAges[i], watered(6 + i));
  const turnipAges = [1, 2, 1, 2, 1, 2, 1, 2, 2];
  for (let i = 0; i < 9; i++) plot(state, 15 + i, 'turnip', turnipAges[i], watered(15 + i));

  state.decorations = ['wooden-fence', 'flower-border', 'scarecrow', 'stone-lantern'];
  state.orders = [
    makeOrder(state, mulberry32(33)),
    makeOrder(state, mulberry32(44)),
  ];

  ui.tool = 'plant';
  ui.selectedCropId = 'pumpkin';
  ui.selectedPlot = 0;
  ui.message = 'Autumn gold: the last big harvest before winter.';
}

const SCENES = {
  garden: sceneGarden,
  watering: sceneWatering,
  harvest: sceneHarvest,
  autumn: sceneAutumn,
};

export function applyShot(state, ui, name) {
  const scene = SCENES[name];
  if (!scene) return false;
  scene(state, ui);
  return true;
}
