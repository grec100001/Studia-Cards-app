import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCards } from "../hooks/useCards";

export default function ResetProgressOptions({ className, onOpen }) {
  const { resetProgress, accountScope } = useCards();
  const dialog = useRef(null);
  const [reviews, setReviews] = useState(false);
  const [metrics, setMetrics] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => { if (dialog.current?.open) dialog.current.close(); }, [accountScope]);
  function open() {
    setReviews(false); setMetrics(false); setError(""); setDone(false);
    onOpen?.(); dialog.current?.showModal();
  }
  function submit(event) {
    event.preventDefault();
    if (!reviews && !metrics) return;
    const labels = [reviews && "Revisões", metrics && "Métricas"].filter(Boolean);
    if (!window.confirm("Confirma resetar: " + labels.join(", ") + "? Este procedimento é irreversível. As alterações poderão ser sincronizadas na nuvem.")) return;
    try { resetProgress({ reviews, metrics }); setDone(true); setError(""); }
    catch (err) { setError(err.message || "Não foi possível resetar os dados."); }
  }
  return <>
    <button type="button" className={className} aria-haspopup="dialog" onClick={open}>Resetar progresso</button>
    {createPortal(<dialog ref={dialog} aria-labelledby="reset-title" className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[calc(100%-2rem)] overflow-auto rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 shadow-xl backdrop:bg-black/70">
      <h2 id="reset-title" className="text-lg font-semibold text-white">Resetar progresso</h2>
      {done ? <div>
        <p role="status" className="my-4 text-sm text-green-300">Os dados selecionados foram resetados.</p>
        <button type="button" onClick={() => dialog.current?.close()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent">Fechar</button>
      </div> : <form onSubmit={submit} className="mt-3 space-y-4">
        <p className="text-sm text-gray-300">Selecione o que deseja resetar. Cartões, baralhos, imagens e observações serão mantidos.</p>
        <fieldset className="space-y-3 rounded-lg border border-gray-700 p-3">
          <legend className="sr-only">Dados a resetar</legend>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 accent-indigo-500" checked={reviews} onChange={e => setReviews(e.target.checked)} />
            <span><strong className="text-sm text-white">Revisões</strong><span className="block text-xs text-gray-400">Remove agendamentos e reinicia os algoritmos de revisão.</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 accent-indigo-500" checked={metrics} onChange={e => setMetrics(e.target.checked)} />
            <span><strong className="text-sm text-white">Métricas</strong><span className="block text-xs text-gray-400">Zera acertos, erros, avaliações e frequência. Mantém os agendamentos e os dados necessários ao algoritmo se Revisões não estiver selecionado.</span></span>
          </label>
        </fieldset>
        <p className="border-l-2 border-red-400 pl-3 text-sm font-semibold text-red-300">Este procedimento é irreversível. As alterações poderão ser sincronizadas na nuvem.</p>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => dialog.current?.close()} className="rounded-lg border border-gray-700 px-3 py-2 text-sm text-white">Cancelar</button>
          <button type="submit" disabled={!reviews && !metrics} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-on-accent hover:bg-red-600 disabled:opacity-40">Resetar selecionados</button>
        </div>
      </form>}
    </dialog>, document.body)}
  </>;
}
