// The garden beds: a grid of soil plots that hold one plant each, remember their
// moisture between days, and grow weeds on empty plots. Moisture is the heart of
// the game — a plant only grows while its bed is wet, and wet soil carries over
// to the next day, so watering late still pays off tomorrow.
import { BEDS, SOIL } from './config.js';
import { CROPS_BY_ID, growthRate, isMature } from './crops.js';

/** One empty bed: no plant, dry-ish soil, no weed. */
function emptyBed() {
  return { crop: null, progress: 0, moisture: 25, weed: false };
}

/** The whole garden: a flat list of beds, row by row. */
export function createBeds() {
  const beds = [];
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) beds.push(emptyBed());
  return beds;
}

/** A bed takes a seed when it is empty and weed-free; returns true when planted. */
export function plantSeed(beds, index, cropId) {
  const bed = beds[index];
  if (!bed || bed.crop || bed.weed) return false;
  bed.crop = cropId;
  bed.progress = 0;
  return true;
}

/** Pour water on a bed: its moisture rises, capped at full. Returns true when watered. */
export function waterBed(beds, index) {
  const bed = beds[index];
  if (!bed) return false;
  bed.moisture = Math.min(SOIL.max, bed.moisture + SOIL.waterAdd);
  return true;
}

/** Pull a weed off a bed. Returns true when one was there. */
export function clearWeed(beds, index) {
  const bed = beds[index];
  if (!bed || !bed.weed) return false;
  bed.weed = false;
  return true;
}

/**
 * Harvest a mature plant: the bed empties and the crop id comes back.
 * Returns null when nothing is ready there.
 */
export function harvestBed(beds, index) {
  const bed = beds[index];
  if (!bed || !bed.crop || !isMature(bed.crop, bed.progress)) return null;
  const cropId = bed.crop;
  bed.crop = null;
  bed.progress = 0;
  return cropId;
}

/** A weed sprouts on a random empty, weed-free bed. Returns the bed or -1. */
export function sproutWeed(beds, random) {
  const empty = [];
  for (let i = 0; i < beds.length; i += 1) {
    if (!beds[i].crop && !beds[i].weed) empty.push(i);
  }
  if (empty.length === 0) return -1;
  const index = empty[Math.floor(random() * empty.length)];
  beds[index].weed = true;
  return index;
}

/** How many beds hold a mature, harvest-ready plant. */
export function countMature(beds) {
  let n = 0;
  for (const bed of beds) {
    if (bed.crop && isMature(bed.crop, bed.progress)) n += 1;
  }
  return n;
}

/** How many beds hold any plant at all. */
export function countPlanted(beds) {
  let n = 0;
  for (const bed of beds) if (bed.crop) n += 1;
  return n;
}

/**
 * Advance every bed by `dt` seconds: soil dries slowly, and a plant in wet soil
 * grows toward maturity. Growth is the only thing a dry bed stops.
 */
export function stepBeds(beds, dt, season) {
  for (const bed of beds) {
    bed.moisture = Math.max(0, bed.moisture - SOIL.dryPerSecond * dt);
    if (bed.crop && bed.progress < 1 && bed.moisture > SOIL.growthNeeds) {
      const crop = CROPS_BY_ID[bed.crop];
      bed.progress = Math.min(1, bed.progress + (dt / crop.growSeconds) * growthRate(bed.crop, season));
    }
  }
}
