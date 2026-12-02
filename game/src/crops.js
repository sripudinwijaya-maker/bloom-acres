// Crops: what each one is, how fast it grows, and what the season does to it.
// A crop's life is split evenly over its stages; the renderer paints a different
// shape for every stage, so growth is visible at a glance.
import { CROPS, SEASON_BONUS, SEASON_GROWTH, SEASONS } from './config.js';

/** The crop table by id, for lookups by name. */
export const CROPS_BY_ID = Object.fromEntries(CROPS.map((crop) => [crop.id, crop]));

/** The season a day number falls in, and the day inside that season (both 1-based). */
export function seasonOf(day) {
  const index = Math.floor((day - 1) / 10) % SEASONS.length;
  return { season: SEASONS[index], dayInSeason: ((day - 1) % 10) + 1, seasonIndex: index };
}

/** True when the crop is one of the season's favourites. */
export function isFavorite(cropId, season) {
  return season.favorites.includes(cropId);
}

/** Coins a harvest pays: the base price, ×1.5 in the crop's favourite season. */
export function harvestValue(cropId, season) {
  const crop = CROPS_BY_ID[cropId];
  return Math.round(crop.sell * (isFavorite(cropId, season) ? SEASON_BONUS : 1));
}

/** Growth speed multiplier: a favourite-season crop grows a quarter faster. */
export function growthRate(cropId, season) {
  return isFavorite(cropId, season) ? SEASON_GROWTH : 1;
}

/** Stage (0..stages) a plant shows for its growth progress (0..1). */
export function growthStage(cropId, progress) {
  const crop = CROPS_BY_ID[cropId];
  if (progress >= 1) return crop.stages;
  return Math.min(crop.stages - 1, Math.floor(progress * crop.stages));
}

/** True when the plant is fully grown and ready to harvest. */
export function isMature(cropId, progress) {
  return progress >= 1;
}

/** Seconds one growth stage takes, while the soil stays wet. */
export function secondsPerStage(cropId) {
  const crop = CROPS_BY_ID[cropId];
  return crop.growSeconds / crop.stages;
}
