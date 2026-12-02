// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of seconds, steered by a
// simple gardener autopilot (water dry beds, harvest ripe crops, replant a
// rotating mix of seeds, buy more when the pouch runs out), so the frame is
// what a real game looks like and the same seed always gives the same frame.
import { CROPS, STEP } from './config.js';
import { layout, SCREEN_DAY, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { buySeed, endDay, harvestOn, plantOn, refillAtPond, stepWorld, waterOn } from './world.js';
import { createAudio } from './audio.js';
import { TOOL_WATER } from './input.js';

const START_SECONDS = 12;
const PLAY_SECONDS = 110;
const END_SECONDS = 230;

/** No sound while staging: a silent audio object the world functions accept. */
const SILENT = createAudio();

/** One gardener decision pass: clear weeds, harvest ripe crops, water dry beds, replant. */
function gardenPass(world, pick) {
  for (let i = 0; i < world.beds.length; i += 1) {
    const bed = world.beds[i];
    if (bed.weed) {
      waterOn(world, i, SILENT);
      continue;
    }
    if (bed.crop && bed.progress >= 1) {
      harvestOn(world, i, SILENT);
      continue;
    }
    if (!bed.crop) {
      const crop = CROPS[pick.next % CROPS.length];
      pick.next += 1;
      // Buy two when the pouch is empty, so one seed stays in hand after planting.
      if (world.seeds[crop.id] <= 0 && world.coins >= crop.seed * 2) {
        buySeed(world, crop.id, SILENT);
        buySeed(world, crop.id, SILENT);
      } else if (world.seeds[crop.id] <= 0 && world.coins >= crop.seed) {
        buySeed(world, crop.id, SILENT);
      }
      plantOn(world, i, crop.id, SILENT);
      continue;
    }
    if (bed.moisture < 50) {
      if (world.can.water <= 0) refillAtPond(world, SILENT);
      waterOn(world, i, SILENT);
    }
  }
}

/** Play the real rules forward for `seconds`, gardening every half second. */
function runGarden(world, seconds) {
  const pick = { next: 0 };
  const steps = Math.round(seconds / STEP);
  for (let step = 0; step < steps; step += 1) {
    if (step % 30 === 0) gardenPass(world, pick);
    stepWorld(world, STEP);
  }
  gardenPass(world, pick);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it, the tool in hand, the seed selected
 * and where the pointer rests for the shot.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    runGarden(world, PLAY_SECONDS);
    const bed = layout().beds[5];
    return {
      screen: SCREEN_PLAY,
      best: 0,
      tool: TOOL_WATER,
      seedIndex: 3,
      pointer: { x: bed.x + bed.w / 2, y: bed.y + bed.h / 2 },
    };
  }
  if (name === 'end') {
    runGarden(world, END_SECONDS);
    endDay(world);
    return { screen: SCREEN_DAY, best: 0, tool: TOOL_WATER, seedIndex: 3, pointer: { x: -1, y: -1 } };
  }
  // Start: a fresh morning — a few seeds in, watered, just sprouting.
  const first = ['radish', 'lettuce', 'carrot', 'tomato'];
  first.forEach((cropId, i) => {
    plantOn(world, i, cropId, SILENT);
    waterOn(world, i, SILENT);
  });
  for (let step = 0; step < Math.round(START_SECONDS / STEP); step += 1) {
    stepWorld(world, STEP);
  }
  return { screen: SCREEN_TITLE, best: 0, tool: TOOL_WATER, seedIndex: 0, pointer: { x: -1, y: -1 } };
}
