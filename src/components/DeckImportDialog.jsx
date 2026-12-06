import { useEffect, useRef, useState } from "react";
import { useCards } from "../hooks/useCards";
import { parseCardCsv } from "../utils/cardCsv";
import { parseFlashcardResponse } from "../utils/flashcardPrompt";
import { initCardSM2 } from "../utils/sm2";

async function downloadDeck(urlText, signal) {
  let url;
  try {
    url = new URL(urlText);
  } catch {
    throw new Error("Informe um link válido para um arquivo.");
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Use um link HTTPS direto para um arquivo público.");
  }

  if (["notebooklm.google.com", "notebooklm.google", "gemini.google.com"].includes(url.hostname)) {
    throw new Error("Abra os cards no Gemini Notebook, baixe o CSV e escolha a opção Arquivo.");
  }

  let response;
  try {
    response = await fetch(url, { credentials: "omit", signal });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new Error("O navegador não conseguiu acessar esse link. Baixe o arquivo na origem e use a opção Arquivo.");
  }

  if (!response.ok) throw new Error("Não foi possível baixar o arquivo. Confira o link ou use a opção Arquivo.");
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("text/html")) {
    throw new Error("O link abre uma página. Use o endereço direto do arquivo ou faça o download e selecione Arquivo.");
  }

  const filePath = new URL(response.url || url.href).pathname;
  const format = /\.json$/i.test(filePath) || type.includes("json")
    ? "json"
    : /\.(csv|tsv)$/i.test(filePath) || /csv|tab-separated/.test(type) ? "table" : "";
  return { text: await response.text(), format };
}

function readDeckCards({ text, format }) {
  const content = text.trim();
  if (/^<(?:!doctype\s+html|html)\b/i.test(content)) {
    throw new Error("Selecione um arquivo CSV, TSV ou JSON com os cards.");
  }
  if (format === "json" || (!format && /^[\[{]|^`{3}/.test(content))) {
    return parseFlashcardResponse(content);
  }
  return parseCardCsv(content);
}

export default function DeckImportDialog({ dialogRef, onImport }) {
  const { importCollection } = useCards();
  const [source, setSource] = useState("file");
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
    setSource("file");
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
    if (source === "file" && !file?.name) {
      setError("Selecione o arquivo com os cards.");
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");
    try {
      const deckSource = source === "file"
        ? { text: await file.text(), format: /\.json$/i.test(file.name) ? "json" : "table" }
        : await downloadDeck(form.get("deckUrl").trim(), AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]));
      if (controller.signal.aborted) return;

      const cards = readDeckCards(deckSource);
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
        setError(err.name === "TimeoutError" ? "O download demorou demais. Tente novamente ou use a opção Arquivo." : err.message);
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
        Para importar do Gemini Notebook (NotebookLM), baixe o CSV dos cards e escolha Arquivo.
      </p>
      <form ref={formRef} onSubmit={handleImport} className="space-y-4">
        <label className="block space-y-1.5 text-sm">
          <span>Nome do deck</span>
          <input name="deckName" type="text" maxLength={50} required disabled={busy} className={inputStyle} />
        </label>

        <fieldset disabled={busy} className="space-y-2 text-sm">
          <legend className="mb-2">Origem dos cards</legend>
          <div className="flex flex-wrap gap-4">
            {[
              { value: "file", label: "Arquivo" },
              { value: "link", label: "Link direto" },
            ].map(({ value, label }) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="source" value={value} checked={source === value}
                  onChange={() => {
                    setSource(value);
                    setError("");
                  }} className="accent-indigo-500" />
                {label}
              </label>
            ))}
          </div>
          {source === "file" ? (
            <label className="block space-y-1.5">
              <span>Arquivo de cards (.csv, .tsv ou .json)</span>
              <input name="deckFile" type="file" accept=".csv,.tsv,.json" required
                className="block w-full text-sm text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-800 file:px-3 file:py-2 file:text-white" />
            </label>
          ) : (
            <label className="block space-y-1.5">
              <span>Endereço do arquivo</span>
              <input name="deckUrl" type="url" required placeholder="https://…" className={inputStyle} />
              <span className="block text-xs text-gray-400">Use o link direto de um arquivo CSV, TSV ou JSON que o navegador possa acessar.</span>
            </label>
          )}
        </fieldset>

        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={cancelImport}
            className="rounded-lg px-4 py-2 text-sm text-gray-300 hover:bg-gray-800">
            Cancelar
          </button>
          <button type="submit" disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">
            {busy ? "Importando…" : "Importar deck"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
