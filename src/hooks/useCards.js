import { createContext, createElement, useContext, useEffect, useRef, useState } from "react";
import { mergeCollections, createCollectionBackup, readCollectionBackup } from "../utils/collectionBackup";

const COLLECTION_STORAGE_KEY = "flashcard-app-collection";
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

const CardsContext = createContext(null);

function loadCollection() {
  try {
    const saved = JSON.parse(localStorage.getItem(COLLECTION_STORAGE_KEY));
    if (Array.isArray(saved?.decks) && saved.decks.length && Array.isArray(saved.cards)) return saved;
  } catch {
    // Use the original storage format if the collection cannot be read.
  }
  const decks = loadDecks();
  return { decks, cards: loadCards(decks[0].id) };
}

export function CardsProvider({ children }) {
  const [collection, setCollection] = useState(loadCollection);
  const [storageError, setStorageError] = useState(false);
  const current = useRef(collection);
  const { cards, decks } = collection;

  // Map links may open a second tab. Keep both collections current.
  useEffect(() => {
    function refresh(event) {
      if (event.key !== COLLECTION_STORAGE_KEY || !event.newValue || storageError) return;
      const next = loadCollection();
      current.current = next;
      setCollection(next);
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [storageError]);

  function saveCollection(next, requirePersistence = false) {
    try {
      localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(next));
      setStorageError(false);
      window.dispatchEvent(new Event("studia-collection-saved"));
    } catch {
      if (requirePersistence) {
        throw new Error("Não foi possível salvar a cópia neste navegador. Verifique o espaço disponível.");
      }
      setStorageError(true);
    }
    current.current = next;
    setCollection(next);
  }

  function setCards(update) {
    const data = current.current;
    saveCollection({ ...data, cards: update(data.cards) });
  }

  function setDecks(update) {
    const data = current.current;
    saveCollection({ ...data, decks: update(data.decks) });
  }

  function importCollection(backup) {
    const data = current.current;
    const next = mergeCollections(data, backup);
    const added = { cards: next.cards.length - data.cards.length, decks: next.decks.length - data.decks.length };
    if (added.cards || added.decks) saveCollection(next, true);
    return added;
  }

  function addCards(newCards) {
    const fallbackDeckId = current.current.decks[0]?.id || DEFAULT_DECK_ID;
    setCards((prev) => [
      ...prev,
      ...newCards.map((card) => ({ ...card, deckId: card.deckId || fallbackDeckId })),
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
    const data = current.current;
    if (data.decks.length <= 1) return false;
    const remaining = data.decks.filter((deck) => deck.id !== deckId);
    const targetDeckId = remaining[0]?.id || DEFAULT_DECK_ID;

    saveCollection({
      decks: remaining,
      cards: data.cards.map((card) => (card.deckId === deckId ? { ...card, deckId: targetDeckId } : card)),
    });
    return true;
  }

  const value = {
    cards,
    decks,
    storageError,
    importCollection,
    addCards,
    updateCard,
    deleteCard,
    moveCardToDeck,
    createDeck,
    renameDeck,
    deleteDeck,
  };
  return createElement(CardsContext.Provider, { value }, children);
}

export function useCards() {
  return useContext(CardsContext);
}

// Keep Cards separate from the maps. Only sync the validated collection.
if (typeof window !== "undefined" && window.iniciarConta) {
  window.iniciarConta({
    app: "cards",
    home: import.meta.env.BASE_URL,
    snapshot: loadCollection,
    describe: value => value.decks.length + " baralhos, " + value.cards.length + " cartões",
    apply(value) {
      const collection = readCollectionBackup(createCollectionBackup(value));
      localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(collection));
    },
  });
}
