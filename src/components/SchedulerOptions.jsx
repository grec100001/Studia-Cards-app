import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCards } from "../hooks/useCards";
import { FSRS_MIN_RETENTION, FSRS_MAX_RETENTION } from "../utils/schedulerData";

export default function SchedulerOptions({ className }) {
  const { schedulerSettings: settings, setSchedulerSettings, accountScope } = useCards();
  const dialog = useRef(null);
  const [draft, setDraft] = useState(settings);
  const [error, setError] = useState("");

  useEffect(() => {
    if (dialog.current?.open) dialog.current.close();
  }, [accountScope]);

  function open() {
    setDraft({ ...settings });
    setError("");
    dialog.current?.showModal();
  }

  function save(event) {
    event.preventDefault();
    try {
      setSchedulerSettings(draft);
      dialog.current?.close();
    } catch (err) {
      setError(err.message || "Não foi possível salvar a configuração.");
    }
  }

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={open} className={className}>
        <span className="flex items-center justify-between gap-2">
          Algoritmo de revisão
          <span className="text-xs text-gray-400">{settings.algorithm === "fsrs" ? "FSRS" : "SM-2"}</span>
        </span>
      </button>
      {createPortal(<dialog ref={dialog} aria-labelledby="scheduler-title"
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 backdrop:bg-black/70">
        <h3 id="scheduler-title" className="text-lg font-semibold text-white">Algoritmo de revisão</h3>
        <form onSubmit={save} className="mt-4 space-y-4">
          <fieldset className="space-y-2" aria-label="Escolher algoritmo">
            {[{ id: "sm2", label: "SM-2 Adaptado", description: "Regras previsíveis, com etapas curtas e prazos definidos pela avaliação." },
              { id: "fsrs", label: "FSRS (padrão)", description: "Calcula os intervalos com base na dificuldade, na estabilidade da memória e na retenção desejada." }].map(model => (
              <label key={model.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-700 p-3">
                <input type="radio" name="scheduler" value={model.id} checked={draft.algorithm === model.id}
                  onChange={() => setDraft(previous => ({ ...previous, algorithm: model.id }))} className="mt-1 accent-indigo-500" />
                <span>
                  <span className="block font-medium text-white">{model.label}</span>
                  <span className="mt-1 block text-xs text-gray-400">{model.description}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {draft.algorithm === "fsrs" && (
            <div className="space-y-2 rounded-lg border border-gray-700 p-3">
              <label htmlFor="fsrs-retention" className="flex items-center justify-between gap-2 text-sm font-medium text-white">
                Meta de retenção <span className="text-indigo-400 tabular-nums">{draft.retention}%</span>
              </label>
              <input id="fsrs-retention" type="range" min={FSRS_MIN_RETENTION} max={FSRS_MAX_RETENTION} step="1"
                value={draft.retention} onChange={event => setDraft(previous => ({ ...previous, retention: Number(event.target.value) }))}
                aria-valuetext={draft.retention + "%"} className="w-full accent-indigo-500" />
              <div className="flex justify-between text-xs text-gray-400"><span>70%</span><span>90% recomendado</span><span>97%</span></div>
              <p className="text-xs text-gray-400">Quanto maior a meta, mais frequentes podem ser as revisões. O cálculo é uma estimativa, não uma garantia de memorização.</p>
              <p className="text-xs text-gray-400">No FSRS, Difícil significa que você lembrou corretamente com esforço. Se esqueceu a resposta, escolha Errei.</p>
            </div>
          )}
          <p className="text-xs leading-relaxed text-gray-400">A escolha vale para as próximas avaliações. As datas agendadas e o histórico existente não serão alterados. O FSRS usa os parâmetros padrão e as avaliações reais registradas a partir desta atualização.</p>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()} className="rounded-lg border border-gray-700 px-4 py-2 text-sm text-white">Cancelar</button>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500">Salvar</button>
          </div>
          <a href={import.meta.env.BASE_URL + "licenses/ts-fsrs.txt"} target="_blank" rel="noopener noreferrer" className="block text-xs text-gray-400 hover:underline">FSRS · Licença MIT da biblioteca ts-fsrs</a>
        </form>
      </dialog>, document.body)}
    </>
  );
}
