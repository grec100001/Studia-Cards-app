import { metricsLastReview } from "./resetProgress.js";
import { evaluationTotals, countsForRatings, SM2_RATINGS, FSRS_RATINGS, validReviewEvent, eventRating } from "./schedulerData.js";
import { hasStudyHistory, isDueForReview } from "./sm2.js";
import { dayStart } from "./studyActivity.js";

export const RATING_GROUPS = [
  { label: "Errei", keys: [0], color: "bg-red-500" },
  { label: "Difícil", keys: [1, 2], color: "bg-orange-500" },
  { label: "Ok", keys: [3], color: "bg-yellow-500" },
  { label: "Fácil", keys: [4], color: "bg-green-500" },
  { label: "Fácil demais", keys: [5], color: "bg-teal-500" },
];

export const FSRS_RATING_GROUPS = RATING_GROUPS.slice(0, 4).map((group, index) =>
  ({ ...group, keys: [index + 1] }));

export const STATISTICS_PERIODS = [
  { value: "30", label: "Últimos 30 dias", days: 30 },
  { value: "90", label: "Últimos 90 dias", days: 90 },
  { value: "all", label: "Período completo", days: null },
];

export function getStatisticsPeriod(value) {
  return STATISTICS_PERIODS.find(period => period.value === value) ?? STATISTICS_PERIODS[0];
}

export function getStudyStatistics(cards, now = Date.now(), periodValue = "all") {
  const period = getStatisticsPeriod(periodValue);
  const start = period.days === null ? -Infinity : dayStart(now, 1 - period.days).getTime();
  const today = new Date(now).toDateString();
  const stats = {
    total: cards.length, newCount: 0, learning: 0, established: 0,
    studiedToday: 0, dueNow: 0, scheduled: 0, unscheduled: 0,
    correct: 0, incorrect: 0, studiedInPeriod: 0, datedResponses: 0, undatedResponses: 0,
    ratings: RATING_GROUPS.map(group => ({ ...group, count: 0 })),
    fsrsRatings: FSRS_RATING_GROUPS.map(group => ({ ...group, count: 0 })),
  };

  for (const card of cards) {
    const last = new Date(metricsLastReview(card) ?? NaN);
    if (last.toDateString() === today) stats.studiedToday += 1;

    // Only reviewHistory contains visible metric events. schedulerHistory may
    // preserve FSRS memory after a metrics reset and must not be counted here.
    const dated = { correct: 0, incorrect: 0, sm2: [0, 0, 0, 0, 0], fsrs: [0, 0, 0, 0] };
    const within = { correct: 0, incorrect: 0, sm2: [0, 0, 0, 0, 0], fsrs: [0, 0, 0, 0] };
    for (const event of Array.isArray(card.reviewHistory) ? card.reviewHistory : []) {
      if (!validReviewEvent(event)) continue;
      const algorithm = event[1];
      const groups = algorithm === "fsrs" ? FSRS_RATINGS : SM2_RATINGS;
      const index = groups.findIndex(group => group.keys.includes(event[2]));
      const outcome = eventRating(event).correct ? "correct" : "incorrect";
      dated[outcome]++;
      dated[algorithm][index]++;
      if (event[0] >= start && event[0] <= now) {
        within[outcome]++;
        within[algorithm][index]++;
      }
    }
    // Compatibility policy: aggregate evaluations without individual dates
    // participate in all three periods, without pretending to know their dates.
    // Subtract ALL dated events before adding the undated remainder, so changing
    // periods never counts out-of-window events as legacy or duplicates reviews.
    const totals = evaluationTotals(card);
    const undated = {
      correct: Math.max(0, totals.correct - dated.correct),
      incorrect: Math.max(0, totals.incorrect - dated.incorrect),
    };
    for (const [algorithm, groups, target] of [
      ["sm2", SM2_RATINGS, stats.ratings],
      ["fsrs", FSRS_RATINGS, stats.fsrsRatings],
    ]) {
      countsForRatings(card, groups, algorithm).forEach((count, index) => {
        target[index].count += within[algorithm][index] + Math.max(0, count - dated[algorithm][index]);
      });
    }
    const datedInPeriod = within.correct + within.incorrect;
    const undatedCount = undated.correct + undated.incorrect;
    stats.correct += within.correct + undated.correct;
    stats.incorrect += within.incorrect + undated.incorrect;
    stats.datedResponses += datedInPeriod;
    stats.undatedResponses += undatedCount;
    const lastTime = last.getTime();
    if (datedInPeriod || undatedCount || (lastTime >= start && lastTime <= now)) stats.studiedInPeriod++;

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


// A PWA agenda a próxima avaliação por card, não cria filas duplicadas quando
// o usuário troca de algoritmo. Atribua uma data somente ao modelo que a gerou.
function currentScheduleAlgorithm(card, history, counts) {
  if (card.reviewAlgorithm === "fsrs" || card.reviewAlgorithm === "sm2") return card.reviewAlgorithm;
  if (!hasStudyHistory(card) || (!card.lastReviewDate && !card.nextReviewDate)) return null;
  const last = Date.parse(card.lastReviewDate);
  const memory = Array.isArray(card.schedulerHistory) ? card.schedulerHistory : history;
  const matched = memory.filter(event => validReviewEvent(event) && event[0] === last);
  const models = new Set(matched.map(event => event[1]));
  if (models.size === 1) return matched[0][1];
  if (models.size > 1) return null;
  // Only historical records with unambiguous button provenance can be assigned.
  const sm2 = counts.sm2.some(Boolean);
  const fsrs = counts.fsrs.some(Boolean);
  return sm2 === fsrs ? null : fsrs ? "fsrs" : "sm2";
}

export function getAlgorithmStudyStatistics(cards, now = Date.now(), periodValue = "all", activeAlgorithm = "fsrs") {
  const algorithm = activeAlgorithm === "sm2" ? "sm2" : "fsrs";
  const period = getStatisticsPeriod(periodValue);
  const start = period.days === null ? -Infinity : dayStart(now, 1 - period.days).getTime();
  const modelGroups = { sm2: SM2_RATINGS, fsrs: FSRS_RATINGS };
  const ratings = (algorithm === "fsrs" ? FSRS_RATING_GROUPS : RATING_GROUPS).map(group => ({ ...group, count: 0 }));
  const stats = {
    algorithm, total: cards.length, newCount: 0, learning: 0, established: 0,
    studiedInPeriod: 0, datedResponses: 0, undatedResponses: 0, unclassifiedResponses: 0,
    correct: 0, incorrect: 0, dueNow: 0, scheduled: 0, unscheduled: 0, ratings,
  };

  for (const card of cards) {
    // Never restore erased metrics from schedulerHistory, which is only memory.
    const history = (Array.isArray(card.reviewHistory) ? card.reviewHistory : []).filter(validReviewEvent);
    const dated = { sm2: [0, 0, 0, 0, 0], fsrs: [0, 0, 0, 0] };
    const within = ratings.map(() => 0);
    const past = [];
    for (const event of history) {
      const model = event[1];
      const index = modelGroups[model].findIndex(group => group.keys.includes(event[2]));
      dated[model][index]++;
      if (model !== algorithm || event[0] > now) continue;
      past.push(event);
      if (event[0] >= start) within[index]++;
    }

    const counters = {
      sm2: countsForRatings(card, SM2_RATINGS, "sm2"),
      fsrs: countsForRatings(card, FSRS_RATINGS, "fsrs"),
    };
    const known = {
      sm2: counters.sm2.map((count, i) => Math.max(count, dated.sm2[i])),
      fsrs: counters.fsrs.map((count, i) => Math.max(count, dated.fsrs[i])),
    };
    const totals = evaluationTotals(card);
    const sum = values => values.reduce((total, value) => total + value, 0);
    stats.unclassifiedResponses += Math.max(0, totals.correct + totals.incorrect - sum(known.sm2) - sum(known.fsrs));
    // Legacy classified counts participate in each period, but dated events
    // outside the period must never reappear as undated residuals.
    const undated = counters[algorithm].map((count, i) => Math.max(0, count - dated[algorithm][i]));
    const pastCount = past.length + sum(undated);
    const inPeriod = within.map((count, i) => count + undated[i]);
    stats.datedResponses += sum(within);
    stats.undatedResponses += sum(undated);
    if (sum(inPeriod)) stats.studiedInPeriod++;
    inPeriod.forEach((count, i) => {
      stats.ratings[i].count += count;
      if (algorithm === "fsrs" ? i >= 1 : i >= 2) stats.correct += count;
      else stats.incorrect += count;
    });

    // The three study stages describe the visible history of this model,
    // not a mixed streak or the hidden FSRS engine after a metrics reset.
    if (!pastCount) stats.newCount++;
    else {
      past.sort((a, b) => a[0] - b[0]);
      if (past.length >= 3 && past.slice(-3).every(event => eventRating(event).correct)) stats.established++;
      else stats.learning++;
    }

    const owner = currentScheduleAlgorithm(card, history, known);
    const next = Date.parse(card.nextReviewDate);
    const hasActiveSchedule = hasStudyHistory(card) && !card.reviewCancelled && Number.isFinite(next);
    if (owner === algorithm && hasActiveSchedule) {
      if (isDueForReview(card, now)) stats.dueNow++;
      else if (next > now) stats.scheduled++;
    } else if (!hasActiveSchedule && (pastCount || (owner === algorithm && hasStudyHistory(card)))) {
      stats.unscheduled++;
    }
  }

  stats.studied = stats.learning + stats.established;
  stats.responses = stats.correct + stats.incorrect;
  stats.accuracy = stats.responses ? stats.correct / stats.responses : null;
  return stats;
}
