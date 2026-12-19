import test from "node:test";
import assert from "node:assert/strict";
import { getReviewForecast, getActivity, dayStart, dayKey, activityLevel } from "../src/utils/studyActivity.js";
import { calculateReview, estimatedRecall } from "../src/utils/scheduler.js";

const now = new Date(2026,11,18,12).getTime();
const at = (offset,hour=18) => {
  const d=dayStart(now,offset);d.setHours(hour);return d.getTime();
};
const card = (id,due,extra={}) => ({id,deckId:"a",lastReviewDate:new Date(at(-1)).toISOString(),nextReviewDate:new Date(due).toISOString(),...extra});

test("forecast counts scheduled future cards and distinct decks for each calendar day",()=>{
  const cards=[card(1,at(0)),card(2,at(1)),card(3,at(1),{deckId:"b"}),card(4,at(30)),
    card(5,at(-1)),card(6,now),card(7,at(2),{reviewCancelled:true}),
    {id:8,deckId:"a",nextReviewDate:new Date(at(2)).toISOString(),repetitions:0}];
  const week=getReviewForecast(cards,now,7);
  assert.equal(week.days.length,7);
  assert.deepEqual(week.days.map(day=>day.count),[1,2,0,0,0,0,0]);
  assert.equal(week.days[1].decks,2);
  assert.equal(week.total,3);
  assert.equal(week.later,1);
  assert.equal(getReviewForecast(cards,now,31).total,4);
});
test("activity uses only recorded chronological events and distinguishes model-specific difficulty",()=>{
  const cards=[{correctReviews:100,lastReviewDate:new Date(now).toISOString()},
    {reviewHistory:[[at(-2),"sm2",2],[at(-1),"fsrs",2],[at(0,10),"fsrs",3],[at(0,11),"fsrs",1],[at(1),"fsrs",4]]}];
  const activity=getActivity(cards,now,7);
  assert.equal(activity.total,4);
  assert.equal(activity.correct,2);
  assert.equal(activity.accuracy,.5);
  assert.equal(activity.activeDays,3);
  assert.equal(activity.streak,3);
  assert.equal(activity.days.at(-1).count,2);
});
test("streak remains from yesterday if today has not started",()=>{
  const a=getActivity([{reviewHistory:[[at(-2),"sm2",3],[at(-1),"fsrs",3]]}],now,7);
  assert.equal(a.streak,2);
  assert.equal(dayKey(a.days.at(-1).date),dayKey(now));
  assert.deepEqual([0,1,6,16,31].map(activityLevel),[0,1,2,3,4]);
});
test("recall estimate exists only for a valid latest FSRS state and decreases over time",()=>{
  const config={algorithm:"fsrs",retention:90};
  const first=calculateReview({id:"a",front:"q",back:"a"},4,config,now);
  const p1=estimatedRecall(first,now);
  const p2=estimatedRecall(first,at(15));
  assert.ok(p1>=.99 && p2<p1 && p2>=0);
  assert.equal(estimatedRecall({...first,reviewAlgorithm:"sm2"},now),null);
  assert.equal(estimatedRecall({},now),null);
});
