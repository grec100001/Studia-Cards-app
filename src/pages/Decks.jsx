import { deckDisplayName } from "../utils/deckFolders";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import DeckExportDialog from "../components/DeckExportDialog";
import CardHistoryDialog from "../components/CardHistoryDialog";
import DeckImportDialog from "../components/DeckImportDialog";
import { useCards } from "../hooks/useCards";
import { useReviewClock } from "../hooks/useReviewClock";
import { getDueCards } from "../utils/sm2";
import { formatReviewDelay } from "../utils/scheduler";

export default function Decks() {
  const {
    cards,
    decks, folders, createFolder, renameFolder, deleteFolder, moveDeckToFolder,
    deleteCard,
    moveCardToDeck,
    createDeck,
    renameDeck,
    deleteDeck,
  } = useCards();
  const now = useReviewClock();

  const [selectedDeckId, setSelectedDeckId] = useState("all");
  const [folderFilter, setFolderFilter] = useState("all");
  const [folderName, setFolderName] = useState("");
  const [renamingFolder, setRenamingFolder] = useState(false);
  const folder = folders.find(f => f.id === folderFilter);
  const scope = folder ? folder.id : folderFilter === "root" ? "root" : "all";
  const visibleDecks = decks.filter(deck => scope === "all" || (scope === "root" ? !deck.folderId : deck.folderId === scope));
  function openFolder(id) {
    setFolderFilter(id);
    setSelectedDeckId("all");
    setRenamingFolder(false);
    setFolderName("");
  }
  function submitFolder(e) {
    e.preventDefault();
    if (renamingFolder && folder) {
      renameFolder(folder.id, folderName);
      setRenamingFolder(false);
      setFolderName("");
    } else {
      const created = createFolder(folderName);
      if (created) openFolder(created.id);
    }
  }
  const [newDeckName, setNewDeckName] = useState("");
  const [editingDeckId, setEditingDeckId] = useState(null);
  const [editingDeckName, setEditingDeckName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [feedback, setFeedback] = useState("");
  const importDialogRef = useRef(null);
  const exportDialogRef = useRef(null);
  const historyDialogRef = useRef(null);
  const [historyCardId, setHistoryCardId] = useState(null);

  function showFeedback(msg) {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 3500);
  }

  function handleCreateDeck(e) {
    e.preventDefault();
    const created = createDeck(newDeckName, folder?.id);
    if (!created) return;
    setNewDeckName("");
    setSelectedDeckId(created.id);
    showFeedback(`Deck "${created.name}" criado!`);
  }

  function startRename(deck) {
    setEditingDeckId(deck.id);
    setEditingDeckName(deck.name);
    setConfirmDeleteId(null);
  }

  function handleSaveRename(deckId) {
    if (renameDeck(deckId, editingDeckName)) {
      setEditingDeckId(null);
      setEditingDeckName("");
      showFeedback("Nome do deck atualizado!");
    }
  }

  function handleDeleteDeck(deck) {
    const fallbackDeck = decks.find((d) => d.id !== deck.id);
    if (deleteDeck(deck.id)) {
      if (selectedDeckId === deck.id) {
        setSelectedDeckId("all");
      }
      setConfirmDeleteId(null);
      showFeedback(
        fallbackDeck
          ? `Deck "${deck.name}" excluído. Os cards foram movidos para "${fallbackDeck.name}".`
          : `Deck "${deck.name}" excluído.`
      );
    }
  }

  const deckMap = Object.fromEntries(decks.map((d) => [d.id, d]));
  const selected = visibleDecks.find(deck => deck.id === selectedDeckId);
  const visibleIds = new Set(visibleDecks.map(deck => deck.id));
  const scopedCards = cards.filter(card => visibleIds.has(card.deckId));
  const filteredCards = selected ? scopedCards.filter(card => card.deckId === selected.id) : scopedCards;
  const dueFilteredCards = getDueCards(filteredCards, now);
  const activeDeck = selected ?? null;

  return (
    <div className="space-y-5">
      <DeckImportDialog
        dialogRef={importDialogRef}
        onImport={(deck, count) => {
          setFolderFilter("all");
          setSelectedDeckId(deck.id);
          showFeedback(`Deck "${deck.name}" importado com ${count} ${count === 1 ? "card" : "cards"}!`);
        }}
      />
      <DeckExportDialog dialogRef={exportDialogRef} activeDeckId={activeDeck?.id} />
      <CardHistoryDialog dialogRef={historyDialogRef} card={cards.find(card => card.id === historyCardId)} />
      {/* Cabeçalho e criação manual de deck */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="studia-page-title text-2xl font-bold text-white">Meus Decks</h2>
          <p className="text-sm text-gray-400 mt-1">
            Organize seus decks em pastas, sem duplicar cards.
          </p>
        </div>

        <div className="grid w-full auto-rows-fr grid-cols-2 gap-2 sm:max-w-sm lg:max-w-[42rem] lg:grid-cols-4">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => importDialogRef.current.showModal()}
            className="rounded-xl border border-indigo-500 px-4 py-2 text-sm font-medium text-indigo-200 hover:bg-indigo-950"
          >
            Importar deck
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => exportDialogRef.current.showModal()}
            disabled={!cards.length}
            className="rounded-xl border border-indigo-500 px-4 py-2 text-sm font-medium text-indigo-200 hover:bg-indigo-950 disabled:opacity-40"
          >
            Exportar
          </button>
          <form onSubmit={handleCreateDeck} className="col-span-2 grid min-w-0 grid-cols-2 gap-2">
            <input
              type="text"
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
              aria-label="Nome do novo deck"
              placeholder="Nome do novo deck..."
              maxLength={50}
              className="bg-gray-900 border border-gray-700 rounded-xl px-2 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 min-w-0 w-full sm:px-3"
            />
            <button
              type="submit"
              disabled={!newDeckName.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-on-accent text-sm font-medium px-2 py-2 rounded-xl transition-colors whitespace-nowrap"
            >
              + Novo Deck
            </button>
          </form>
        </div>
      </div>

      {feedback && (
        <div role="status" className="bg-green-900/30 border border-green-700/60 text-green-300 text-sm px-4 py-2.5 rounded-xl">
          {feedback}
        </div>
      )}

      <section className="rounded-xl border border-gray-700 bg-gray-900 p-4 space-y-3" aria-label="Pastas de decks">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-white">Pastas</h3>
          <form onSubmit={submitFolder} className="flex flex-wrap items-center gap-2 min-w-0">
            <input value={folderName} onChange={e => setFolderName(e.target.value)} maxLength={50}
              aria-label={renamingFolder ? "Novo nome da pasta" : "Nome da nova pasta"}
              placeholder={renamingFolder ? "Novo nome" : "Nome da pasta..."}
              className="min-w-0 max-w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white" />
            <button disabled={!folderName.trim()} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-on-accent disabled:opacity-40">{renamingFolder ? "Salvar nome" : "+ Nova pasta"}</button>
            {renamingFolder && <button type="button" onClick={() => { setRenamingFolder(false); setFolderName(""); }} className="text-sm text-gray-300">Cancelar</button>}
          </form>
        </div>
        <div className="flex flex-wrap gap-2">
          {[{ id: "all", name: "Todos os decks" }, { id: "root", name: "Sem pasta" }, ...folders].map(f => (
            <button type="button" key={f.id} onClick={() => openFolder(f.id)} aria-pressed={scope === f.id}
              className={`max-w-full break-words rounded-lg px-3 py-2 text-sm border ${scope === f.id ? "bg-indigo-600 border-indigo-500 text-on-accent" : "border-gray-700 text-gray-300"}`}>
              {f.id !== "all" && f.id !== "root" ? "📁 " : ""}{f.name} ({decks.filter(d => f.id === "all" || (f.id === "root" ? !d.folderId : d.folderId === f.id)).length})
            </button>
          ))}
        </div>
        {folder && <div className="flex items-center flex-wrap gap-3 text-sm">
          <strong className="break-words text-white">{folder.name}</strong>
          <button type="button" className="text-indigo-300 underline" onClick={() => { setFolderName(folder.name); setRenamingFolder(true); }}>Renomear pasta</button>
          <button type="button" className="text-red-400 underline" onClick={() => {
            if (window.confirm("Excluir apenas a pasta? Os decks e seus cards ficarão em Sem pasta.")) { deleteFolder(folder.id); openFolder("all"); }
          }}>Excluir pasta</button>
        </div>}
      </section>

      {/* Lista de Decks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Card "Todos os decks" */}
        <div
          onClick={() => setSelectedDeckId("all")}
          className={`cursor-pointer rounded-xl p-4 border transition-colors ${
            selectedDeckId === "all"
              ? "bg-indigo-950/50 border-indigo-500"
              : "bg-gray-900 border-gray-800 hover:border-gray-700"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-white">📚 {folder ? folder.name : scope === "root" ? "Sem pasta" : "Todos os Decks"}</span>
            <span className="text-xs text-indigo-300 bg-indigo-900/40 px-2.5 py-0.5 rounded-full">
              {getDueCards(scopedCards, now).length} pendentes
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {scopedCards.length} {scopedCards.length === 1 ? "card no total" : "cards no total"}
          </p>
        </div>

        {/* Cards individuais de cada deck */}
        {visibleDecks.map((deck) => {
          const deckCards = cards.filter((c) => c.deckId === deck.id);
          const deckDue = getDueCards(deckCards, now);
          const isSelected = activeDeck?.id === deck.id;
          const isEditing = editingDeckId === deck.id;
          const isConfirmingDelete = confirmDeleteId === deck.id;

          return (
            <div
              key={deck.id}
              onClick={() => {
                if (!isEditing) setSelectedDeckId(deck.id);
              }}
              className={`rounded-xl p-4 border transition-colors flex flex-col justify-between gap-3 ${
                isEditing ? "" : "cursor-pointer"
              } ${
                isSelected
                  ? "bg-indigo-950/50 border-indigo-500"
                  : "bg-gray-900 border-gray-800 hover:border-gray-700"
              }`}
            >
              {isEditing ? (
                <div
                  className="flex flex-col gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="text"
                    value={editingDeckName}
                    onChange={(e) => setEditingDeckName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveRename(deck.id);
                      if (e.key === "Escape") setEditingDeckId(null);
                    }}
                    autoFocus
                    maxLength={50}
                    className="w-full bg-gray-950 border border-indigo-500 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
                  />
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setEditingDeckId(null)}
                      className="text-xs text-gray-400 hover:text-white px-2.5 py-1 rounded-lg"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveRename(deck.id)}
                      disabled={!editingDeckName.trim()}
                      className="text-xs bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-on-accent px-3 py-1 rounded-lg"
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-white break-words min-w-0">
                        🗂️ {deck.name}
                      </span>
                      <span className="text-xs text-indigo-300 bg-indigo-900/40 px-2.5 py-0.5 rounded-full flex-shrink-0">
                        {deckDue.length} pendentes
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1.5">
                      {deckCards.length}{" "}
                      {deckCards.length === 1 ? "card" : "cards"}
                    </p>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-gray-400" onClick={e => e.stopPropagation()}>
                    Pasta
                    <select aria-label={`Pasta do deck ${deck.name}`} value={deck.folderId ?? ""}
                      onChange={e => { moveDeckToFolder(deck.id, e.target.value || null); if (scope !== "all") setSelectedDeckId("all"); }}
                      className="min-w-0 flex-1 rounded-lg border border-gray-700 bg-gray-950 px-2 py-1.5 text-gray-200">
                      <option value="">Sem pasta</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  </label>
                  <div
                    className="flex items-center flex-wrap justify-between gap-2 pt-2 border-t border-gray-800/80"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startRename(deck)}
                        title="Renomear deck"
                        className="text-xs text-gray-400 hover:text-white transition-colors"
                      >
                        ✏️ Renomear
                      </button>

                      {decks.length > 1 &&
                        (isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteDeck(deck)}
                              className="text-xs text-red-400 hover:text-red-300 font-medium"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-gray-500 hover:text-gray-300"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(deck.id)}
                            title="Excluir deck"
                            className="text-xs text-gray-500 hover:text-red-400 transition-colors"
                          >
                            🗑️ Excluir
                          </button>
                        ))}
                    </div>

                    {deckCards.length > 0 && (
                      <Link
                        to={`/study?deck=${encodeURIComponent(deck.id)}`}
                        className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                      >
                        Estudar →
                      </Link>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Lista de Cards do filtro selecionado */}
      <div>
        <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
          <h3 className="text-lg font-semibold text-white">
            {activeDeck ? `Cards em "${activeDeck.name}"` : folder ? `Cards em "${folder.name}"` : scope === "root" ? "Cards sem pasta" : "Todos os Cards"}
            <span className="text-sm font-normal text-gray-400 ml-2">
              ({filteredCards.length})
            </span>
          </h3>
          <div className="flex items-center gap-3">
            <span className="text-sm text-indigo-400 bg-indigo-900/40 px-3 py-1 rounded-full">
              {dueFilteredCards.length} para revisar agora
            </span>
            <Link
              to="/create"
              className="text-sm bg-gray-800 hover:bg-gray-700 text-white px-3 py-1.5 rounded-lg transition-colors"
            >
              + Criar Card
            </Link>
          </div>
        </div>

        {filteredCards.length === 0 ? (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 text-center">
            <p className="text-gray-400">
              {activeDeck
                ? `Nenhum card no deck "${activeDeck.name}" ainda.`
                : "Nenhum card ainda. Crie o primeiro!"}
            </p>
            <Link
              to="/create"
              className="text-indigo-400 hover:text-indigo-300 text-sm underline mt-2 inline-block"
            >
              Criar card agora →
            </Link>
          </div>
        ) : (
          <div className="grid gap-3">
            {filteredCards.map((card) => {
              const cardDeck = deckMap[card.deckId] || decks[0];
              return (
                <div
                  key={card.id}
                  className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-start justify-between gap-4"
                >
                  {card.imageDataUrl && (
                    <img
                      src={card.imageDataUrl}
                      alt="Imagem do card"
                      className="w-16 h-16 rounded-lg object-cover border border-gray-700 flex-shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-white font-medium whitespace-pre-wrap [overflow-wrap:anywhere]">
                        {card.front}
                      </p>
                      {card.imageDataUrl && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-900/40 text-amber-300 border border-amber-700/50 flex-shrink-0">
                          Oclusão
                        </span>
                      )}
                      {cardDeck && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-800 text-gray-300 border border-gray-700 flex-shrink-0">
                          {cardDeck.name}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-400 text-sm whitespace-pre-wrap [overflow-wrap:anywhere] mt-1">
                      {card.back}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-gray-500">
                      {card.reviewAlgorithm === "fsrs" ? (
                        <>
                          <span>FSRS</span>
                          <span>Intervalo: {card.reviewCancelled || !card.nextReviewDate ? "—" : formatReviewDelay(Date.parse(card.nextReviewDate) - Date.parse(card.lastReviewDate))}</span>
                          <span>Acertos seguidos: {card.repetitions ?? 0}</span>
                        </>
                      ) : (
                        <>
                          <span>EF: {card.easeFactor ?? 2.5}</span>
                          <span>Intervalo: {card.interval ?? 1}d</span>
                          <span>Revisões: {card.repetitions ?? 0}</span>
                        </>
                      )}
                      {decks.length > 1 && (
                        <label className="flex items-center gap-1.5 text-gray-400">
                          <span>Deck:</span>
                          <select
                            value={card.deckId || decks[0]?.id}
                            onChange={(e) =>
                              moveCardToDeck(card.id, e.target.value)
                            }
                            className="bg-gray-950 border border-gray-700 rounded-md px-2 py-0.5 text-xs text-gray-200 focus:outline-none focus:border-indigo-500"
                          >
                            {decks.map((d) => (
                              <option key={d.id} value={d.id}>
                                {deckDisplayName(d, folders)}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-2">
                    <button type="button" aria-haspopup="dialog" onClick={() => {
                      setHistoryCardId(card.id);
                      historyDialogRef.current?.showModal();
                    }} className="rounded-md border border-gray-700 px-2 py-1 text-xs text-gray-300 hover:text-white">Histórico</button>
                  <button
                    onClick={() => deleteCard(card.id)}
                    title="Excluir card"
                    className="text-gray-600 hover:text-red-400 transition-colors text-lg flex-shrink-0"
                  >
                    ✕
                  </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

