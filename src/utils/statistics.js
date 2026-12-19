import { metricsLastReview } from "./resetProgress.js";
import { evaluationTotals, countsForRatings, SM2_RATINGS, FSRS_RATINGS } from "./schedulerData.js";
import { hasStudyHistory, isDueForReview } from "./sm2.js";

export const RATING_GROUPS = [
  { label: "Errei", keys: [0], color: "bg-red-500" },
  { label: "Difícil", keys: [1, 2], color: "bg-orange-500" },
  { label: "Ok", keys: [3], color: "bg-yellow-500" },
  { label: "Fácil", keys: [4], color: "bg-green-500" },
  { label: "Fácil demais", keys: [5], color: "bg-teal-500" },
];

export const FSRS_RATING_GROUPS = RATING_GROUPS.slice(0, 4).map((group, index) =>
  ({ ...group, keys: [index + 1] }));

export function getStudyStatistics(cards, now = Date.now()) {
  const today = new Date(now).toDateString();
  const stats = {
    total: cards.length, newCount: 0, learning: 0, established: 0,
    studiedToday: 0, dueNow: 0, scheduled: 0, unscheduled: 0,
    correct: 0, incorrect: 0,
    ratings: RATING_GROUPS.map(group => ({ ...group, count: 0 })),
    fsrsRatings: FSRS_RATING_GROUPS.map(group => ({ ...group, count: 0 })),
  };

  for (const card of cards) {
    const last = new Date(metricsLastReview(card) ?? NaN);
    if (last.toDateString() === today) stats.studiedToday += 1;

    countsForRatings(card, SM2_RATINGS, "sm2").forEach((count, index) => {
      stats.ratings[index].count += count;
    });
    countsForRatings(card, FSRS_RATINGS, "fsrs").forEach((count, index) => {
      stats.fsrsRatings[index].count += count;
    });
    const totals = evaluationTotals(card);
    stats.correct += totals.correct;
    stats.incorrect += totals.incorrect;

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
