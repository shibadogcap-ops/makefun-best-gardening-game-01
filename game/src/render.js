// Canvas renderer for Verdant Acres. Pure drawing: no input, no game logic
// beyond reading state. All animation derives from ui.tick so screenshots
// are deterministic.
import {
  SEASONS,
  DAYS_PER_SEASON,
  CROPS,
  cropById,
} from './crops.js';
import { seasonOf, dayOfSeason, stageOf } from './garden.js';

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

const COLS = 6;
const ROWS = 4;

// Bed geometry inside the field.
const GRID_X = 64;
const GRID_Y = 172;
const BED_W = 110;
const BED_H = 92;
const BED_GAP_X = 14;
const BED_GAP_Y = 12;

export const LAYOUT = {
  header: { x: 0, y: 0, w: 1280, h: 64 },
  field: { x: 24, y: 88, w: 856, h: 552 },
  sidebar: { x: 904, y: 88, w: 352, h: 552 },
  toolbar: { x: 0, y: 656, w: 1280, h: 120 },
  message: { x: 24, y: 662, w: 860, h: 18 },
};

export function plotRect(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return {
    x: GRID_X + col * (BED_W + BED_GAP_X),
    y: GRID_Y + row * (BED_H + BED_GAP_Y),
    w: BED_W,
    h: BED_H,
  };
}

export const SEASON_PALETTES = {
  Spring: {
    skyTop: '#fdeef4',
    skyBottom: '#e4f3e6',
    grass: '#7fbf6a',
    grassDark: '#6cae59',
    soil: '#8a5a34',
    soilWet: '#5f3d22',
    furrow: '#74492b',
    accent: '#e78fb3',
    foliage: '#4e9e4e',
  },
  Summer: {
    skyTop: '#bfe4ff',
    skyBottom: '#e9f8dd',
    grass: '#4da24d',
    grassDark: '#3f8f40',
    soil: '#7a4a28',
    soilWet: '#523417',
    furrow: '#6a3f20',
    accent: '#ffd34d',
    foliage: '#2f8f3a',
  },
  Autumn: {
    skyTop: '#ffe9c4',
    skyBottom: '#ffd49b',
    grass: '#c9a24e',
    grassDark: '#b08f3e',
    soil: '#6e4526',
    soilWet: '#4c2e18',
    furrow: '#5f3a20',
    accent: '#ff9d3c',
    foliage: '#c2701f',
  },
  Winter: {
    skyTop: '#dfe9f2',
    skyBottom: '#f2f6fa',
    grass: '#dfe8ee',
    grassDark: '#cbd9e2',
    soil: '#6b4f3a',
    soilWet: '#4a3728',
    furrow: '#5a4232',
    accent: '#9fc6e8',
    foliage: '#7fa8b8',
  },
};

const FONT = 'Verdana, Geneva, sans-serif';

const CROP_COLORS = {
  turnip: '#e8e4f5',
  carrot: '#f28c28',
  strawberry: '#e0354f',
  tomato: '#d93a2b',
  corn: '#f2c230',
  sunflower: '#ffd23e',
  pumpkin: '#f07f1e',
  'winter-melon': '#b7d98f',
};

const TOOL_LABELS = {
  plant: 'Plant',
  water: 'Water',
  harvest: 'Harvest',
  decorate: 'Decorate',
};

// ---------- small helpers ----------

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function text(ctx, str, x, y, { size = 14, color = '#fff', align = 'left', bold = false, baseline = 'alphabetic' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, fill = '#f7f1e2', stroke = '#cbb98d') {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ---------- 1. background ----------

function drawSky(ctx, palette, season, tick) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, palette.skyTop);
  g.addColorStop(0.55, palette.skyBottom);
  g.addColorStop(1, palette.grassDark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  if (season === 'Winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 137 + 31) % CANVAS_W;
      const y = (i * 89 + 17) % 620;
      const drift = Math.sin(tick * 0.02 + i) * 4;
      ctx.fillRect(x + drift, y, 3, 3);
    }
  }
}

// ---------- 2. header ----------

function drawHeader(ctx, state, ui, palette) {
  ctx.fillStyle = '#173f23';
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 60, 1280, 4);

  text(ctx, 'VERDANT ACRES', 24, 40, { size: 26, bold: true });

  if (ui.rainedYesterday) {
    // little rain cloud + note just right of the title
    const cx = 268, cy = 22;
    ctx.fillStyle = '#cfd8e3';
    circle(ctx, cx, cy, 8);
    circle(ctx, cx + 8, cy - 3, 7);
    circle(ctx, cx + 16, cy, 7);
    rr(ctx, cx - 12, cy - 1, 32, 9, 4);
    ctx.fill();
    text(ctx, 'Rain watered the garden', 292, 27, { size: 12, color: '#bfe3ff' });
  }

  // season calendar, centred
  const season = seasonOf(state);
  const day = dayOfSeason(state);
  const stripW = 28 * 13 - 3;
  const stripX = 640 - stripW / 2;
  const stripY = 46;
  text(ctx, `${season} — Day ${day} of ${DAYS_PER_SEASON}`, 640, 22, { size: 15, bold: true, align: 'center' });
  const today = (state.day - 1); // 0-based global day index
  for (let i = 0; i < SEASONS.length * DAYS_PER_SEASON; i++) {
    const cx = stripX + i * 13;
    const cy = stripY;
    if (i < today) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(cx, cy, 10, 10);
    } else if (i === today) {
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 1, cy - 1, 12, 12);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(cx, cy, 10, 10);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(cx, cy, 10, 10);
    }
  }

  // coins + harvested, right side
  circle(ctx, 1010, 30, 9);
  ctx.fillStyle = '#f2c230';
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `${state.coins}`, 1028, 35, { size: 20, bold: true });
  text(ctx, `Harvested: ${state.harvestedTotal}`, 1010, 56, { size: 13, color: '#cfe6cf' });
}

// ---------- 3. field & beds ----------

function drawFence(ctx, palette, decor) {
  const fx = 24, fy = 96, fw = 856;
  // rails
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(fx, fy + 8, fw, 6);
  ctx.fillRect(fx, fy + 26, fw, 6);
  // pickets
  ctx.fillStyle = decor.includes('wooden-fence') ? '#a5713a' : '#96683a';
  for (let x = fx + 6; x < fx + fw; x += 28) {
    rr(ctx, x, fy, 16, 40, 3);
    ctx.fill();
  }
  if (decor.includes('wooden-fence')) {
    // extra top rail = visibly thicker fence
    ctx.fillStyle = '#7c4f26';
    ctx.fillRect(fx, fy - 4, fw, 7);
    for (let x = fx + 20; x < fx + fw; x += 56) {
      rr(ctx, x, fy - 10, 12, 48, 3);
      ctx.fillStyle = '#a5713a';
      ctx.fill();
    }
  }
}

function drawFlowerBorder(ctx, x, y, w, tick) {
  const colors = ['#e78fb3', '#ffd34d', '#e35d6a', '#b48ce0', '#fff'];
  for (let i = 0; i < Math.floor(w / 26); i++) {
    const fx = x + 10 + i * 26;
    const sway = Math.sin(tick * 0.05 + i * 0.9) * 1.5;
    ctx.strokeStyle = '#3f8f3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, y);
    ctx.quadraticCurveTo(fx + sway, y - 8, fx + sway, y - 14);
    ctx.stroke();
    ctx.fillStyle = colors[i % colors.length];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      circle(ctx, fx + sway + Math.cos(a) * 3, y - 14 + Math.sin(a) * 3, 2.4);
      ctx.fill();
    }
    ctx.fillStyle = '#fff7cc';
    circle(ctx, fx + sway, y - 14, 2);
    ctx.fill();
  }
}

function drawScarecrow(ctx, x, y) {
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 64);
  ctx.moveTo(x - 22, y - 48);
  ctx.lineTo(x + 22, y - 48);
  ctx.stroke();
  // shirt body
  ctx.fillStyle = '#b0483a';
  rr(ctx, x - 12, y - 52, 24, 26, 5);
  ctx.fill();
  // head
  ctx.fillStyle = '#e8c98f';
  circle(ctx, x, y - 62, 9);
  ctx.fill();
  // hat
  ctx.fillStyle = '#d9b36a';
  ctx.beginPath();
  ctx.ellipse(x, y - 70, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  rr(ctx, x - 6, y - 80, 12, 10, 3);
  ctx.fill();
}

function drawStoneLantern(ctx, x, y) {
  ctx.fillStyle = '#9aa3a8';
  rr(ctx, x - 10, y - 6, 20, 6, 2); // base
  ctx.fill();
  rr(ctx, x - 4, y - 30, 8, 26, 2); // pillar
  ctx.fill();
  ctx.fillStyle = '#b8c0c4';
  rr(ctx, x - 11, y - 38, 22, 10, 2); // light box
  ctx.fill();
  ctx.fillStyle = '#f2e6b8';
  rr(ctx, x - 6, y - 35, 12, 5, 1);
  ctx.fill();
  ctx.fillStyle = '#9aa3a8';
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 38);
  ctx.lineTo(x, y - 48);
  ctx.lineTo(x + 14, y - 38);
  ctx.closePath();
  ctx.fill(); // roof
  circle(ctx, x, y - 50, 3);
  ctx.fill();
}

function drawBirdBath(ctx, x, y) {
  ctx.fillStyle = '#8d9499';
  rr(ctx, x - 4, y - 18, 8, 18, 2);
  ctx.fill();
  circle(ctx, x, y - 22, 6);
  ctx.fill();
  ctx.fillStyle = '#b8c0c4';
  ctx.beginPath();
  ctx.ellipse(x, y - 34, 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fb8d9';
  ctx.beginPath();
  ctx.ellipse(x, y - 36, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDecorations(ctx, state, tick) {
  const F = LAYOUT.field;
  // 'wooden-fence' is rendered by drawFence itself (thicker rails).
  const spots = [
    ['stone-lantern', F.x + 20, F.y + 58],
    ['scarecrow', F.x + F.w - 42, F.y + 128],
    ['bird-bath', F.x + F.w - 58, F.y + F.h - 62],
  ];
  for (const id of state.decorations) {
    if (id === 'flower-border') {
      drawFlowerBorder(ctx, F.x + 30, F.y + F.h - 24, F.w - 60, tick);
      continue;
    }
    if (id === 'wooden-fence') continue;
    const spot = spots.find(([sid]) => sid === id);
    if (!spot) continue;
    if (id === 'scarecrow') drawScarecrow(ctx, spot[1], spot[2]);
    else if (id === 'stone-lantern') drawStoneLantern(ctx, spot[1], spot[2]);
    else if (id === 'bird-bath') drawBirdBath(ctx, spot[1], spot[2]);
  }
}

function drawField(ctx, state, ui, palette) {
  const F = LAYOUT.field;
  // grass
  ctx.fillStyle = palette.grass;
  rr(ctx, F.x, F.y, F.w, F.h, 14);
  ctx.fill();
  // subtle grass texture dots
  ctx.fillStyle = palette.grassDark;
  for (let i = 0; i < 40; i++) {
    const gx = F.x + ((i * 97) % F.w);
    const gy = F.y + ((i * 53 + 40) % F.h);
    circle(ctx, gx, gy, 2);
    ctx.fill();
  }

  drawFence(ctx, palette, state.decorations);

  // beds
  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i];
    const r = plotRect(i);
    const { stage, mature } = stageOf(plot);
    const watered = plot.cropId != null && plot.watered;

    // soil
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fillStyle = plot.cropId ? (watered ? palette.soilWet : palette.soil) : palette.soil;
    ctx.globalAlpha = plot.cropId ? 1 : 0.75;
    ctx.fill();
    ctx.globalAlpha = 1;

    // furrows
    ctx.strokeStyle = palette.furrow;
    ctx.lineWidth = 2;
    for (let fy = r.y + 18; fy < r.y + r.h - 6; fy += 18) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8, fy);
      ctx.lineTo(r.x + r.w - 8, fy);
      ctx.stroke();
    }

    if (!plot.cropId) {
      // empty bed
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 7);
      ctx.stroke();
      ctx.restore();
      if (ui.tool === 'plant') {
        text(ctx, '+', r.x + r.w / 2, r.y + r.h / 2 + 5, {
          size: 22, color: 'rgba(255,255,255,0.5)', align: 'center', bold: true,
        });
      }
    } else {
      const crop = cropById(plot.cropId);
      drawCrop(ctx, crop, stage, mature, r, palette, ui.tick, plot.age);

      // moisture droplet icon above the bed
      const dx = r.x + r.w - 16, dy = r.y - 6;
      ctx.fillStyle = watered ? '#4aa3df' : '#9aa5ad';
      ctx.beginPath();
      ctx.moveTo(dx, dy - 7);
      ctx.quadraticCurveTo(dx + 7, dy + 2, dx, dy + 8);
      ctx.quadraticCurveTo(dx - 7, dy + 2, dx, dy - 7);
      ctx.closePath();
      ctx.fill();
      if (!watered) {
        ctx.strokeStyle = '#6b7680';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // mature golden glow
    if (mature) {
      const pulse = 0.35 + 0.15 * Math.sin(ui.tick * 0.09 + i);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 211, 77, ${pulse})`;
      ctx.lineWidth = 4;
      rr(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10);
      ctx.stroke();
      ctx.restore();
    }

    // hover overlay
    if (ui.hoverPlot === i) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
    }

    // selected highlight
    if (ui.selectedPlot === i) {
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 10);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ---------- crops ----------

function stem(ctx, x, yBase, h, sway) {
  ctx.strokeStyle = '#3f8f3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, yBase);
  ctx.quadraticCurveTo(x + sway, yBase - h * 0.6, x + sway * 0.5, yBase - h);
  ctx.stroke();
  return { tx: x + sway * 0.5, ty: yBase - h };
}

function leaf(ctx, x, y, s, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.5, s * 0.45, s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrop(ctx, crop, stage, mature, r, palette, tick, age) {
  const cx = r.x + r.w / 2;
  const baseY = r.y + r.h - 12;
  const sway = Math.sin(tick * 0.06 + age) * 2;
  const green = palette.foliage;

  if (stage === 1) {
    // seed dots / tiny sprout nub
    ctx.fillStyle = '#5a4028';
    circle(ctx, cx - 8, baseY - 3, 3);
    circle(ctx, cx + 8, baseY - 3, 3);
    ctx.fill();
    ctx.strokeStyle = green;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 2);
    ctx.lineTo(cx + sway * 0.3, baseY - 12);
    ctx.stroke();
    return;
  }

  if (stage === 2) {
    // sprout with 2-4 leaves
    const top = stem(ctx, cx, baseY, 35, sway);
    const n = 2 + (age % 3);
    for (let i = 0; i < n; i++) {
      leaf(ctx, top.tx, top.ty + 7, 13, -0.9 + i * 0.6, green);
    }
    return;
  }

  if (!mature) {
    // stage 3: grown plant, not yet mature — per-crop art
    drawGrownCrop(ctx, crop ? crop.id : null, cx, baseY, tick, sway, green);
    return;
  }

  // mature: full plant with visible produce
  drawMatureCrop(ctx, crop.id, cx, baseY, tick, sway, green);
}

function drawGrownCrop(ctx, id, cx, baseY, tick, sway, green) {
  const swayT = Math.sin(tick * 0.05) * 2;

  switch (id) {
    case 'corn': {
      // tall stalk reaching most of the bed, with several long leaves
      const top = stem(ctx, cx, baseY, 60, swayT * 1.4);
      leaf(ctx, top.tx - 8, baseY - 14, 17, -1.5, green);
      leaf(ctx, top.tx + 8, baseY - 20, 17, 1.5, green);
      leaf(ctx, top.tx - 6, baseY - 30, 15, -1.8, green);
      leaf(ctx, top.tx + 6, baseY - 36, 15, 1.8, green);
      leaf(ctx, top.tx, baseY - 46, 14, -0.4, green);
      leaf(ctx, top.tx, top.ty + 10, 13, 0.4, green);
      break;
    }
    case 'tomato': {
      // bushy plant with many leaves and small green buds
      stem(ctx, cx, baseY, 24, sway);
      for (let i = 0; i < 8; i++) {
        leaf(ctx, cx - 24 + i * 7, baseY - 6 - ((i * 7) % 3) * 10 - (i % 2) * 4, 12, -1.3 + (i % 4) * 0.55, green);
      }
      ctx.fillStyle = '#2e6b34';
      for (const [bx, by] of [[-12, -30], [4, -38], [18, -26]]) {
        circle(ctx, cx + bx, baseY + by, 3.5);
        ctx.fill();
      }
      break;
    }
    case 'sunflower': {
      // tall stalk with a closed green bud head
      const top = stem(ctx, cx, baseY, 58, swayT);
      leaf(ctx, top.tx - 8, baseY - 20, 14, -1.4, green);
      leaf(ctx, top.tx + 8, baseY - 28, 14, 1.4, green);
      leaf(ctx, top.tx, baseY - 38, 13, -0.3, green);
      const hx = top.tx, hy = top.ty - 4;
      ctx.fillStyle = green;
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -8, 3, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      circle(ctx, hx, hy, 9);
      ctx.fill();
      ctx.fillStyle = '#2e6b34';
      circle(ctx, hx, hy, 4);
      ctx.fill();
      break;
    }
    case 'pumpkin':
    case 'winter-melon': {
      // spreading vines with large round leaves across the bed
      const vineCol = id === 'pumpkin' ? '#3f8f3a' : '#5f8f7a';
      ctx.strokeStyle = vineCol;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 44, baseY - 2);
      ctx.quadraticCurveTo(cx, baseY - 16, cx + 44, baseY - 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 28, baseY - 4);
      ctx.quadraticCurveTo(cx + 8, baseY - 26, cx + 38, baseY - 12);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (const [ox, oy, lr] of [[-38, 0, 11], [-16, -12, 12], [6, -4, 11], [26, -16, 12], [42, -4, 10]]) {
        const lx = cx + ox, ly = baseY + oy;
        ctx.beginPath();
        ctx.moveTo(lx, ly + lr * 0.6);
        ctx.lineTo(lx, ly + lr + 5);
        ctx.stroke();
        ctx.fillStyle = green;
        circle(ctx, lx, ly, lr);
        ctx.fill();
      }
      break;
    }
    case 'strawberry': {
      // leafy mound with small white flower dots
      for (let i = 0; i < 9; i++) {
        leaf(ctx, cx - 26 + i * 6.5, baseY - 4 - ((i * 5) % 3) * 8, 11, -1.2 + (i % 5) * 0.5, green);
      }
      ctx.fillStyle = '#ffffff';
      for (const [fx, fy] of [[-12, -18], [4, -24], [18, -14], [-2, -12]]) {
        circle(ctx, cx + fx, baseY + fy, 2.5);
        ctx.fill();
      }
      break;
    }
    case 'turnip':
    case 'carrot': {
      // full leafy green top
      const top = stem(ctx, cx, baseY, 30, sway);
      for (let i = 0; i < 6; i++) {
        leaf(ctx, top.tx - 10 + i * 4, baseY - 8 - (i % 3) * 9, 12, -1.3 + i * 0.45, green);
      }
      // small shoulder peeking at the soil line
      ctx.fillStyle = id === 'carrot' ? '#f28c28' : '#d9d2ee';
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 3, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      // generic leafy plant
      const top = stem(ctx, cx, baseY, 44, swayT);
      leaf(ctx, top.tx - 8, baseY - 16, 14, -1.3, green);
      leaf(ctx, top.tx + 8, baseY - 24, 14, 1.3, green);
      leaf(ctx, top.tx, top.ty + 10, 13, -0.2, green);
      ctx.fillStyle = CROP_COLORS[id] ?? '#fff';
      circle(ctx, top.tx, top.ty - 5, 5);
      ctx.fill();
    }
  }
}

function drawMatureCrop(ctx, id, cx, baseY, tick, sway, green) {
  const leafCol = green;
  const swayT = Math.sin(tick * 0.05) * 1.5;

  switch (id) {
    case 'turnip': {
      leaf(ctx, cx - 8, baseY - 4, 12, -1.2, leafCol);
      leaf(ctx, cx + 8, baseY - 4, 12, 1.2, leafCol);
      leaf(ctx, cx, baseY - 10, 12, 0, leafCol);
      // white-purple bulb
      ctx.fillStyle = '#efeaf7';
      circle(ctx, cx, baseY - 12, 12);
      ctx.fill();
      ctx.fillStyle = '#9b7fd4';
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 19, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'carrot': {
      const top = stem(ctx, cx, baseY, 18, sway);
      leaf(ctx, top.tx - 4, top.ty + 4, 9, -1.3, leafCol);
      leaf(ctx, top.tx + 4, top.ty + 4, 9, 1.3, leafCol);
      leaf(ctx, top.tx, top.ty + 8, 10, -0.4, leafCol);
      // orange tops peeking from soil
      ctx.fillStyle = '#f28c28';
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 4, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d97316';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 6, baseY - 8);
      ctx.lineTo(cx - 9, baseY - 2);
      ctx.moveTo(cx + 6, baseY - 8);
      ctx.lineTo(cx + 9, baseY - 2);
      ctx.stroke();
      break;
    }
    case 'strawberry': {
      // low bush with red berries
      for (let i = 0; i < 5; i++) {
        const bx = cx - 18 + i * 9 + (i % 2) * 3;
        const by = baseY - 6 - (i % 3) * 6;
        leaf(ctx, bx, by + 4, 10, -0.6 + i * 0.3, leafCol);
      }
      ctx.fillStyle = '#e0354f';
      const berries = [[-14, -12], [0, -16], [14, -10], [-6, -6], [8, -20]];
      for (const [bx, by] of berries) {
        circle(ctx, cx + bx, baseY + by, 4.5);
        ctx.fill();
        ctx.fillStyle = '#ffd34d';
        circle(ctx, cx + bx - 1, baseY + by - 1, 1);
        ctx.fill();
        ctx.fillStyle = '#e0354f';
      }
      break;
    }
    case 'tomato': {
      // vine on small trellis
      ctx.strokeStyle = '#3f8f3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 24, baseY);
      ctx.lineTo(cx - 24, baseY - 40);
      ctx.moveTo(cx + 24, baseY);
      ctx.lineTo(cx + 24, baseY - 40);
      ctx.moveTo(cx - 26, baseY - 40);
      ctx.lineTo(cx + 26, baseY - 40);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const lx = cx - 18 + i * 12;
        leaf(ctx, lx, baseY - 26 - (i % 2) * 10, 9, -0.8 + i * 0.5, leafCol);
      }
      ctx.fillStyle = '#d93a2b';
      const ts = [[-18, -34], [6, -30], [18, -42], [-6, -46]];
      for (const [tx, ty] of ts) {
        circle(ctx, cx + tx + swayT * 0.3, baseY + ty, 6);
        ctx.fill();
        ctx.fillStyle = '#7cc24a';
        ctx.fillRect(cx + tx - 1 + swayT * 0.3, baseY + ty - 8, 3, 3);
        ctx.fillStyle = '#d93a2b';
      }
      break;
    }
    case 'corn': {
      // tall stalks with yellow cobs
      for (const [ox, h] of [[-14, 52], [0, 62], [14, 48]]) {
        const top = stem(ctx, cx + ox, baseY, h, ox * 0.2 + swayT);
        leaf(ctx, top.tx - 6, baseY - 14, 12, -1.4, leafCol);
        leaf(ctx, top.tx + 6, baseY - 20, 12, 1.4, leafCol);
        leaf(ctx, top.tx, baseY - 30, 11, -0.3, leafCol);
        if (ox === 0) {
          // cob
          ctx.fillStyle = '#f2c230';
          rr(ctx, cx + ox - 5, top.ty + 8, 10, 20, 5);
          ctx.fill();
          ctx.strokeStyle = '#d9a520';
          ctx.lineWidth = 1;
          for (let k = 1; k < 4; k++) {
            ctx.beginPath();
            ctx.moveTo(cx + ox - 5, top.ty + 8 + k * 5);
            ctx.lineTo(cx + ox + 5, top.ty + 8 + k * 5);
            ctx.stroke();
          }
        }
      }
      break;
    }
    case 'sunflower': {
      const top = stem(ctx, cx, baseY, 58, swayT);
      leaf(ctx, top.tx - 8, baseY - 20, 13, -1.3, leafCol);
      leaf(ctx, top.tx + 8, baseY - 28, 13, 1.3, leafCol);
      leaf(ctx, top.tx, baseY - 40, 12, -0.2, leafCol);
      // big yellow head
      const hx = top.tx, hy = top.ty - 4;
      ctx.fillStyle = '#ffd23e';
      for (let p = 0; p < 12; p++) {
        const a = (p / 12) * Math.PI * 2;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -9, 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#7a4a1e';
      circle(ctx, hx, hy, 8);
      ctx.fill();
      ctx.fillStyle = '#5d3712';
      for (let p = 0; p < 7; p++) {
        const a = p * 2.4;
        circle(ctx, hx + Math.cos(a) * 4, hy + Math.sin(a) * 4, 1);
        ctx.fill();
      }
      break;
    }
    case 'pumpkin': {
      // vine with orange pumpkins
      ctx.strokeStyle = '#3f8f3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 30, baseY);
      ctx.quadraticCurveTo(cx, baseY - 14, cx + 30, baseY - 4);
      ctx.stroke();
      leaf(ctx, cx - 14, baseY - 8, 10, -0.5, leafCol);
      leaf(ctx, cx + 14, baseY - 8, 10, 0.6, leafCol);
      for (const [px, py, pr] of [[-16, -10, 10], [8, -14, 12], [24, -6, 8]]) {
        ctx.fillStyle = '#f07f1e';
        circle(ctx, cx + px, baseY + py, pr);
        ctx.fill();
        ctx.strokeStyle = '#c45f10';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + px - pr * 0.5, baseY + py - pr * 0.4);
        ctx.quadraticCurveTo(cx + px, baseY + py, cx + px - pr * 0.5, baseY + py + pr * 0.4);
        ctx.moveTo(cx + px + pr * 0.4, baseY + py - pr * 0.4);
        ctx.quadraticCurveTo(cx + px + pr * 0.2, baseY + py, cx + px + pr * 0.4, baseY + py + pr * 0.4);
        ctx.stroke();
        ctx.fillStyle = '#3f8f3a';
        ctx.fillRect(cx + px - 2, baseY + py - pr - 2, 5, 5);
        ctx.fillStyle = '#f07f1e';
      }
      break;
    }
    case 'winter-melon': {
      // vine with pale green melons
      ctx.strokeStyle = '#5f8f7a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 28, baseY);
      ctx.quadraticCurveTo(cx, baseY - 12, cx + 28, baseY - 6);
      ctx.stroke();
      leaf(ctx, cx - 12, baseY - 8, 10, -0.4, '#6fae8f');
      leaf(ctx, cx + 12, baseY - 10, 10, 0.5, '#6fae8f');
      for (const [px, py, pr] of [[-14, -12, 9], [10, -16, 11]]) {
        ctx.fillStyle = '#b7d98f';
        circle(ctx, cx + px, baseY + py, pr);
        ctx.fill();
        ctx.strokeStyle = '#8fb96a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx + px, baseY + py, pr * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    default: {
      // generic leafy plant
      const top = stem(ctx, cx, baseY, 40, swayT);
      leaf(ctx, top.tx - 6, baseY - 14, 12, -1.2, leafCol);
      leaf(ctx, top.tx + 6, baseY - 22, 12, 1.2, leafCol);
      leaf(ctx, top.tx, top.ty + 8, 12, -0.2, leafCol);
      ctx.fillStyle = CROP_COLORS[id] ?? '#fff';
      circle(ctx, top.tx, top.ty - 4, 6);
      ctx.fill();
    }
  }
}

// ---------- 4. gardener ----------

function drawGardener(ctx, ui, state) {
  const F = LAYOUT.field;
  let gx, gy;
  if (ui.selectedPlot >= 0 && ui.selectedPlot < state.plots.length) {
    const r = plotRect(ui.selectedPlot);
    const col = ui.selectedPlot % COLS;
    // stand to the right of the bed, or to its left for the last column
    gx = col < COLS - 1 ? r.x + r.w + 22 : r.x - 34;
    gy = r.y + r.h - 6;
    gx = Math.max(F.x + 20, Math.min(gx, F.x + F.w - 44));
  } else {
    gx = F.x + 36;
    gy = F.y + F.h - 30;
  }
  const bob = Math.sin(ui.tick * 0.08) * 2;
  const gy2 = gy + bob;

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(gx, gy + 2, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // legs
  ctx.fillStyle = '#4a3a28';
  ctx.fillRect(gx - 8, gy2 - 22, 7, 20);
  ctx.fillRect(gx + 1, gy2 - 22, 7, 20);

  // green apron body
  ctx.fillStyle = '#3f7a3f';
  rr(ctx, gx - 14, gy2 - 52, 28, 34, 8);
  ctx.fill();
  // shirt sleeves hint
  ctx.fillStyle = '#e8dcc8';
  circle(ctx, gx - 15, gy2 - 46, 6);
  circle(ctx, gx + 15, gy2 - 46, 6);
  ctx.fill();

  // head
  ctx.fillStyle = '#f0c8a0';
  circle(ctx, gx, gy2 - 64, 13);
  ctx.fill();
  // eyes
  ctx.fillStyle = '#333';
  circle(ctx, gx - 4, gy2 - 66, 1.6);
  circle(ctx, gx + 4, gy2 - 66, 1.6);
  ctx.fill();
  // smile
  ctx.strokeStyle = '#a06a3a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(gx, gy2 - 61, 5, 0.3, Math.PI - 0.3);
  ctx.stroke();

  // straw hat
  ctx.fillStyle = '#d9b36a';
  ctx.beginPath();
  ctx.ellipse(gx, gy2 - 76, 20, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(gx, gy2 - 80, 11, 7, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#b08d3e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(gx, gy2 - 76, 20, 5.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  drawTool(ctx, ui.tool, gx + 20, gy2 - 40, ui.tick);
}

function drawTool(ctx, tool, x, y, tick) {
  ctx.save();
  ctx.translate(x, y);
  if (tool === 'water') {
    ctx.rotate(-0.5);
    // watering can body
    ctx.fillStyle = '#4a90c2';
    rr(ctx, -12, -8, 24, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#3a76a0';
    rr(ctx, -12, 2, 24, 6, 3);
    ctx.fill();
    // spout
    ctx.strokeStyle = '#3a76a0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(-26, -14);
    ctx.stroke();
    circle(ctx, -27, -15, 3.5);
    ctx.fillStyle = '#3a76a0';
    ctx.fill();
    // handle
    ctx.strokeStyle = '#3a76a0';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(8, 1, 8, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    // 3 falling droplets
    ctx.strokeStyle = '#4aa3df';
    ctx.lineWidth = 2.5;
    const ph = (tick % 24) / 24;
    for (let i = 0; i < 3; i++) {
      const dy = -18 - ((ph + i * 0.33) % 1) * 26;
      const dx = -27 - i * 5;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx - 2, dy + 6);
      ctx.stroke();
    }
  } else if (tool === 'plant') {
    // seed pouch
    ctx.fillStyle = '#b98a4a';
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.quadraticCurveTo(-13, 2, -6, 12);
    ctx.lineTo(6, 12);
    ctx.quadraticCurveTo(13, 2, 8, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a5f2e';
    ctx.fillRect(-8, -17, 16, 5);
    ctx.fillStyle = '#5a4028';
    for (let i = 0; i < 4; i++) circle(ctx, -4 + i * 3, 2 + (i % 2) * 4, 1.6), ctx.fill();
    ctx.fillStyle = '#d9c9a8';
    ctx.font = `9px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SEEDS', 0, 9);
  } else if (tool === 'harvest') {
    // woven basket
    ctx.fillStyle = '#a5713a';
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(12, -8);
    ctx.lineTo(9, 10);
    ctx.lineTo(-9, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7c5228';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = -4 + i * 6;
      ctx.beginPath();
      ctx.moveTo(-11 + i * 1.5, wy);
      ctx.lineTo(11 - i * 1.5, wy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#7c5228';
    ctx.beginPath();
    ctx.arc(0, -8, 10, Math.PI, 0);
    ctx.stroke();
    // veggies peeking out
    ctx.fillStyle = '#e0354f';
    circle(ctx, -4, -10, 4);
    ctx.fill();
    ctx.fillStyle = '#f28c28';
    circle(ctx, 4, -10, 4);
    ctx.fill();
  } else if (tool === 'decorate') {
    // potted flower
    ctx.fillStyle = '#c96f4a';
    rr(ctx, -7, 2, 14, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a34';
    ctx.fillRect(-7, 0, 14, 4);
    ctx.strokeStyle = '#3f8f3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -12);
    ctx.stroke();
    ctx.fillStyle = '#e78fb3';
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      circle(ctx, Math.cos(a) * 4, -14 + Math.sin(a) * 4, 3);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd34d';
    circle(ctx, 0, -14, 3);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- 5/6. sidebar ----------

function drawSidebar(ctx, state, ui, palette) {
  const S = LAYOUT.sidebar;
  const panels = [
    { y: S.y, h: 172, title: 'SEED POUCH' },
    { y: S.y + 184, h: 168, title: 'HARVEST BASKET' },
    { y: S.y + 364, h: 190, title: 'ORDERS' },
  ];
  const season = seasonOf(state);

  for (const p of panels) {
    panel(ctx, S.x, p.y, S.w, p.h);
    ctx.fillStyle = '#2e6b34';
    ctx.fillRect(S.x + 10, p.y + 8, S.w - 20, 2);
    text(ctx, p.title, S.x + 14, p.y + 28, { size: 14, bold: true, color: '#2e5d33' });
  }

  // SEED POUCH rows
  const p0 = panels[0];
  let ry = p0.y + 44;
  const rowH = 15;
  for (const crop of CROPS) {
    const count = state.seeds[crop.id] ?? 0;
    const inSeason = crop.bestSeasons.includes(season);
    const selected = ui.selectedCropId === crop.id;
    if (selected) {
      ctx.fillStyle = 'rgba(46,107,52,0.14)';
      rr(ctx, S.x + 8, ry - 11, S.w - 16, rowH + 2, 5);
      ctx.fill();
    }
    const dim = !inSeason || count <= 0;
    ctx.globalAlpha = dim ? 0.45 : 1;
    ctx.fillStyle = CROP_COLORS[crop.id] ?? '#888';
    circle(ctx, S.x + 20, ry - 3, 5);
    ctx.fill();
    text(ctx, crop.name, S.x + 32, ry, { size: 12, color: '#333' });
    text(ctx, `x${count}`, S.x + 150, ry, { size: 11, color: '#666' });
    text(ctx, `${crop.seedPrice}c`, S.x + S.w - 44, ry, { size: 11, color: '#8a6d1f', align: 'right' });
    if (!inSeason) {
      text(ctx, crop.bestSeasons.join('/'), S.x + 196, ry, { size: 9, color: '#999' });
    }
    ctx.globalAlpha = 1;
    ry += rowH;
  }

  // HARVEST BASKET rows
  const p1 = panels[1];
  const entries = CROPS.filter((c) => (state.produce[c.id] ?? 0) > 0);
  let hy = p1.y + 44;
  if (entries.length === 0) {
    text(ctx, 'Empty — grow something!', S.x + 14, hy + 8, { size: 12, color: '#888' });
  }
  for (const crop of entries) {
    const n = state.produce[crop.id];
    ctx.fillStyle = CROP_COLORS[crop.id] ?? '#888';
    circle(ctx, S.x + 20, hy - 3, 5);
    ctx.fill();
    text(ctx, crop.name, S.x + 32, hy, { size: 12, color: '#333' });
    text(ctx, `x${n}`, S.x + 150, hy, { size: 11, color: '#666' });
    text(ctx, `${crop.sellPrice}c`, S.x + S.w - 44, hy, { size: 11, color: '#8a6d1f', align: 'right' });
    hy += 19;
  }

  // ORDERS
  const p2 = panels[2];
  if (state.orders.length === 0) {
    text(ctx, 'No orders', S.x + 14, p2.y + 52, { size: 12, color: '#888' });
  }
  let oy = p2.y + 46;
  for (const order of state.orders) {
    const crop = cropById(order.cropId);
    if (!crop) continue;
    ctx.fillStyle = CROP_COLORS[crop.id] ?? '#888';
    circle(ctx, S.x + 20, oy - 4, 5);
    ctx.fill();
    text(ctx, `${crop.name} x${order.count}`, S.x + 32, oy, { size: 12, color: '#333' });
    text(ctx, `+${order.reward}c`, S.x + S.w - 44, oy, { size: 11, color: '#2e6b34', align: 'right', bold: true });
    oy += 34;
  }
}

// ---------- 7. toolbar ----------

function drawToolbar(ctx, ui) {
  const T = LAYOUT.toolbar;
  ctx.fillStyle = '#173f23';
  ctx.fillRect(0, T.y, 1280, T.h);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, T.y, 1280, 3);

  // message line
  if (ui.message) {
    text(ctx, ui.message, 24, T.y + 20, { size: 13, color: '#ffe9a8' });
  }

  const tools = ['plant', 'water', 'harvest', 'decorate'];
  const bw = 128, bh = 58, gap = 12, by = T.y + 36;
  let bx = 24;
  for (const t of tools) {
    const active = ui.tool === t;
    rr(ctx, bx, by, bw, bh, 10);
    ctx.fillStyle = active ? '#ffd34d' : '#2e6b34';
    ctx.fill();
    ctx.strokeStyle = active ? '#fff3c4' : '#1d4d24';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, TOOL_LABELS[t], bx + bw / 2, by + 34, {
      size: 15, bold: true, align: 'center', color: active ? '#4a3a10' : '#fff',
    });
    bx += bw + gap;
  }

  // Sell All
  rr(ctx, bx, by, 128, bh, 10);
  ctx.fillStyle = '#2e6b34';
  ctx.fill();
  ctx.strokeStyle = '#1d4d24';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'Sell All', bx + 64, by + 34, { size: 15, bold: true, align: 'center', color: '#fff' });
  bx += 128 + gap;

  // End Day — wide button at right
  const ex = 1256 - 220;
  rr(ctx, ex, by, 220, bh, 10);
  ctx.fillStyle = '#b0483a';
  ctx.fill();
  ctx.strokeStyle = '#7c2f24';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'End Day ->', ex + 110, by + 34, { size: 16, bold: true, align: 'center', color: '#fff' });
}

// ---------- main ----------

export function drawScene(ctx, state, ui) {
  const season = seasonOf(state);
  const palette = SEASON_PALETTES[season] ?? SEASON_PALETTES.Spring;
  const tick = ui.tick ?? 0;

  drawSky(ctx, palette, season, tick);
  drawHeader(ctx, state, ui, palette);
  drawField(ctx, state, ui, palette);
  drawGardener(ctx, ui, state);
  drawDecorations(ctx, state, tick);
  drawSidebar(ctx, state, ui, palette);
  drawToolbar(ctx, ui);
}
