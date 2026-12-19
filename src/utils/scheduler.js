import { createEmptyCard, fsrs, Rating } from "ts-fsrs";
import { calculateSM2 } from "./sm2.js";
import { schedulerSettings, evaluationTotals, validReviewEvent, validFsrsState, SM2_RATINGS, FSRS_RATINGS } from "./schedulerData.js";

const DAY = 86400000;
const MINUTE = 60000;

// ts-fsrs 5.4.2 (FSRS-6). Parâmetros oficiais, sem otimização individual
// nesta primeira versão. Sem fuzz para que a previsão coincida com o clique.
function createScheduler(retention) {
  return fsrs({ request_retention: retention / 100, enable_fuzz: false,
    enable_short_term: true, learning_steps: ["1m", "10m"], relearning_steps: ["10m"] });
}

function toFsrsRating(event) {
  if (event[1] === "fsrs") return event[2];
  // No SM-2 adaptado, Difícil é erro; Ok é um acerto com esforço.
  return event[2] < 3 ? Rating.Again : event[2] === 3 ? Rating.Hard :
    event[2] === 4 ? Rating.Good : Rating.Easy;
}

function historyOf(card, forScheduler = false) {
  const events = forScheduler ? card.schedulerHistory ?? card.reviewHistory : card.reviewHistory;
  return (Array.isArray(events) ? events : [])
    .filter(validReviewEvent).sort((a, b) => a[0] - b[0]);
}

function fsrsStateFor(card, scheduler, now) {
  const history = historyOf(card, true).filter(event => event[0] <= now);
  const stored = card.fsrsState;
  let state = createEmptyCard(new Date(history[0]?.[0] ?? now));
  let start = 0;
  // Use the cached state only when it corresponds to the actual recorded prefix.
  if (validFsrsState(stored) && stored.historyLength > 0 && stored.historyLength <= history.length &&
      stored.reps === stored.historyLength &&
      Date.parse(stored.last_review) === history[stored.historyLength - 1][0]) {
    const { version, historyLength, ...input } = stored;
    state = { ...input, due: new Date(input.due), last_review: new Date(input.last_review) };
    start = stored.historyLength;
  }
  for (let i = start; i < history.length; i++) {
    const event = history[i];
    state = scheduler.next(state, new Date(event[0]), toFsrsRating(event)).card;
  }
  return state;
}

function toStoredState(state, historyLength) {
  return { ...state, version: 6, historyLength,
    due: state.due.toISOString(), last_review: state.last_review.toISOString() };
}

export function formatReviewDelay(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) return "—";
  const minutes = Math.max(1, Math.round(milliseconds / MINUTE));
  if (minutes < 60) return minutes + " min";
  if (minutes < 1440) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return hours + " h" + (rest ? " " + rest + " min" : "");
  }
  const days = Math.round(milliseconds / DAY);
  return days + (days === 1 ? " dia" : " dias");
}

export function previewReviewIntervals(card, settings, now = Date.now()) {
  const { algorithm, retention } = schedulerSettings(settings);
  if (algorithm === "sm2") {
    return Object.fromEntries(SM2_RATINGS.map(({ quality }) => {
      const result = calculateSM2(card, quality, now);
      return [quality, result.interval >= 1 && Date.parse(result.nextReviewDate) - now >= 60 * MINUTE
        ? result.interval + (result.interval === 1 ? " dia" : " dias")
        : formatReviewDelay(Date.parse(result.nextReviewDate) - now)];
    }));
  }
  const scheduler = createScheduler(retention);
  const state = fsrsStateFor(card, scheduler, now);
  return Object.fromEntries(FSRS_RATINGS.map(({ quality }) => {
    const result = scheduler.next(state, new Date(now), quality).card;
    return [quality, formatReviewDelay(result.due.getTime() - now)];
  }));
}

export function calculateReview(card, quality, settings, now = Date.now()) {
  const { algorithm, retention } = schedulerSettings(settings);
  const ratings = algorithm === "fsrs" ? FSRS_RATINGS : SM2_RATINGS;
  if (!Number.isInteger(quality) || !ratings.some(item => item.quality === quality)) {
    throw new Error("Avaliação inválida para o algoritmo selecionado.");
  }
  const history = historyOf(card);
  const correct = algorithm === "fsrs" ? quality !== Rating.Again : quality >= 3;
  const totals = evaluationTotals(card);
  let result;
  if (algorithm === "sm2") {
    result = calculateSM2(card, quality, now);
  } else {
    const scheduler = createScheduler(retention);
    const state = fsrsStateFor(card, scheduler, now);
    const next = scheduler.next(state, new Date(now), quality).card;
    result = {
      ...card,
      repetitions: correct ? (card.repetitions ?? 0) + 1 : 0,
      interval: Math.max(1, next.scheduled_days),
      learningStep: next.learning_steps,
      reviewCancelled: false,
      nextReviewDate: next.due.toISOString(),
      lastReviewDate: new Date(now).toISOString(),
      fsrsState: toStoredState(next, state.reps + 1),
      fsrsRatingCounts: { ...card.fsrsRatingCounts, [quality]: (card.fsrsRatingCounts?.[quality] ?? 0) + 1 },
    };
  }
  const event = [now, algorithm, quality, Date.parse(result.nextReviewDate)];
  return {
    ...result, reviewAlgorithm: algorithm,
    metricsLastReviewDate: result.lastReviewDate,
    reviewHistory: [...history, event].sort((a, b) => a[0] - b[0]),
    ...(Array.isArray(card.schedulerHistory) && { schedulerHistory: [...historyOf(card, true), event].sort((a,b) => a[0] - b[0]) }),
    correctReviews: totals.correct + Number(correct),
    incorrectReviews: totals.incorrect + Number(!correct),
  };
}

const recallScheduler = createScheduler(90);

export function estimatedRecall(card, now = Date.now()) {
  if (card.reviewAlgorithm !== "fsrs" || !validFsrsState(card.fsrsState) ||
      Date.parse(card.fsrsState.last_review) !== Date.parse(card.lastReviewDate) ||
      Date.parse(card.fsrsState.last_review) > now) return null;
  const { version, historyLength, ...state } = card.fsrsState;
  const probability = recallScheduler.get_retrievability(state, new Date(now), false);
  return Number.isFinite(probability) && probability >= 0 && probability <= 1 ? probability : null;
}
