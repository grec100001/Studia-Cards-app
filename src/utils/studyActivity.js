import { hasStudyHistory } from "./sm2.js";
import { eventRating, validReviewEvent } from "./schedulerData.js";

// Calendar days use the device's local timezone rather than fixed 24-hour
// increments, including dates when clocks change.
export function dayStart(value, offset = 0) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
}

export function dayKey(value) {
  const date = new Date(value);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

function calendarDays(start, count) {
  return Array.from({ length: count }, (_, index) => {
    const date = dayStart(start, index);
    return { date, key: dayKey(date), count: 0, correct: 0, incorrect: 0 };
  });
}

export function getReviewForecast(cards, now = Date.now(), days = 7) {
  const calendar = calendarDays(dayStart(now), days);
  const byDay = new Map(calendar.map(item => [item.key, { item, decks: new Set() }]));
  let later = 0;
  for (const card of cards) {
    const due = Date.parse(card.nextReviewDate);
    if (card.reviewCancelled || !hasStudyHistory(card) || !Number.isFinite(due) || due <= now) continue;
    const entry = byDay.get(dayKey(due));
    if (!entry) { later++; continue; }
    entry.item.count++;
    entry.decks.add(card.deckId);
  }
  return { days: calendar.map(item => ({ ...item, decks: byDay.get(item.key).decks.size })),
    total: calendar.reduce((sum, item) => sum + item.count, 0), later };
}

export function getActivity(cards, now = Date.now(), days = 30) {
  // null means all recorded days. Use civil-day arithmetic so daylight saving
  // transitions do not create duplicated or missing calendar dates.
  if (days === null) {
    let earliest = now;
    for (const card of cards) {
      for (const event of Array.isArray(card.reviewHistory) ? card.reviewHistory : []) {
        if (validReviewEvent(event) && event[0] <= now) earliest = Math.min(earliest, event[0]);
      }
    }
    const civilTime = value => {
      const date = new Date(value);
      return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    };
    days = Math.round((civilTime(now) - civilTime(earliest)) / 86400000) + 1;
  }
  const calendar = calendarDays(dayStart(now, -(days - 1)), days);
  const byDay = new Map(calendar.map(item => [item.key, item]));
  const allActive = new Set();
  let known = 0;
  for (const card of cards) {
    for (const event of Array.isArray(card.reviewHistory) ? card.reviewHistory : []) {
      if (!validReviewEvent(event) || event[0] > now) continue;
      const key = dayKey(event[0]);
      allActive.add(key);
      known++;
      const item = byDay.get(key);
      if (!item) continue;
      item.count++;
      if (eventRating(event).correct) item.correct++;
      else item.incorrect++;
    }
  }
  // If today is not yet studied, yesterday's streak is still active.
  let offset = allActive.has(dayKey(now)) ? 0 : -1;
  let streak = 0;
  while (allActive.has(dayKey(dayStart(now, offset)))) { streak++; offset--; }
  const total = calendar.reduce((sum, item) => sum + item.count, 0);
  const correct = calendar.reduce((sum, item) => sum + item.correct, 0);
  const activeDays = calendar.filter(item => item.count).length;
  return { days: calendar, total, correct, accuracy: total ? correct / total : null, activeDays, streak, known };
}

// Keep long periods legible without silently truncating any date or response.
export function groupActivityDays(days) {
  const size = days.length <= 30 ? 1 : Math.max(7, Math.ceil(days.length / 210) * 7);
  const groups = [];
  for (let index = 0; index < days.length; index += size) {
    const slice = days.slice(index, index + size);
    groups.push({
      key: slice[0].key, start: slice[0].date, end: slice.at(-1).date,
      count: slice.reduce((sum, day) => sum + day.count, 0),
      correct: slice.reduce((sum, day) => sum + day.correct, 0),
      incorrect: slice.reduce((sum, day) => sum + day.incorrect, 0),
    });
  }
  return { groups, size };
}

export function activityLevel(count) {
  return count === 0 ? 0 : count <= 5 ? 1 : count <= 15 ? 2 : count <= 30 ? 3 : 4;
}
