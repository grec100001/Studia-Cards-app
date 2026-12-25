import { setDeckFolder, removeDeckFolder } from "../utils/deckFolders";
import { resetCollectionProgress } from "../utils/resetProgress";
import { schedulerSettings, isSchedulerSettings } from "../utils/schedulerData";
import { createClient } from "@supabase/supabase-js";
import { AUTH_STORAGE_KEY, readOfflineIdentity } from "../utils/offlineIdentity";
import { createContext, createElement, useContext, useEffect, useRef, useState } from "react";
import { mergeCollections, createCollectionBackup, readCollectionBackup } from "../utils/collectionBackup";
import { isCollectionStorageEvent, readLocalCollection, writeLocalCollection, DEFAULT_DECK_ID } from "../utils/collectionStorage";
export { DEFAULT_DECK_ID };

const CardsContext = createContext(null);
let activeAccount = typeof navigator !== "undefined" && navigator.onLine === false
  ? readOfflineIdentity(localStorage)?.id || null : null;
const unsavedCollections = new Map();

function loadCollection() {
  return readLocalCollection(localStorage, activeAccount);
}

function selectAccount(uid) {
  uid = uid || null;
  if (uid === activeAccount) return;
  activeAccount = uid;
  window.dispatchEvent(new Event("studia-account-changed"));
}

export function CardsProvider({ children }) {
  const [collection, setCollection] = useState(() => unsavedCollections.get(activeAccount) ?? loadCollection());
  const [storageError, setStorageError] = useState(() => unsavedCollections.has(activeAccount));
  const [accountScope, setAccountScope] = useState(() => activeAccount);
  const current = useRef(collection);
  const { cards, decks, folders = [] } = collection;

  // Keep tabs in the same account up to date; ignore other accounts.
  useEffect(() => {
    function refresh(event) {
      if (!isCollectionStorageEvent(localStorage, event.key, activeAccount) || !event.newValue || storageError) return;
      const next = loadCollection();
      current.current = next;
      setCollection(next);
    }
    function onAccountChanged() {
      const next = unsavedCollections.get(activeAccount) ?? loadCollection();
      current.current = next;
      setAccountScope(activeAccount);
      setStorageError(unsavedCollections.has(activeAccount));
      setCollection(next);
    }
    window.addEventListener("storage", refresh);
    window.addEventListener("studia-account-changed", onAccountChanged);
    if (accountScope !== activeAccount) onAccountChanged();
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("studia-account-changed", onAccountChanged);
    };
  }, [storageError, accountScope]);

  function saveCollection(next, requirePersistence = false) {
    // An async import or old dialog must never write into a different account.
    if (accountScope !== activeAccount) throw new Error("A conta mudou. Repita a operação na conta atual.");
    try {
      writeLocalCollection(localStorage, accountScope, next);
      unsavedCollections.delete(accountScope);
      setStorageError(false);
      window.dispatchEvent(new Event("studia-collection-saved"));
    } catch {
      if (requirePersistence) {
        throw new Error("Não foi possível salvar a cópia neste navegador. Verifique o espaço disponível.");
      }
      unsavedCollections.set(accountScope, next);
      setStorageError(true);
    }
    current.current = next;
    setCollection(next);
  }

  function setSchedulerSettings(settings) {
    if (!isSchedulerSettings(settings)) throw new Error("Configuração de revisão inválida.");
    saveCollection({ ...current.current, schedulerSettings: schedulerSettings(settings) }, true);
  }

  function resetProgress(selection) {
    saveCollection(resetCollectionProgress(current.current, selection), true);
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
    const added = { cards: next.cards.length - data.cards.length, decks: next.decks.length - data.decks.length,
      folders: (next.folders ?? []).length - (data.folders ?? []).length };
    if (added.cards || added.decks || added.folders || next.decks.some(deck =>
      deck.folderId !== data.decks.find(old => old.id === deck.id)?.folderId)) saveCollection(next, true);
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

  function createFolder(name) {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const folder = { id: "folder-" + crypto.randomUUID(), name: trimmed, createdAt: Date.now() };
    const data = current.current;
    saveCollection({ ...data, folders: [...(data.folders ?? []), folder] });
    return folder;
  }
  function renameFolder(id, name) {
    if (!name.trim()) return;
    const data = current.current;
    saveCollection({ ...data, folders: (data.folders ?? []).map(folder => folder.id === id ? { ...folder, name: name.trim() } : folder) });
  }
  function deleteFolder(id) {
    saveCollection(removeDeckFolder(current.current, id));
  }
  function moveDeckToFolder(deckId, folderId) {
    const next = setDeckFolder(current.current, deckId, folderId);
    if (next !== current.current) saveCollection(next);
  }

  function createDeck(name, folderId) {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const newDeck = {
      id: `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      createdAt: Date.now(),
      ...(current.current.folders?.some(folder => folder.id === folderId) && { folderId }),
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
      ...data, decks: remaining,
      cards: data.cards.map((card) => (card.deckId === deckId ? { ...card, deckId: targetDeckId } : card)),
    });
    return true;
  }

  const value = {
    cards,
    decks,
    folders, createFolder, renameFolder, deleteFolder, moveDeckToFolder,
    storageError,
    schedulerSettings: schedulerSettings(collection.schedulerSettings),
    setSchedulerSettings,
    resetProgress,
    accountScope,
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
    createClient,
    authStorageKey: AUTH_STORAGE_KEY,
    offlineIdentity: () => readOfflineIdentity(localStorage),
    home: import.meta.env.BASE_URL,
    snapshot: loadCollection,
    selectAccount,
    hasUnsaved: () => unsavedCollections.has(activeAccount),
    relevantStorageKey: (key, uid) => isCollectionStorageEvent(localStorage, key, uid),
    guestSnapshot: () => readLocalCollection(localStorage, null),
    importGuest(uid) {
      if (!uid || activeAccount !== uid) throw new Error("A conta mudou.");
      if (unsavedCollections.has(uid)) throw new Error("Exporte as alterações não salvas antes de importar.");
      const guest = readLocalCollection(localStorage, null);
      const next = mergeCollections(loadCollection(), guest);
      writeLocalCollection(localStorage, uid, next);
      window.dispatchEvent(new Event("studia-account-changed"));
      window.dispatchEvent(new Event("studia-collection-saved"));
    },
    describe: value => value.decks.length + " baralhos, " + value.cards.length + " cartões",
    apply(value, uid) {
      if (!uid || activeAccount !== uid) throw new Error("A conta mudou.");
      if (unsavedCollections.has(uid)) throw new Error("Exporte as alterações não salvas antes de receber.");
      const collection = readCollectionBackup(createCollectionBackup(value));
      writeLocalCollection(localStorage, uid, collection);
    },
  });
}
