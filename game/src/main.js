// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, day summary and the Harvest Festival win.
//
// ?seed=N fixes the garden's randomness. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY_OVER, EVENT_WIN, buySeed, endDay, harvestOn, plantOn, refillAtPond, stepWorld, waterOn } from './world.js';
import { createAudio, ensureAudio, soundDayEnd, soundWin, toggleMute } from './audio.js';
import {
  EVENT_CLICK, EVENT_KEY, KEY_APPLY, KEY_CONFIRM, KEY_END_DAY, KEY_MUTE, KEY_NEXT_SEED, KEY_NEXT_TOOL, KEY_PAUSE, KEY_PREV_SEED,
  TOOL_PLANT, TOOL_WATER, createInput, cycleSeed, cycleTool, selectedCrop, takeEvents,
} from './input.js';
import { bedAt, createRenderer, pondAt, seedRowAt, SCREEN_DAY, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const view = {
    world,
    screen: scene.screen,
    tool: scene.tool,
    seedIndex: scene.seedIndex,
    pointer: scene.pointer,
    hoverBed: -1,
    cursorBed: 0,
    best: 0,
    muted: false,
  };
  let painted = 0;
  function paint() {
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest for coins.');
  }

  function showDaySummary() {
    screen = SCREEN_DAY;
    soundDayEnd(audio);
    announce(`Day ${world.daySummary.day} complete. Earned ${world.daySummary.earned} coins.`);
  }

  function showWin() {
    screen = SCREEN_WIN;
    if (world.earnedTotal > best) {
      best = world.earnedTotal;
      saveBest(best);
    }
    soundWin(audio);
    announce(`Harvest Festival! ${world.earnedTotal} coins by Day 10.`);
  }

  /** Apply the tool in hand to a bed (mouse click or Space on the cursor bed). */
  function useToolOn(bedIndex) {
    ensureAudio(audio);
    if (input.tool === TOOL_PLANT) plantOn(world, bedIndex, selectedCrop(input).id, audio);
    else if (input.tool === TOOL_WATER) waterOn(world, bedIndex, audio);
    else harvestOn(world, bedIndex, audio);
  }

  /** A click on the garden, the seed shop, the pond or a screen button. */
  function handleClick(x, y) {
    ensureAudio(audio);
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_DAY) {
      screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_WIN) {
      screen = SCREEN_PLAY;
      return;
    }
    const seedRow = seedRowAt(x, y);
    if (seedRow >= 0) {
      const crop = CROPS[seedRow];
      if (input.seedIndex === seedRow) {
        // Clicking the selected seed again buys one more of it.
        buySeed(world, crop.id, audio);
      } else {
        input.seedIndex = seedRow;
        input.tool = TOOL_PLANT;
      }
      return;
    }
    if (pondAt(x, y)) {
      refillAtPond(world, audio);
      return;
    }
    const bed = bedAt(x, y);
    if (bed >= 0) {
      input.cursorBed = bed;
      useToolOn(bed);
    }
  }

  function handleKey(action, event) {
    ensureAudio(audio);
    if (action === KEY_MUTE) {
      const muted = toggleMute(audio);
      announce(muted ? 'Muted.' : 'Sound on.');
      return;
    }
    if (screen === SCREEN_TITLE) {
      if (action === KEY_CONFIRM || action === KEY_APPLY) startGame();
      return;
    }
    if (screen === SCREEN_DAY) {
      if (action === KEY_CONFIRM || action === KEY_APPLY || action === KEY_END_DAY) screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_WIN) {
      if (action === KEY_CONFIRM || action === KEY_APPLY) screen = SCREEN_PLAY;
      return;
    }
    if (action === KEY_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (action === KEY_END_DAY) {
      const result = endDay(world);
      if (result === EVENT_WIN) showWin();
      else showDaySummary();
      return;
    }
    if (action === KEY_NEXT_TOOL) cycleTool(input);
    else if (action === KEY_NEXT_SEED) cycleSeed(input, 1);
    else if (action === KEY_PREV_SEED) cycleSeed(input, -1);
    else if (action === 'tool') {
      // 1/2/3 already set the tool in the input handler.
    } else if (action === KEY_APPLY) {
      useToolOn(input.cursorBed);
    } else if (action === 'move') {
      const cols = 4;
      const rows = 3;
      const col = input.cursorBed % cols;
      const row = Math.floor(input.cursorBed / cols);
      const nextCol = Math.max(0, Math.min(cols - 1, col + event.dx));
      const nextRow = Math.max(0, Math.min(rows - 1, row + event.dy));
      input.cursorBed = nextRow * cols + nextCol;
    }
  }

  function handleEvents() {
    for (const event of takeEvents(input)) {
      if (event.kind === EVENT_CLICK) handleClick(event.x, event.y);
      else if (event.kind === EVENT_KEY) handleKey(event.action, event);
    }
    // The mouse hover follows the pointer; the keyboard cursor follows the hover.
    input.hoverBed = bedAt(input.pointer.x, input.pointer.y);
    if (input.hoverBed >= 0) input.cursorBed = input.hoverBed;
  }

  function step() {
    const result = stepWorld(world, STEP);
    if (result === EVENT_WIN) showWin();
    else if (result === EVENT_DAY_OVER) showDaySummary();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleEvents();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw({
      world,
      screen,
      tool: input.tool,
      seedIndex: input.seedIndex,
      pointer: input.pointer,
      hoverBed: input.hoverBed,
      cursorBed: input.cursorBed,
      best,
      muted: audio.muted,
    });
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Bloom Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
