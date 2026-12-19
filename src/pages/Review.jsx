import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCards } from "../hooks/useCards";
import { calculateReview } from "../utils/scheduler";
import { cancelReview, getDueCards, rescheduleReview, REVIEW_DELAY_OPTIONS } from "../utils/sm2";
import StudyCard from "../components/StudyCard";
import ReviewForecast from "../components/ReviewForecast";

function ReviewActions({ card, onDelay, onCancel }) {
  const [minutes, setMinutes] = useState("10");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Novo prazo de revisão" value={minutes} onChange={e => setMinutes(e.target.value)}
        className="rounded-lg border border-gray-700 bg-gray-950 px-2 py-2 text-sm text-white">
        {REVIEW_DELAY_OPTIONS.map(option => <option key={option.minutes} value={option.minutes}>{option.label}</option>)}
      </select>
      <button type="button" onClick={() => onDelay(card, Number(minutes))}
        className="rounded-lg border border-indigo-500 px-3 py-2 text-sm text-indigo-300 hover:bg-indigo-950">Adiar</button>
      <button type="button" onClick={() => onCancel(card)}
        className="rounded-lg border border-gray-700 px-3 py-2 text-sm text-red-400 hover:bg-gray-800">Cancelar revisão</button>
    </div>
  );
}

export default function Review({ topic }) {
  const { cards, decks, updateCard, schedulerSettings } = useCards();
  const [params, setParams] = useSearchParams();
  const [now, setNow] = useState(Date.now);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("focus", tick); };
  }, []);

  const scopedCards = topic ? cards.filter(card => card.afnTopic?.id === topic.id ||
    card.afnTopic?.id?.startsWith(topic.id + "~")) : cards;
  const due = getDueCards(scopedCards, now).sort((a, b) => Date.parse(a.nextReviewDate) - Date.parse(b.nextReviewDate));
  const groups = decks.map(deck => ({ ...deck, cards: due.filter(card => card.deckId === deck.id) })).filter(deck => deck.cards.length);
  const selectedDeckId = params.get("deck");
  const selectedCardId = params.get("card");
  const selectedDeck = groups.find(deck => deck.id === selectedDeckId);
  const currentCard = selectedCardId !== null
    ? due.find(card => String(card.id) === selectedCardId)
    : selectedDeck?.cards[0];
  const reviewing = selectedCardId !== null || selectedDeckId !== null;

  function selectReview(deckId, cardId) {
    if (deckId != null || cardId != null) setFeedback("");
    const next = new URLSearchParams(params);
    next.delete("deck");
    next.delete("card");
    if (deckId != null) next.set("deck", deckId);
    if (cardId != null) next.set("card", String(cardId));
    setParams(next);
  }

  function finishCard() {
    // Individual review returns to the original groups. Deck review progresses automatically.
    if (selectedCardId !== null) selectReview(null, null);
  }

  function handleDelay(card, minutes) {
    updateCard(rescheduleReview(card, minutes));
    setFeedback("Revisão adiada por " + REVIEW_DELAY_OPTIONS.find(option => option.minutes === minutes).label + ".");
    finishCard();
  }

  function handleCancel(card) {
    if (!window.confirm("Cancelar a revisão deste cartão? O cartão, as observações e o histórico serão mantidos. Uma nova avaliação em Estudar voltará a programar a revisão.")) return;
    updateCard(cancelReview(card));
    setFeedback("Revisão cancelada. O cartão continua no baralho original.");
    finishCard();
  }

  function handleRate(quality) {
    updateCard(calculateReview(currentCard, quality, schedulerSettings));
    if (selectedCardId !== null) {
      setFeedback("Avaliação salva. A próxima revisão foi programada.");
    } else if (selectedDeck?.cards.length === 1) {
      setFeedback("Revisão do baralho concluída. Avaliações salvas e próximas revisões programadas.");
    } else {
      setFeedback("");
    }
    finishCard();
  }

  return (
    <div className="studia-review space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="studia-page-title text-2xl font-bold text-white">Revisão</h2>
          <p className="mt-1 text-sm text-gray-400">{topic ? topic.label + " · " : ""}{due.length} {due.length === 1 ? "cartão pendente" : "cartões pendentes"} agora</p>
        </div>
        {reviewing && <button onClick={() => selectReview(null, null)} className="rounded-lg border border-gray-700 px-4 py-2 text-sm text-white">← Voltar às revisões</button>}
      </header>
      {!reviewing && <ReviewForecast cards={scopedCards} now={now} />}
      {feedback && <p role="status" className="rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-sm text-gray-300">{feedback}</p>}

      {reviewing && currentCard ? (
        <div className="flex flex-col items-center gap-4">
          <p className="text-sm text-gray-400">{decks.find(deck => deck.id === currentCard.deckId)?.name}{selectedDeck && selectedCardId === null ? ` · ${selectedDeck.cards.length} pendente(s)` : ""}</p>
          <StudyCard key={currentCard.id} card={currentCard} onRate={handleRate}
            onNotesChange={notes => updateCard({ ...currentCard, notes })} />
          <ReviewActions key={"actions-" + currentCard.id} card={currentCard} onDelay={handleDelay} onCancel={handleCancel} />
        </div>
      ) : reviewing ? (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5 text-center">
          <h3 className="text-lg font-semibold text-white">Nenhuma revisão pendente neste filtro.</h3>
          <button onClick={() => selectReview(null, null)} className="mt-3 text-indigo-400 underline">Voltar aos baralhos</button>
        </div>
      ) : !groups.length ? (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5 text-center">
          <h3 className="text-lg font-semibold text-white">Você está em dia!</h3>
          <p className="mt-2 text-sm text-gray-400">Os cartões aparecerão aqui quando chegar o horário da revisão.</p>
          <Link to="/study" className="mt-4 inline-block rounded-lg bg-indigo-600 px-5 py-2 text-on-accent">Estudar qualquer baralho</Link>
        </div>
      ) : groups.map(deck => (
        <section key={deck.id} className="rounded-xl border border-gray-800 bg-gray-900 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <div>
              <h3 className="text-lg font-semibold text-white break-words">{deck.name}</h3>
              <p className="text-sm text-gray-400">{deck.cards.length} {deck.cards.length === 1 ? "revisão pendente" : "revisões pendentes"}</p>
            </div>
            <button onClick={() => selectReview(deck.id, null)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-on-accent">Revisar baralho</button>
          </div>
          <ul className="divide-y divide-gray-800">
            {deck.cards.map(card => (
              <li key={card.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1 basis-52">
                  <button onClick={() => selectReview(null, card.id)} className="block max-w-full break-words text-left font-medium text-white hover:text-indigo-400">{card.front || "Cartão com imagem"}</button>
                  <p className="mt-1 text-xs text-gray-400">Agendada para {new Date(card.nextReviewDate).toLocaleString("pt-BR")}</p>
                </div>
                <button onClick={() => selectReview(null, card.id)} className="rounded-lg border border-indigo-500 px-3 py-2 text-sm text-indigo-300 hover:bg-indigo-950">Revisar</button>
                <ReviewActions card={card} onDelay={handleDelay} onCancel={handleCancel} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
