import { dayStart, dayKey } from "./studyActivity.js";
import { getStatisticsPeriod } from "./statistics.js";
import { eventRating, validReviewEvent, DEFAULT_SCHEDULER_SETTINGS } from "./schedulerData.js";

const DAY = 86400000;
const civilDay = value => {
  const date = new Date(value);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;
};
const monday = value => dayStart(value, -((new Date(value).getDay() + 6) % 7));

export function weeklyRetentionTarget(settings = DEFAULT_SCHEDULER_SETTINGS) {
  return settings.algorithm === "fsrs" && Number.isFinite(settings.retention)
    ? Math.max(0, Math.min(100, settings.retention)) : 90;
}

export function retentionTone(accuracy, target) {
  if (accuracy === null || !Number.isFinite(accuracy)) return "empty";
  if (accuracy * 100 >= target) return "good";
  if (accuracy * 100 >= Math.max(0, target - 10)) return "near";
  return "low";
}

export function getWeeklyRetention(cards, decks, now = Date.now(), periodValue = "30", activeAlgorithm = "fsrs") {
  const algorithm = activeAlgorithm === "sm2" ? "sm2" : "fsrs";
  const period = getStatisticsPeriod(periodValue);
  const rows = decks.map(deck => ({ id: deck.id, name: deck.name, cells: new Map() }));
  const byDeck = new Map(rows.map(row => [row.id, row]));
  const records = [];
  let earliest = now;
  const requestedStart = period.days === null ? -Infinity : dayStart(now, 1 - period.days).getTime();
  // Use only dated, visible reviews from this model and the selected decks.
  // Cards moved to another deck belong to their current deck, as elsewhere in statistics.
  for (const card of cards) {
    const row = byDeck.get(card.deckId);
    if (!row) continue;
    for (const event of Array.isArray(card.reviewHistory) ? card.reviewHistory : []) {
      if (!validReviewEvent(event) || event[1] !== algorithm || event[0] < requestedStart || event[0] > now) continue;
      earliest = Math.min(earliest, event[0]);
      records.push({ row, event });
    }
  }
  const start = period.days === null ? dayStart(earliest) : dayStart(requestedStart);
  const firstMonday = monday(start);
  const lastMonday = monday(now);
  const weekCount = 1 + Math.round((civilDay(lastMonday) - civilDay(firstMonday)) / 7);
  const weeks = Array.from({length: weekCount}, (_, index) => {
    const week = dayStart(firstMonday, index * 7);
    return {
      key: dayKey(week),
      start: new Date(Math.max(week.getTime(), start.getTime())),
      end: new Date(Math.min(dayStart(week, 6).getTime(), dayStart(now).getTime())),
    };
  });
  for (const {row, event} of records) {
    const key = dayKey(monday(event[0]));
    const cell = row.cells.get(key) || { total: 0, correct: 0, accuracy: null };
    cell.total++;
    if (eventRating(event).correct) cell.correct++;
    cell.accuracy = cell.correct / cell.total;
    row.cells.set(key, cell);
  }
  return { weeks, rows, datedResponses: records.length };
}
