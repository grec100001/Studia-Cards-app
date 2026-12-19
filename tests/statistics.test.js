import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getStudyStatistics, getStatisticsPeriod, getAlgorithmStudyStatistics } from "../src/utils/statistics.js";
import { getDueCards, initCardSM2, calculateSM2, cancelReview } from "../src/utils/sm2.js";

const now = new Date(2026, 11, 17, 12, 0, 0).getTime();
import { dayStart } from "../src/utils/studyActivity.js";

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

test("30 and 90 days include today and the exact local midnight boundary, while full history includes older evaluations", () => {
  const at = offset => dayStart(now, offset).getTime();
  const history = [
    [at(-100), "fsrs", 1], [at(-90), "sm2", 0], [at(-89), "sm2", 4],
    [at(-30), "fsrs", 1], [at(-29), "fsrs", 2], [now, "sm2", 3],
    [now + 1000, "sm2", 5],
  ];
  const card = { ...first, reviewHistory: history, lastReviewDate: stamp(now), nextReviewDate: stamp(now + 60000),
    correctReviews: 4, incorrectReviews: 3, ratingCounts: { 0: 1, 3: 1, 4: 1, 5: 1 }, fsrsRatingCounts: { 1: 2, 2: 1 } };
  const recent = getStudyStatistics([card], now, "30");
  const quarter = getStudyStatistics([card], now, "90");
  const full = getStudyStatistics([card], now, "all");
  assert.deepEqual([recent.responses, quarter.responses, full.responses], [2, 4, 6]);
  assert.deepEqual([recent.correct, quarter.correct, full.correct], [2, 3, 3]);
  assert.deepEqual([recent.accuracy, quarter.accuracy, full.accuracy], [1, .75, .5]);
  assert.equal(recent.undatedResponses, 0);
  assert.deepEqual(recent.ratings.map(r => r.count), [0, 0, 1, 0, 0]);
  assert.deepEqual(recent.fsrsRatings.map(r => r.count), [0, 1, 0, 0]);
  assert.deepEqual([recent.scheduled, quarter.scheduled, full.scheduled], [1, 1, 1]);
  assert.equal(getStatisticsPeriod("invalid").value, "30");
});

test("undated legacy residuals are included in all periods, but dated events outside each period are not duplicated", () => {
  const old = dayStart(now, -100).getTime();
  const card = { ...first, lastReviewDate: stamp(now), reviewHistory: [[old,"sm2",0],[now,"fsrs",3]],
    correctReviews: 4, incorrectReviews: 2, ratingCounts: { 0: 1, 4: 2 }, fsrsRatingCounts: { 3: 1 } };
  for (const period of ["30", "90", "all"]) {
    const r = getStudyStatistics([card], now, period);
    assert.equal(r.undatedResponses, 4);
    assert.equal(r.studiedInPeriod, 1);
    assert.equal(r.correct, 4);
    assert.equal(r.incorrect, period === "all" ? 2 : 1);
    assert.equal(r.ratings[0].count, period === "all" ? 1 : 0);
    assert.equal(r.ratings[3].count, 2);
    assert.equal(r.fsrsRatings[2].count, 1);
    assert.equal(r.datedResponses, period === "all" ? 2 : 1);
  }
});

test("deck scope, period coverage, and reset metric history remain independent", () => {
  const recent = { ...first, id:"a", deckId:"X", reviewHistory:[[now,"fsrs",3]], correctReviews:1, fsrsRatingCounts:{3:1} };
  const historical = { ...first, id:"b", deckId:"X", reviewHistory:[[dayStart(now,-100).getTime(),"sm2",4]], correctReviews:1, ratingCounts:{4:1} };
  const other = {...recent, id:"c", deckId:"Y"};
  const reset = {...first, id:"d", deckId:"X", reviewHistory:[], schedulerHistory:[[now,"fsrs",3]], metricsLastReviewDate:null, correctReviews:0, incorrectReviews:0};
  const scope = [recent, historical, other, reset].filter(card => card.deckId === "X");
  assert.equal(getStudyStatistics(scope, now, "30").total, 3);
  assert.equal(getStudyStatistics(scope, now, "30").studiedInPeriod, 1);
  assert.equal(getStudyStatistics(scope, now, "all").studiedInPeriod, 2);
  assert.equal(getStudyStatistics([reset], now, "30").accuracy, null);
  assert.equal(getStudyStatistics([reset], now, "all").responses, 0);
});


test("only the active algorithm is presented, including when it has no responses", () => {
  const older = dayStart(now, -40).getTime();
  const card = { ...first, correctReviews: 2, ratingCounts: {3: 1}, fsrsRatingCounts: {3: 1},
    reviewHistory: [[older, "fsrs", 3], [now, "sm2", 3]] };
  const recent = getAlgorithmStudyStatistics([card], now, "30", "fsrs");
  const full = getAlgorithmStudyStatistics([card], now, "all", "fsrs");
  const sm2 = getAlgorithmStudyStatistics([card], now, "30", "sm2");
  assert.deepEqual([recent.responses, full.responses, sm2.responses], [0, 1, 1]);
  assert.equal(recent.ratings.length, 4);
  assert.equal(sm2.ratings.length, 5);
  assert.equal(recent.accuracy, null);
  assert.ok(recent.ratings.every(rating => rating.count === 0));
  const page = readFileSync(new URL("../src/pages/Statistics.jsx", import.meta.url), "utf8");
  assert.match(page, /getAlgorithmStudyStatistics\(scopedCards, now, period.value, algorithm\)/);
  assert.match(page, /Nenhuma avaliação deste modelo no período e deck selecionados/);
  assert.match(page, /<WeeklyRetention/);
  assert.doesNotMatch(page, /<ActivityStatistics/);
});

test("selected-model statistics preserve classified undated counts, omit unclassified legacy data, respect reset and isolate model progress", () => {
  const recent = dayStart(now,-1).getTime();
  const dated = [
    [dayStart(now,-100).getTime(), "fsrs", 1],
    [dayStart(now,-3).getTime(), "fsrs", 2],
    [dayStart(now,-2).getTime(), "sm2", 0],
    [recent, "fsrs", 3],
    [now, "fsrs", 4],
    [now, "sm2", 2],
  ];
  const mixed = {...first, reviewAlgorithm:"sm2", lastReviewDate:stamp(now), nextReviewDate:stamp(now+1000),
    reviewHistory:dated, correctReviews:6, incorrectReviews:5, ratingCounts:{0:1,2:1,4:1}, fsrsRatingCounts:{1:1,2:1,3:2,4:1}};
  const fsrs = getAlgorithmStudyStatistics([mixed], now, "30", "fsrs");
  const sm2 = getAlgorithmStudyStatistics([mixed], now, "30", "sm2");
  assert.deepEqual([fsrs.correct, fsrs.incorrect, fsrs.datedResponses, fsrs.undatedResponses], [4,0,3,1]);
  assert.deepEqual([sm2.correct, sm2.incorrect, sm2.datedResponses, sm2.undatedResponses], [1,2,2,1]);
  assert.equal(fsrs.unclassifiedResponses, 3);
  assert.equal(fsrs.accuracy, 1);
  assert.equal(sm2.accuracy, 1/3);
  assert.equal(fsrs.established, 1);
  assert.equal(sm2.learning, 1);
  assert.equal(fsrs.scheduled, 0);
  assert.equal(sm2.scheduled, 1);
  assert.equal(fsrs.unscheduled, 0);
  assert.equal(getAlgorithmStudyStatistics([mixed], now, "all", "fsrs").incorrect, 1);
  const reset = {...mixed, correctReviews:0, incorrectReviews:0, ratingCounts:{},fsrsRatingCounts:{},reviewHistory:[],schedulerHistory:dated,metricsLastReviewDate:null};
  const clean = getAlgorithmStudyStatistics([reset], now, "30", "sm2");
  assert.equal(clean.responses, 0);
  assert.equal(clean.newCount, 1);
  assert.equal(clean.scheduled, 1);
});

test("scope counts distinct cards and distinguishes absent chronology from consolidation", () => {
  const old = {...first,id:"old",ratingCounts:{4:4},correctReviews:4};
  const wrongModel = {...first,id:"other",reviewHistory:[[now,"fsrs",3]],fsrsRatingCounts:{3:1},correctReviews:1};
  const cancelledCard = {...old,id:"cancel",reviewCancelled:true,nextReviewDate:null};
  const s = getAlgorithmStudyStatistics([old,wrongModel,cancelledCard],now,"30","sm2");
  assert.equal(s.total,3);assert.equal(s.studiedInPeriod,2);assert.equal(s.newCount,1);
  assert.equal(s.learning,2);assert.equal(s.established,0);assert.equal(s.responses,8);
  assert.ok(s.unscheduled>=1);
});
