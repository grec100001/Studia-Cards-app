// Collections are separate for signed-in accounts and anonymous study.
// The old shared copy remains readable only by its recorded owner, or the
// guest profile when it has no recorded owner. This avoids duplicating large
// collections during migration or deleting the only copy.
const LEGACY_COLLECTION = "flashcard-app-collection";
const LEGACY_BASE = "cards-sync-base:cards";
const LEGACY_CARDS = "flashcard-app-cards";
const LEGACY_DECKS = "flashcard-app-decks";
export const DEFAULT_DECK_ID = "geral";

export function collectionKey(uid) {
  return LEGACY_COLLECTION + ":" + (uid ? "user:" + encodeURIComponent(uid) : "guest");
}

function readJson(storage, key) {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
}

function legacyOwnerId(storage) {
  try {
    const raw = storage.getItem(LEGACY_BASE);
    if (raw === null) return null;
    const marker = JSON.parse(raw);
    return typeof marker?.uid === "string" && marker.uid ? marker.uid : undefined;
  } catch { return undefined; }
}

function emptyCollection() {
  return { decks: [{ id: DEFAULT_DECK_ID, name: "Geral", createdAt: 0 }], cards: [] };
}

function validCollection(value) {
  return Array.isArray(value?.decks) && value.decks.length > 0 && Array.isArray(value.cards);
}

export function readLocalCollection(storage, uid) {
  const scoped = readJson(storage, collectionKey(uid));
  if (validCollection(scoped)) return scoped;

  const legacyOwner = legacyOwnerId(storage);
  if (legacyOwner !== (uid || null)) return emptyCollection();

  const legacy = readJson(storage, LEGACY_COLLECTION);
  if (validCollection(legacy)) return legacy;

  const oldDecks = readJson(storage, LEGACY_DECKS);
  const decks = Array.isArray(oldDecks) && oldDecks.length ? oldDecks : emptyCollection().decks;
  const oldCards = readJson(storage, LEGACY_CARDS);
  const cards = Array.isArray(oldCards) ? oldCards.map(card => ({
    ...card, deckId: card.deckId || decks[0].id,
  })) : [];
  return { decks, cards };
}

export function writeLocalCollection(storage, uid, collection) {
  const key = collectionKey(uid);
  const data = JSON.stringify(collection);
  const legacyOwner = legacyOwnerId(storage);
  const legacy = readJson(storage, LEGACY_COLLECTION);
  const ownsLegacy = legacyOwner === (uid || null) && validCollection(legacy);
  const hasScoped = validCollection(readJson(storage, key));
  try {
    storage.setItem(key, data);
  } catch (error) {
    // Near the storage quota, an account's existing legacy slot can still
    // safely be updated without duplicating its contents into a second slot.
    if (!ownsLegacy || hasScoped || error?.name !== "QuotaExceededError") throw error;
    storage.setItem(LEGACY_COLLECTION, data);
    return;
  }
  // Once the scoped write is durable, remove only the now-redundant shared
  // version owned by this same profile. Never remove another account's data.
  if (ownsLegacy) {
    try { storage.removeItem(LEGACY_COLLECTION); } catch { /* scoped copy is intact */ }
  }
}

export function isCollectionStorageEvent(storage, key, uid) {
  if (key === collectionKey(uid)) return true;
  return key === LEGACY_COLLECTION &&
    legacyOwnerId(storage) === (uid || null) &&
    !validCollection(readJson(storage, collectionKey(uid)));
}
