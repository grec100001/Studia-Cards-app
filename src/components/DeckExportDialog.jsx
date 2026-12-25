import { deckDisplayName } from "../utils/deckFolders";
import { useState } from "react";
import { useCards } from "../hooks/useCards";
import { createAnkiExport, createCsvExport } from "../utils/collectionBackup";
import { downloadFile } from "../utils/downloadFile";

const formats = {
  csv: { label: "CSV (.csv)", mime: "text/csv;charset=utf-8", serialize: createCsvExport },
  txt: { label: "Texto (.txt)", mime: "text/plain;charset=utf-8", serialize: createAnkiExport },
};

const selectClass = "block w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none";

export default function DeckExportDialog({ dialogRef, activeDeckId }) {
  const { cards, decks, folders } = useCards();
  const [kind, setKind] = useState("deck");
  const [chosenDeckId, setChosenDeckId] = useState(undefined);
  const [cardId, setCardId] = useState("");
  const [format, setFormat] = useState("csv");

  const deck = decks.find(({ id }) => id === (chosenDeckId ?? activeDeckId));
  const deckCards = deck ? cards.filter((card) => card.deckId === deck.id) : [];
  const availableCards = deck ? deckCards : cards;
  const selectedCard = availableCards.find(({ id }) => String(id) === cardId);
  const exportCards = kind === "deck" ? deckCards : selectedCard ? [selectedCard] : [];

  function reset() {
    setKind("deck");
    setChosenDeckId(undefined);
    setCardId("");
    setFormat("csv");
  }

  function handleExport(event) {
    event.preventDefault();
    if (!exportCards.length) return;

    const { serialize, mime } = formats[format];
    const collection = { cards: exportCards, decks };
    const filename = kind === "deck" ? "studia-deck" : "studia-card";
    downloadFile(serialize(collection), mime, `${filename}.${format}`);
    dialogRef.current.close();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="deck-export-title"
      onClose={reset}
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 backdrop:bg-black/70 sm:p-6"
    >
      <h3 id="deck-export-title" className="text-lg font-semibold text-white">Exportar</h3>
      <p className="my-3 text-sm text-gray-300">
        Baixe as perguntas e respostas de um deck ou de um card.
      </p>
      <form onSubmit={handleExport} className="space-y-4">
        <fieldset className="text-sm">
          <legend className="mb-2">O que exportar</legend>
          <div className="flex flex-wrap gap-4">
            {[
              { value: "deck", label: "Deck" },
              { value: "card", label: "Card" },
            ].map(({ value, label }) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="export-kind" value={value} checked={kind === value}
                  onChange={() => setKind(value)} className="accent-indigo-500" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block space-y-1.5 text-sm">
          <span>{kind === "deck" ? "Deck" : "Filtrar por deck"}</span>
          <select
            value={deck?.id ?? ""}
            onChange={(event) => {
              setChosenDeckId(event.target.value);
              setCardId("");
            }}
            required={kind === "deck"}
            className={selectClass}
          >
            <option value="">{kind === "deck" ? "Selecione um deck" : "Todos os decks"}</option>
            {decks.map(deck => <option key={deck.id} value={deck.id}>{deckDisplayName(deck, folders)}</option>)}
          </select>
        </label>
        {kind === "card" && (
          <label className="block space-y-1.5 text-sm">
            <span>Card</span>
            <select value={cardId} onChange={(event) => setCardId(event.target.value)} required className={selectClass}>
              <option value="">Selecione um card</option>
              {availableCards.map(({ id, front }) => <option key={id} value={id}>{front}</option>)}
            </select>
          </label>
        )}
        {deck && deckCards.length === 0 && <p className="text-sm text-gray-400">Este deck está vazio.</p>}
        <label className="block space-y-1.5 text-sm">
          <span>Formato do arquivo</span>
          <select value={format} onChange={(event) => setFormat(event.target.value)} className={selectClass}>
            {Object.entries(formats).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {format === "csv" && <p className="text-xs text-gray-400">O CSV protege campos que parecem fórmulas. Para preservar o texto original integralmente, use o backup JSON ou o TXT para Anki.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => dialogRef.current.close()}
            className="rounded-lg px-4 py-2 text-sm text-gray-300 hover:bg-gray-800">
            Cancelar
          </button>
          <button type="submit" disabled={!exportCards.length}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500 disabled:opacity-50">
            Baixar arquivo
          </button>
        </div>
      </form>
    </dialog>
  );
}
