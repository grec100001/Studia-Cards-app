import { deckDisplayName } from "../utils/deckFolders";
import { useRef, useState } from "react";
import AutoTextarea from "../components/AutoTextarea";
import OccludedImage from "../components/OccludedImage";
import DailyNotice from "../components/DailyNotice";
import PromptGuide from "../components/PromptGuide";
import { useCards } from "../hooks/useCards";
import { assertFileSize, assertImageFiles, assertTextSize, IMPORT_LIMITS } from "../utils/importLimits";
import { parseCardCsv } from "../utils/cardCsv";
import { topicSourceLabel } from "../utils/afn";
import { initCardSM2 } from "../utils/sm2";
import {
  buildFlashcardPrompt,
  CARD_COUNT_OPTIONS,
  DIFFICULTY_LEVELS,
  getStoredCustomPrompt,
  MissingOcclusionImageError,
  parseFlashcardResponse,
  PROMPT_SCRIPTS,
  setStoredCustomPrompt,
} from "../utils/flashcardPrompt";

export default function CreateCard({ topic }) {
  const { cards: collectionCards, decks, folders, addCards, createDeck, importCollection } = useCards();
  const [selectedDeckId, setSelectedDeckId] = useState(() => decks[0]?.id || "geral");
  const [isCreatingDeck, setIsCreatingDeck] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [observation, setObservation] = useState(topic?.label || "");
  const [cardCount, setCardCount] = useState("5");
  const [sourceMode, setSourceMode] = useState("material");
  const [difficulty, setDifficulty] = useState("medio");
  const [promptScript, setPromptScript] = useState("padrao");
  const [customPrompt, setCustomPrompt] = useState(() => getStoredCustomPrompt());
  const [importText, setImportText] = useState("");
  const [draftCards, setDraftCards] = useState([]);
  const [importImages, setImportImages] = useState(new Map());
  const [imageAssignments, setImageAssignments] = useState(new Map());
  const [missingImage, setMissingImage] = useState(null);
  const [mode, setMode] = useState("manual");
  const [readingFile, setReadingFile] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [promptExample, setPromptExample] = useState(PROMPT_SCRIPTS[0]);
  const promptExampleRef = useRef(null);
  const promptGuideRef = useRef(null);
  const imageGuideRef = useRef(null);
  const promptInputRef = useRef(null);
  const cardFileInputRef = useRef(null);
  const imageFileInputRef = useRef(null);
  function showSuccess(msg) {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 3000);
  }

  function handleManualSave() {
    if (!front.trim() || !back.trim()) return;
    addCards([{
      id: Date.now(),
      deckId: selectedDeckId,
      ...(topic && { afnTopic: topic }),
      front: front.trim(),
      back: back.trim(),
      ...initCardSM2(),
    }]);
    setFront("");
    setBack("");
    setError("");
    showSuccess("Card salvo com sucesso!");
  }

  function handleCreateInlineDeck() {
    const created = createDeck(newDeckName);
    if (!created) return;
    setSelectedDeckId(created.id);
    setNewDeckName("");
    setIsCreatingDeck(false);
    showSuccess(`Deck "${created.name}" criado e selecionado!`);
  }

  async function handleCopyPrompt() {
    setError("");
    try {
      await navigator.clipboard.writeText(preparedPrompt);
      showSuccess("Prompt copiado. Cole na ferramenta escolhida.");
    } catch {
      promptInputRef.current?.focus();
      promptInputRef.current?.select();
      setError("Copie o texto selecionado no campo do prompt.");
    }
  }

  function previewCards(text, { parse = parseFlashcardResponse, images = importImages, assignments = imageAssignments } = {}) {
    setError("");
    setMissingImage(null);
    try {
      assertTextSize(text, IMPORT_LIMITS.text);
      const cards = parse(text, images, assignments);
      setDraftCards(cards.map((card, index) => ({ ...card, tempId: index })));
    } catch (err) {
      setDraftCards([]);
      if (err instanceof MissingOcclusionImageError) {
        setMissingImage(err);
        if (err.filename && images.size > 0) return;
      }
      setError(err.message);
    }
  }

  async function handleImportFile(event) {
    const [file] = event.currentTarget.files;
    event.currentTarget.value = "";
    if (!file) return;

    setReadingFile(true);
    setSelectedFileName(file.name);
    setError("");
    try {
      assertFileSize(file, IMPORT_LIMITS.text);
      const text = await file.text();
      const isCsv = /\.csv$/i.test(file.name);
      setImportText(isCsv ? "" : text);
      const assignments = new Map();
      setImageAssignments(assignments);
      previewCards(text, { parse: isCsv ? parseCardCsv : parseFlashcardResponse, assignments });
    } catch (err) {
      setDraftCards([]);
      setError(err.message || "Não foi possível ler o arquivo. Selecione-o novamente.");
    } finally {
      setReadingFile(false);
    }
  }

  function openImagePicker() {
    imageFileInputRef.current.click();
  }

  async function handleImportImages(event) {
    const files = Array.from(event.currentTarget.files);
    event.currentTarget.value = "";
    if (!files.length) return;

    setReadingFile(true);
    setError("");
    try {
      assertImageFiles(files);
      const images = new Map();
      for (const file of files) {
        if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
          throw new Error(`Selecione "${file.name}" em PNG, JPEG, WebP ou GIF.`);
        }
        if (images.has(file.name)) {
          throw new Error(`Selecione apenas um arquivo chamado "${file.name}".`);
        }
        const image = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error(`Não foi possível ler "${file.name}".`));
          reader.readAsDataURL(file);
        });
        images.set(file.name, image);
      }
      const assignments = new Map();
      setImportImages(images);
      setImageAssignments(assignments);
      if (importText.trim() && (missingImage || draftCards.some((card) => card.imageDataUrl))) {
        previewCards(importText, { images, assignments });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setReadingFile(false);
    }
  }

  function handleAssignImage(event) {
    const filename = event.target.value;
    if (!filename) return;

    const assignments = new Map(imageAssignments);
    assignments.set(missingImage.imageKey, filename);
    setImageAssignments(assignments);
    previewCards(importText, { assignments });
  }

  function handleUpdateDraft(tempId, field, value) {
    setDraftCards((prev) =>
      prev.map((card) => (card.tempId === tempId ? { ...card, [field]: value } : card))
    );
  }

  function handleRemoveDraft(tempId) {
    setDraftCards((prev) => prev.filter((card) => card.tempId !== tempId));
  }

  function handleSaveAllDrafts() {
    const valid = draftCards.filter((c) => c.front.trim() && c.back.trim());
    if (valid.length === 0) return;

    const defaultDeck = decks.find((deck) => deck.id === selectedDeckId) ?? decks[0];
    // Prefer the explicitly selected deck, then an unambiguous name; do not
    // accidentally import into a same-named deck in another folder.
    const decksByName = new Map(decks.filter(deck => !deck.folderId || deck.folderId === defaultDeck.folderId).map(deck => [deck.name, deck]));
    decksByName.set(defaultDeck.name, defaultDeck);
    const importedDecks = new Map();
    const cards = valid.map((card) => {
      let deck = defaultDeck;
      if (card.deckName) {
        deck = decksByName.get(card.deckName);
        if (!deck) {
          deck = { id: crypto.randomUUID(), name: card.deckName, createdAt: Date.now() };
          decksByName.set(deck.name, deck);
        }
      }
      importedDecks.set(deck.id, deck);
      return {
        id: crypto.randomUUID(),
        deckId: deck.id,
        ...(topic && { afnTopic: topic }),
        front: card.front.trim(),
        back: card.back.trim(),
        ...(card.imageDataUrl && { imageDataUrl: card.imageDataUrl, occlusion: card.occlusion }),
        ...initCardSM2(),
      };
    });

    try {
      importCollection({ decks: [...importedDecks.values()], cards });
    } catch (err) {
      setError(err.message);
      return;
    }
    setError("");
    setDraftCards([]);
    setImportText("");
    setSelectedFileName("");
    setImportImages(new Map());
    setImageAssignments(new Map());
    setMissingImage(null);
    showSuccess(`${valid.length} card${valid.length > 1 ? "s" : ""} salvo${valid.length > 1 ? "s" : ""} com sucesso!`);
  }

  const [detailSide, setDetailSide] = useState(null);
  const focusOptions = [
    { id: "question", label: "Foco na pergunta", description: "Pergunta detalhada e resposta curta" },
    { id: null, label: "Neutro", description: "Segue o padrão do modelo" },
    { id: "answer", label: "Foco na resposta", description: "Pergunta curta e resposta detalhada" },
  ];
  const focusIndex = focusOptions.findIndex(option => option.id === detailSide);
  const detailHint = detailSide === "question"
    ? "Faça uma pergunta mais detalhada, com contexto e sem revelar a resposta. Responda em poucas palavras."
    : detailSide === "answer"
      ? "Faça uma pergunta curta e direta. Dê uma resposta mais detalhada, explicando o motivo em duas ou três frases."
      : "";

  const preparedPrompt = buildFlashcardPrompt({
    count: cardCount,
    sourceMode,
    difficulty,
    promptScript,
    customPrompt,
    observation: [detailHint, observation].filter(Boolean).join("\n"),
  });

  return (
    <div className="w-full">
      <h2 className="studia-page-title text-2xl font-bold text-white mb-4">Criar Card</h2>
      {topic && (
        <section className="mb-5 rounded-xl border border-indigo-500 p-4 break-words">
          <p>{topicSourceLabel(topic)} · {topic.label}</p>
          <p className="text-sm my-2">Os cartões salvos aqui serão vinculados a este assunto.</p>
          <a className="underline" href={"?" + new URLSearchParams({afn: topic.id, tema: topic.label, modo: "revisar"})}>
            Revisar assunto ({collectionCards.filter(c => c.afnTopic?.id === topic.id || c.afnTopic?.id?.startsWith?.(topic.id + "~")).length})
          </a>
        </section>
      )}
      <PromptGuide ref={promptGuideRef} />
      <dialog
        ref={promptExampleRef}
        aria-labelledby="prompt-example-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            const rect = event.currentTarget.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right ||
                event.clientY < rect.top || event.clientY > rect.bottom) {
              event.currentTarget.close();
            }
          }
        }}
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 backdrop:bg-black/70"
      >
        <h3 id="prompt-example-title" className="text-lg font-semibold text-white">{promptExample.label}</h3>
        <p className="mt-2 text-sm">{promptExample.description}</p>
        {promptExample.id === "caderno_erros" && (
          <p className="mt-2 text-xs text-gray-400">Envie a questão que errou, o gabarito ou a correção e a fonte de estudo.</p>
        )}
        {promptExample.id === "oclusao_imagem" && (
          <p className="mt-2 text-xs text-gray-400">No card real, uma máscara cobre a região da imagem na frente.</p>
        )}
        <div className="mt-4 space-y-2">
          <div className="rounded-lg border border-gray-700 bg-gray-950 p-3">
            <p className="text-xs font-semibold text-indigo-400">Frente</p>
            <p className="mt-1 text-sm text-gray-200">{promptExample.example.front}</p>
          </div>
          <div className="rounded-lg border border-gray-700 bg-gray-950 p-3">
            <p className="text-xs font-semibold text-indigo-400">Verso</p>
            <p className="mt-1 text-sm text-gray-200">{promptExample.example.back}</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-400">Exemplo ilustrativo. Os seus cards devem seguir o material fornecido.</p>
        <form method="dialog" className="mt-4 text-right">
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500">Fechar</button>
        </form>
      </dialog>
      <DailyNotice
        ref={imageGuideRef}
        confirmationKey="studia-cards-image-guide-confirmed"
        title="Você pode editar os cards"
        onConfirm={openImagePicker}
      >
        <p className="my-4 text-sm leading-relaxed">
          Depois de pré-visualizar os cards, você pode editar as perguntas e respostas antes de salvar.
        </p>
      </DailyNotice>

      {/* Seleção de Deck */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 mb-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <label className="text-sm font-medium text-gray-300">
            🗂️ Deck de destino
          </label>
          {!isCreatingDeck && (
            <button
              type="button"
              onClick={() => setIsCreatingDeck(true)}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
            >
              + Novo deck
            </button>
          )}
        </div>

        {isCreatingDeck ? (
          <div className="flex gap-2 mt-2.5">
            <input
              type="text"
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreateInlineDeck();
                }
                if (e.key === "Escape") {
                  setIsCreatingDeck(false);
                  setNewDeckName("");
                }
              }}
              placeholder="Nome do novo deck..."
              autoFocus
              maxLength={50}
              className="flex-1 bg-gray-950 border border-indigo-500 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCreateInlineDeck}
              disabled={!newDeckName.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-on-accent text-sm font-medium px-4 py-2 rounded-lg"
            >
              Criar
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreatingDeck(false);
                setNewDeckName("");
              }}
              className="text-gray-400 hover:text-white text-sm px-3 py-2 rounded-lg"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <select
            value={selectedDeckId}
            onChange={(e) => setSelectedDeckId(e.target.value)}
            className="w-full mt-2 bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
          >
            {decks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deckDisplayName(deck, folders)}
              </option>
            ))}
          </select>
        )}
      </div>

      <div role="group" aria-label="Modo de criação" className="mb-4 grid w-full grid-cols-3 gap-2 rounded-xl bg-gray-900 p-1">
        {[
          { id: "manual", label: "Manual" },
          { id: "ai", label: "IA" },
          { id: "import", label: "Importar cards" },
        ].map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            aria-haspopup={id === "ai" ? "dialog" : undefined}
            onClick={() => {
              setMode(id);
              setError("");
              if (id === "ai") promptGuideRef.current.showIfNeeded();
            }}
            className={`min-w-0 rounded-lg px-2 py-2 text-sm font-medium transition-colors sm:px-4 ${
              mode === id ? "bg-indigo-600 text-on-accent" : "text-gray-400 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "manual" ? (
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-sm font-semibold text-indigo-300 mb-1">Frente (pergunta)</label>
            <AutoTextarea
              value={front}
              onChange={(e) => setFront(e.target.value)}
              rows={3}
              className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 resize-none"
              placeholder="Qual é a capital da França?"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-emerald-300 mb-1">Verso (resposta)</label>
            <AutoTextarea
              value={back}
              onChange={(e) => setBack(e.target.value)}
              rows={3}
              className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 resize-none"
              placeholder="Paris"
            />
          </div>
          <button
            onClick={handleManualSave}
            disabled={!front.trim() || !back.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-on-accent font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            Salvar Card
          </button>
        </div>
      ) : mode === "ai" ? (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,13fr)_minmax(0,7fr)] lg:items-stretch">
            {/* Script de Prompt */}
            <div className="bg-gray-900/80 border border-gray-800 rounded-xl p-4 space-y-2.5 lg:flex lg:flex-col lg:space-y-3">
              <label className="block text-sm font-medium text-white">
                Modelo de prompt
              </label>
              <div
                role="group"
                aria-label="Modelo de prompt"
                className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 lg:gap-3 lg:flex-1 xl:grid-cols-3"
              >
                {PROMPT_SCRIPTS.map((script) => (
                  <div key={script.id} className="relative min-w-0">
                    <button
                      type="button"
                      aria-pressed={promptScript === script.id}
                      onClick={() => {
                        setPromptScript(script.id);
                        setError("");
                        if (script.id === "extracao_total") {
                          setCardCount("auto");
                        }
                      }}
                      className={`min-w-0 w-full h-full min-h-12 pl-2 pr-9 py-2 rounded-lg text-xs font-medium break-words lg:min-h-16 lg:pl-3 lg:pr-10 lg:py-2.5 lg:text-sm transition-colors border ${
                        promptScript === script.id
                          ? "bg-indigo-600 text-on-accent border-indigo-500"
                          : "bg-gray-950 text-gray-300 border-gray-800 hover:border-gray-600 hover:text-white"
                      }`}
                    >
                      {script.label}
                    </button>
                    <button
                      type="button"
                      title={`Sobre ${script.label}`}
                      aria-label={`Ver exemplo de ${script.label}`}
                      aria-haspopup="dialog"
                      onClick={() => {
                        setPromptExample(script);
                        promptExampleRef.current?.showModal();
                      }}
                      className={`absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
                        promptScript === script.id
                          ? "border-current text-on-accent hover:opacity-80"
                          : "border-gray-700 bg-gray-900 text-gray-300 hover:text-white hover:border-indigo-400"
                      }`}
                    >
                      <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current">i</span>
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-400">
                {PROMPT_SCRIPTS.find((s) => s.id === promptScript)?.description}
              </p>
              {promptScript === "custom" && (
                <AutoTextarea
                  aria-label="Instruções do prompt personalizado"
                  rows={3}
                  value={customPrompt}
                  onChange={(e) => {
                    setCustomPrompt(e.target.value);
                    setStoredCustomPrompt(e.target.value);
                  }}
                  className="w-full bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 resize-none"
                  placeholder="Ex.: 'Gere perguntas em estilo de prova de residência médica, com foco em diagnóstico diferencial'..."
                />
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap lg:flex-col lg:items-stretch">
              <div className="flex min-w-0 flex-wrap items-center gap-2 lg:justify-center">
                <select
                  value={cardCount}
                  onChange={(e) => setCardCount(e.target.value)}
                  aria-label="Quantidade de cards"
                  className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-indigo-500"
                >
                  {CARD_COUNT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <select value={sourceMode} onChange={e => setSourceMode(e.target.value)}
                  aria-label="Fonte do conteúdo" title="Fonte do conteúdo"
                  className="min-w-0 bg-gray-900 border border-gray-700 rounded-lg px-2 py-2 text-sm text-gray-200 focus:outline-none focus:border-indigo-500">
                  <option value="material">Anexar material</option>
                  <option value="research">Pesquisar</option>
                </select>
                <div
                  role="group"
                  aria-label="Dificuldade dos cards"
                  className="inline-flex bg-gray-900 border border-gray-700 rounded-lg p-0.5"
                >
                  {DIFFICULTY_LEVELS.map((level) => (
                    <button
                      key={level.id}
                      type="button"
                      aria-pressed={difficulty === level.id}
                      onClick={() => setDifficulty(level.id)}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        difficulty === level.id
                          ? "bg-indigo-600 text-on-accent"
                          : "text-gray-400 hover:text-white"
                      }`}
                    >
                      {level.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="w-full min-w-0 rounded-lg border border-gray-700 px-2 py-2 sm:flex-1 sm:min-w-[280px] lg:order-first lg:w-full lg:min-w-0 lg:flex-none lg:py-1.5">
                <input type="range" min="0" max="2" step="1"
                  aria-label="Foco dos cards"
                  aria-valuetext={focusOptions[focusIndex].label + " — " + focusOptions[focusIndex].description}
                  value={focusIndex}
                  onChange={event => setDetailSide(focusOptions[Number(event.target.value)].id)}
                  className="mx-auto block h-5 cursor-pointer accent-indigo-500"
                  style={{width: "calc(66.6667% + 16px)"}}
                />
                <div className="grid grid-cols-3">
                  {focusOptions.map(({ id, label, description }) => (
                    <button type="button" key={label} aria-pressed={detailSide === id}
                      onClick={() => setDetailSide(id)}
                      className={`rounded-lg px-1 py-1 text-center transition-colors ${detailSide === id
                        ? "bg-indigo-600 text-on-accent" : "text-gray-300 hover:bg-gray-800"}`}>
                      <span className="block text-sm font-semibold">{label}</span>
                      <span className="block text-xs leading-tight">{description}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="w-full min-w-0 sm:basis-full lg:basis-auto">
                <label htmlFor="prompt-observation" className="mb-1 block text-sm text-gray-400">
                  Observações (opcional)
                </label>
                <AutoTextarea
                  id="prompt-observation"
                  value={observation}
                  onChange={(event) => setObservation(event.target.value)}
                  rows={4}
                  placeholder={sourceMode === "research" ? "Informe o assunto da pesquisa e a ênfase desejada. Ex.: prazos, conceitos, exceções." : "Informe um tema, cole suas anotações ou indique o foco. Ex.: ênfase temática em prazos, exceções legais e diferenças entre conceitos."}
                  className="block w-full min-w-0 resize-y bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm leading-5 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="w-full min-w-0 space-y-2 sm:basis-full lg:mt-auto lg:basis-auto">
                <div className="relative grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="min-w-0 rounded-lg bg-indigo-600 px-2 py-2 text-center text-xs font-semibold leading-tight text-on-accent hover:bg-indigo-500 xl:text-sm"
                  >
                    Copiar prompt
                  </button>
                  {[
                    { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
                    { id: "gemini", name: "Gemini", url: "https://gemini.google.com/app" },
                  ].map(({ id, name, url }) => (
                    <div key={id} className="group min-w-0">
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-describedby={`${id}-upload-tip`}
                        className="flex h-full min-h-10 items-center justify-center rounded-lg border border-gray-700 px-1.5 py-2 text-center text-xs leading-tight text-white hover:bg-gray-800 xl:text-sm"
                      >
                        Abrir {name} ↗
                      </a>
                      <span
                        id={`${id}-upload-tip`}
                        role="tooltip"
                        className="pointer-events-none absolute left-0 top-full z-10 mt-1 w-max max-w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-gray-200 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                      >
                        {sourceMode === "material" ? <>Entre na sua conta no {name}, se necessário, e anexe os PDFs, imagens ou capturas de tela à conversa.</> : <>Entre na sua conta no {name}, se necessário, e informe o assunto a pesquisar.</>}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-gray-300">
                  {sourceMode === "material" ? <> <strong className="text-indigo-300">Copie e cole o prompt na IA escolhida e anexe o material de referência.</strong> Para maior precisão, a IA deve seguir o prompt e utilizar exclusivamente o material fornecido, sem recorrer a outras fontes.</> : <><strong className="text-indigo-300">Copie e cole o prompt na IA escolhida e informe o assunto.</strong> A IA deverá pesquisar em fontes confiáveis, indicar as referências e não inventar informações.</>} <strong className="text-white">Confira os cards antes de importar.</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Prompt preparado */}
          <div className="-mt-2 lg:mt-0">
            <label htmlFor="prepared-prompt" className="mb-2 block text-sm text-gray-400">
              Prompt
            </label>
            <AutoTextarea id="prepared-prompt" ref={promptInputRef} readOnly value={preparedPrompt} rows={10}
              className="w-full resize-none rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-sm leading-5 text-gray-200 focus:border-indigo-500 focus:outline-none" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-white">Arquivo de cards (.json ou .csv)</p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => cardFileInputRef.current?.click()}
                disabled={readingFile}
                aria-describedby="card-file-status"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500 disabled:opacity-40"
              >
                Escolher arquivo
              </button>
              <span id="card-file-status" role="status" className="min-w-0 break-all text-sm text-gray-400">
                {selectedFileName || "Nenhum arquivo selecionado"}
              </span>
            </div>
            <input ref={cardFileInputRef} type="file" accept=".json,.csv,application/json,text/csv" onChange={handleImportFile} hidden />
            <p className="text-sm text-gray-400">
              No CSV, use frente e verso nas duas primeiras colunas e inclua o baralho na terceira, se quiser. Para restaurar uma cópia com progresso, use Opções → Restaurar progresso.
            </p>
          </div>

          <div className="space-y-2">
            <h3 id="occlusion-images-title" className="text-lg font-semibold text-blue-300">
              Imagens para oclusão (opcional)
            </h3>
            <p id="occlusion-images-help" className="text-sm text-gray-400">
              Selecione as imagens da IA e confira as áreas ocultadas na prévia.
              Se houver várias imagens com nomes diferentes dos indicados no JSON, associe cada arquivo ao nome correspondente.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!imageGuideRef.current.showIfNeeded()) openImagePicker();
                }}
                disabled={readingFile}
                aria-describedby="occlusion-images-help"
                className="rounded-lg bg-orange-700 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-orange-800 disabled:opacity-40"
              >
                Procurar imagens
              </button>
              <span role="status" className="min-w-0 break-words text-sm text-gray-300">
                {importImages.size > 0 ? [...importImages.keys()].join(", ") : "Nenhuma imagem selecionada"}
              </span>
            </div>
            <input
              ref={imageFileInputRef}
              accept="image/png,image/jpeg,image/webp,image/gif"
              type="file"
              multiple
              disabled={readingFile}
              onChange={handleImportImages}
              hidden
            />
            {missingImage?.filename && importImages.size > 0 && (
              <label className="block space-y-1 text-sm text-gray-200">
                <span>Qual arquivo corresponde a "{missingImage.filename}"?</span>
                <select
                  value=""
                  disabled={readingFile}
                  onChange={handleAssignImage}
                  className="block w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-white"
                >
                  <option value="">Escolha uma das imagens selecionadas</option>
                  {[...importImages.keys()].map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="card-json" className="block text-sm font-medium text-white">
              Ou cole o JSON dos cards
            </label>
            <AutoTextarea id="card-json" value={importText} rows={4}
              disabled={readingFile}
              onChange={(event) => {
                setImportText(event.target.value);
                setMissingImage(null);
                setImageAssignments(new Map());
              }}
              className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200"
            />
            <button
              type="button"
              onClick={() => previewCards(importText)}
              disabled={readingFile || !importText.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-on-accent font-semibold px-4 py-2 rounded-lg"
            >
              {readingFile ? "Lendo arquivo…" : "Pré-visualizar cards"}
            </button>
          </div>

          {draftCards.length > 0 && (
            <div className="mt-2 space-y-3 border-t border-gray-800 pt-5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-white">
                  Cards para revisar ({draftCards.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setDraftCards([])}
                  className="text-xs text-gray-500 hover:text-gray-300"
                >
                  Descartar todos
                </button>
              </div>

              <div className="space-y-3">
                {draftCards.map((card, idx) => (
                  <div
                    key={card.tempId}
                    className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>Card #{idx + 1}{card.deckName && ` · ${card.deckName}`}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDraft(card.tempId)}
                        className="hover:text-red-400"
                      >
                        Remover ✕
                      </button>
                    </div>
                    {card.imageDataUrl && (
                      <OccludedImage src={card.imageDataUrl} occlusion={card.occlusion} />
                    )}
                    <label className="block text-xs font-semibold text-indigo-300" htmlFor={`draft-front-${card.tempId}`}>Frente</label>
                    <AutoTextarea id={`draft-front-${card.tempId}`}
                      rows={2}
                      value={card.front}
                      onChange={(e) => handleUpdateDraft(card.tempId, "front", e.target.value)}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                      placeholder="Frente"
                    />
                    <label className="block text-xs font-semibold text-emerald-300" htmlFor={`draft-back-${card.tempId}`}>Verso</label>
                    <AutoTextarea id={`draft-back-${card.tempId}`}
                      rows={2}
                      value={card.back}
                      onChange={(e) => handleUpdateDraft(card.tempId, "back", e.target.value)}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-indigo-500 resize-none"
                      placeholder="Verso"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleSaveAllDrafts}
                disabled={readingFile || !draftCards.some((card) => card.front.trim() && card.back.trim())}
                className="w-full bg-green-600 hover:bg-green-500 disabled:opacity-40 text-on-accent font-semibold px-6 py-3 rounded-xl transition-colors"
              >
                ✅ Salvar {draftCards.length} card{draftCards.length > 1 ? "s" : ""} em Meus Decks
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 bg-red-900/40 border border-red-700 text-red-300 rounded-xl px-4 py-3 text-sm">
          ⚠️ {error}
        </div>
      )}

      {successMessage && (
        <div role="status" className="mt-4 bg-green-900/40 border border-green-700 text-green-300 rounded-xl px-4 py-3 text-sm">
          ✅ {successMessage}
        </div>
      )}
    </div>
  );
}
