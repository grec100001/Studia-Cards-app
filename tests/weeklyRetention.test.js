import test from "node:test";
import assert from "node:assert/strict";
import { getWeeklyRetention, retentionTone, weeklyRetentionTarget } from "../src/utils/weeklyRetention.js";
import { dayStart, dayKey } from "../src/utils/studyActivity.js";
const now = new Date(2026,11,19,12).getTime();
const at = (offset,hours=0) => {const value=dayStart(now,offset);value.setHours(hours);return value.getTime();};
const decks=[{id:"a",name:"Português"},{id:"b",name:"Direito"},{id:"c",name:"Matemática"}];
const cards=[
  {deckId:"a",reviewHistory:[[at(-100),"fsrs",3],[at(-90),"fsrs",1],[at(-89),"fsrs",1],[at(-30),"fsrs",3],[at(-29),"fsrs",3],[at(-2),"fsrs",2],[at(-1),"sm2",0],[at(0,10),"fsrs",1],[at(0,18),"fsrs",4]],fsrsRatingCounts:{3:20}},
  {deckId:"a",reviewHistory:[[at(-1),"fsrs",3],[at(0,9),"fsrs",3]]},
  {deckId:"b",reviewHistory:[[at(-1),"sm2",3],[at(-1),"fsrs",1],[at(0,9),"fsrs",1]],schedulerHistory:[[at(0,10),"fsrs",3]]},
  {deckId:"c",correctReviews:99,ratingCounts:{4:99}},
];
const total = result => result.rows.reduce((n,row)=>n+[...row.cells.values()].reduce((sum,cell)=>sum+cell.total,0),0);

test("weekly retention uses calendar weeks clipped to the selected day range and active algorithm",()=>{
  const recent=getWeeklyRetention(cards,decks,now,"30","fsrs");
  const quarter=getWeeklyRetention(cards,decks,now,"90","fsrs");
  const all=getWeeklyRetention(cards,decks,now,"all","fsrs");
  assert.equal(dayKey(recent.weeks[0].start),dayKey(at(-29)));
  assert.equal(dayKey(quarter.weeks[0].start),dayKey(at(-89)));
  assert.equal(dayKey(all.weeks[0].start),dayKey(at(-100)));
  assert.equal(dayKey(recent.weeks.at(-1).end),dayKey(now));
  assert.equal(recent.weeks[1].start.getDay(),1);
  assert.deepEqual([total(recent),total(quarter),total(all)],[7,9,11]);
  assert.equal(recent.rows[2].cells.size,0);
  const current=recent.rows[0].cells.get(recent.weeks.at(-1).key);
  assert.deepEqual(current,{total:4,correct:3,accuracy:.75});
  assert.deepEqual(recent.rows[1].cells.get(recent.weeks.at(-1).key),{total:2,correct:0,accuracy:0});
  assert.equal(getWeeklyRetention(cards,decks,now,"30","sm2").datedResponses,2);
});

test("deck filter and missing dates never create fictitious percentages or leak other decks",()=>{
  const scoped=getWeeklyRetention(cards,[decks[1]],now,"all","fsrs");
  assert.equal(scoped.rows.length,1);assert.equal(scoped.rows[0].id,"b");assert.equal(total(scoped),2);
  const empty=getWeeklyRetention(cards,[decks[2]],now,"all","fsrs");
  assert.equal(empty.datedResponses,0);assert.equal(empty.weeks.length,1);assert.equal(empty.rows[0].cells.size,0);
});

test("the weekly colors respect the active FSRS target or 90% reference for SM-2",()=>{
  assert.equal(weeklyRetentionTarget({algorithm:"fsrs",retention:95}),95);
  assert.equal(weeklyRetentionTarget({algorithm:"sm2",retention:95}),90);
  assert.equal(weeklyRetentionTarget(),90);
  assert.deepEqual([null,0,.79,.8,.899,.9,1].map(n=>retentionTone(n,90)),["empty","low","low","near","near","good","good"]);
  assert.deepEqual([.84,.85,.94,.95].map(n=>retentionTone(n,95)),["low","near","near","good"]);
});
