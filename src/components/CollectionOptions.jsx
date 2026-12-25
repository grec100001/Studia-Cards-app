import { useEffect, useRef, useState } from "react";
import { useCards } from "../hooks/useCards";
import { createCollectionBackup, readCollectionBackup } from "../utils/collectionBackup";
import { downloadFile } from "../utils/downloadFile";
import { getTheme, saveTheme, THEMES } from "../utils/theme";
import { saveVisualStyle, VISUAL_STYLES } from "../utils/visualStyle";
import { useVisualStyle } from "../hooks/useVisualStyle";
import { assertFileSize, IMPORT_LIMITS } from "../utils/importLimits";
import InstallWebApp from "./InstallWebApp";
import ResetProgressOptions from "./ResetProgressOptions";
import SchedulerOptions from "./SchedulerOptions";

const actionClass = "w-full rounded-lg px-3 py-2 text-left text-sm text-white hover:bg-gray-800 focus-visible:bg-gray-800 disabled:opacity-40";

export default function CollectionOptions() {
  const { cards, decks, folders, importCollection, storageError, schedulerSettings } = useCards();
  const menuRef = useRef(null);
  const buttonRef = useRef(null);
  const fileInput = useRef(null);
  const panelRef = useRef(null);
  const [theme, setTheme] = useState(getTheme);
  const visualStyle = useVisualStyle();
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    function handleOutsidePointerDown(event) {
      const menu = menuRef.current;
      if (menu?.open && !menu.contains(event.target)) menu.open = false;
    }

    function handlePointerMove(event) {
      const menu = menuRef.current;
      if (!menu?.open || event.pointerType !== "mouse" || menu.contains(event.target)) return;

      // Include the space between the trigger and the wider dropdown.
      const trigger = buttonRef.current.getBoundingClientRect();
      const panel = panelRef.current.getBoundingClientRect();
      if (event.clientX < Math.min(trigger.left, panel.left) ||
          event.clientX > Math.max(trigger.right, panel.right) ||
          event.clientY < trigger.top || event.clientY > panel.bottom) {
        menu.open = false;
      }
    }

    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
    document.addEventListener("pointermove", handlePointerMove);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointerDown, true);
      document.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  function exportBackup() {
    setError("");
    downloadFile(createCollectionBackup({ cards, decks, folders, schedulerSettings }), "application/json", "studia-cards-backup.json");
    setMessage("Download solicitado. Confira a pasta Downloads do navegador.");
  }

  async function importBackup(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = "";
    if (!file) return;

    setImporting(true);
    setError("");
    setMessage("");
    try {
      assertFileSize(file, IMPORT_LIMITS.backup);
      const { cards: addedCards, decks: addedDecks, folders: addedFolders } = importCollection(readCollectionBackup(await file.text()));
      setMessage(addedCards || addedDecks || addedFolders
        ? `Importados: ${addedCards} card(s) ${addedDecks} baralho(s) e ${addedFolders} pasta(s).`
        : "A cópia de segurança não tem novos cards, baralhos ou pastas.");
    } catch (err) {
      setError(err instanceof SyntaxError ? "Selecione uma cópia de segurança válida do Studia Cards (.json)." : err.message);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="relative col-start-2 row-start-1 justify-self-end md:col-start-3">
      <div className="flex flex-wrap justify-end items-center gap-2">
        <div className="relative">
          <button id="cards-account" type="button" hidden aria-haspopup="dialog" className="max-w-[30vw] truncate rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-on-accent md:max-w-[160px]">Login</button>
          <div id="cards-menu" hidden className="absolute right-0 top-full z-30 mt-1 min-w-full rounded-xl border border-gray-700 bg-gray-950 p-1 shadow-xl">
            <button id="cards-leave" type="button" className={actionClass}>Sair</button>
          </div>
        </div>
    <details id="cards-options"
      ref={menuRef}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.currentTarget.open = false;
        buttonRef.current?.focus();
      }}
      className="relative col-start-2 row-start-1 justify-self-end md:col-start-3"
    >
      <summary ref={buttonRef} className="cursor-pointer list-none rounded-lg border border-gray-700 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800">
        Opções <span aria-hidden="true">▾</span>
      </summary>
      <div ref={panelRef} className="absolute right-0 top-full z-20 w-64 pt-2">
        <div className="space-y-1 rounded-xl border border-gray-700 bg-gray-950 p-2 shadow-xl">
          <button type="button" onClick={exportBackup} aria-describedby="save-progress-help" className={actionClass}>
            Salvar progresso (.json)
          </button>
          <p id="save-progress-help" className="px-3 pb-2 text-xs text-gray-400">
            Baixa uma cópia com seus baralhos, cards, observações, imagens e progresso de revisão.
          </p>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={importing}
            aria-describedby="restore-progress-help" className={actionClass}>
            {importing ? "Restaurando…" : "Restaurar progresso (.json)"}
          </button>
          <p id="restore-progress-help" className="px-3 pb-2 text-xs text-gray-400">
            Adiciona à coleção os baralhos e cards da cópia que ainda faltam, com o progresso salvo.
          </p>
          <div className="border-t border-gray-800 pt-1">
            <ResetProgressOptions className={actionClass} onOpen={() => { if (menuRef.current) menuRef.current.open = false; }} />
          </div>
          <div className="border-t border-gray-800 pt-1">
            <InstallWebApp className={actionClass} />
          </div>
          <div className="border-t border-gray-800 pt-1">
            <SchedulerOptions className={actionClass} />
          </div>
          <details className="border-t border-gray-800 pt-1">
            <summary className={`flex cursor-pointer list-none items-center justify-between ${actionClass}`}>
              Estilo visual
              <span className="text-xs text-gray-400">{VISUAL_STYLES.find(({ id }) => id === visualStyle)?.label}</span>
            </summary>
            <fieldset aria-label="Estilo visual do site" className="grid grid-cols-2 gap-1 px-2 pb-2">
              {VISUAL_STYLES.map(({ id, label }) => (
                <label key={id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-gray-200 hover:bg-gray-800">
                  <input type="radio" name="studia-visual-style" value={id} checked={visualStyle === id}
                    onChange={() => saveVisualStyle(id)} className="accent-indigo-500" />
                  {label}
                </label>
              ))}
            </fieldset>
          </details>
          <details className="border-t border-gray-800 pt-1">
            <summary className={`flex cursor-pointer list-none items-center justify-between ${actionClass}`}>
              Temas
              <span className="text-xs text-gray-400">{THEMES.find(({ id }) => id === theme)?.label}</span>
            </summary>
            <fieldset aria-label="Tema do site" className="grid grid-cols-2 gap-1 px-2 pb-2">
              {THEMES.map(({ id, label }) => (
                <label key={id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-gray-200 hover:bg-gray-800">
                  <input
                    type="radio"
                    name="studia-theme"
                    value={id}
                    checked={theme === id}
                    onChange={() => {
                      saveTheme(id);
                      setTheme(id);
                    }}
                    className="accent-indigo-500"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </details>
          <input ref={fileInput} type="file" accept=".json,application/json" onChange={importBackup} hidden />
          {message && <p role="status" className="px-3 py-1 text-xs text-green-300">{message}</p>}
          {error && <p role="alert" className="px-3 py-1 text-xs text-red-300">{error}</p>}
        </div>
      </div>
    </details>
      </div>
      <button id="cards-sync" hidden type="button" className="mt-1 w-full text-right text-xs text-indigo-400 hover:underline" />
      <p id="cards-saved" role="status" hidden={storageError} className="mt-1 text-right text-xs text-gray-400">Coleção salva neste navegador</p>
      <dialog id="cards-notice" aria-labelledby="cards-title" aria-describedby="welcome-message"
        className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-gray-700 bg-gray-900 p-6 text-gray-200 shadow-xl backdrop:bg-black/70">
        <h2 id="cards-title" className="text-2xl font-semibold text-white">Bem-vindo!</h2>
        <p id="welcome-message" className="mt-3 text-sm leading-relaxed text-gray-300">
          O conhecimento se constrói um dia de cada vez. Com a repetição espaçada, cada revisão fortalece sua memória e transforma o estudo de hoje em aprendizado duradouro.
        </p>
        {!/Mac|iPhone|iPad|iPod/.test(navigator.platform || "") && (
          <p className="mt-4 hidden border-t border-gray-800 pt-3 text-xs leading-relaxed text-gray-400 md:block">
            Para uma melhor visualização em tela cheia, pressione{" "}
            {document.fullscreenEnabled ? (
              <button type="button" className="rounded border border-gray-700 px-1.5 py-0.5 font-medium text-gray-200 hover:bg-gray-800"
                title="Clique para entrar ou sair da tela cheia quando disponível"
                onClick={() => {
                  const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
                  action.catch(() => {});
                }}>F11</button>
            ) : <kbd className="rounded border border-gray-700 px-1.5 py-0.5 font-sans">F11</kbd>}.
          </p>
        )}
        <form method="dialog" className="mt-5 flex justify-end">
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500">Começar</button>
        </form>
      </dialog>
    </div>
  );
}
