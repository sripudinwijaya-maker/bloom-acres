// Rendering: everything the player sees, painted on one canvas. The garden beds
// are the hero in the middle; the header holds coins and the day; the right panel
// holds the season calendar, the seed shop, the harvest basket and the watering
// can; a hint strip along the bottom names the controls. Plants are drawn as
// vector shapes, a different one for every crop at every growth stage, so growth
// is recognisable at a glance.
import { BEDS, CAN, CROPS, DAY_SECONDS, FESTIVAL_DAY, FESTIVAL_GOAL, FONT, PALETTE, SEASON_DAYS, SOIL } from './config.js';
import { growthStage, harvestValue, isFavorite, isMature } from './crops.js';
import { CROPS_BY_ID } from './crops.js';
import { currentSeason, nextSeason, seasonDays } from './calendar.js';
import { canFraction } from './water.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DAY = 'day';
export const SCREEN_WIN = 'win';

/** Geometry of every clickable region, in logical 1280x720 coordinates. */
export function layout() {
  const beds = [];
  const bedW = 196;
  const bedH = 184;
  const gap = 14;
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) {
    const col = i % BEDS.cols;
    const row = Math.floor(i / BEDS.cols);
    beds.push({ x: 16 + col * (bedW + gap), y: 72 + row * (bedH + gap), w: bedW, h: bedH });
  }
  const panel = { x: 858, w: 406 };
  const seedRows = CROPS.map((crop, i) => ({ x: panel.x + 8, y: 252 + i * 26, w: panel.w - 16, h: 24, crop }));
  const pond = { x: panel.x + 190, y: 544, w: 200, h: 62 };
  const dayButton = { x: 500, y: 470, w: 280, h: 52 };
  const winButton = { x: 430, y: 500, w: 280, h: 52 };
  return { beds, panel, seedRows, pond, dayButton, winButton };
}

function hit(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

/** Which bed, if any, a logical point falls on; -1 when none. */
export function bedAt(x, y) {
  const { beds } = layout();
  for (let i = 0; i < beds.length; i += 1) {
    if (hit(beds[i], x, y)) return i;
  }
  return -1;
}

/** Which seed row, if any, a logical point falls on; -1 when none. */
export function seedRowAt(x, y) {
  const { seedRows } = layout();
  for (let i = 0; i < seedRows.length; i += 1) {
    if (hit(seedRows[i], x, y)) return i;
  }
  return -1;
}

/** True when a logical point falls on the pond (refill the can). */
export function pondAt(x, y) {
  return hit(layout().pond, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    scale = Math.min(w / 1280, h / 720) * dpr;
    offsetX = (canvas.width - 1280 * scale) / 2;
    offsetY = (canvas.height - 720 * scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX / (canvas.width / rect.width)) / (scale / (canvas.width / rect.width)),
      y: (clientY - rect.top - offsetY / (canvas.height / rect.height)) / (scale / (canvas.height / rect.height)),
    };
  }

  function draw(view) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#d9cfae';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawBackdrop(view);
    drawHeader(view);
    drawGarden(view);
    drawPanel(view);
    drawHintBar(view);
    drawHeldTool(view);
    drawParticles(view);
    if (view.screen === SCREEN_TITLE) drawTitle(view);
    if (view.screen === SCREEN_PAUSED) drawPaused(view);
    if (view.screen === SCREEN_DAY) drawDaySummary(view);
    if (view.screen === SCREEN_WIN) drawWin(view);
    drawToast(view);
  }

  // ---- pieces ----

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, weight = '600', align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawBackdrop(view) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, 1280, 720);
    // A soft lawn behind the beds, with a few tufts of grass.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 64, 1280, 600);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 24; i += 1) {
      const gx = ((i * 173) % 1280) + 20;
      const gy = 660 + ((i * 37) % 40);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 4, gy - 9);
      ctx.lineTo(gx + 8, gy);
      ctx.closePath();
      ctx.fill();
    }
    // Drifting butterflies, pure ambience.
    for (const b of view.world.butterflies) {
      const flap = Math.sin(view.world.time * 10 + b.phase) * 0.5 + 0.5;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(b.x - 4, b.y, 5, 3 + flap * 3, -0.4, 0, Math.PI * 2);
      ctx.ellipse(b.x + 4, b.y, 5, 3 + flap * 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHeader(view) {
    const { world } = view;
    const { season, dayInSeason } = currentSeason(world.calendar);
    ctx.fillStyle = PALETTE.header;
    ctx.fillRect(0, 0, 1280, 56);
    text('🌻 BLOOM ACRES', 18, 28, 24, PALETTE.headerText, '800');
    text(`🪙 ${world.coins}`, 300, 28, 22, '#ffd94d', '800');
    text(`Day ${world.calendar.day} · ${season.name} ${dayInSeason}/${SEASON_DAYS}`, 560, 28, 20, PALETTE.headerText, '700', 'center');
    // The day's remaining light, draining as the day runs out.
    const frac = Math.max(0, world.calendar.timeLeft / DAY_SECONDS);
    ctx.fillStyle = '#1d4028';
    roundRect(700, 18, 180, 16, 8);
    ctx.fill();
    ctx.fillStyle = frac > 0.25 ? '#ffd94d' : '#e4572e';
    roundRect(700, 18, 180 * frac, 16, 8);
    ctx.fill();
    text('☀️', 888, 28, 16, PALETTE.headerText);
    text(`Festival ${Math.min(world.earnedTotal, FESTIVAL_GOAL)}/${FESTIVAL_GOAL}`, 968, 28, 18, PALETTE.headerText, '700');
    text(`Best ${view.best}`, 1200, 28, 16, '#cfe8c0', '600', 'right');
  }

  function drawGarden(view) {
    const { world } = view;
    const { beds } = layout();
    beds.forEach((rect, i) => {
      const bed = world.beds[i];
      const wet = bed.moisture / SOIL.max;
      ctx.fillStyle = bed.moisture > SOIL.growthNeeds ? PALETTE.soilWet : PALETTE.soil;
      roundRect(rect.x, rect.y, rect.w, rect.h, 12);
      ctx.fill();
      // Furrows in the soil.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 3;
      for (let f = 1; f <= 3; f += 1) {
        const fy = rect.y + (rect.h / 4) * f;
        ctx.beginPath();
        ctx.moveTo(rect.x + 12, fy);
        ctx.lineTo(rect.x + rect.w - 12, fy);
        ctx.stroke();
      }
      // Wet soil glistens.
      if (wet > 0.55) {
        ctx.fillStyle = 'rgba(120,190,235,0.85)';
        for (let d = 0; d < 3; d += 1) {
          ctx.beginPath();
          ctx.arc(rect.x + 30 + d * 55, rect.y + rect.h - 18, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (bed.crop) drawPlant(view, rect, bed);
      if (bed.weed) drawWeed(rect);
      // Hover and keyboard-cursor outlines.
      if (view.hoverBed === i) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 3;
        roundRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 10);
        ctx.stroke();
      }
      if (view.cursorBed === i && view.screen === SCREEN_PLAY) {
        ctx.strokeStyle = '#ffd94d';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        roundRect(rect.x + 5, rect.y + 5, rect.w - 10, rect.h - 10, 9);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
  }

  function drawWeed(rect) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    ctx.strokeStyle = '#2e6b2e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let s = -2; s <= 2; s += 1) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 18);
      ctx.quadraticCurveTo(cx + s * 12, cy - 6, cx + s * 18, cy - 26 - Math.abs(s) * -4);
      ctx.stroke();
    }
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(cx, cy - 34, 7, 0, Math.PI * 2);
    ctx.fill();
    text('!', cx, cy - 34, 11, '#fff', '800', 'center');
  }

  function drawPlant(view, rect, bed) {
    const crop = CROPS_BY_ID[bed.crop];
    const stage = growthStage(bed.crop, bed.progress);
    const cx = rect.x + rect.w / 2;
    const base = rect.y + rect.h - 26;
    const s = 1 + stage * 0.22;
    ctx.save();
    ctx.translate(cx, base);
    ctx.scale(s, s);
    if (stage === 0) {
      // Seeds: three dots in the soil.
      ctx.fillStyle = '#3a2a18';
      for (const dx of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.arc(dx, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stage === 1) {
      // Sprout: two small leaves.
      drawLeaves(crop.leaf, -8, -8, 8);
      drawLeaves(crop.leaf, 8, -8, -8);
    } else {
      drawMaturePlant(crop, stage);
    }
    ctx.restore();
    if (isMature(bed.crop, bed.progress)) {
      // Ready to harvest: a gold star and a glow.
      const tw = 0.7 + 0.3 * Math.sin(view.world.time * 4);
      ctx.fillStyle = `rgba(255,217,77,${tw})`;
      drawStar(rect.x + rect.w - 22, rect.y + 22, 10);
      ctx.strokeStyle = 'rgba(255,217,77,0.9)';
      ctx.lineWidth = 3;
      roundRect(rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6, 10);
      ctx.stroke();
    }
  }

  function drawLeaves(color, x, y, tilt) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 5, tilt * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStar(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawMaturePlant(crop, stage) {
    const maxStage = crop.stages;
    const grown = stage / maxStage;
    // Stem grows with the stage.
    const stemH = 14 + grown * 26;
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -stemH);
    ctx.stroke();
    drawLeaves(crop.leaf, -12, -stemH * 0.45, -10);
    drawLeaves(crop.leaf, 12, -stemH * 0.6, 10);
    if (crop.draw === 'radish') {
      if (stage >= 2) {
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.arc(0, -6, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 4, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (crop.draw === 'lettuce') {
      ctx.fillStyle = crop.fruit;
      for (const [dx, dy, r] of [[-10, -stemH * 0.5, 10], [10, -stemH * 0.5, 10], [0, -stemH * 0.7, 13]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (crop.draw === 'carrot') {
      if (stage >= 2) {
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.moveTo(-9, -4);
        ctx.lineTo(9, -4);
        ctx.lineTo(0, 16);
        ctx.closePath();
        ctx.fill();
      }
    } else if (crop.draw === 'tomato') {
      if (stage >= 2) {
        const green = stage < maxStage;
        ctx.fillStyle = green ? '#7fb069' : crop.fruit;
        for (const [dx, dy] of [[-11, -stemH * 0.55], [11, -stemH * 0.75], [0, -stemH * 0.4]]) {
          ctx.beginPath();
          ctx.arc(dx, dy, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (crop.draw === 'sunflower') {
      if (stage >= maxStage) {
        ctx.fillStyle = crop.fruit;
        for (let p = 0; p < 8; p += 1) {
          const a = (p * Math.PI) / 4;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 13, -stemH - 8 + Math.sin(a) * 13, 7, 4, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#6b4423';
        ctx.beginPath();
        ctx.arc(0, -stemH - 8, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (stage >= 2) {
        ctx.fillStyle = '#7fb069';
        ctx.beginPath();
        ctx.arc(0, -stemH - 4, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (crop.draw === 'pumpkin') {
      if (stage >= 3) {
        const r = 10 + (stage - 3) * 9;
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.arc(0, -r * 0.4, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c85a10';
        ctx.lineWidth = 2;
        for (const dx of [-r * 0.45, 0, r * 0.45]) {
          ctx.beginPath();
          ctx.ellipse(dx, -r * 0.4, r * 0.28, r * 0.95, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  function drawPanel(view) {
    const { world } = view;
    const { panel } = layout();
    const { season, dayInSeason } = currentSeason(world.calendar);
    ctx.fillStyle = PALETTE.panel;
    roundRect(panel.x, 72, panel.w, 588, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();

    // --- Season calendar ---
    text('📅 Season Calendar', panel.x + 16, 94, 17, PALETTE.text, '800');
    text(`${season.name} · Day ${dayInSeason} of ${SEASON_DAYS}`, panel.x + 16, 118, 15, season.dark, '700');
    const cells = seasonDays(world.calendar);
    cells.forEach((cell, i) => {
      const cx = panel.x + 22 + i * 37;
      ctx.fillStyle = cell.isToday ? season.color : cell.isPast ? '#e6dcc0' : '#f4efdd';
      roundRect(cx, 132, 30, 30, 7);
      ctx.fill();
      if (cell.isToday) {
        ctx.strokeStyle = season.dark;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      text(String(cell.day), cx + 15, 148, 14, cell.isToday ? '#fff' : PALETTE.text, '700', 'center');
    });
    text(`★ ${season.note}`, panel.x + 16, 178, 14, season.dark, '700');
    text(`Next: ${nextSeason(world.calendar).name}`, panel.x + 16, 198, 13, PALETTE.muted, '600');

    // --- Seed shop ---
    text('🌱 Seeds — click to pick', panel.x + 16, 232, 17, PALETTE.text, '800');
    const { seedRows } = layout();
    seedRows.forEach((row, i) => {
      const crop = row.crop;
      const owned = world.seeds[crop.id];
      const fav = isFavorite(crop.id, season);
      const selected = view.seedIndex === i;
      if (selected) {
        ctx.fillStyle = '#eef6df';
        roundRect(row.x, row.y, row.w, row.h, 7);
        ctx.fill();
      }
      ctx.fillStyle = crop.leaf;
      ctx.beginPath();
      ctx.arc(row.x + 12, row.y + 12, 7, 0, Math.PI * 2);
      ctx.fill();
      text(crop.name, row.x + 26, row.y + 13, 14, PALETTE.text, '700');
      if (fav) text('★', row.x + 108, row.y + 13, 14, '#e8a100', '800');
      text(`×${owned}`, row.x + 140, row.y + 13, 14, owned > 0 ? PALETTE.text : PALETTE.muted, '700');
      text(`${crop.seed}🪙`, row.x + 190, row.y + 13, 14, world.coins >= crop.seed ? '#8a6d00' : PALETTE.danger, '700');
      text(`${crop.growSeconds}s`, row.x + 250, row.y + 13, 13, PALETTE.muted, '600');
      text(`→ ${harvestValue(crop.id, season)}🪙`, row.x + 300, row.y + 13, 13, fav ? '#b57e00' : PALETTE.muted, '700');
    });
    text('1/2/3 tools · Z/X change seed', panel.x + 16, 416, 12, PALETTE.muted, '600');

    // --- Harvest basket ---
    text('🧺 Harvest Basket', panel.x + 16, 448, 17, PALETTE.text, '800');
    let hx = panel.x + 16;
    let hy = 468;
    CROPS.forEach((crop, i) => {
      const n = world.harvest[crop.id];
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(hx + 8, hy + 8, 7, 0, Math.PI * 2);
      ctx.fill();
      text(`${crop.name} ×${n}`, hx + 20, hy + 9, 13, n > 0 ? PALETTE.text : PALETTE.muted, '600');
      hx += 130;
      if (i % 3 === 2) {
        hx = panel.x + 16;
        hy += 24;
      }
    });
    text(`Earned today: ${world.earnedToday}🪙 · Total: ${world.earnedTotal}🪙`, panel.x + 16, 524, 13, PALETTE.muted, '600');

    // --- Watering can and pond ---
    text('💧 Watering Can', panel.x + 16, 556, 17, PALETTE.text, '800');
    drawCanIcon(panel.x + 40, 596, 1, world.can.water > 0);
    const frac = canFraction(world.can);
    text(`Water ${world.can.water}/${CAN.capacity}`, panel.x + 78, 572, 14, PALETTE.text, '700');
    ctx.fillStyle = '#dfe9f2';
    roundRect(panel.x + 78, 584, 100, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#4aa8dd';
    roundRect(panel.x + 78, 584, 100 * frac, 14, 7);
    ctx.fill();
    text('click pond to refill', panel.x + 78, 612, 12, PALETTE.muted, '600');
    const { pond } = layout();
    ctx.fillStyle = '#7ec8e3';
    roundRect(pond.x, pond.y, pond.w, pond.h, 12);
    ctx.fill();
    ctx.fillStyle = '#4aa8dd';
    ctx.beginPath();
    ctx.ellipse(pond.x + 60, pond.y + 34, 46, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(pond.x + 140, pond.y + 30, 40, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    text('🏞️ Pond — refill', pond.x + 100, pond.y + 31, 16, '#123a52', '800', 'center');

    // --- Festival goal ---
    const goalFrac = Math.min(1, world.earnedTotal / FESTIVAL_GOAL);
    text(`🎪 Harvest Festival — ${Math.min(world.earnedTotal, FESTIVAL_GOAL)}/${FESTIVAL_GOAL} coins by Day ${FESTIVAL_DAY}`, panel.x + 16, 634, 13, PALETTE.text, '700');
    ctx.fillStyle = '#e6dcc0';
    roundRect(panel.x + 16, 644, panel.w - 32, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#e4572e';
    roundRect(panel.x + 16, 644, (panel.w - 32) * goalFrac, 10, 5);
    ctx.fill();
  }

  function drawCanIcon(x, y, scaleK, full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleK, scaleK);
    ctx.fillStyle = full ? '#4a90c2' : '#9aa5ad';
    roundRect(-16, -12, 26, 22, 6);
    ctx.fill();
    ctx.strokeStyle = '#2f5d7a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -6);
    ctx.lineTo(26, -16);
    ctx.stroke();
    ctx.fillStyle = '#7ec8e3';
    ctx.beginPath();
    ctx.arc(28, -18, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f5d7a';
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.quadraticCurveTo(-26, -16, -18, -24);
    ctx.stroke();
    ctx.restore();
  }

  function drawHintBar(view) {
    ctx.fillStyle = 'rgba(47,93,58,0.92)';
    roundRect(16, 664, 1232, 36, 10);
    ctx.fill();
    const tool = view.tool;
    const crop = CROPS[view.seedIndex];
    text(`Tool: ${tool === 'plant' ? `🌱 Plant ${crop.name}` : tool === 'water' ? '💧 Water' : '🧺 Harvest'}  ·  1/2/3 tools · Q cycle · Click a bed · Arrows + Space · N end day · P pause`, 30, 683, 14, '#fdf6e3', '600');
  }

  function drawHeldTool(view) {
    if (view.screen !== SCREEN_PLAY || view.pointer.x < 0) return;
    const { x, y } = view.pointer;
    if (view.tool === 'water') {
      drawCanIcon(x, y - 6, 1.2, view.world.can.water > 0);
      ctx.fillStyle = 'rgba(74,168,221,0.9)';
      for (let d = 0; d < 3; d += 1) {
        ctx.beginPath();
        ctx.arc(x + 26 + d * 6, y + 8 + d * 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (view.tool === 'plant') {
      const crop = CROPS[view.seedIndex];
      ctx.fillStyle = crop.leaf;
      ctx.beginPath();
      ctx.arc(x, y - 4, 9, 0, Math.PI * 2);
      ctx.fill();
      text(crop.name, x + 14, y - 4, 13, '#2b2b22', '700');
    } else {
      ctx.fillStyle = '#b5793a';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a4d1f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 6, 8, Math.PI, 0);
      ctx.stroke();
    }
  }

  function drawParticles(view) {
    for (const p of view.world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of view.world.floatTexts) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      text(f.text, f.x, f.y, 17, f.color, '800', 'center');
    }
    ctx.globalAlpha = 1;
  }

  function dim() {
    ctx.fillStyle = 'rgba(30,40,25,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
  }

  function drawTitle(view) {
    dim();
    ctx.fillStyle = PALETTE.panel;
    roundRect(290, 150, 560, 380, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    text('🌻 BLOOM ACRES', 570, 210, 46, '#2f5d3a', '800', 'center');
    text('Grow a garden, beat the season, win the festival', 570, 256, 18, PALETTE.muted, '600', 'center');
    text('Plant seeds · water the soil · harvest for coins', 570, 300, 17, PALETTE.text, '700', 'center');
    text('Seasons reward different crops — plant what the season loves!', 570, 330, 15, '#4e7a3f', '700', 'center');
    text('Earn 500 coins by Day 10 to win the Harvest Festival 🎪', 570, 360, 15, '#b57e00', '700', 'center');
    text('Click or press Space to start', 570, 420, 20, '#e4572e', '800', 'center');
    text('Mouse + keyboard · 1/2/3 tools · N end day · P pause', 570, 462, 14, PALETTE.muted, '600', 'center');
    if (view.best > 0) text(`Best festival total: ${view.best} coins`, 570, 492, 14, PALETTE.muted, '600', 'center');
  }

  function drawPaused() {
    dim();
    text('⏸ Paused', 640, 340, 40, '#fff', '800', 'center');
    text('Press P or click to keep gardening', 640, 388, 18, '#fdf6e3', '600', 'center');
  }

  function drawDaySummary(view) {
    const s = view.world.daySummary;
    dim();
    ctx.fillStyle = PALETTE.panel;
    roundRect(430, 180, 420, 320, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(`🌇 Day ${s.day} complete`, 640, 226, 28, '#2f5d3a', '800', 'center');
    text(`Coins earned: +${s.earned} 🪙`, 640, 280, 19, PALETTE.text, '700', 'center');
    text(`Crops harvested: ${s.harvested}`, 640, 314, 17, PALETTE.text, '600', 'center');
    text(`Seeds planted: ${s.planted} · Beds watered: ${s.watered}`, 640, 344, 17, PALETTE.text, '600', 'center');
    text(`Total: ${view.world.earnedTotal} coins`, 640, 378, 17, '#b57e00', '800', 'center');
    if (view.world.calendar.day <= FESTIVAL_DAY) {
      text(`Festival goal: ${Math.min(view.world.earnedTotal, FESTIVAL_GOAL)}/${FESTIVAL_GOAL} by Day ${FESTIVAL_DAY}`, 640, 408, 15, PALETTE.muted, '600', 'center');
    }
    const btn = layout().dayButton;
    ctx.fillStyle = '#2f5d3a';
    roundRect(btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();
    text(`Start Day ${view.world.calendar.day} →`, 640, btn.y + 27, 19, '#fdf6e3', '800', 'center');
  }

  function drawWin(view) {
    dim();
    ctx.fillStyle = PALETTE.panel;
    roundRect(290, 150, 560, 380, 18);
    ctx.fill();
    ctx.strokeStyle = '#f2b705';
    ctx.lineWidth = 4;
    ctx.stroke();
    text('🎪 Harvest Festival!', 570, 210, 40, '#b57e00', '800', 'center');
    text(`You earned ${view.world.earnedTotal} coins by Day ${FESTIVAL_DAY}!`, 570, 262, 20, PALETTE.text, '700', 'center');
    text('The whole village came to see your garden.', 570, 296, 17, PALETTE.muted, '600', 'center');
    text(`Best festival total: ${view.best} coins`, 570, 330, 17, PALETTE.text, '700', 'center');
    text('Keep growing — the seasons turn, and the garden goes on.', 570, 366, 16, '#4e7a3f', '700', 'center');
    const btn = layout().winButton;
    ctx.fillStyle = '#2f5d3a';
    roundRect(btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();
    text('Keep gardening →', 570, btn.y + 27, 19, '#fdf6e3', '800', 'center');
  }

  function drawToast(view) {
    const toast = view.world.toast;
    if (!toast || toast.life <= 0) return;
    ctx.globalAlpha = Math.min(1, toast.life / 0.5);
    const w = ctx.measureText(toast.text).width + 36;
    ctx.fillStyle = 'rgba(43,43,34,0.9)';
    roundRect(640 - w / 2, 84, w, 34, 10);
    ctx.fill();
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText(toast.text, 640, 102);
    ctx.globalAlpha = 1;
  }

  return { draw, toLogical };
}
