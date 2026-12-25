import test from "node:test";
import assert from "node:assert/strict";
import { setDeckFolder, removeDeckFolder } from "../src/utils/deckFolders.js";
import { readCollectionBackup, createCollectionBackup, mergeCollections } from "../src/utils/collectionBackup.js";

const folder = { id: "folder-1", name: "Português", createdAt: 1 };
const deck = { id: "deck-1", name: "Sintaxe", createdAt: 1 };
const card = { id: 1, deckId: deck.id, front: "Pergunta", back: "Resposta", correctReviews: 7, nextReviewDate: "2027-01-01T00:00:00Z" };
const collection = { decks: [deck], folders: [folder], cards: [card] };

test("moving and removing folders preserve the deck and all card progress", () => {
  const moved = setDeckFolder(collection, deck.id, folder.id);
  assert.equal(moved.decks[0].folderId, folder.id);
  assert.equal(moved.cards, collection.cards);
  assert.deepEqual(removeDeckFolder(moved, folder.id), { ...collection, folders: [] });
  assert.equal(setDeckFolder(collection, deck.id, "missing"), collection);
});

test("folders are included in backups and old backups remain valid", () => {
  const moved = setDeckFolder(collection, deck.id, folder.id);
  assert.deepEqual(readCollectionBackup(createCollectionBackup(moved)), moved);
  const legacy = { decks: [deck], cards: [card] };
  assert.deepEqual(readCollectionBackup(createCollectionBackup(legacy)), legacy);
  assert.throws(() => readCollectionBackup(createCollectionBackup({ ...moved, folders: [] })), /baralhos inválidos/);
});

test("colliding folder IDs are remapped without changing card metrics", () => {
  const moved = setDeckFolder(collection, deck.id, folder.id);
  const existing = { folders: [{ ...folder, name: "Outra", createdAt: 2 }], decks: [{ id: "geral", name: "Geral" }], cards: [] };
  const imported = mergeCollections(existing, moved);
  assert.equal(imported.folders.length, 2);
  assert.notEqual(imported.decks[1].folderId, folder.id);
  assert.equal(imported.folders[1].id, imported.decks[1].folderId);
  assert.deepEqual(imported.cards, moved.cards);
  assert.deepEqual(mergeCollections(imported, moved), imported);
});
