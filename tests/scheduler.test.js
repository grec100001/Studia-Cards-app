import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyCard, fsrs, Rating, FSRSVersion } from "ts-fsrs";
import { calculateReview, previewReviewIntervals, formatReviewDelay } from "../src/utils/scheduler.js";
import { schedulerSettings, validFsrsState, FSRS_RATINGS, SM2_RATINGS } from "../src/utils/schedulerData.js";
import { initCardSM2, isDueForReview, cancelReview, rescheduleReview } from "../src/utils/sm2.js";
import { getStudyStatistics } from "../src/utils/statistics.js";
import { createCollectionBackup, readCollectionBackup, mergeCollections } from "../src/utils/collectionBackup.js";
import { readLocalCollection, writeLocalCollection } from "../src/utils/collectionStorage.js";

const time = Date.parse("2026-12-18T12:00:00Z");
const day = 86400000;
const sm2 = { algorithm: "sm2", retention: 90 };
const config = { algorithm: "fsrs", retention: 90 };
const fresh = { ...initCardSM2(), id: "c", deckId: "geral", front: "Pergunta", back: "Resposta", notes: "Nota" };
const deck = { id: "geral", name: "Geral" };
const iso = n => new Date(n).toISOString();

test("collections without an explicit choice default to FSRS; both configurations are bounded", () => {
  assert.deepEqual(schedulerSettings(), config);
  assert.deepEqual(schedulerSettings({algorithm:"fsrs",retention:100}), config);
  assert.deepEqual(schedulerSettings(config), config);
  assert.equal(SM2_RATINGS.length, 5);
  assert.equal(FSRS_RATINGS.length, 4);
  assert.match(FSRSVersion, /FSRS-6/);
});

test("SM-2 keeps the established five intervals and records real review events", () => {
  for (const [quality, minutes] of [[0,1],[2,10],[3,1440],[4,14400],[5,43200]]) {
    const result = calculateReview(fresh, quality, sm2, time);
    assert.equal(Date.parse(result.nextReviewDate) - time, minutes * 60000);
    assert.deepEqual(result.reviewHistory, [[time,"sm2",quality,Date.parse(result.nextReviewDate)]]);
    assert.equal(result.notes, "Nota");
    assert.equal(result.reviewAlgorithm, "sm2");
    assert.equal(result.correctReviews, Number(quality >= 3));
  }
});

test("FSRS previews and recorded ratings match the pinned upstream library", () => {
  const lib = fsrs({ request_retention: .9, enable_fuzz: false, enable_short_term: true,
    learning_steps: ["1m","10m"], relearning_steps: ["10m"] });
  const preview = previewReviewIntervals(fresh, config, time);
  for (const rating of [Rating.Again,Rating.Hard,Rating.Good,Rating.Easy]) {
    const expected = lib.next(createEmptyCard(new Date(time)), new Date(time), rating).card;
    const result = calculateReview(fresh, rating, config, time);
    assert.equal(result.nextReviewDate, expected.due.toISOString());
    assert.equal(result.fsrsState.stability, expected.stability);
    assert.equal(result.fsrsState.difficulty, expected.difficulty);
    assert.equal(preview[rating], formatReviewDelay(expected.due.getTime() - time));
    assert.ok(validFsrsState(result.fsrsState));
    assert.equal(result.repetitions, Number(rating !== Rating.Again));
    assert.equal(result.correctReviews, Number(rating !== Rating.Again));
    assert.deepEqual(result.reviewHistory, [[time,"fsrs",rating,Date.parse(result.nextReviewDate)]]);
    assert.equal(result.fsrsRatingCounts[rating], 1);
    assert.equal(fresh.fsrsState, undefined);
  }
  assert.throws(() => calculateReview(fresh, 5, config, time), /inválida/);
});

test("FSRS considers difficulty, interval history, and desired retention", () => {
  const easier = calculateReview(fresh, Rating.Easy, config, time);
  const hard = calculateReview(fresh, Rating.Again, config, time);
  const nextTime = time + 15*day;
  const easyAgain = calculateReview(easier, Rating.Good, config, nextTime);
  const hardAgain = calculateReview(hard, Rating.Good, config, nextTime);
  assert.notEqual(easyAgain.fsrsState.stability, hardAgain.fsrsState.stability);
  assert.notEqual(easyAgain.nextReviewDate, hardAgain.nextReviewDate);
  const low = calculateReview(easier, Rating.Good, {algorithm:"fsrs",retention:80}, nextTime);
  const high = calculateReview(easier, Rating.Good, {algorithm:"fsrs",retention:95}, nextTime);
  assert.ok(Date.parse(high.nextReviewDate) < Date.parse(low.nextReviewDate));
});

test("switching settings itself preserves old due dates, counters and notes; no invented history", () => {
  const legacy = { ...fresh, nextReviewDate: iso(time+day), lastReviewDate: iso(time-day),
    correctReviews: 20, incorrectReviews: 4, repetitions: 8, ratingCounts: { 3: 2, 4: 2 } };
  const snapshot = structuredClone(legacy);
  previewReviewIntervals(legacy, config, time);
  assert.deepEqual(legacy, snapshot);
  const result = calculateReview(legacy, Rating.Hard, config, time);
  assert.equal(result.correctReviews, 21);
  assert.equal(result.incorrectReviews, 4);
  assert.equal(result.notes, legacy.notes);
  assert.deepEqual(result.reviewHistory, [[time,"fsrs",2,Date.parse(result.nextReviewDate)]]);
  assert.deepEqual(result.ratingCounts, legacy.ratingCounts);
});

test("historical SM-2 results are mapped by meaning rather than matching rating number", () => {
  const initial = calculateReview(fresh, 2, sm2, time);
  const next = calculateReview(initial, 3, config, time + day);
  const lib = fsrs({ request_retention:.9, enable_fuzz:false, enable_short_term:true,
    learning_steps:["1m","10m"], relearning_steps:["10m"] });
  const mapped = lib.next(createEmptyCard(time), time, Rating.Again).card;
  const expected = lib.next(mapped, time+day, Rating.Good).card;
  assert.equal(next.fsrsState.stability, expected.stability);
  assert.equal(next.fsrsState.reps, 2);
  assert.equal(next.fsrsState.historyLength, 2);
  const laterSm2 = calculateReview(next, 3, sm2, time + 2*day);
  const backFsrs = calculateReview(laterSm2, 4, config, time + 3*day);
  const replay = calculateReview({...laterSm2,fsrsState:undefined}, 4, config, time+3*day);
  assert.deepEqual(backFsrs.fsrsState, replay.fsrsState);
  assert.equal(backFsrs.reviewHistory.length, 4);
  assert.equal(backFsrs.fsrsState.historyLength, 4);
});

test("mixed statistics separate button meanings and count every review exactly once", () => {
  let card = { ...fresh, ratingCounts: { 2: 3, 4: 5 } };
  card = calculateReview(card, 2, config, time);
  card = calculateReview(card, 1, config, time+60000);
  card = calculateReview(card, 2, sm2, time+120000);
  const stats = getStudyStatistics([card], time+120000);
  assert.deepEqual([stats.correct,stats.incorrect,stats.responses,stats.classified,stats.legacy], [6,5,11,11,0]);
  assert.equal(stats.ratings[1].count,4);
  assert.equal(stats.fsrsRatings[1].count,1);
  assert.equal(stats.fsrsClassified,2);
});

test("manual cancellation and postponement keep FSRS history, and rating reactivates the card", () => {
  const card = calculateReview(fresh, 4, config, time);
  const cancelled = cancelReview(card);
  const postponed = rescheduleReview(card,30,time);
  assert.deepEqual(cancelled.reviewHistory,card.reviewHistory);
  assert.deepEqual(postponed.fsrsState,card.fsrsState);
  assert.equal(isDueForReview(cancelled,time+100*day),false);
  assert.equal(isDueForReview(postponed,time+30*60000),true);
  const next = calculateReview(cancelled, 1, config, time+day);
  assert.equal(next.reviewCancelled,false);
  assert.equal(next.reviewHistory.length,2);
});

test("backup and cloud validation retain FSRS state, settings and chronology", () => {
  const rated = calculateReview(fresh, 4, config, time);
  const collection = { cards:[rated], decks:[deck], schedulerSettings:config };
  assert.deepEqual(readCollectionBackup(createCollectionBackup(collection)),collection);
  assert.throws(() => readCollectionBackup(createCollectionBackup({...collection,schedulerSettings:{algorithm:"fsrs",retention:999}})));
  assert.throws(() => readCollectionBackup(createCollectionBackup({...collection,cards:[{...rated,reviewHistory:[[time,"fsrs",9]]}]})));
  const merged = mergeCollections({ cards:[],decks:[deck],schedulerSettings:sm2 },collection);
  assert.deepEqual(merged.schedulerSettings,sm2);
  assert.deepEqual(mergeCollections({cards:[],decks:[deck]},collection).schedulerSettings,config);
});

test("account-scoped storage keeps each user's selected scheduler", () => {
  const map = new Map();
  const storage = {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
  writeLocalCollection(storage,"a",{cards:[],decks:[deck],schedulerSettings:config});
  writeLocalCollection(storage,"b",{cards:[],decks:[deck],schedulerSettings:sm2});
  assert.deepEqual(readLocalCollection(storage,"a").schedulerSettings,config);
  assert.deepEqual(readLocalCollection(storage,"b").schedulerSettings,sm2);
  assert.equal(readLocalCollection(storage,null).schedulerSettings,undefined);
});
