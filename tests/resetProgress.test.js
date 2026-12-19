import test from "node:test";
import assert from "node:assert/strict";
import { calculateReview, previewReviewIntervals } from "../src/utils/scheduler.js";
import { resetCollectionProgress } from "../src/utils/resetProgress.js";
import { getStudyStatistics } from "../src/utils/statistics.js";
import { getActivity } from "../src/utils/studyActivity.js";
import { createCollectionBackup, readCollectionBackup } from "../src/utils/collectionBackup.js";
const now=Date.parse("2026-12-19T12:00:00Z");
const settings={algorithm:"fsrs",retention:90};
const original={id:"one",deckId:"deck",front:"Q",back:"A",notes:"keep"};
const learned=calculateReview(original,3,settings,now);
const collection={cards:[learned],decks:[{id:"deck",name:"Deck"}],schedulerSettings:settings};
test("reset only revisions keeps evaluation metrics and clears scheduling and model history",()=>{
  const result=resetCollectionProgress(collection,{reviews:true}).cards[0];
  assert.equal(result.nextReviewDate,null);assert.deepEqual(result.schedulerHistory,[]);
  assert.equal(result.correctReviews,1);assert.equal(result.reviewHistory.length,1);
  assert.equal(getStudyStatistics([result],now).studiedToday,1);
  assert.deepEqual(previewReviewIntervals(result,settings,now+60000),previewReviewIntervals(original,settings,now+60000));
  const reviewed=calculateReview(result,3,settings,now+60000);
  assert.equal(reviewed.correctReviews,2);assert.equal(reviewed.reviewHistory.length,2);assert.equal(reviewed.schedulerHistory.length,1);
});
test("reset only metrics keeps the schedule and FSRS predictions, resets counts and activity",()=>{
  const result=resetCollectionProgress(collection,{metrics:true}).cards[0];
  assert.equal(result.nextReviewDate,learned.nextReviewDate);assert.deepEqual(result.fsrsState,learned.fsrsState);
  assert.deepEqual(previewReviewIntervals(result,settings,now+60000),previewReviewIntervals(learned,settings,now+60000));
  assert.equal(getStudyStatistics([result],now).responses,0);assert.equal(getStudyStatistics([result],now).studiedToday,0);
  assert.equal(getActivity([result],now).total,0);
  const reviewed=calculateReview(result,3,settings,now+60000);
  assert.equal(reviewed.correctReviews,1);assert.equal(reviewed.reviewHistory.length,1);assert.equal(reviewed.schedulerHistory.length,2);
});
test("reset both retains content and deck, becomes a fresh card, survives backup",()=>{
  const result=resetCollectionProgress(collection,{reviews:true,metrics:true});
  const card=result.cards[0];assert.equal(card.front,"Q");assert.equal(card.notes,"keep");
  assert.equal(getStudyStatistics(result.cards,now).newCount,1);
  assert.deepEqual(result.decks,collection.decks);assert.deepEqual(readCollectionBackup(createCollectionBackup(result)),result);
  assert.equal(learned.correctReviews,1);
  assert.throws(()=>resetCollectionProgress(collection,{}));
});
