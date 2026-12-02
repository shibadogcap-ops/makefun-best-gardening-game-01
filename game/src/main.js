// Verdant Acres — game loop, input handling, and the decorations shop overlay.
import { drawScene, plotRect } from './render.js';
import { CROPS, DECORATIONS, cropById } from './crops.js';
import {
  createGame,
  plant,
  waterPlot,
  harvestPlot,
  sellProduce,
  buySeed,
  buyDecoration,
  deliverOrder,
  advanceDay,
  seasonOf,
  dayOfSeason,
} from './garden.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// --- Hit-test geometry -----------------------------------------------------
// These constants mirror render.js exactly (LAYOUT, toolbar button layout and
// sidebar row positions). Keep them in sync if render.js changes.
const TOOLBAR_Y = 692; // LAYOUT.toolbar.y + 36
const BTN_W = 128;
const BTN_H = 58;
const BTN_GAP = 12;
const BTN_X0 = 24;
const TOOL_ORDER = ['plant', 'water', 'harvest', 'decorate'];
const DECORATE_BTN_RECT = {
  x: BTN_X0 + 3 * (BTN_W + BTN_GAP),
  y: TOOLBAR_Y,
  w: BTN_W,
  h: BTN_H,
};
const SELL_ALL_RECT = { x: 584, y: TOOLBAR_Y, w: 128, h: BTN_H };
const END_DAY_RECT = { x: 1036, y: TOOLBAR_Y, w: 220, h: BTN_H };

const SIDEBAR_X = 904;
const SIDEBAR_W = 352;
const SEED_PANEL_Y = 88;
const SEED_ROW_TOP = SEED_PANEL_Y + 44 - 11; // first row highlight top
const SEED_ROW_H = 15;
const ORDER_PANEL_Y = 452;
const ORDER_ROW_TOP = ORDER_PANEL_Y + 46 - 13;
const ORDER_ROW_H = 30;
const ORDER_ROW_STEP = 34;

const SHOP_W = 360;
const SHOP_ROW_H = 46;
const SHOP_HEADER_H = 64;
const SHOP_X = (1280 - SHOP_W) / 2;
const SHOP_Y = 190;
const SHOP_H = SHOP_HEADER_H + DECORATIONS.length * SHOP_ROW_H + 18;

// --- Boot ------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') ?? '7', 10) || 7;
const shot = params.get('shot');

const state = createGame(seed);
const ui = {
  tool: 'plant',
  selectedCropId: 'turnip',
  selectedPlot: -1,
  hoverPlot: -1,
  tick: 0,
  message: 'Plant seeds, water them daily, harvest when ripe.',
  rainedYesterday: false,
  shopOpen: false,
};

if (shot) applyShot(state, ui, shot);

// --- Helpers ---------------------------------------------------------------
function inRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function plotAt(x, y) {
  for (let i = 0; i < state.plots.length; i++) {
    if (inRect(x, y, plotRect(i))) return i;
  }
  return -1;
}

function toolButtonAt(x, y) {
  for (let i = 0; i < TOOL_ORDER.length; i++) {
    const r = {
      x: BTN_X0 + i * (BTN_W + BTN_GAP),
      y: TOOLBAR_Y,
      w: BTN_W,
      h: BTN_H,
    };
    if (inRect(x, y, r)) return TOOL_ORDER[i];
  }
  return null;
}

function seedRowAt(x, y) {
  if (x < SIDEBAR_X || x > SIDEBAR_X + SIDEBAR_W) return -1;
  const row = Math.floor((y - SEED_ROW_TOP) / SEED_ROW_H);
  if (row < 0 || row >= CROPS.length) return -1;
  const rowY = SEED_ROW_TOP + row * SEED_ROW_H;
  if (y < rowY - 3 || y > rowY + SEED_ROW_H + 3) return -1;
  if (y < SEED_PANEL_Y || y > SEED_PANEL_Y + 172) return -1;
  return row;
}

function orderRowAt(x, y) {
  if (x < SIDEBAR_X || x > SIDEBAR_X + SIDEBAR_W) return -1;
  const row = Math.floor((y - ORDER_ROW_TOP) / ORDER_ROW_STEP);
  if (row < 0 || row >= state.orders.length) return -1;
  const rowY = ORDER_ROW_TOP + row * ORDER_ROW_STEP;
  if (y < rowY - 4 || y > rowY + ORDER_ROW_H + 4) return -1;
  if (y < ORDER_PANEL_Y || y > ORDER_PANEL_Y + 190) return -1;
  return row;
}

function shopRowAt(x, y) {
  if (x < SHOP_X || x > SHOP_X + SHOP_W) return -1;
  if (y < SHOP_Y + SHOP_HEADER_H || y > SHOP_Y + SHOP_H - 10) return -1;
  const row = Math.floor((y - (SHOP_Y + SHOP_HEADER_H)) / SHOP_ROW_H);
  if (row < 0 || row >= DECORATIONS.length) return -1;
  const rowY = SHOP_Y + SHOP_HEADER_H + row * SHOP_ROW_H;
  if (y < rowY || y > rowY + SHOP_ROW_H - 6) return -1;
  return row;
}

// --- Actions ---------------------------------------------------------------
function setTool(tool) {
  ui.tool = tool;
  const names = { plant: 'Seed pouch', water: 'Watering can', harvest: 'Harvest basket' };
  ui.message = `${names[tool] ?? 'Tool'} ready.`;
}

function handleBedClick(index) {
  ui.selectedPlot = index;
  const plot = state.plots[index];
  if (ui.tool === 'plant') {
    const crop = cropById(ui.selectedCropId);
    if (plant(state, index, ui.selectedCropId)) {
      ui.message = `Planted ${crop.name} seeds.`;
    } else if (plot.cropId) {
      ui.message = 'That bed is already planted.';
    } else {
      ui.message = 'No seeds left — buy more in the Seed Pouch.';
    }
  } else if (ui.tool === 'water') {
    if (waterPlot(state, index)) {
      ui.message = 'Watered! The crop will grow overnight.';
    } else {
      ui.message = plot.cropId ? 'Already watered.' : 'Nothing planted there to water.';
    }
  } else if (ui.tool === 'harvest') {
    const cropId = harvestPlot(state, index);
    if (cropId) {
      ui.message = `Harvested a ${cropById(cropId).name}!`;
    } else {
      ui.message = plot.cropId ? 'Not ripe yet — check back tomorrow.' : 'Nothing to harvest there.';
    }
  }
}

function handleSellAll() {
  let gained = 0;
  for (const crop of CROPS) gained += sellProduce(state, crop.id);
  ui.message = gained > 0 ? `Sold the basket for ${gained} coins!` : 'Nothing to sell yet.';
}

function handleEndDay() {
  const ev = advanceDay(state);
  ui.rainedYesterday = ev.rained;
  const season = seasonOf(state);
  const day = dayOfSeason(state);
  if (ev.newSeason) {
    ui.message = `${season} has arrived!${ev.rained ? ' Rain watered the garden.' : ''}`;
  } else if (ev.rained) {
    ui.message = `Rain fell in the night — everything was watered. Day ${day} of ${season}.`;
  } else {
    ui.message = `Day ${day} of ${season}. Tend to your garden!`;
  }
}

function handleSeedRow(row, shiftKey) {
  if (shiftKey) {
    const crop = cropById(ui.selectedCropId);
    if (buySeed(state, crop.id)) {
      ui.message = `Bought a ${crop.name} seed.`;
    } else {
      ui.message = 'Not enough coins for that seed.';
    }
    return;
  }
  const crop = CROPS[row];
  ui.selectedCropId = crop.id;
  if ((state.seeds[crop.id] ?? 0) <= 0) {
    if (buySeed(state, crop.id)) {
      ui.message = `Bought a ${crop.name} seed.`;
    } else {
      ui.message = `Not enough coins for ${crop.name} seeds.`;
    }
  } else {
    ui.message = `${crop.name} selected — click a bed to plant.`;
  }
}

function handleOrderRow(row) {
  const order = state.orders[row];
  if (!order) return;
  const crop = cropById(order.cropId);
  if (deliverOrder(state, row)) {
    ui.message = `Order filled! +${order.reward} coins.`;
  } else {
    ui.message = `Need ${order.count} ${crop.name} — you have ${state.produce[order.cropId] ?? 0}.`;
  }
}

function handleShopRow(row) {
  const decor = DECORATIONS[row];
  if (!decor) return;
  if (state.decorations.includes(decor.id)) {
    ui.message = `${decor.name} is already in your garden.`;
  } else if (buyDecoration(state, decor.id)) {
    ui.message = `Added the ${decor.name} to your garden!`;
  } else {
    ui.message = 'Not enough coins for that decoration.';
  }
}

function handleClick(e) {
  const { x, y } = canvasPos(e);

  if (ui.shopOpen) {
    const row = shopRowAt(x, y);
    if (row >= 0) {
      handleShopRow(row);
      return;
    }
    const inPanel = inRect(x, y, { x: SHOP_X, y: SHOP_Y, w: SHOP_W, h: SHOP_H });
    if (!inPanel || inRect(x, y, DECORATE_BTN_RECT)) {
      ui.shopOpen = false;
      ui.message = 'Shop closed.';
    }
    return;
  }

  const tool = toolButtonAt(x, y);
  if (tool === 'decorate') {
    ui.shopOpen = true;
    ui.message = 'Decoration shop — pick something lovely!';
    return;
  }
  if (tool) {
    setTool(tool);
    return;
  }
  if (inRect(x, y, SELL_ALL_RECT)) {
    handleSellAll();
    return;
  }
  if (inRect(x, y, END_DAY_RECT)) {
    handleEndDay();
    return;
  }

  const seedRow = seedRowAt(x, y);
  if (seedRow >= 0) {
    handleSeedRow(seedRow, e.shiftKey);
    return;
  }

  const orderRow = orderRowAt(x, y);
  if (orderRow >= 0) {
    handleOrderRow(orderRow);
    return;
  }

  const plotIndex = plotAt(x, y);
  if (plotIndex >= 0) {
    handleBedClick(plotIndex);
  }
}

// --- Shop overlay ----------------------------------------------------------
function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawShop() {
  ctx.save();
  // dim the scene behind the panel
  ctx.fillStyle = 'rgba(6, 20, 8, 0.45)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  rr(ctx, SHOP_X, SHOP_Y, SHOP_W, SHOP_H, 12);
  ctx.fillStyle = '#1d4d24';
  ctx.fill();
  ctx.strokeStyle = '#0f2f14';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 22px Verdana, Geneva, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Decoration Shop', SHOP_X + SHOP_W / 2, SHOP_Y + 38);
  ctx.fillStyle = '#cfe6cf';
  ctx.font = '13px Verdana, Geneva, sans-serif';
  ctx.fillText(`Coins: ${state.coins}`, SHOP_X + SHOP_W / 2, SHOP_Y + 58);

  DECORATIONS.forEach((decor, i) => {
    const ry = SHOP_Y + SHOP_HEADER_H + i * SHOP_ROW_H;
    const owned = state.decorations.includes(decor.id);
    const affordable = state.coins >= decor.price;

    rr(ctx, SHOP_X + 14, ry + 4, SHOP_W - 28, SHOP_ROW_H - 10, 8);
    ctx.fillStyle = owned ? '#2e6b34' : affordable ? '#2a5c30' : '#274a28';
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px Verdana, Geneva, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(decor.name, SHOP_X + 30, ry + 26);

    ctx.font = '12px Verdana, Geneva, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`${decor.price}c`, SHOP_X + 30, ry + 40);

    ctx.textAlign = 'right';
    ctx.font = 'bold 14px Verdana, Geneva, sans-serif';
    if (owned) {
      ctx.fillStyle = '#9be29b';
      ctx.fillText('Owned', SHOP_X + SHOP_W - 30, ry + 28);
    } else {
      ctx.fillStyle = affordable ? '#ffd34d' : '#b9c4b9';
      ctx.fillText('Buy', SHOP_X + SHOP_W - 30, ry + 28);
    }
  });
  ctx.restore();
}

// --- Input -----------------------------------------------------------------
canvas.addEventListener('click', handleClick);
canvas.addEventListener('mousemove', (e) => {
  const { x, y } = canvasPos(e);
  ui.hoverPlot = ui.shopOpen ? -1 : plotAt(x, y);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    ui.shopOpen = false;
    return;
  }
  if (e.key === '1') setTool('plant');
  else if (e.key === '2') setTool('water');
  else if (e.key === '3') setTool('harvest');
  else if (e.key === 'b' || e.key === 'B') {
    const crop = cropById(ui.selectedCropId);
    if (buySeed(state, crop.id)) {
      ui.message = `Bought a ${crop.name} seed.`;
    } else {
      ui.message = 'Not enough coins for that seed.';
    }
  } else if (e.key === 'e' || e.key === 'E') {
    handleEndDay();
  }
});

// --- Render loop -----------------------------------------------------------
function frame() {
  ui.tick++;
  drawScene(ctx, state, ui);
  if (ui.shopOpen) drawShop();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
