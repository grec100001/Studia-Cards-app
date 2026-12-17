import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { calculateSM2, getDueCards } from "../utils/sm2";
import FlashCard from "../components/FlashCard";
import RatingButtons from "../components/RatingButtons";
import { useCards } from "../hooks/useCards";

export default function Study({ topic }) {
  const { cards: allCards, decks, updateCard } = useCards();
  const cards = topic ? allCards.filter(card => card.afnTopic?.id === topic.id ||
    card.afnTopic?.id?.startsWith?.(topic.id + "~")) : allCards;
  const createUrl = topic ? "/?" + new URLSearchParams({afn: topic.id, tema: topic.label}) : "/create";
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDeck = searchParams.get("deck") || "all";
  const [selectedDeckId, setSelectedDeckId] = useState(() => {
    if (initialDeck === "all") return "all";
    return decks.some((d) => d.id === initialDeck) ? initialDeck : "all";
  });
  useEffect(() => {
    if (!searchParams.get("deck")) { setSelectedDeckId("all"); setActiveId(null); setFlipped(false); }
  }, [searchParams]);
  const [now, setNow] = useState(Date.now);
  const [activeId, setActiveId] = useState(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [flipped, setFlipped] = useState(false);


  const deckMap = Object.fromEntries(decks.map((d) => [d.id, d]));

  function handleSelectDeck(deckId) {
    setSelectedDeckId(deckId);
    setActiveId(null);
    setFlipped(false);

    if (deckId === "all") {
      setSearchParams({});
    } else {
      setSearchParams({ deck: deckId });
    }
  }

  if (cards.length === 0) {
    return (
      <div className="text-center py-24">
        <p className="text-gray-400 text-lg">{topic ? "Sem cartões para " + topic.label : "Nenhum card criado ainda."}</p>
        <Link to={createUrl} className="text-indigo-400 underline mt-2 inline-block">
          Criar meu primeiro card →
        </Link>
      </div>
    );
  }

  const scopedCards =
    selectedDeckId === "all"
      ? cards
      : cards.filter((c) => c.deckId === selectedDeckId);
  const dueCards = getDueCards(scopedCards);

  const deckSelector = topic ? (
    <div className="text-center break-words">
      <p>{topic.label}</p>
      <Link className="underline" to={createUrl}>Criar outro cartão</Link>
    </div>
  ) : (
    <div className="flex items-center justify-center gap-2 flex-wrap">
      <label className="text-sm text-gray-400">Estudando:</label>
      <select
        value={selectedDeckId}
        onChange={(e) => handleSelectDeck(e.target.value)}
        className="bg-gray-900 border border-gray-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
      >
        <option value="all">
          Todos os decks ({getDueCards(cards).length} pendentes)
        </option>
        {decks.map((deck) => {
          const count = getDueCards(
            cards.filter((c) => c.deckId === deck.id)
          ).length;
          return (
            <option key={deck.id} value={deck.id}>
              {deck.name} ({count} {count === 1 ? "pendente" : "pendentes"})
            </option>
          );
        })}
      </select>
    </div>
  );

  if (scopedCards.length === 0) {
    const activeDeckName = deckMap[selectedDeckId]?.name || "selecionado";
    return (
      <div className="flex flex-col items-center gap-8 py-12">
        {deckSelector}
        <div className="text-center py-12">
          <p className="text-gray-400 text-lg">
            Nenhum card no deck "{activeDeckName}" ainda.
          </p>
          <Link to={createUrl} className="text-indigo-400 underline mt-2 inline-block">
            Criar card para este deck →
          </Link>
        </div>
      </div>
    );
  }

  if (dueCards.length === 0) {
    const next = Math.min(...scopedCards.map(c => Date.parse(c.nextReviewDate)).filter(t => t > now));
    const seconds = Math.max(0, Math.ceil((next - now) / 1000));
    const soon = Number.isFinite(next) && seconds < 3600;
    return (
      <div className="flex flex-col items-center gap-8 py-12">
        {deckSelector}
        <div className="text-center py-12">
          <div className="text-6xl mb-4">🎉</div>
          <h2 className="text-2xl font-bold text-white mb-2">{soon ? "Aguardando revisão" : "Sessão concluída!"}</h2>
          <p className="text-gray-400">
            {soon ? "Próximo cartão em " + Math.floor(seconds / 60) + " min " + (seconds % 60) + " s. Ele aparecerá automaticamente." : Number.isFinite(next) ? "Próxima revisão: " + new Date(next).toLocaleString("pt-BR") : "Nenhum cartão pendente neste filtro."}
          </p>
        </div>
      </div>
    );
  }

  const currentCard = dueCards.find(c => c.id === activeId) || dueCards[0];
  const currentDeck = deckMap[currentCard.deckId] || decks[0];

  function handleRate(quality) {
    const updated = calculateSM2(currentCard, quality);
    updateCard(updated);
    setFlipped(false);
    setActiveId(null);
  }

  return (
    <div className="flex flex-col items-center gap-8">
      {deckSelector}

      <div className="flex items-center gap-3 text-sm text-gray-500">
        <span>
          {dueCards.length} {dueCards.length === 1 ? "cartão pendente" : "cartões pendentes"}
        </span>
        {currentDeck && (
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-300 border border-gray-700">
            🗂️ {currentDeck.name}
          </span>
        )}
      </div>

      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(220px,300px)] gap-6 items-start">
      <div className="min-w-0 flex flex-col items-center gap-6">
      <FlashCard
        card={currentCard}
        flipped={flipped}
        onFlip={() => { setActiveId(currentCard.id); setFlipped(!flipped); }}
      />

      {flipped ? (
        <RatingButtons card={currentCard} onRate={handleRate} />
      ) : (
        <button
          onClick={() => { setActiveId(currentCard.id); setFlipped(true); }}
          className="bg-indigo-600 hover:bg-indigo-500 text-on-accent font-semibold px-10 py-3 rounded-xl transition-colors"
        >
          Ver resposta
        </button>
      )}
      </div>
      <aside className={`min-w-0 w-full rounded-xl border border-gray-700 bg-gray-900 p-4 flex flex-col gap-2 ${currentCard.imageDataUrl ? "lg:h-[25rem]" : "lg:h-80"}`}>
        <label htmlFor="card-notes" className="block text-white font-semibold mb-2">Observações</label>
        <textarea id="card-notes" key={currentCard.id} value={currentCard.notes ?? ""}
          onChange={e => { setActiveId(currentCard.id); updateCard({...currentCard, notes: e.target.value}); }}
          rows={7} placeholder="Anote dúvidas, exemplos ou dicas deste cartão..."
          className="w-full resize-y lg:resize-none lg:flex-1 lg:min-h-0 rounded-lg border border-gray-700 bg-gray-950 p-3 text-sm text-white" />
        <p className="text-xs text-gray-400 mt-2">Anotação individual do cartão, salva automaticamente na coleção.</p>
      </aside>
      </div>
    </div>
  );
}
