import { useMemo, useState } from "react";
import { dayKey } from "../utils/studyActivity";
import { getWeeklyRetention, retentionTone, weeklyRetentionTarget } from "../utils/weeklyRetention";

const pct = new Intl.NumberFormat("pt-BR", {style:"percent", maximumFractionDigits:1});
const dayLabel = new Intl.DateTimeFormat("pt-BR", {day:"2-digit", month:"2-digit"});
const fullDate = new Intl.DateTimeFormat("pt-BR", {day:"2-digit", month:"2-digit", year:"numeric"});
const PAGE_WEEKS = 26;

export default function WeeklyRetention({ cards, decks, now, period, settings }) {
  const day = dayKey(now);
  const result = useMemo(() => getWeeklyRetention(cards, decks, now, period.value, settings.algorithm), [cards, decks, day, period.value, settings.algorithm]);
  const target = weeklyRetentionTarget(settings);
  const near = Math.max(0, target - 10);
  const [back, setBack] = useState(0);
  const pageCount = Math.max(1, Math.ceil(result.weeks.length / PAGE_WEEKS));
  const page = Math.min(back, pageCount - 1);
  const end = result.weeks.length - page * PAGE_WEEKS;
  const weeks = result.weeks.slice(Math.max(0, end - PAGE_WEEKS), end);
  const legend = [
    {tone:"low", label:`Abaixo de ${near}%`},
    {tone:"near", label:`${near}% a < ${target}%`},
    {tone:"good", label:`≥ ${target}%`},
    {tone:"empty", label:"Sem avaliações"},
  ];
  return (
    <section aria-labelledby="retention-title" className="stats-panel rounded-xl border border-gray-800 bg-gray-900 p-4 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="retention-title" className="stats-panel-title font-semibold text-white">Retenção por período</h3>
          <p className="mt-1 text-xs text-gray-400">Percentual de acertos por deck e semana · {period.label}</p>
        </div>
        <span className="text-sm font-semibold text-gray-200">Meta {settings.algorithm === "fsrs" ? "FSRS" : "de referência"}: {target}%</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-300">
        {legend.map(item => <span key={item.tone} className="inline-flex items-center gap-1.5"><span className="stats-retention-key" data-tone={item.tone} aria-hidden="true" />{item.label}</span>)}
      </div>
      {pageCount > 1 && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-300">
        <button type="button" onClick={() => setBack(page + 1)} disabled={page >= pageCount - 1} className="rounded-lg border border-gray-700 px-3 py-2 disabled:opacity-40">Semanas anteriores</button>
        <span>{fullDate.format(weeks[0].start)} – {fullDate.format(weeks.at(-1).end)}</span>
        <button type="button" onClick={() => setBack(page - 1)} disabled={page === 0} className="rounded-lg border border-gray-700 px-3 py-2 disabled:opacity-40">Semanas recentes</button>
      </div>}
      <div className="mt-3 overflow-x-auto rounded-lg">
        <table className="stats-retention-table w-full border-separate text-xs" aria-label="Retenção semanal por deck; valores representam acertos observados">
          <thead><tr>
            <th scope="col" className="stats-retention-deck px-2 py-2 text-left font-medium text-gray-400">Deck</th>
            {weeks.map(week => <th key={week.key} scope="col" className="min-w-[4.25rem] px-1 py-1.5 text-center font-medium text-gray-400" title={fullDate.format(week.start) + " a " + fullDate.format(week.end)}>
              <span className="block">{dayLabel.format(week.start)}</span><span className="block text-[10px]">{dayLabel.format(week.end)}</span>
            </th>)}
          </tr></thead>
          <tbody>
            {result.rows.map(row => <tr key={row.id}>
              <th scope="row" className="stats-retention-deck px-2 py-1.5 text-left font-medium text-gray-200">{row.name}</th>
              {weeks.map(week => {
                const cell = row.cells.get(week.key);
                const value = cell?.accuracy ?? null;
                const description = cell ? `${cell.correct} acertos de ${cell.total} avaliações · ${pct.format(value)}` : "Sem avaliações registradas";
                const details = `${row.name} · ${fullDate.format(week.start)} a ${fullDate.format(week.end)} · ${description}`;
                return <td key={week.key} className="p-0.5 text-center" title={details}>
                  <span className="stats-retention-cell" data-tone={retentionTone(value, target)} aria-label={details}>{value === null ? "—" : pct.format(value)}</span>
                </td>;
              })}
            </tr>)}
          </tbody>
        </table>
      </div>
      {!result.datedResponses && <p className="mt-2 text-xs text-gray-400">Nenhuma avaliação datada deste modelo no período selecionado.</p>}
      <p className="mt-3 text-xs text-gray-400">Retenção observada nas avaliações datadas, não uma previsão de memória. Passe o mouse sobre uma célula para ver o número de avaliações. Registros sem data não entram nas semanas.</p>
    </section>
  );
}
