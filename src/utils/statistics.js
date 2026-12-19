import { metricsLastReview } from "./resetProgress.js";
import { evaluationTotals, countsForRatings, SM2_RATINGS, FSRS_RATINGS, validReviewEvent, eventRating } from "./schedulerData.js";
import { hasStudyHistory, isDueForReview } from "./sm2.js";
import { dayStart } from "./studyActivity.js";

export const RATING_GROUPS = [
  { label: "Errei", keys: [0], color: "bg-red-500" },
  { label: "Difícil", keys: [1, 2], color: "bg-orange-500" },
  { label: "Ok", keys: [3], color: "bg-yellow-500" },
  { label: "Fácil", keys: [4], color: "bg-green-500" },
  { label: "Fácil demais", keys: [5], color: "bg-teal-500" },
];

export const FSRS_RATING_GROUPS = RATING_GROUPS.slice(0, 4).map((group, index) =>
  ({ ...group, keys: [index + 1] }));

export const STATISTICS_PERIODS = [
  { value: "30", label: "Últimos 30 dias", days: 30 },
  { value: "90", label: "Últimos 90 dias", days: 90 },
  { value: "all", label: "Período completo", days: null },
];

export function getStatisticsPeriod(value) {
  return STATISTICS_PERIODS.find(period => period.value === value) ?? STATISTICS_PERIODS[0];
}

export function getStudyStatistics(cards, now = Date.now(), periodValue = "all") {
  const period = getStatisticsPeriod(periodValue);
  const start = period.days === null ? -Infinity : dayStart(now, 1 - period.days).getTime();
  const today = new Date(now).toDateString();
  const stats = {
    total: cards.length, newCount: 0, learning: 0, established: 0,
    studiedToday: 0, dueNow: 0, scheduled: 0, unscheduled: 0,
    correct: 0, incorrect: 0, studiedInPeriod: 0, datedResponses: 0, undatedResponses: 0,
    ratings: RATING_GROUPS.map(group => ({ ...group, count: 0 })),
    fsrsRatings: FSRS_RATING_GROUPS.map(group => ({ ...group, count: 0 })),
  };

  for (const card of cards) {
    const last = new Date(metricsLastReview(card) ?? NaN);
    if (last.toDateString() === today) stats.studiedToday += 1;

    // Only reviewHistory contains visible metric events. schedulerHistory may
    // preserve FSRS memory after a metrics reset and must not be counted here.
    const dated = { correct: 0, incorrect: 0, sm2: [0, 0, 0, 0, 0], fsrs: [0, 0, 0, 0] };
    const within = { correct: 0, incorrect: 0, sm2: [0, 0, 0, 0, 0], fsrs: [0, 0, 0, 0] };
    for (const event of Array.isArray(card.reviewHistory) ? card.reviewHistory : []) {
      if (!validReviewEvent(event)) continue;
      const algorithm = event[1];
      const groups = algorithm === "fsrs" ? FSRS_RATINGS : SM2_RATINGS;
      const index = groups.findIndex(group => group.keys.includes(event[2]));
      const outcome = eventRating(event).correct ? "correct" : "incorrect";
      dated[outcome]++;
      dated[algorithm][index]++;
      if (event[0] >= start && event[0] <= now) {
        within[outcome]++;
        within[algorithm][index]++;
      }
    }
    // Compatibility policy: aggregate evaluations without individual dates
    // participate in all three periods, without pretending to know their dates.
    // Subtract ALL dated events before adding the undated remainder, so changing
    // periods never counts out-of-window events as legacy or duplicates reviews.
    const totals = evaluationTotals(card);
    const undated = {
      correct: Math.max(0, totals.correct - dated.correct),
      incorrect: Math.max(0, totals.incorrect - dated.incorrect),
    };
    for (const [algorithm, groups, target] of [
      ["sm2", SM2_RATINGS, stats.ratings],
      ["fsrs", FSRS_RATINGS, stats.fsrsRatings],
    ]) {
      countsForRatings(card, groups, algorithm).forEach((count, index) => {
        target[index].count += within[algorithm][index] + Math.max(0, count - dated[algorithm][index]);
      });
    }
    const datedInPeriod = within.correct + within.incorrect;
    const undatedCount = undated.correct + undated.incorrect;
    stats.correct += within.correct + undated.correct;
    stats.incorrect += within.incorrect + undated.incorrect;
    stats.datedResponses += datedInPeriod;
    stats.undatedResponses += undatedCount;
    const lastTime = last.getTime();
    if (datedInPeriod || undatedCount || (lastTime >= start && lastTime <= now)) stats.studiedInPeriod++;

    if (!hasStudyHistory(card)) {
      stats.newCount += 1;
      continue;
    }
    if ((card.repetitions ?? 0) >= 3) stats.established += 1;
    else stats.learning += 1;

    if (isDueForReview(card, now)) stats.dueNow += 1;
    else if (!card.reviewCancelled && Number.isFinite(Date.parse(card.nextReviewDate)) &&
      Date.parse(card.nextReviewDate) > now) stats.scheduled += 1;
    else stats.unscheduled += 1;
  }

  stats.studied = stats.learning + stats.established;
  stats.responses = stats.correct + stats.incorrect;
  stats.sm2Classified = stats.ratings.reduce((sum, rating) => sum + rating.count, 0);
  stats.fsrsClassified = stats.fsrsRatings.reduce((sum, rating) => sum + rating.count, 0);
  stats.classified = stats.sm2Classified + stats.fsrsClassified;
  stats.legacy = Math.max(0, stats.responses - stats.classified);
  stats.accuracy = stats.responses > 0 ? stats.correct / stats.responses : null;
  return stats;
}
