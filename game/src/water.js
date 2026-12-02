// The watering can the player carries: it holds a few waterings, runs dry, and
// refills at the pond for free. The can is drawn in the player's hand on screen,
// and its water level is always visible, so running dry is never a surprise.
import { CAN } from './config.js';

/** A full can, ready to water. */
export function createCan() {
  return { water: CAN.capacity };
}

/** True when the can has at least one watering left. */
export function canWater(can) {
  return can.water > 0;
}

/** Spend one watering; returns false when the can is empty. */
export function pourWater(can) {
  if (can.water <= 0) return false;
  can.water -= 1;
  return true;
}

/** Fill the can at the pond. */
export function refillCan(can) {
  can.water = CAN.capacity;
}

/** Fraction of the can still full (1 is full, 0 is empty). */
export function canFraction(can) {
  return can.water / CAN.capacity;
}
