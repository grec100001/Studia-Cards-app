import { useMemo, useState } from "react";
import { getActivity, dayKey } from "../utils/studyActivity";
import { estimatedRecall } from "../utils/scheduler";

export default function ActivityStatistics({ cards, now }) {
  const [period, setPeriod] = useState(7);
  const day = dayKey(now);
  const activity = useMemo(() => getActivity(cards, now, period), [cards, day, period]);
  const recall = useMemo(() => {
    const estimates = cards.map(card => estimatedRecall(card, now)).filter(value => value !== null);
    return { count: estimates.length, average: estimates.length ? estimates.reduce((a,b) => a+b, 0) / estimates.length : null };
  }, [cards, day]);
  const max = Math.max(1, ...activity.days.map(item => item.count));
  const pct = n => n == null ? "—" : Math.round(n * 100) + "%";

  return (
    <section aria-labelledby="activity-title" className="stats-panel rounded-xl border border-gray-800 bg-gray-900 p-4 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="activity-title" className="stats-panel-title font-semibold text-white">Evolução do estudo</h3>
        <div role="group" aria-label="Período da atividade" className="flex gap-1 rounded-lg border border-gray-700 p-1">
          {[7, 30].map(days => <button key={days} type="button" aria-pressed={period === days} onClick={() => setPeriod(days)}
            className={`rounded-md px-3 py-1 text-xs font-medium ${period === days ? "bg-indigo-600 text-on-accent" : "text-gray-400"}`}>{days} dias</button>)}
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5 text-sm">
        <div><dt className="text-xs text-gray-400">Avaliações no período</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{activity.total}</dd></div>
        <div><dt className="text-xs text-gray-400">Acertos no período</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{pct(activity.accuracy)}</dd></div>
        <div><dt className="text-xs text-gray-400">Dias estudados</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{activity.activeDays}/{period}</dd></div>
        <div><dt className="text-xs text-gray-400">Sequência atual</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{activity.streak}d</dd></div>
        <div><dt className="text-xs text-gray-400">Memória estimada · FSRS</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{pct(recall.average)}</dd><dd className="text-[10px] text-gray-400">{recall.count} cartões com estado FSRS</dd></div>
      </dl>
      {activity.total ? <>
        <div className="mt-3 grid items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${period}, minmax(0, 1fr))` }}>
          {activity.days.map((item, index) => (
            <div key={item.key} className="min-w-0 text-center" title={item.date.toLocaleDateString("pt-BR") + " · " + item.correct + " acertos · " + item.incorrect + " erros"}
              aria-label={item.date.toLocaleDateString("pt-BR") + ": " + item.count + " avaliações"}>
              <div className="flex h-20 flex-col justify-end overflow-hidden rounded bg-gray-950">
                <div className="bg-red-500" style={{ height: (item.incorrect / max * 100) + "%" }} />
                <div className="bg-emerald-500" style={{ height: (item.correct / max * 100) + "%" }} />
              </div>
              <span className="mt-1 block h-4 text-[10px] text-gray-400">{period === 7 || index % 5 === 0 ? item.date.getDate() : ""}</span>
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-3 text-xs text-gray-400"><span className="text-emerald-400">■ Acertos</span><span className="text-red-400">■ Erros</span></div>
      </> : <p className="mt-3 text-sm text-gray-400">Nenhuma avaliação com data individual neste período.</p>}
      <p className="mt-3 text-xs text-gray-400">O gráfico usa novas avaliações datadas; as antigas permanecem nos totais. A memória estimada é a probabilidade média calculada pelo FSRS, não uma garantia.</p>
    </section>
  );
}
