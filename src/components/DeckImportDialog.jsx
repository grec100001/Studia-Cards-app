import { useEffect, useRef, useState } from "react";
import { useCards } from "../hooks/useCards";
import { parseCardCsv } from "../utils/cardCsv";
import { parseFlashcardResponse } from "../utils/flashcardPrompt";
import { assertFileSize, IMPORT_LIMITS } from "../utils/importLimits";
import { initCardSM2 } from "../utils/sm2";

async function readDeckCards(file) {
  assertFileSize(file, IMPORT_LIMITS.text);
  const text = (await file.text()).trim();
  if (/^<(?:!doctype\s+html|html)\b/i.test(text)) {
    throw new Error("Selecione um arquivo CSV, TSV ou JSON com os cards.");
  }
  return /\.json$/i.test(file.name) ? parseFlashcardResponse(text) : parseCardCsv(text);
}

export default function DeckImportDialog({ dialogRef, onImport }) {
  const { importCollection } = useCards();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef(null);
  const requestRef = useRef(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  function resetDialog() {
    requestRef.current?.abort();
    requestRef.current = null;
    setError("");
    setBusy(false);
    formRef.current.reset();
  }

  function cancelImport() {
    requestRef.current?.abort();
    dialogRef.current.close();
  }

  async function handleImport(event) {
    event.preventDefault();
    if (requestRef.current) return;

    const form = new FormData(event.currentTarget);
    const name = form.get("deckName").trim();
    const file = form.get("deckFile");
    if (!name) {
      setError("Informe o nome do deck.");
      return;
    }
    if (!file?.name) {
      setError("Selecione o arquivo com os cards.");
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");
    try {
      const cards = await readDeckCards(file);
      if (controller.signal.aborted) return;

      const deck = { id: crypto.randomUUID(), name, createdAt: Date.now() };
      importCollection({
        decks: [deck],
        cards: cards.map(({ front, back }) => ({
          id: crypto.randomUUID(),
          deckId: deck.id,
          front,
          back,
          ...initCardSM2(),
        })),
      });
      dialogRef.current.close();
      onImport(deck, cards.length);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err.message);
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }

  const inputStyle = "block w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none";

  return (
    <dialog
      ref={dialogRef}
      onClose={resetDialog}
      onCancel={(event) => {
        event.preventDefault();
        cancelImport();
      }}
      aria-labelledby="deck-import-title"
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 backdrop:bg-black/70 sm:p-6"
    >
      <h3 id="deck-import-title" className="text-lg font-semibold text-white">Importar deck</h3>
      <p className="my-3 text-sm text-gray-300">
        Para importar do Gemini Notebook (NotebookLM), baixe o CSV dos cards e selecione o arquivo abaixo.
      </p>
      <form ref={formRef} onSubmit={handleImport} className="space-y-4">
        <label className="block space-y-1.5 text-sm">
          <span>Nome do deck</span>
          <input name="deckName" type="text" maxLength={50} required disabled={busy} className={inputStyle} />
        </label>

        <label className="block space-y-1.5 text-sm">
          <span>Arquivo de cards (.csv, .tsv ou .json)</span>
          <input
            name="deckFile"
            type="file"
            accept=".csv,.tsv,.json"
            required
            disabled={busy}
            className="block w-full text-sm text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-800 file:px-3 file:py-2 file:text-white"
          />
        </label>

        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={cancelImport}
            className="rounded-lg px-4 py-2 text-sm text-gray-300 hover:bg-gray-800">
            Cancelar
          </button>
          <button type="submit" disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500 disabled:opacity-50">
            {busy ? "Importando…" : "Importar deck"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
