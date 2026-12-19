// A preferência pertence à coleção, incluindo a conta local/na nuvem.
export const DEFAULT_SCHEDULER_SETTINGS = Object.freeze({ algorithm: "fsrs", retention: 90 });
export const FSRS_MIN_RETENTION = 70;
export const FSRS_MAX_RETENTION = 97;

export function isSchedulerSettings(value) {
  return value != null && ["sm2", "fsrs"].includes(value.algorithm) &&
    Number.isInteger(value.retention) && value.retention >= FSRS_MIN_RETENTION &&
    value.retention <= FSRS_MAX_RETENTION;
}

export function schedulerSettings(value) {
  return isSchedulerSettings(value)
    ? { algorithm: value.algorithm, retention: value.retention }
    : { ...DEFAULT_SCHEDULER_SETTINGS };
}

export const SM2_RATINGS = [
  { quality: 0, label: "Errei", emoji: "😵", color: "bg-red-700 hover:bg-red-600", description: "Não lembrei da resposta", keys: [0] },
  { quality: 2, label: "Difícil", emoji: "😓", color: "bg-orange-700 hover:bg-orange-600", description: "Só reconheci ao ver a resposta", keys: [1, 2] },
  { quality: 3, label: "Ok", emoji: "😐", color: "bg-yellow-700 hover:bg-yellow-600", description: "Acertei com esforço", keys: [3] },
  { quality: 4, label: "Fácil", emoji: "😊", color: "bg-green-700 hover:bg-green-600", description: "Acertei sem dificuldade", keys: [4] },
  { quality: 5, label: "Fácil demais", emoji: "🚀", color: "bg-teal-700 hover:bg-teal-600", description: "Lembrei imediatamente", keys: [5] },
];

export const FSRS_RATINGS = [
  { quality: 1, label: "Errei", emoji: "😵", color: "bg-red-700 hover:bg-red-600", description: "Não consegui lembrar a resposta completa", keys: [1] },
  { quality: 2, label: "Difícil", emoji: "😓", color: "bg-orange-700 hover:bg-orange-600", description: "Lembrei corretamente, mas com muito esforço", keys: [2] },
  { quality: 3, label: "Ok", emoji: "😐", color: "bg-yellow-700 hover:bg-yellow-600", description: "Lembrei corretamente, com esforço normal", keys: [3] },
  { quality: 4, label: "Fácil", emoji: "😊", color: "bg-green-700 hover:bg-green-600", description: "Lembrei imediatamente, sem dificuldade", keys: [4] },
];

export function countsForRatings(card, ratings, algorithm) {
  const counts = algorithm === "fsrs" ? card?.fsrsRatingCounts : card?.ratingCounts;
  return ratings.map(({ keys }) => keys.reduce((sum, key) => {
    const value = counts?.[key];
    return sum + (Number.isSafeInteger(value) && value >= 0 ? value : 0);
  }, 0));
}

export function evaluationTotals(card) {
  const [wrong, hard, ok, easy, veryEasy] = countsForRatings(card, SM2_RATINGS, "sm2");
  const [again, fsrsHard, good, fsrsEasy] = countsForRatings(card, FSRS_RATINGS, "fsrs");
  return {
    correct: Math.max(card.correctReviews ?? 0, ok + easy + veryEasy + fsrsHard + good + fsrsEasy),
    incorrect: Math.max(card.incorrectReviews ?? 0, wrong + hard + again),
  };
}

// Evento compacto: [instante real em ms, algoritmo, nota original, próxima data (ms)].
// Avaliações antigas sem data nunca são inventadas.
export function validReviewEvent(event) {
  return Array.isArray(event) && [3, 4].includes(event.length) &&
    (event.length === 3 || (Number.isSafeInteger(event[3]) && event[3] > event[0] && event[3] <= 8640000000000000)) &&
    Number.isSafeInteger(event[0]) && event[0] > 0 && event[0] <= 8640000000000000 &&
    Number.isInteger(event[2]) && (event[1] === "sm2" ? event[2] >= 0 && event[2] <= 5 :
      event[1] === "fsrs" && event[2] >= 1 && event[2] <= 4);
}

export function validFsrsState(state) {
  return state && state.version === 6 &&
    [state.due, state.last_review].every(value => typeof value === "string" && Number.isFinite(Date.parse(value))) &&
    Number.isFinite(state.stability) && state.stability > 0 && state.stability <= 36500 &&
    Number.isFinite(state.difficulty) && state.difficulty >= 1 && state.difficulty <= 10 &&
    [state.elapsed_days, state.scheduled_days, state.reps, state.lapses, state.learning_steps, state.historyLength]
      .every(value => Number.isSafeInteger(value) && value >= 0) &&
    [1, 2, 3].includes(state.state);
}

export function eventRating(event) {
  const algorithm = event[1];
  const group = (algorithm === "fsrs" ? FSRS_RATINGS : SM2_RATINGS).find(r => r.keys.includes(event[2]));
  return { label: group?.label ?? "—", correct: algorithm === "fsrs" ? event[2] !== 1 : event[2] >= 3 };
}
