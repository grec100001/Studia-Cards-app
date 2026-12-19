import { useMemo } from "react";
import { getActivity, dayKey, groupActivityDays } from "../utils/studyActivity";
import { estimatedRecall } from "../utils/scheduler";

export default function ActivityStatistics({ cards, now, period, stats }) {
  const day = dayKey(now);
  const activity = useMemo(() => getActivity(cards, now, period.days), [cards, day, period.days]);
  const chart = useMemo(() => groupActivityDays(activity.days), [activity]);
  const recall = useMemo(() => {
    const estimates = cards.map(card => estimatedRecall(card, now)).filter(value => value !== null);
    return { count: estimates.length, average: estimates.length ? estimates.reduce((a,b) => a+b, 0) / estimates.length : null };
  }, [cards, day]);
  const max = Math.max(1, ...chart.groups.map(item => item.count));
  const pct = n => n == null ? "—" : new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 }).format(n);
  const date = value => value.toLocaleDateString("pt-BR");
  const range = item => dayKey(item.start) === dayKey(item.end) ? date(item.start) : date(item.start) + " a " + date(item.end);

  return (
    <section aria-labelledby="activity-title" className="stats-panel rounded-xl border border-gray-800 bg-gray-900 p-4 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="activity-title" className="stats-panel-title font-semibold text-white">Evolução do estudo</h3>
        <span className="text-xs text-gray-400">{period.label}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5 text-sm">
        <div><dt className="text-xs text-gray-400">Avaliações no período</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{stats.responses}</dd></div>
        <div><dt className="text-xs text-gray-400">Acertos no período</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{pct(stats.accuracy)}</dd></div>
        <div><dt className="text-xs text-gray-400">Dias estudados</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{activity.activeDays}{period.days !== null ? "/" + period.days : ""}</dd></div>
        <div><dt className="text-xs text-gray-400">Sequência atual</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{activity.streak}d</dd></div>
        <div><dt className="text-xs text-gray-400">Memória estimada atual · FSRS</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-white">{pct(recall.average)}</dd><dd className="text-[10px] text-gray-400">{recall.count} cartões com estado FSRS</dd></div>
      </dl>
      {activity.total ? <>
        <div className="mt-3 grid items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${chart.groups.length}, minmax(0, 1fr))` }}>
          {chart.groups.map(item => (
            <div key={item.key} className="min-w-0 text-center" title={range(item) + " · " + item.correct + " acertos · " + item.incorrect + " erros"}
              aria-label={range(item) + ": " + item.count + " avaliações"}>
              <div className="flex h-20 flex-col justify-end overflow-hidden rounded bg-gray-950">
                <div className="bg-red-500" style={{ height: (item.incorrect / max * 100) + "%" }} />
                <div className="bg-emerald-500" style={{ height: (item.correct / max * 100) + "%" }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-xs text-gray-400">
          <span>{date(chart.groups[0].start)}</span>
          <span>{chart.size === 1 ? "Por dia" : "Por " + chart.size + " dias"} · <span className="text-emerald-400">■ Acertos</span> · <span className="text-red-400">■ Erros</span></span>
          <span>{date(chart.groups.at(-1).end)}</span>
        </div>
      </> : <p className="mt-3 text-sm text-gray-400">Nenhuma avaliação com data individual neste período.</p>}
      <p className="mt-3 text-xs text-gray-400">O gráfico e os dias estudados usam apenas avaliações com data registrada.{stats.undatedResponses > 0 ? " As avaliações antigas sem data foram incluídas nos totais, mas não no gráfico." : ""} A memória estimada é a probabilidade média atual calculada pelo FSRS, não uma garantia.</p>
    </section>
  );
}
