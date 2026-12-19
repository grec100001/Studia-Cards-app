import { validReviewEvent } from "./schedulerData.js";

// Keep the visible statistics independent from the history required by FSRS.
export function metricsLastReview(card) {
  return Object.hasOwn(card, "metricsLastReviewDate") ? card.metricsLastReviewDate : card.lastReviewDate;
}

export function resetCardProgress(card, { reviews = false, metrics = false } = {}) {
  let next = { ...card };
  if (reviews) {
    next = { ...next, metricsLastReviewDate: metricsLastReview(card) ?? null,
      repetitions: 0, easeFactor: 2.5, interval: 1, learningStep: 0,
      nextReviewDate: null, lastReviewDate: null, reviewCancelled: false, schedulerHistory: [] };
    delete next.fsrsState;
    delete next.reviewAlgorithm;
  }
  if (metrics) {
    const memory = next.schedulerHistory ?? next.reviewHistory ?? [];
    next = { ...next, schedulerHistory: Array.isArray(memory) ? memory.filter(validReviewEvent) : [],
      metricsLastReviewDate: null, correctReviews: 0, incorrectReviews: 0,
      ratingCounts: {}, fsrsRatingCounts: {}, reviewHistory: [] };
  }
  return next;
}

export function resetCollectionProgress(collection, selection) {
  if (!selection?.reviews && !selection?.metrics) throw new Error("Selecione os dados que deseja resetar.");
  return { ...collection, cards: collection.cards.map(card => resetCardProgress(card, selection)) };
}
