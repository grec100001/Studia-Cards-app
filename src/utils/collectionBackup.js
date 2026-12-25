import { isSchedulerSettings, validReviewEvent, validFsrsState } from "./schedulerData.js";

const BACKUP_FORMAT = "studia-cards";
const BACKUP_VERSION = 1;

export function createCollectionBackup(collection) {
  return JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, ...collection }, null, 2);
}

export function readCollectionBackup(text) {
  const backup = JSON.parse(text);
  if (backup?.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION ||
      !Array.isArray(backup.decks) || !backup.decks.length || !Array.isArray(backup.cards)) {
    throw new Error("Selecione uma cópia de segurança do Studia Cards (.json).");
  }

  if (backup.schedulerSettings != null && !isSchedulerSettings(backup.schedulerSettings)) {
    throw new Error("A cópia de segurança contém configurações de revisão inválidas.");
  }

  const folderIds = new Set();
  if (backup.folders != null && !Array.isArray(backup.folders)) throw new Error("A cópia de segurança contém pastas inválidas.");
  for (const folder of backup.folders ?? []) {
    if (typeof folder?.id !== "string" || !folder.id || typeof folder.name !== "string" ||
        !folder.name.trim() || folderIds.has(folder.id) || ["all", "root"].includes(folder.id)) {
      throw new Error("A cópia de segurança contém pastas inválidas.");
    }
    folderIds.add(folder.id);
  }
  const deckIds = new Set();
  for (const deck of backup.decks) {
    if (typeof deck?.id !== "string" || !deck.id || typeof deck.name !== "string" ||
        !deck.name.trim() || deckIds.has(deck.id) || (deck.folderId != null && !folderIds.has(deck.folderId))) {
      throw new Error("A cópia de segurança contém baralhos inválidos.");
    }
    deckIds.add(deck.id);
  }

  const cardIds = new Set();
  for (const card of backup.cards) {
    const validId = Number.isSafeInteger(card?.id) || (typeof card?.id === "string" && card.id.length > 0);
    if (!validId || cardIds.has(String(card.id)) || !deckIds.has(card.deckId) ||
        typeof card.front !== "string" || typeof card.back !== "string" ||
        ["repetitions", "easeFactor", "interval"].some((field) =>
          card[field] != null && !Number.isFinite(card[field])
        ) ||
        ["correctReviews", "incorrectReviews"].some((field) =>
          card[field] != null && (!Number.isSafeInteger(card[field]) || card[field] < 0)
        ) ||
        ["nextReviewDate", "lastReviewDate", "metricsLastReviewDate"].some((field) =>
          card[field] != null && (typeof card[field] !== "string" || !Number.isFinite(Date.parse(card[field])))
        ) ||
        (card.ratingCounts != null && (typeof card.ratingCounts !== "object" || Array.isArray(card.ratingCounts) ||
          Object.entries(card.ratingCounts).some(([key, value]) => !/^[0-5]$/.test(key) || !Number.isSafeInteger(value) || value < 0))) ||
        (card.fsrsRatingCounts != null && (typeof card.fsrsRatingCounts !== "object" || Array.isArray(card.fsrsRatingCounts) ||
          Object.entries(card.fsrsRatingCounts).some(([key, value]) => !/^[1-4]$/.test(key) || !Number.isSafeInteger(value) || value < 0))) ||
        (card.reviewHistory != null && (!Array.isArray(card.reviewHistory) || !card.reviewHistory.every(validReviewEvent))) ||
        (card.schedulerHistory != null && (!Array.isArray(card.schedulerHistory) || !card.schedulerHistory.every(validReviewEvent))) ||
        (card.fsrsState != null && !validFsrsState(card.fsrsState)) ||
        (card.reviewAlgorithm != null && !["sm2", "fsrs"].includes(card.reviewAlgorithm)) ||
        (card.notes != null && typeof card.notes !== "string") ||
        (card.reviewCancelled != null && typeof card.reviewCancelled !== "boolean") ||
        (card.imageDataUrl != null &&
          (typeof card.imageDataUrl !== "string" || !/^data:image\/(?:jpeg|png|webp|gif);base64,/i.test(card.imageDataUrl)))) {
      throw new Error("A cópia de segurança contém cards inválidos.");
    }
    cardIds.add(String(card.id));
  }

  return { decks: backup.decks, cards: backup.cards,
    ...(backup.folders && { folders: backup.folders }),
    ...(backup.schedulerSettings && { schedulerSettings: backup.schedulerSettings }) };
}

function mergeById(existing, incoming, matches) {
  const merged = new Map(existing.map((item) => [String(item.id), item]));
  const ids = new Map();
  for (const item of incoming) {
    let id = item.id;
    let suffix = 0;
    while (merged.has(String(id)) && !matches(merged.get(String(id)), item)) {
      suffix += 1;
      id = `${item.id}-import-${suffix}`;
    }
    if (!merged.has(String(id))) merged.set(String(id), { ...item, id });
    ids.set(item.id, id);
  }
  return { items: [...merged.values()], ids };
}

export function mergeCollections(current, backup) {
  const folders = mergeById(current.folders ?? [], backup.folders ?? [], (a, b) =>
    a.name === b.name || (a.createdAt === b.createdAt && a.createdAt > 0)
  );
  const incomingDecks = backup.decks.map(deck => {
    const { folderId, ...rest } = deck;
    const mapped = folders.ids.get(folderId);
    return mapped ? { ...rest, folderId: mapped } : rest;
  });
  const decks = mergeById(current.decks, incomingDecks, (a, b) =>
    a.name === b.name || (a.createdAt === b.createdAt && a.createdAt > 0)
  );
  const incomingCards = backup.cards.map((card) => ({ ...card, deckId: decks.ids.get(card.deckId) }));
  const cards = mergeById(current.cards, incomingCards, (a, b) =>
    a.front === b.front && a.back === b.back && a.deckId === b.deckId &&
    a.imageDataUrl === b.imageDataUrl &&
    JSON.stringify(a.occlusion) === JSON.stringify(b.occlusion)
  );
  const settings = current.schedulerSettings ?? (!current.cards.length ? backup.schedulerSettings : undefined);
  // Preserve existing folder assignments; restore an imported assignment only
  // when the matched local deck has not been organized yet.
  const assigned = new Map(incomingDecks.filter(deck => deck.folderId).map(deck => [decks.ids.get(deck.id), deck.folderId]));
  const mergedDecks = decks.items.map(deck => !deck.folderId && assigned.has(deck.id) ? { ...deck, folderId: assigned.get(deck.id) } : deck);
  return { ...current, decks: mergedDecks, cards: cards.items,
    ...((current.folders || backup.folders) && { folders: folders.items }),
    ...(settings && { schedulerSettings: settings }) };
}

function ankiText(text) {
  return text.replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/\r\n?|\n/g, "<br>");
}

function quoteField(text) {
  return `"${text.replaceAll('"', '""')}"`;
}

function getCardRows({ cards, decks }) {
  const deckNames = new Map(decks.map((deck) => [deck.id, deck.name]));
  return cards.map((card) => [
    card.front,
    card.back,
    deckNames.get(card.deckId) ?? "Geral",
  ]);
}

// Spreadsheet applications may interpret untrusted cells as formulas even inside quotes.
function spreadsheetText(text) {
  return /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(text) ? "'" + text : text;
}

export function createCsvExport(collection) {
  return getCardRows(collection)
    .map((row) => row.map(value => quoteField(spreadsheetText(value))).join(",") + "\r\n")
    .join("");
}

export function createAnkiExport(collection) {
  const rows = getCardRows(collection).map(([front, back, deck]) =>
    [ankiText(front), ankiText(back), deck].map(quoteField).join("\t")
  );
  return [
    "#separator:tab",
    "#html:true",
    "#deck column:3",
    "#columns:Frente\tVerso\tBaralho",
    ...rows,
  ].join("\n") + "\n";
}

