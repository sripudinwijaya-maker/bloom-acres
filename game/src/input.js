// Input: keyboard and mouse, turned into a small queue of game events.
// The mouse points at beds and panel buttons; the keyboard drives a bed cursor
// (arrows), the tools (1/2/3, Q to cycle), the seed choice (Z/X) and the day
// (N ends the day, P pauses, M mutes, Space applies the tool, Enter confirms).
import { CROPS } from './config.js';

// Event kinds the main loop consumes, one frame at a time.
export const EVENT_CLICK = 'click';
export const EVENT_KEY = 'key';

// Tool names the rest of the game uses.
export const TOOL_PLANT = 'plant';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOLS = [TOOL_PLANT, TOOL_WATER, TOOL_HARVEST];

// Key actions, named for what they do.
export const KEY_PAUSE = 'pause';
export const KEY_END_DAY = 'end-day';
export const KEY_MUTE = 'mute';
export const KEY_CONFIRM = 'confirm';
export const KEY_APPLY = 'apply';
export const KEY_NEXT_TOOL = 'next-tool';
export const KEY_NEXT_SEED = 'next-seed';
export const KEY_PREV_SEED = 'prev-seed';

/** Fresh input state: plant tool in hand, the first seed selected, cursor on bed 0. */
export function createInput(canvas, toLogical) {
  const input = {
    canvas,
    toLogical,
    tool: TOOL_PLANT,
    seedIndex: 0,
    pointer: { x: -1, y: -1 },
    hoverBed: -1,
    cursorBed: 0,
    queue: [],
    keysDown: new Set(),
  };

  function push(event) {
    input.queue.push(event);
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    push({ kind: EVENT_CLICK, x: p.x, y: p.y, button: event.button });
  });

  canvas.addEventListener('pointerleave', () => {
    input.pointer.x = -1;
    input.pointer.y = -1;
    input.hoverBed = -1;
  });

  // A click's default (text selection, dragging) never belongs in a game.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === ' ' || key.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    input.keysDown.add(key);
    if (key === '1') {
      input.tool = TOOL_PLANT;
      push({ kind: EVENT_KEY, action: 'tool' });
    } else if (key === '2') {
      input.tool = TOOL_WATER;
      push({ kind: EVENT_KEY, action: 'tool' });
    } else if (key === '3') {
      input.tool = TOOL_HARVEST;
      push({ kind: EVENT_KEY, action: 'tool' });
    } else if (key === 'q' || key === 'Q') {
      push({ kind: EVENT_KEY, action: KEY_NEXT_TOOL });
    } else if (key === 'z' || key === 'Z') {
      push({ kind: EVENT_KEY, action: KEY_PREV_SEED });
    } else if (key === 'x' || key === 'X') {
      push({ kind: EVENT_KEY, action: KEY_NEXT_SEED });
    } else if (key === 'p' || key === 'P' || key === 'Escape') {
      push({ kind: EVENT_KEY, action: KEY_PAUSE });
    } else if (key === 'n' || key === 'N') {
      push({ kind: EVENT_KEY, action: KEY_END_DAY });
    } else if (key === 'm' || key === 'M') {
      push({ kind: EVENT_KEY, action: KEY_MUTE });
    } else if (key === 'Enter') {
      push({ kind: EVENT_KEY, action: KEY_CONFIRM });
    } else if (key === ' ') {
      push({ kind: EVENT_KEY, action: KEY_APPLY });
    } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      push({ kind: EVENT_KEY, action: 'move', dx: -1, dy: 0 });
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      push({ kind: EVENT_KEY, action: 'move', dx: 1, dy: 0 });
    } else if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      push({ kind: EVENT_KEY, action: 'move', dx: 0, dy: -1 });
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      push({ kind: EVENT_KEY, action: 'move', dx: 0, dy: 1 });
    }
  });

  window.addEventListener('keyup', (event) => input.keysDown.delete(event.key));
  return input;
}

/** Take every queued event since the last frame; the queue is empty after. */
export function takeEvents(input) {
  const events = input.queue;
  input.queue = [];
  return events;
}

/** The seed the player currently holds, from the crop table. */
export function selectedCrop(input) {
  return CROPS[input.seedIndex];
}

/** Cycle the tool in hand: plant → water → harvest → plant. */
export function cycleTool(input) {
  const at = TOOLS.indexOf(input.tool);
  input.tool = TOOLS[(at + 1) % TOOLS.length];
}

/** Step the seed choice forward or back through the crop table. */
export function cycleSeed(input, dir) {
  const n = CROPS.length;
  input.seedIndex = (input.seedIndex + dir + n) % n;
}
