// BLOOM ACRES — every tuning number, colour, crop and season in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One in-game day lasts this long in real seconds; the day ends cleanly on its timer. */
export const DAY_SECONDS = 75;

/** Days in one season; four seasons make a year. */
export const SEASON_DAYS = 10;

/** Coins the player starts with, and the Harvest Festival goal for the first season. */
export const START_COINS = 30;
export const FESTIVAL_GOAL = 500;
export const FESTIVAL_DAY = 10;

export const BEDS = { cols: 4, rows: 3 };

/** Moisture a bed holds (0-100), what watering adds, and how fast soil dries out. */
export const SOIL = { max: 100, waterAdd: 55, dryPerSecond: 0.8, growthNeeds: 15 };

/** The watering can: how many waterings it holds and what a refill costs (nothing). */
export const CAN = { capacity: 10 };

/** A weed appears on a random empty bed about this often, in seconds. */
export const WEED_EVERY = 22;

/** Coins for a harvest are multiplied by this in the crop's favourite season. */
export const SEASON_BONUS = 1.5;
/** Growth runs this much faster in the crop's favourite season. */
export const SEASON_GROWTH = 1.25;

export const SEASONS = [
  { id: 'spring', name: 'Spring', color: '#7fb069', dark: '#4e7a3f', favorites: ['radish', 'lettuce'], note: 'Radish & Lettuce pay ×1.5' },
  { id: 'summer', name: 'Summer', color: '#f2b705', dark: '#a67c00', favorites: ['tomato', 'sunflower'], note: 'Tomato & Sunflower pay ×1.5' },
  { id: 'autumn', name: 'Autumn', color: '#e07a2e', dark: '#9c4a12', favorites: ['pumpkin', 'carrot'], note: 'Pumpkin & Carrot pay ×1.5' },
  { id: 'winter', name: 'Winter', color: '#7ec8e3', dark: '#3f7d99', favorites: ['carrot', 'radish'], note: 'Carrot & Radish pay ×1.5' },
];

/**
 * Crops, cheapest and fastest first. growSeconds is the whole life of the plant
 * (split evenly over its stages); a plant only grows while its soil is wet.
 * draw is the shape the renderer paints for the mature plant.
 */
export const CROPS = [
  { id: 'radish', name: 'Radish', seed: 3, sell: 4, stages: 2, growSeconds: 20, leaf: '#3f9e4d', fruit: '#e4575a', draw: 'radish' },
  { id: 'lettuce', name: 'Lettuce', seed: 4, sell: 7, stages: 3, growSeconds: 30, leaf: '#6fbf44', fruit: '#8ed081', draw: 'lettuce' },
  { id: 'carrot', name: 'Carrot', seed: 5, sell: 10, stages: 3, growSeconds: 40, leaf: '#4e9b47', fruit: '#f08a24', draw: 'carrot' },
  { id: 'tomato', name: 'Tomato', seed: 8, sell: 16, stages: 4, growSeconds: 55, leaf: '#3e8e41', fruit: '#e4572e', draw: 'tomato' },
  { id: 'sunflower', name: 'Sunflower', seed: 10, sell: 22, stages: 4, growSeconds: 70, leaf: '#4e9b47', fruit: '#f2b705', draw: 'sunflower' },
  { id: 'pumpkin', name: 'Pumpkin', seed: 15, sell: 32, stages: 5, growSeconds: 90, leaf: '#3e7d32', fruit: '#ef7d1a', draw: 'pumpkin' },
];

export const PALETTE = {
  backdrop: '#e9dfc8',
  grass: '#a8d08d',
  grassDark: '#93bd77',
  header: '#2f5d3a',
  headerText: '#fdf6e3',
  panel: '#fffdf4',
  panelEdge: '#d8cba6',
  text: '#2b2b22',
  muted: '#7a7263',
  soil: '#8a5a33',
  soilWet: '#5d3a1e',
  soilEdge: '#6b4423',
  bedReady: '#ffd94d',
  coin: '#f2b705',
  water: '#4aa8dd',
  danger: '#c0392b',
  accent: '#e4572e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best festival total is kept between visits (this browser only). */
export const BEST_KEY = 'bloom-acres.best-coins';
