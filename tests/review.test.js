import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSM2, cancelReview, getDueCards, initCardSM2,
  isDueForReview, rescheduleReview, REVIEW_DELAY_OPTIONS,
} from "../src/utils/sm2.js";
import { createCollectionBackup, readCollectionBackup } from "../src/utils/collectionBackup.js";

const now = Date.parse("2026-12-17T15:00:00Z");
const deck = { id: "geral", name: "Geral" };
const studied = {
  id: 1, front: "Pergunta", back: "Resposta", deckId: deck.id,
  notes: "Notas", lastReviewDate: "2026-12-10T15:00:00Z",
  nextReviewDate: new Date(now).toISOString(),
  repetitions: 1, correctReviews: 2, incorrectReviews: 1, ratingCounts: { 0: 1, 3: 2 },
};

test("review queue includes only previously studied cards whose deadline has arrived", () => {
  const fresh = { ...initCardSM2(), id: 2, nextReviewDate: studied.nextReviewDate };
  const future = { ...studied, id: 3, nextReviewDate: new Date(now + 1).toISOString() };
  const overdue = { ...studied, id: 4, nextReviewDate: new Date(now - 1000).toISOString() };
  const cancelled = { ...cancelReview(studied), id: 5 };
  assert.deepEqual(getDueCards([fresh, future, overdue, studied, cancelled], now).map(c => c.id), [4, 1]);
  assert.equal(isDueForReview({ ...studied, nextReviewDate: null }, now), false);
});

test("every delay option updates only the scheduled date and never creates an evaluation", () => {
  for (const { minutes } of REVIEW_DELAY_OPTIONS) {
    const result = rescheduleReview(studied, minutes, now);
    assert.equal(Date.parse(result.nextReviewDate), now + minutes * 60000);
    assert.equal(isDueForReview(result, now), false);
    assert.equal(isDueForReview(result, now + minutes * 60000), true);
    assert.deepEqual(result.ratingCounts, studied.ratingCounts);
    assert.equal(result.lastReviewDate, studied.lastReviewDate);
    assert.equal(result.notes, studied.notes);
    assert.equal(result.deckId, studied.deckId);
    assert.equal(result.id, studied.id);
    assert.equal(result.correctReviews, studied.correctReviews);
  }
  assert.throws(() => rescheduleReview(studied, -1, now));
});

test("cancellation preserves the original card and its history without leaving it overdue", () => {
  const result = cancelReview(studied);
  assert.equal(result.nextReviewDate, null);
  assert.equal(result.reviewCancelled, true);
  assert.equal(isDueForReview(result, now + 365 * 86400000), false);
  assert.deepEqual({ ...result, reviewCancelled: undefined, nextReviewDate: studied.nextReviewDate },
    { ...studied, reviewCancelled: undefined });
});

test("a rating during study reactivates a cancelled card with a new review date", () => {
  const result = calculateSM2(cancelReview(studied), 0);
  assert.equal(result.reviewCancelled, false);
  assert.equal(result.ratingCounts[0], 2);
  assert.equal(result.incorrectReviews, 2);
  const next = Date.parse(result.nextReviewDate);
  assert.equal(isDueForReview(result, next - 1), false);
  assert.equal(isDueForReview(result, next), true);
});

test("cloud and JSON snapshots retain cancellation and postponement", () => {
  const collection = { decks: [deck], cards: [cancelReview(studied), rescheduleReview({ ...studied, id: 2 }, 30, now)] };
  assert.deepEqual(readCollectionBackup(createCollectionBackup(collection)), collection);
  const invalid = { decks: [deck], cards: [{ ...studied, reviewCancelled: "true" }] };
  assert.throws(() => readCollectionBackup(createCollectionBackup(invalid)));
});

test("existing rating schedule still respects the established minimum intervals", () => {
  const fresh = { ...initCardSM2(), id: 2 };
  for (const [quality, expectedMinutes] of [[0, 1], [2, 10], [3, 1440], [4, 14400], [5, 43200]]) {
    const result = calculateSM2(fresh, quality);
    const elapsed = Math.round((Date.parse(result.nextReviewDate) - Date.parse(result.lastReviewDate)) / 60000);
    assert.equal(elapsed, expectedMinutes);
  }
});
