import { useState, useEffect } from "react";

const STORAGE_KEY = "flashcard-app-cards";
const DECKS_STORAGE_KEY = "flashcard-app-decks";

export const DEFAULT_DECK_ID = "geral";

const DEFAULT_DECKS = [
  { id: DEFAULT_DECK_ID, name: "Geral", createdAt: 0 },
];

function loadDecks() {
  try {
    const saved = localStorage.getItem(DECKS_STORAGE_KEY);
    if (!saved) return DEFAULT_DECKS;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_DECKS;
  } catch {
    return DEFAULT_DECKS;
  }
}

function loadCards(fallbackDeckId) {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((card) => ({
      ...card,
      deckId: card.deckId || fallbackDeckId,
    }));
  } catch {
    return [];
  }
}

export function useCards() {
  const [decks, setDecks] = useState(() => loadDecks());
  const [cards, setCards] = useState(() => loadCards(loadDecks()[0]?.id || DEFAULT_DECK_ID));

  useEffect(() => {
    localStorage.setItem(DECKS_STORAGE_KEY, JSON.stringify(decks));
  }, [decks]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
  }, [cards]);

  function addCard(card) {
    const fallbackDeckId = decks[0]?.id || DEFAULT_DECK_ID;
    setCards((prev) => [
      ...prev,
      { ...card, deckId: card.deckId || fallbackDeckId },
    ]);
  }

  function updateCard(updatedCard) {
    setCards((prev) =>
      prev.map((c) => (c.id === updatedCard.id ? updatedCard : c))
    );
  }

  function deleteCard(id) {
    setCards((prev) => prev.filter((c) => c.id !== id));
  }

  function moveCardToDeck(cardId, deckId) {
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, deckId } : c))
    );
  }

  function createDeck(name) {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const newDeck = {
      id: `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      createdAt: Date.now(),
    };
    setDecks((prev) => [...prev, newDeck]);
    return newDeck;
  }

  function renameDeck(deckId, newName) {
    const trimmed = newName.trim();
    if (!trimmed) return false;
    setDecks((prev) =>
      prev.map((d) => (d.id === deckId ? { ...d, name: trimmed } : d))
    );
    return true;
  }

  function deleteDeck(deckId) {
    if (decks.length <= 1) return false;
    const remaining = decks.filter((d) => d.id !== deckId);
    const targetDeckId = remaining[0]?.id || DEFAULT_DECK_ID;

    setDecks(remaining);
    setCards((prev) =>
      prev.map((c) => (c.deckId === deckId ? { ...c, deckId: targetDeckId } : c))
    );
    return true;
  }

  return {
    cards,
    decks,
    addCard,
    updateCard,
    deleteCard,
    moveCardToDeck,
    createDeck,
    renameDeck,
    deleteDeck,
  };
}
