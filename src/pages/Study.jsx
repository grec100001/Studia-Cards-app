import { deckDisplayName } from "../utils/deckFolders";
import { useStudyWakeLock } from "../hooks/useStudyWakeLock";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { calculateReview } from "../utils/scheduler";
import StudyCard from "../components/StudyCard";
import { useCards } from "../hooks/useCards";

export default function Study() {
  useStudyWakeLock(true);
  const { cards, decks, folders, updateCard, schedulerSettings } = useCards();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDeck = decks.find(deck => deck.id === searchParams.get("deck"));
  const scopedCards = selectedDeck ? cards.filter(card => card.deckId === selectedDeck.id) : cards;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full items-center justify-center gap-2 flex-wrap">
        <Link to="/decks" className="mr-auto rounded-lg border border-gray-700 px-3 py-2 text-sm text-gray-300 hover:text-white">← Sair do estudo</Link>
        <label htmlFor="study-deck" className="text-sm text-gray-400">Estudando:</label>
        <select
          id="study-deck"
          value={selectedDeck?.id ?? "all"}
          onChange={e => setSearchParams(e.target.value === "all" ? {} : { deck: e.target.value })}
          className="max-w-full bg-gray-900 border border-gray-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
        >
          <option value="all">Todos os decks ({cards.length} cartões)</option>
          {decks.map(deck => (
            <option key={deck.id} value={deck.id}>
              {deckDisplayName(deck, folders)} ({cards.filter(card => card.deckId === deck.id).length} cartões)
            </option>
          ))}
        </select>
      </div>
      <StudySession key={selectedDeck?.id ?? "all"} cards={scopedCards} decks={decks} folders={folders} updateCard={updateCard} settings={schedulerSettings} />
    </div>
  );
}

function StudySession({ cards, decks, folders, updateCard, settings }) {
  const [completed, setCompleted] = useState(() => new Set());
  const pending = cards.filter(card => !completed.has(card.id));
  const currentCard = pending[0];
  const currentDeck = decks.find(deck => deck.id === currentCard?.deckId);

  if (!cards.length) {
    return (
      <div className="text-center py-6">
        <p className="text-gray-400 text-lg">Nenhum cartão neste baralho ainda.</p>
        <Link to="/create" className="text-indigo-400 underline mt-2 inline-block">Criar cartão →</Link>
      </div>
    );
  }

  if (!currentCard) {
    return (
      <div className="text-center py-6">
        <h2 className="text-2xl font-bold text-white mb-2">Sessão concluída!</h2>
        <p className="text-gray-400">Você estudou todos os cartões deste baralho.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-5">
          <button onClick={() => setCompleted(new Set())} className="rounded-xl bg-indigo-600 px-5 py-2 text-on-accent font-medium">Estudar novamente</button>
          <Link to="/review" className="rounded-xl border border-gray-700 px-5 py-2 text-white">Ir para revisão</Link>
        </div>
      </div>
    );
  }

  function handleRate(quality) {
    updateCard(calculateReview(currentCard, quality, settings));
    setCompleted(previous => new Set([...previous, currentCard.id]));
  }

  return (
    <>
      <div className="flex items-center gap-3 text-sm text-gray-400">
        <span>Cartão {cards.length - pending.length + 1} de {cards.length}</span>
        {currentDeck && (
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-300 border border-gray-700">🗂️ {deckDisplayName(currentDeck, folders)}</span>
        )}
      </div>
      <StudyCard key={currentCard.id} card={currentCard} onRate={handleRate}
        onNotesChange={notes => updateCard({ ...currentCard, notes })} />
    </>
  );
}
