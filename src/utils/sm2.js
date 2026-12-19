/**
 * Modelo híbrido de revisão: SM-2 (SuperMemo 2) adaptado e etapas de aprendizagem.
 * Calcula o próximo intervalo de revisão com base na nota do usuário.
 *
 * @param {Object} card - O card atual com seus metadados de repetição
 * @param {number} quality - Nota do usuário (0 a 5):
 *   5 = resposta perfeita
 *   4 = resposta correta após hesitação
 *   3 = resposta correta com dificuldade
 *   2 = resposta errada, mas ao ver a resposta, lembrou
 *   1 = resposta errada, resposta foi difícil de lembrar
 *   0 = resposta errada, não lembrou de forma alguma
 * @returns {Object} - Card atualizado com novos valores de repetição
 */
export function calculateSM2(card, quality, now = Date.now()) {
  // Validação
  if (quality < 0 || quality > 5) {
    throw new Error("A qualidade deve ser entre 0 e 5");
  }

  let { repetitions = 0, easeFactor = 2.5, interval = 1 } = card;

  const correct = quality >= 3;
  if (correct) {
    // Resposta correta: avança no intervalo
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
  } else {
    // Resposta errada: reinicia
    repetitions = 0;
    interval = 1;
  }

  // Atualiza o fator de facilidade (EF)
  easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));

  // EF nunca deve ser menor que 1.3
  if (easeFactor < 1.3) easeFactor = 1.3;

  // Etapas curtas antes de entrar (ou voltar) ao ciclo SM-2.
  const shortMinutes = quality === 0 ? 1 : quality < 3 ? 10 : 0;
  if (shortMinutes) {
    repetitions = 0;
    interval = 1;
  } else if (quality === 5) {
    interval = Math.max(30, interval);
  } else if (quality === 4) {
    // Fácil sempre agenda a próxima revisão para daqui a 10 dias.
    interval = 10;
  }
  // Fácil demais mantém os intervalos adaptativos e evita regressão.
  if (quality === 5 && (card.repetitions ?? 0) > 0) interval = Math.max(interval, (card.interval ?? 1) + 1);
  if (quality === 3) interval = 1;
  const nextReviewDate = new Date(now);
  if (shortMinutes) nextReviewDate.setTime(nextReviewDate.getTime() + shortMinutes * 60000);
  else nextReviewDate.setDate(nextReviewDate.getDate() + interval);

  return {
    ...card,
    repetitions,
    learningStep: 0,
    reviewCancelled: false,
    easeFactor: parseFloat(easeFactor.toFixed(2)),
    interval,
    nextReviewDate: nextReviewDate.toISOString(),
    lastReviewDate: new Date(now).toISOString(),
    ratingCounts: { ...card.ratingCounts, [quality]: (card.ratingCounts?.[quality] ?? 0) + 1 },
    correctReviews: (card.correctReviews ?? 0) + Number(correct),
    incorrectReviews: (card.incorrectReviews ?? 0) + Number(!correct),
  };
}

// Compartilhado pela fila e pelas estatísticas, inclusive para dados antigos.
export function hasStudyHistory(card) {
  return Number.isFinite(Date.parse(card.lastReviewDate)) ||
    (card.repetitions ?? 0) > 0 ||
    (card.correctReviews ?? 0) + (card.incorrectReviews ?? 0) > 0 ||
    Object.values(card.ratingCounts ?? {}).some(count => count > 0);
}

// Novos cartões entram na fila somente depois da primeira avaliação.
export function isDueForReview(card, now = Date.now()) {
  const scheduled = Date.parse(card.nextReviewDate);
  return !card.reviewCancelled && hasStudyHistory(card) &&
    Number.isFinite(scheduled) && scheduled <= now;
}

export function getDueCards(cards, now = Date.now()) {
  return cards.filter(card => isDueForReview(card, now));
}

export const REVIEW_DELAY_OPTIONS = [
  { minutes: 10, label: "10 minutos" },
  { minutes: 30, label: "30 minutos" },
  { minutes: 60, label: "1 hora" },
  { minutes: 1440, label: "1 dia" },
  { minutes: 10080, label: "7 dias" },
  { minutes: 21600, label: "15 dias" },
  { minutes: 43200, label: "30 dias" },
];

export function rescheduleReview(card, minutes, now = Date.now()) {
  if (!REVIEW_DELAY_OPTIONS.some(option => option.minutes === minutes)) {
    throw new Error("Prazo de revisão inválido");
  }
  return {
    ...card,
    reviewCancelled: false,
    nextReviewDate: new Date(now + minutes * 60000).toISOString(),
  };
}

export function cancelReview(card) {
  return { ...card, reviewCancelled: true, nextReviewDate: null };
}

/**
 * Inicializa os metadados SM-2 para um card novo
 */
export function initCardSM2() {
  return {
    repetitions: 0,
    easeFactor: 2.5,
    interval: 1,
    nextReviewDate: new Date().toISOString(),
    lastReviewDate: null,
  };
}

export function reviewIntervalLabel(card, quality) {
  const next = calculateSM2(card, quality);
  const minutes = Math.round((Date.parse(next.nextReviewDate) - Date.parse(next.lastReviewDate)) / 60000);
  return minutes < 60 ? minutes + " min" : next.interval + (next.interval === 1 ? " dia" : " dias");
}

