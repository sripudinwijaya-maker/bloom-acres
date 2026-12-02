// The season calendar: days tick by, ten days make a season, four seasons make
// a year. The calendar is always on screen, so the player can see which crops
// the current season rewards and plan what to plant next.
import { DAY_SECONDS, SEASON_DAYS, SEASONS } from './config.js';
import { seasonOf } from './crops.js';

/** A fresh calendar: day 1 of Spring, a full day ahead of the player. */
export function createCalendar() {
  return { day: 1, timeLeft: DAY_SECONDS, daysInYear: SEASON_DAYS * SEASONS.length };
}

/** The season and day-in-season the calendar is showing right now. */
export function currentSeason(calendar) {
  return seasonOf(calendar.day);
}

/** Fraction of the current day still left (1 at dawn, 0 at dusk). */
export function dayFractionLeft(calendar) {
  return Math.max(0, calendar.timeLeft / DAY_SECONDS);
}

/** The calendar's row of ten day cells for the current season, with today marked. */
export function seasonDays(calendar) {
  const { dayInSeason } = currentSeason(calendar);
  const cells = [];
  for (let d = 1; d <= SEASON_DAYS; d += 1) {
    cells.push({ day: d, isToday: d === dayInSeason, isPast: d < dayInSeason });
  }
  return cells;
}

/** The next season in the year, so the player can plan ahead. */
export function nextSeason(calendar) {
  const { seasonIndex } = currentSeason(calendar);
  return SEASONS[(seasonIndex + 1) % SEASONS.length];
}

/**
 * Advance the calendar by `dt` seconds. Returns true when the day rolled over
 * (the caller then shows the day summary and starts the next day).
 */
export function stepCalendar(calendar, dt) {
  calendar.timeLeft -= dt;
  if (calendar.timeLeft > 0) return false;
  calendar.day += 1;
  calendar.timeLeft = DAY_SECONDS;
  return true;
}

/** Jump to the next day at once (the player ends the day early). */
export function endDayNow(calendar) {
  calendar.day += 1;
  calendar.timeLeft = DAY_SECONDS;
}
