import { hasStudyHistory, isDueForReview } from "./sm2.js";

export const RATING_GROUPS = [
  { label: "Errei", keys: [0], color: "bg-red-500" },
  { label: "Difícil", keys: [1, 2], color: "bg-orange-500" },
  { label: "Ok", keys: [3], color: "bg-yellow-500" },
  { label: "Fácil", keys: [4], color: "bg-green-500" },
  { label: "Fácil demais", keys: [5], color: "bg-teal-500" },
];

export function getStudyStatistics(cards, now = Date.now()) {
  const today = new Date(now).toDateString();
  const stats = {
    total: cards.length, newCount: 0, learning: 0, established: 0,
    studiedToday: 0, dueNow: 0, scheduled: 0, unscheduled: 0,
    correct: 0, incorrect: 0,
    ratings: RATING_GROUPS.map(group => ({ ...group, count: 0 })),
  };

  for (const card of cards) {
    const last = new Date(card.lastReviewDate ?? NaN);
    if (last.toDateString() === today) stats.studiedToday += 1;

    let ratedCorrect = 0;
    let ratedIncorrect = 0;
    for (const rating of stats.ratings) {
      const count = rating.keys.reduce((sum, key) => sum + (card.ratingCounts?.[key] ?? 0), 0);
      rating.count += count;
      if (rating.keys[0] >= 3) ratedCorrect += count;
      else ratedIncorrect += count;
    }
    // Os contadores acumulados incluem avaliações antigas sem botão registrado.
    // Usar o maior valor evita contar o mesmo evento duas vezes e aproveita históricos parciais.
    stats.correct += Math.max(card.correctReviews ?? 0, ratedCorrect);
    stats.incorrect += Math.max(card.incorrectReviews ?? 0, ratedIncorrect);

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
  stats.classified = stats.ratings.reduce((sum, rating) => sum + rating.count, 0);
  stats.legacy = Math.max(0, stats.responses - stats.classified);
  stats.accuracy = stats.responses > 0 ? stats.correct / stats.responses : null;
  return stats;
}
