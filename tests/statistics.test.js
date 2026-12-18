import test from "node:test";
import assert from "node:assert/strict";
import { getStudyStatistics } from "../src/utils/statistics.js";
import { getDueCards, initCardSM2, calculateSM2, cancelReview } from "../src/utils/sm2.js";

const now = new Date(2026, 11, 17, 12, 0, 0).getTime();
const stamp = time => new Date(time).toISOString();
const first = { ...initCardSM2(), id: 1 };
const studied = { ...first, id: 2, repetitions: 1, correctReviews: 2, incorrectReviews: 1,
  ratingCounts: { 0: 1, 3: 2 }, lastReviewDate: stamp(now - 1000), nextReviewDate: stamp(now) };
const future = { ...studied, id: 3, repetitions: 3, nextReviewDate: stamp(now + 60000) };
const cancelled = { ...cancelReview(studied), id: 4 };
const legacy = { ...first, id: 5, repetitions: 0, lastReviewDate: null,
  correctReviews: 0, incorrectReviews: 2, nextReviewDate: stamp(now - 1000) };
const collection = [first, studied, future, cancelled, legacy];

test("study progress and scheduling totals partition the existing cards", () => {
  const s = getStudyStatistics(collection, now);
  assert.deepEqual([s.total, s.newCount, s.learning, s.established, s.studied], [5, 1, 3, 1, 4]);
  assert.deepEqual([s.dueNow, s.scheduled, s.unscheduled], [2, 1, 1]);
  assert.equal(s.dueNow, getDueCards(collection, now).length);
  assert.equal(s.dueNow + s.scheduled + s.unscheduled, s.studied);
  assert.equal(s.studied + s.newCount, s.total);
  assert.equal(s.studiedToday, 3);
});

test("a deadline moves from future to due at the exact scheduled time", () => {
  assert.equal(getStudyStatistics([future], now + 59999).scheduled, 1);
  assert.equal(getStudyStatistics([future], now + 60000).dueNow, 1);
  assert.equal(getStudyStatistics([future], now + 60000).scheduled, 0);
});

test("multiple answers count individually and older unclassified responses remain included", () => {
  const s = getStudyStatistics(collection, now);
  assert.equal(s.correct, 6);
  assert.equal(s.incorrect, 5);
  assert.equal(s.responses, 11);
  assert.equal(s.classified, 9);
  assert.equal(s.legacy, 2);
  assert.equal(s.accuracy, 6 / 11);
  assert.equal(s.total, 5);
});

test("legacy button-only history is recognized without double counting aggregate counters", () => {
  const old = { ...first, lastReviewDate: null, nextReviewDate: stamp(now), ratingCounts: { 4: 3, 2: 1 } };
  const s = getStudyStatistics([old], now);
  assert.equal(s.studied, 1);
  assert.equal(s.dueNow, 1);
  assert.equal(s.responses, 4);
  assert.equal(s.correct, 3);
  assert.equal(s.incorrect, 1);
  assert.equal(getStudyStatistics([{ ...old, correctReviews: 3, incorrectReviews: 1 }], now).responses, 4);
});

test("repeated evaluations on one card increase responses but not card count", () => {
  const one = calculateSM2(first, 3);
  const two = calculateSM2(one, 0);
  const stats = getStudyStatistics([two], Date.now());
  assert.deepEqual([stats.total, stats.studied, stats.studiedToday, stats.responses, stats.correct, stats.incorrect],
    [1, 1, 1, 2, 1, 1]);
});

test("filtering passes only that deck and empty filters are safe", () => {
  const all = [ { ...studied, deckId: "a" }, { ...future, deckId: "b" } ];
  const s = getStudyStatistics(all.filter(card => card.deckId === "a"), now);
  assert.equal(s.total, 1);
  assert.equal(s.responses, 3);
  assert.equal(s.dueNow, 1);
  assert.equal(getStudyStatistics([], now).accuracy, null);
});
