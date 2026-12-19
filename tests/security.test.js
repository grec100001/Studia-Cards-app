import test from "node:test";
import assert from "node:assert/strict";
import Papa from "papaparse";
import {
  collectionKey, readLocalCollection, writeLocalCollection, isCollectionStorageEvent,
} from "../src/utils/collectionStorage.js";
import { createCsvExport, createCollectionBackup, readCollectionBackup, createAnkiExport } from "../src/utils/collectionBackup.js";
import { assertFileSize, assertImageFiles, assertTextSize, IMPORT_LIMITS } from "../src/utils/importLimits.js";

const legacyKey = "flashcard-app-collection";
const ownerKey = "cards-sync-base:cards";
function collection(front) {
  return { decks: [{ id: "geral", name: "Geral", createdAt: 0 }], cards: [{ id: 1, front, back: "Resposta", deckId: "geral", notes: "anotação" }] };
}
function storage(initial = {}, quotaFailure) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: key => map.get(key) ?? null,
    setItem(key, value) {
      if (quotaFailure?.(key)) throw new DOMException("Quota", "QuotaExceededError");
      map.set(key, value);
    },
    removeItem: key => map.delete(key),
  };
}

test("known legacy collection is visible only to its linked account", () => {
  const old = collection("privado");
  const s = storage({ [legacyKey]: JSON.stringify(old), [ownerKey]: JSON.stringify({uid:"A", revision:7}) });
  assert.deepEqual(readLocalCollection(s, "A"), old);
  assert.equal(readLocalCollection(s, "B").cards.length, 0);
  assert.equal(readLocalCollection(s, null).cards.length, 0);
});
test("guest and two accounts retain separate copies when switching or signing out", () => {
  const guest = collection("guest"), a = collection("A"), b = collection("B");
  const s = storage({ [legacyKey]: JSON.stringify(guest) });
  writeLocalCollection(s, "A", a);
  writeLocalCollection(s, "B", b);
  assert.deepEqual(readLocalCollection(s, "A"), a);
  assert.deepEqual(readLocalCollection(s, "B"), b);
  assert.deepEqual(readLocalCollection(s, null), guest);
  assert.equal(s.getItem(legacyKey), JSON.stringify(guest));
  assert.equal(isCollectionStorageEvent(s, collectionKey("B"), "A"), false);
  assert.equal(isCollectionStorageEvent(s, collectionKey("A"), "A"), true);
});
test("first successful migration preserves all card fields and retires only redundant legacy slot", () => {
  const old = collection("A");
  const s = storage({ [legacyKey]: JSON.stringify(old), [ownerKey]: JSON.stringify({uid:"A", revision:2}) });
  const next = {...old, cards: [{...old.cards[0], notes: "novo"}]};
  writeLocalCollection(s, "A", next);
  assert.deepEqual(readLocalCollection(s, "A"), next);
  assert.equal(s.getItem(legacyKey), null);
  assert.equal(readLocalCollection(s, null).cards.length, 0);
});
test("quota fallback preserves the legacy owner's collection without writing to another account", () => {
  const old = collection("A");
  const s = storage({ [legacyKey]: JSON.stringify(old), [ownerKey]: JSON.stringify({uid:"A", revision:2}) }, key => key !== legacyKey);
  const next = collection("novo");
  writeLocalCollection(s, "A", next);
  assert.deepEqual(readLocalCollection(s, "A"), next);
  assert.throws(() => writeLocalCollection(s, "B", collection("B")), {name:"QuotaExceededError"});
  assert.equal(readLocalCollection(s, null).cards.length, 0);
  assert.equal(isCollectionStorageEvent(s, legacyKey, "A"), true);
  assert.equal(isCollectionStorageEvent(s, legacyKey, "B"), false);
});
test("a corrupt ownership marker fails closed rather than exposing the old collection to guests", () => {
  const s = storage({ [legacyKey]: JSON.stringify(collection("privado")), [ownerKey]: "invalid" });
  assert.equal(readLocalCollection(s, null).cards.length, 0);
  assert.equal(readLocalCollection(s, "A").cards.length, 0);
});
test("CSV protects every column against formula interpretation and preserves ordinary fields", () => {
  const c = {decks:[{id:"geral", name:"@name"}],cards:[
    {id:1, deckId:"geral", front:"=1+1", back:"  +1"},
    {id:2, deckId:"geral", front:"\ttexto", back:'pergunta, "normal"'},
    {id:3, deckId:"geral", front:"＝1", back:"-10"},
  ]};
  const rows = Papa.parse(createCsvExport(c), {skipEmptyLines:true}).data;
  assert.deepEqual(rows, [["'=1+1", "'  +1", "'@name"], ["'\ttexto",'pergunta, "normal"',"'@name"], ["'＝1","'-10","'@name"]]);
  assert.deepEqual(readCollectionBackup(createCollectionBackup(c)), c);
  assert.match(createAnkiExport(c), /"=1\+1"/);
});
test("file, image, and pasted text limits reject oversized inputs before parsing", () => {
  assert.doesNotThrow(() => assertFileSize({size:IMPORT_LIMITS.backup}, IMPORT_LIMITS.backup));
  assert.throws(() => assertFileSize({size:IMPORT_LIMITS.backup+1}, IMPORT_LIMITS.backup));
  assert.throws(() => assertImageFiles([{size:IMPORT_LIMITS.image+1}]));
  assert.throws(() => assertImageFiles([{size:IMPORT_LIMITS.image},{size:IMPORT_LIMITS.image}]));
  assert.throws(() => assertImageFiles(Array.from({length:IMPORT_LIMITS.imagesCount+1},()=>({size:1}))));
  assert.doesNotThrow(() => assertImageFiles([{size:10}]));
  assert.throws(() => assertTextSize("éé",3));
  assert.doesNotThrow(() => assertTextSize("éé",4));
});

test("configured import limits allow exactly 2 MiB per image, 3 MiB per batch and 16 images", () => {
  const MiB = 1024 * 1024;
  assert.deepEqual(IMPORT_LIMITS, { backup: 16 * MiB, text: MiB, image: 2 * MiB, imagesTotal: 3 * MiB, imagesCount: 16 });
  assert.doesNotThrow(() => assertImageFiles([{size:2 * MiB}, {size:MiB}]));
  assert.throws(() => assertImageFiles([{size:2 * MiB}, {size:MiB + 1}]));
  assert.doesNotThrow(() => assertImageFiles(Array.from({length:16}, () => ({size:1}))));
  assert.throws(() => assertImageFiles(Array.from({length:17}, () => ({size:1}))));
  assert.doesNotThrow(() => assertTextSize("a".repeat(MiB), IMPORT_LIMITS.text));
  assert.throws(() => assertTextSize("a".repeat(MiB + 1), IMPORT_LIMITS.text));
});
