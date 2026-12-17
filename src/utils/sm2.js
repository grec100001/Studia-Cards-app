/**
 * Algoritmo SM-2 (SuperMemo 2)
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
export function calculateSM2(card, quality) {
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
    interval = Math.max(10, interval);
  }
  // Preserve longer mature-card intervals and avoid shrinking after early graduation.
  if (!shortMinutes && quality >= 4 && (card.repetitions ?? 0) > 0) interval = Math.max(interval, (card.interval ?? 1) + 1);
  if (quality === 3) interval = 1;
  const nextReviewDate = new Date();
  if (shortMinutes) nextReviewDate.setTime(nextReviewDate.getTime() + shortMinutes * 60000);
  else nextReviewDate.setDate(nextReviewDate.getDate() + interval);

  return {
    ...card,
    repetitions,
    learningStep: 0,
    easeFactor: parseFloat(easeFactor.toFixed(2)),
    interval,
    nextReviewDate: nextReviewDate.toISOString(),
    lastReviewDate: new Date().toISOString(),
    ratingCounts: { ...card.ratingCounts, [quality]: (card.ratingCounts?.[quality] ?? 0) + 1 },
    correctReviews: (card.correctReviews ?? 0) + Number(correct),
    incorrectReviews: (card.incorrectReviews ?? 0) + Number(!correct),
  };
}

/**
 * Verifica se um card está pronto para revisão hoje
 */
export function isDueForReview(card) {
  if (!card.nextReviewDate) return true;
  return new Date(card.nextReviewDate) <= new Date();
}

/**
 * Filtra os cards devidos para revisão hoje
 */
export function getDueCards(cards) {
  return cards.filter(isDueForReview);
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
