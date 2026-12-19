import { metricsLastReview } from "../utils/resetProgress";
import { useEffect, useId, useState } from "react";
import { evaluationTotals, validReviewEvent, eventRating } from "../utils/schedulerData";
import { estimatedRecall, formatReviewDelay } from "../utils/scheduler";
import { hasStudyHistory } from "../utils/sm2";

const formatDate = value => value != null && Number.isFinite(new Date(value).getTime()) ? new Date(value).toLocaleString("pt-BR") : "—";

export default function CardHistoryDialog({ card, dialogRef }) {
  const titleId = useId();
  const [limit, setLimit] = useState(30);
  useEffect(() => { setLimit(30); }, [card?.id]);
  const history = (Array.isArray(card?.reviewHistory) ? card.reviewHistory : []).filter(validReviewEvent).slice().sort((a, b) => b[0] - a[0]);
  const totals = card ? evaluationTotals(card) : { correct: 0, incorrect: 0 };
  const older = Math.max(0, totals.correct + totals.incorrect - history.length);
  const recall = card ? estimatedRecall(card) : null;
  const last = card?.fsrsState;
  return (
    <dialog ref={dialogRef} aria-labelledby={titleId}
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-4 text-gray-200 backdrop:bg-black/70 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <h3 id={titleId} className="text-lg font-semibold text-white">Histórico do cartão</h3>
        <form method="dialog"><button type="submit" aria-label="Fechar histórico" className="rounded-lg border border-gray-700 px-3 py-1 text-sm text-white">✕</button></form>
      </div>
      {card && <>
        <p className="mt-2 break-words text-sm text-gray-300">{card.front || "Cartão"}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-gray-700 bg-gray-950 p-3 text-xs sm:grid-cols-4">
          <div><dt className="text-gray-400">Acertos</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-emerald-400">{totals.correct}</dd></div>
          <div><dt className="text-gray-400">Erros</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-red-400">{totals.incorrect}</dd></div>
          <div><dt className="text-gray-400">Última avaliação</dt><dd className="mt-1 break-words text-gray-200">{formatDate(metricsLastReview(card))}</dd></div>
          <div><dt className="text-gray-400">Próxima revisão</dt><dd className="mt-1 break-words text-gray-200">{card.reviewCancelled ? "Cancelada" : !hasStudyHistory(card) ? "Não agendada" : formatDate(card.nextReviewDate)}</dd></div>
        </dl>
        {recall != null && (
          <dl className="mt-2 grid grid-cols-3 gap-2 rounded-lg border border-gray-700 p-3 text-xs">
            <div><dt className="text-gray-400">Memória estimada</dt><dd className="mt-1 font-semibold text-indigo-400">{Math.round(recall * 100)}%</dd></div>
            <div><dt className="text-gray-400">Dificuldade FSRS</dt><dd className="mt-1 font-semibold text-white">{last.difficulty.toFixed(1)} / 10</dd></div>
            <div><dt className="text-gray-400">Estabilidade</dt><dd className="mt-1 font-semibold text-white">{last.stability.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} dias</dd></div>
          </dl>
        )}
        <div className="mt-4 overflow-x-auto">
          {history.length ? (
            <table className="w-full text-left text-xs sm:text-sm">
              <caption className="mb-2 text-left font-semibold text-white">Avaliações registradas ({history.length})</caption>
              <thead className="border-b border-gray-700 text-gray-400"><tr><th scope="col" className="p-2">Data</th><th scope="col" className="p-2">Modelo</th><th scope="col" className="p-2">Avaliação</th><th scope="col" className="p-2">Prazo</th></tr></thead>
              <tbody>{history.slice(0, limit).map((event, index) => {
                const rating = eventRating(event);
                return <tr key={event[0] + "-" + index} className="border-b border-gray-800">
                  <td className="p-2 whitespace-nowrap">{formatDate(event[0])}</td>
                  <td className="p-2">{event[1] === "fsrs" ? "FSRS" : "SM-2"}</td>
                  <td className={`p-2 ${rating.correct ? "text-emerald-400" : "text-red-400"}`}>{rating.label}</td>
                  <td className="p-2 whitespace-nowrap" title={event[3] ? formatDate(event[3]) : ""}>{event[3] ? formatReviewDelay(event[3] - event[0]) : "—"}</td>
                </tr>;
              })}</tbody>
            </table>
          ) : <p className="text-sm text-gray-400">Ainda não há avaliações com histórico cronológico.</p>}
        </div>
        {history.length > limit && <button type="button" onClick={() => setLimit(n => n + 30)} className="mt-2 text-sm text-indigo-400 hover:underline">Mostrar mais avaliações</button>}
        {older > 0 && <p className="mt-3 text-xs text-gray-400">{older} avaliações anteriores sem data individual registrada permanecem contabilizadas nos totais.</p>}
      </>}
      <form method="dialog" className="mt-4 text-right"><button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent">Fechar</button></form>
    </dialog>
  );
}
