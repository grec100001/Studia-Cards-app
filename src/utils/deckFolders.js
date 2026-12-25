// Folders hold deck references; card IDs, scheduling and statistics never change.
export function setDeckFolder(collection, deckId, folderId) {
  if (folderId && !(collection.folders ?? []).some(folder => folder.id === folderId)) return collection;
  if (!collection.decks.some(deck => deck.id === deckId)) return collection;
  return { ...collection, decks: collection.decks.map(deck => {
    if (deck.id !== deckId) return deck;
    const { folderId: previous, ...rest } = deck;
    return folderId ? { ...rest, folderId } : rest;
  }) };
}
export function removeDeckFolder(collection, folderId) {
  return {
    ...collection,
    folders: (collection.folders ?? []).filter(folder => folder.id !== folderId),
    decks: collection.decks.map(deck => {
      if (deck.folderId !== folderId) return deck;
      const { folderId: previous, ...rest } = deck;
      return rest;
    }),
  };
}

export function deckDisplayName(deck, folders = []) {
  const folder = folders.find(item => item.id === deck.folderId);
  return folder ? `${folder.name} / ${deck.name}` : deck.name;
}
