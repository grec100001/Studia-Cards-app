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

export function activityLevel(count) {
  return count === 0 ? 0 : count <= 5 ? 1 : count <= 15 ? 2 : count <= 30 ? 3 : 4;
}
