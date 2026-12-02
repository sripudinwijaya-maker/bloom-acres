// The world: everything the game remembers — the beds, the can, the calendar,
// the coins, the seeds, the harvest basket, and the day's tally. Actions here
// are the only way the rest of the game changes state, and each one answers at
// once: a sound, a puff of particles, a floating coin number.
import { BEDS, CAN, CROPS, FESTIVAL_DAY, FESTIVAL_GOAL, START_COINS, WEED_EVERY } from './config.js';
import { createBeds, clearWeed, countMature, countPlanted, harvestBed, plantSeed, sproutWeed, stepBeds, waterBed } from './beds.js';
import { createCalendar, endDayNow, stepCalendar } from './calendar.js';
import { canWater, createCan, pourWater, refillCan } from './water.js';
import { CROPS_BY_ID, harvestValue, seasonOf } from './crops.js';
import { createRandom } from './random.js';
import { soundCoin, soundError, soundHarvest, soundPlant, soundWater } from './audio.js';

export const EVENT_DAY_OVER = 1;
export const EVENT_WIN = 2;

/** A fresh garden on the morning of Day 1, Spring, with a few seeds to start. */
export function createWorld(random) {
  const seeds = {};
  const harvest = {};
  for (const crop of CROPS) {
    seeds[crop.id] = crop.id === 'radish' ? 4 : crop.id === 'lettuce' ? 3 : 2;
    harvest[crop.id] = 0;
  }
  return {
    random,
    time: 0,
    beds: createBeds(),
    can: createCan(),
    calendar: createCalendar(),
    coins: START_COINS,
    seeds,
    harvest,
    earnedToday: 0,
    earnedTotal: 0,
    daySummary: null,
    festivalWon: false,
    weedTimer: WEED_EVERY,
    plantedToday: 0,
    wateredToday: 0,
    harvestedToday: 0,
    particles: [],
    floatTexts: [],
    toast: null,
    butterflies: [
      { x: 300, y: 200, phase: 0, color: '#f2b705' },
      { x: 700, y: 300, phase: 2, color: '#e07a9e' },
      { x: 500, y: 150, phase: 4, color: '#ffffff' },
    ],
  };
}

/** A short message that floats over the garden, then fades. */
export function say(world, text) {
  world.toast = { text, life: 2.2 };
}

/** A burst of particles at a bed, for planting, watering and harvesting. */
function burst(world, bedIndex, color, count) {
  const col = bedIndex % BEDS.cols;
  const row = Math.floor(bedIndex / BEDS.cols);
  const x = 16 + col * 210 + 98;
  const y = 72 + row * 198 + 92;
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      x: x + (world.random() - 0.5) * 60,
      y: y + (world.random() - 0.5) * 30,
      vx: (world.random() - 0.5) * 40,
      vy: -20 - world.random() * 40,
      life: 0.7,
      maxLife: 0.7,
      size: 2 + world.random() * 3,
      color,
    });
  }
}

function floatText(world, bedIndex, text, color) {
  const col = bedIndex % BEDS.cols;
  const row = Math.floor(bedIndex / BEDS.cols);
  world.floatTexts.push({
    x: 16 + col * 210 + 98,
    y: 72 + row * 198 + 20,
    text,
    color,
    life: 1.2,
    maxLife: 1.2,
  });
}

/**
 * Plant the selected seed on a bed: costs one seed from the pouch. A weed in
 * the way is cleared first instead (one click, no seed spent).
 */
export function plantOn(world, bedIndex, cropId, audio) {
  const bed = world.beds[bedIndex];
  if (!bed) return false;
  if (bed.weed) {
    clearWeed(world.beds, bedIndex);
    burst(world, bedIndex, '#2e6b2e', 8);
    say(world, 'Weed cleared!');
    return true;
  }
  if (bed.crop) {
    say(world, 'That bed is already planted');
    soundError(audio);
    return false;
  }
  if (world.seeds[cropId] <= 0) {
    say(world, `No ${CROPS_BY_ID[cropId].name} seeds — buy more below`);
    soundError(audio);
    return false;
  }
  if (!plantSeed(world.beds, bedIndex, cropId)) return false;
  world.seeds[cropId] -= 1;
  world.plantedToday += 1;
  burst(world, bedIndex, '#8a5a33', 10);
  soundPlant(audio);
  return true;
}

/** Water a bed with the can: costs one watering, and the soil stays wet for days. */
export function waterOn(world, bedIndex, audio) {
  const bed = world.beds[bedIndex];
  if (!bed) return false;
  if (bed.weed) {
    clearWeed(world.beds, bedIndex);
    burst(world, bedIndex, '#2e6b2e', 8);
    say(world, 'Weed cleared!');
    return true;
  }
  if (!canWater(world.can)) {
    say(world, 'The can is empty — click the pond to refill');
    soundError(audio);
    return false;
  }
  pourWater(world.can);
  waterBed(world.beds, bedIndex);
  world.wateredToday += 1;
  burst(world, bedIndex, '#4aa8dd', 12);
  soundWater(audio);
  return true;
}

/** Harvest a mature plant: coins land, the basket fills, the bed frees up. */
export function harvestOn(world, bedIndex, audio) {
  const bed = world.beds[bedIndex];
  if (!bed) return false;
  if (bed.weed) {
    clearWeed(world.beds, bedIndex);
    burst(world, bedIndex, '#2e6b2e', 8);
    say(world, 'Weed cleared!');
    return true;
  }
  const cropId = harvestBed(world.beds, bedIndex);
  if (!cropId) {
    say(world, bed.crop ? 'Not ripe yet — keep it watered' : 'Nothing to harvest here');
    soundError(audio);
    return false;
  }
  const value = harvestValue(cropId, currentSeasonOf(world));
  world.coins += value;
  world.earnedToday += value;
  world.earnedTotal += value;
  world.harvest[cropId] += 1;
  world.harvestedToday += 1;
  burst(world, bedIndex, '#ffd94d', 14);
  floatText(world, bedIndex, `+${value}🪙`, '#8a6d00');
  soundHarvest(audio);
  soundCoin(audio);
  return true;
}

function currentSeasonOf(world) {
  return seasonOf(world.calendar.day).season;
}


/** Buy one seed of a crop: coins out, a seed into the pouch. */
export function buySeed(world, cropId, audio) {
  const crop = CROPS_BY_ID[cropId];
  if (world.coins < crop.seed) {
    say(world, `Not enough coins for ${crop.name} seeds`);
    soundError(audio);
    return false;
  }
  world.coins -= crop.seed;
  world.seeds[cropId] += 1;
  soundCoin(audio);
  return true;
}

/** Refill the can at the pond, free. */
export function refillAtPond(world, audio) {
  refillCan(world.can);
  say(world, 'Can refilled at the pond 💧');
  soundWater(audio);
}

/**
 * Close the day: build the summary the screen shows, reset the day's tally,
 * and hand the festival win over when the goal is met in time.
 */
export function closeDay(world) {
  world.daySummary = {
    day: world.calendar.day - 1,
    earned: world.earnedToday,
    harvested: world.harvestedToday,
    planted: world.plantedToday,
    watered: world.wateredToday,
  };
  world.earnedToday = 0;
  world.harvestedToday = 0;
  world.plantedToday = 0;
  world.wateredToday = 0;
  if (!world.festivalWon && world.calendar.day >= FESTIVAL_DAY && world.earnedTotal >= FESTIVAL_GOAL) {
    world.festivalWon = true;
    return EVENT_WIN;
  }
  return EVENT_DAY_OVER;
}

/** Skip to tomorrow at once (the N key): the day ends cleanly, moisture stays. */
export function endDay(world) {
  endDayNow(world.calendar);
  return closeDay(world);
}

/**
 * Advance the world by `dt` seconds: beds grow and dry, the calendar ticks,
 * weeds sprout, butterflies drift, particles fade. Returns EVENT_DAY_OVER when
 * the day timer runs out.
 */
export function stepWorld(world, dt) {
  world.time += dt;
  const { season } = seasonOf(world.calendar.day);
  stepBeds(world.beds, dt, season);
  // Weeds arrive on their own slow clock, only while the garden is being played.
  world.weedTimer -= dt;
  if (world.weedTimer <= 0) {
    world.weedTimer = WEED_EVERY;
    if (sproutWeed(world.beds, world.random) >= 0) {
      // A new weed is worth a quiet note, not an alarm.
    }
  }
  for (const b of world.butterflies) {
    b.x += Math.sin(world.time * 0.6 + b.phase) * 14 * dt;
    b.y += Math.cos(world.time * 0.8 + b.phase) * 10 * dt;
    if (b.x < 60) b.x = 60;
    if (b.x > 820) b.x = 820;
    if (b.y < 90) b.y = 90;
    if (b.y > 620) b.y = 620;
  }
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floatTexts) {
    f.y -= 30 * dt;
    f.life -= dt;
  }
  world.floatTexts = world.floatTexts.filter((f) => f.life > 0);
  if (world.toast) {
    world.toast.life -= dt;
    if (world.toast.life <= 0) world.toast = null;
  }
  if (stepCalendar(world.calendar, dt)) return closeDay(world);
  return 0;
}

/** How the garden is doing, for the screens that show it. */
export function gardenSummary(world) {
  return {
    planted: countPlanted(world.beds),
    mature: countMature(world.beds),
    beds: world.beds.length,
  };
}
