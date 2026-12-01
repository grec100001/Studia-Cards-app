import { useEffect, useRef, useState } from "react";
import OccludedImage from "../components/OccludedImage";
import { useCards } from "../hooks/useCards";
import { initCardSM2 } from "../utils/sm2";
import {
  CARD_COUNT_OPTIONS,
  clearStoredApiKey,
  DIFFICULTY_LEVELS,
  GEMINI_MODELS,
  generateFlashcardsWithGemini,
  getEffectiveApiKey,
  getStoredApiKey,
  getStoredCustomPrompt,
  isSupportedAttachment,
  PROMPT_SCRIPTS,
  setStoredApiKey,
  setStoredCustomPrompt,
} from "../utils/gemini";

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function CreateCard() {
  const { decks, addCard, createDeck } = useCards();
  const [selectedDeckId, setSelectedDeckId] = useState(() => decks[0]?.id || "geral");
  const [isCreatingDeck, setIsCreatingDeck] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [aiText, setAiText] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [cardCount, setCardCount] = useState("5");
  const [difficulty, setDifficulty] = useState("medio");
  const [promptScript, setPromptScript] = useState("padrao");
  const [customPrompt, setCustomPrompt] = useState(() => getStoredCustomPrompt());
  const [revealedDrafts, setRevealedDrafts] = useState({});
  const [selectedModel, setSelectedModel] = useState("auto");
  const [lastModelUsed, setLastModelUsed] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredApiKey());
  const [showKey, setShowKey] = useState(false);
  const [hasSavedKey, setHasSavedKey] = useState(() => Boolean(getEffectiveApiKey()));
  const [isEditingKey, setIsEditingKey] = useState(() => !Boolean(getEffectiveApiKey()));
  const [draftCards, setDraftCards] = useState([]);
  const [mode, setMode] = useState("manual"); // "manual" | "ai"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const fileInputRef = useRef(null);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;

  useEffect(() => {
    return () => {
      attachmentsRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  function showSuccess(msg) {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 3000);
  }

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const valid = [];
    const rejected = [];

    incoming.forEach((file) => {
      if (isSupportedAttachment(file)) {
        valid.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          name: file.name || "print-colado.png",
          size: file.size,
          isPdf: file.type === "application/pdf",
          previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
        });
      } else {
        rejected.push(file.name || "arquivo");
      }
    });

    if (rejected.length > 0) {
      setError(`Formato não suportado (${rejected.join(", ")}). Envie PDFs ou imagens (PNG, JPG, WebP).`);
    } else {
      setError("");
    }

    if (valid.length > 0) {
      setAttachments((prev) => [...prev, ...valid]);
    }
  }

  function removeAttachment(id) {
    setAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  }

  function clearAttachments() {
    setAttachments((prev) => {
      prev.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
      return [];
    });
  }

  function handlePaste(event) {
    if (mode !== "ai") return;
    const items = Array.from(event.clipboardData?.items || []);
    const pastedImages = items
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item, idx) => {
        const blob = item.getAsFile();
        if (!blob) return null;
        const ext = blob.type.split("/")[1] || "png";
        const name = blob.name && blob.name !== "image.png"
          ? blob.name
          : `print-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}-${idx + 1}.${ext}`;
        return new File([blob], name, { type: blob.type });
      })
      .filter(Boolean);

    if (pastedImages.length > 0) {
      event.preventDefault();
      addFiles(pastedImages);
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    addFiles(event.dataTransfer?.files);
  }

  function handleManualSave() {
    if (!front.trim() || !back.trim()) return;
    addCard({
      id: Date.now(),
      deckId: selectedDeckId,
      front: front.trim(),
      back: back.trim(),
      ...initCardSM2(),
    });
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

  function handleSaveKey() {
    if (!apiKeyInput.trim()) return;
    setStoredApiKey(apiKeyInput);
    const saved = Boolean(getEffectiveApiKey(apiKeyInput));
    setHasSavedKey(saved);
    setShowKey(false);
    setIsEditingKey(!saved);
    setError("");
    showSuccess("Chave da Gemini API salva e ocultada com segurança no navegador.");
  }

  function handleClearKey() {
    clearStoredApiKey();
    setApiKeyInput("");
    setShowKey(false);
    const stillHasEnvKey = Boolean(getEffectiveApiKey(""));
    setHasSavedKey(stillHasEnvKey);
    setIsEditingKey(!stillHasEnvKey);
    setError("");
  }

  async function handleAIGenerate() {
    if (!aiText.trim() && attachments.length === 0) return;
    setLoading(true);
    setError("");
    setSuccessMessage("");

    try {
      const { cards: generated, modelUsed } = await generateFlashcardsWithGemini(aiText, {
        apiKey: apiKeyInput,
        count: cardCount === "auto" ? "auto" : Number(cardCount),
        difficulty,
        promptScript,
        customPrompt,
        files: attachments.map((item) => item.file),
        model: selectedModel,
      });

      if (generated.length === 0) {
        setError("Nenhum card foi gerado a partir desse material. Tente enviar outro trecho ou imagem.");
        return;
      }

      setLastModelUsed(modelUsed);
      setRevealedDrafts({});
      setDraftCards(
        generated.map((item, i) => ({
          tempId: Date.now() + i,
          front: item.front,
          back: item.back,
          imageDataUrl: item.imageDataUrl || null,
          occlusion: item.occlusion || null,
        }))
      );
    } catch (err) {
      setError(err.message || "Erro ao chamar a Gemini API.");
    } finally {
      setLoading(false);
    }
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

    const baseTime = Date.now();
    valid.forEach((card, i) => {
      addCard({
        id: baseTime + i,
        deckId: selectedDeckId,
        front: card.front.trim(),
        back: card.back.trim(),
        ...(card.imageDataUrl ? { imageDataUrl: card.imageDataUrl } : {}),
        ...(card.occlusion ? { occlusion: card.occlusion } : {}),
        ...initCardSM2(),
      });
    });

    setDraftCards([]);
    setAiText("");
    clearAttachments();
    showSuccess(`${valid.length} card${valid.length > 1 ? "s" : ""} salvo${valid.length > 1 ? "s" : ""} com sucesso!`);
  }

  const canGenerate = (aiText.trim().length > 0 || attachments.length > 0) && !loading;

  return (
    <div className="max-w-2xl mx-auto" onPaste={handlePaste}>
      <h2 className="text-2xl font-bold text-white mb-6">Criar Card</h2>

      {/* Seleção de Deck */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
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
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-medium px-4 py-2 rounded-lg"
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
                {deck.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Toggle */}
      <div className="flex gap-2 mb-6 p-1 bg-gray-900 rounded-xl w-fit">
        <button
          onClick={() => {
            setMode("manual");
            setError("");
          }}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === "manual" ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"
          }`}
        >
          ✏️ Manual
        </button>
        <button
          onClick={() => {
            setMode("ai");
            setError("");
          }}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === "ai" ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"
          }`}
        >
          ✨ Gerar com IA (Gemini)
        </button>
      </div>

      {mode === "manual" ? (
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Frente (pergunta)</label>
            <textarea
              value={front}
              onChange={(e) => setFront(e.target.value)}
              rows={3}
              className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 resize-none"
              placeholder="Qual é a capital da França?"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Verso (resposta)</label>
            <textarea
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
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            Salvar Card
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Configuração da Chave Gemini */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-sm font-medium text-white flex items-center gap-2">
                <span>🔑 Chave da Gemini API</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    hasSavedKey
                      ? "bg-green-900/50 text-green-300 border border-green-700/60"
                      : "bg-yellow-900/40 text-yellow-300 border border-yellow-700/50"
                  }`}
                >
                  {hasSavedKey ? "Salva e oculta" : "Necessária"}
                </span>
              </div>

              {hasSavedKey && !isEditingKey ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowKey(false);
                      setIsEditingKey(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs text-gray-200 transition-colors"
                  >
                    Alterar chave
                  </button>
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-red-900/60 text-xs text-gray-400 hover:text-red-300 transition-colors"
                  >
                    Remover
                  </button>
                </div>
              ) : (
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-indigo-400 hover:underline"
                >
                  Obter chave no Google AI Studio →
                </a>
              )}
            </div>

            {(!hasSavedKey || isEditingKey) && (
              <>
                <div className="flex gap-2 flex-wrap sm:flex-nowrap">
                  <input
                    type={showKey ? "text" : "password"}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Cole sua chave AIza..."
                    className="flex-1 min-w-0 bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    className="px-3 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs text-gray-300"
                  >
                    {showKey ? "Ocultar" : "Mostrar"}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveKey}
                    disabled={!apiKeyInput.trim()}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-semibold text-white"
                  >
                    Salvar
                  </button>
                  {hasSavedKey && (
                    <button
                      type="button"
                      onClick={() => {
                        setApiKeyInput(getStoredApiKey());
                        setShowKey(false);
                        setIsEditingKey(false);
                      }}
                      className="px-3 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs text-gray-400"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-500">
                  Sua chave fica salva apenas no navegador (<code className="text-gray-400">localStorage</code>) e nunca é enviada para o GitHub.
                </p>
              </>
            )}
          </div>

          {/* Upload de PDF, imagens e prints */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm text-gray-400">
                Anexar PDFs, imagens ou prints (opcional)
              </label>
              {attachments.length > 0 && (
                <button
                  type="button"
                  onClick={clearAttachments}
                  className="text-xs text-gray-500 hover:text-gray-300"
                >
                  Limpar anexos ({attachments.length})
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
                isDragging
                  ? "border-indigo-400 bg-indigo-950/30"
                  : "border-gray-700 bg-gray-900/60 hover:border-gray-500"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="application/pdf,image/*"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
              <p className="text-sm text-gray-200 font-medium">
                📎 Clique para selecionar, arraste aqui ou cole um print (<kbd className="px-1.5 py-0.5 bg-gray-800 rounded text-xs">Ctrl+V</kbd>)
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Suporta PDF, PNG, JPG e WebP (até 25 MB no total)
              </p>
            </div>

            {attachments.length > 0 && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {attachments.map((item) => (
                  <div
                    key={item.id}
                    className="bg-gray-900 border border-gray-800 rounded-xl p-2.5 flex items-center gap-3"
                  >
                    {item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt={item.name}
                        className="w-11 h-11 rounded-lg object-cover border border-gray-700 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-red-950/60 border border-red-800/60 flex items-center justify-center text-lg flex-shrink-0">
                        📄
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-white truncate">{item.name}</p>
                      <p className="text-xs text-gray-500">
                        {item.isPdf ? "PDF" : "Imagem"} • {formatFileSize(item.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(item.id)}
                      aria-label={`Remover ${item.name}`}
                      className="text-gray-500 hover:text-red-400 px-1.5 py-1 text-sm flex-shrink-0"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Script de Prompt */}
          <div className="bg-gray-900/80 border border-gray-800 rounded-xl p-4 space-y-2.5">
            <label className="block text-sm font-medium text-white">
              📜 Script de Prompt
            </label>
            <div
              role="group"
              aria-label="Script de prompt"
              className="flex flex-wrap gap-2"
            >
              {PROMPT_SCRIPTS.map((script) => (
                <button
                  key={script.id}
                  type="button"
                  onClick={() => {
                    setPromptScript(script.id);
                    setError("");
                    if (script.id === "extracao_total") {
                      setCardCount("auto");
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                    promptScript === script.id
                      ? "bg-indigo-600 text-white border-indigo-500"
                      : "bg-gray-950 text-gray-300 border-gray-800 hover:border-gray-600 hover:text-white"
                  }`}
                >
                  {script.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-400">
              {PROMPT_SCRIPTS.find((s) => s.id === promptScript)?.description}
            </p>
            {promptScript === "custom" && (
              <textarea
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

          {/* Entrada de texto/tema */}
          <div>
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
              <label className="block text-sm text-gray-400">
                Texto, tema ou instruções para a IA {attachments.length > 0 ? "(opcional com anexo)" : ""}
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  aria-label="Modelo Gemini"
                  className="bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-1 text-xs text-gray-200 focus:outline-none focus:border-indigo-500"
                >
                  {GEMINI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  value={cardCount}
                  onChange={(e) => setCardCount(e.target.value)}
                  aria-label="Quantidade de cards"
                  className="bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-1 text-xs text-gray-200 focus:outline-none focus:border-indigo-500"
                >
                  {CARD_COUNT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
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
                      onClick={() => setDifficulty(level.id)}
                      className={`px-2.5 py-0.5 rounded-md text-xs font-medium transition-colors ${
                        difficulty === level.id
                          ? "bg-indigo-600 text-white"
                          : "text-gray-400 hover:text-white"
                      }`}
                    >
                      {level.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <textarea
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              rows={5}
              className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 resize-none"
              placeholder={
                attachments.length > 0
                  ? "Opcional: ex. 'Foque nas definições e fórmulas principais do PDF/imagem'..."
                  : "Cole aqui suas anotações, trecho de livro ou informe um tema (ex.: 'Principais comandos do Git')..."
              }
            />
          </div>

          <button
            onClick={handleAIGenerate}
            disabled={!canGenerate}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            {loading ? "Analisando material e gerando cards..." : "✨ Gerar prévia com Gemini"}
          </button>

          {/* Prévia editável dos cards gerados */}
          {draftCards.length > 0 && (
            <div className="mt-2 space-y-3 border-t border-gray-800 pt-5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-white">
                  Prévia gerada ({draftCards.length} cards{lastModelUsed ? ` • ${lastModelUsed}` : ""}) — edite se quiser antes de salvar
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
                      <span>Card #{idx + 1}</span>
                      <div className="flex items-center gap-3">
                        {card.imageDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedDrafts((prev) => ({
                                ...prev,
                                [card.tempId]: !prev[card.tempId],
                              }))
                            }
                            className="text-indigo-400 hover:text-indigo-300"
                          >
                            {revealedDrafts[card.tempId] ? "Ver frente (oculta)" : "Ver verso (revelada)"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveDraft(card.tempId)}
                          className="hover:text-red-400"
                        >
                          Remover ✕
                        </button>
                      </div>
                    </div>
                    {card.imageDataUrl && (
                      <div className="flex justify-center py-1">
                        <OccludedImage
                          src={card.imageDataUrl}
                          occlusion={card.occlusion}
                          revealed={Boolean(revealedDrafts[card.tempId])}
                          maxHeightClass="max-h-48"
                        />
                      </div>
                    )}
                    <input
                      type="text"
                      value={card.front}
                      onChange={(e) => handleUpdateDraft(card.tempId, "front", e.target.value)}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                      placeholder="Frente"
                    />
                    <textarea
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
                className="w-full bg-green-600 hover:bg-green-500 text-white font-semibold px-6 py-3 rounded-xl transition-colors"
              >
                ✅ Salvar {draftCards.length} card{draftCards.length > 1 ? "s" : ""} em Meus Decks
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 bg-red-900/40 border border-red-700 text-red-300 rounded-xl px-4 py-3 text-sm">
          ⚠️ {error}
        </div>
      )}

      {successMessage && (
        <div className="mt-4 bg-green-900/40 border border-green-700 text-green-300 rounded-xl px-4 py-3 text-sm">
          ✅ {successMessage}
        </div>
      )}
    </div>
  );
}
