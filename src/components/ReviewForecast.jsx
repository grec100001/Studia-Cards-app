import { useState } from "react";
import { getReviewForecast } from "../utils/studyActivity";
const fmt = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });

export default function ReviewForecast({ cards, now }) {
  const [period, setPeriod] = useState(7);
  const forecast = getReviewForecast(cards, now, period);
  const max = Math.max(1, ...forecast.days.map(day => day.count));
  return (
    <section aria-labelledby="forecast-title" className="rounded-xl border border-gray-800 bg-gray-900 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="forecast-title" className="font-semibold text-white">Agenda de revisões</h3>
          <p className="text-xs text-gray-400">{forecast.total} cartões nos próximos {period} dias, além dos pendentes agora.</p>
        </div>
        <div role="group" aria-label="Período da agenda" className="flex gap-1 rounded-lg border border-gray-700 p-1">
          {[7, 30].map(days => (
            <button key={days} type="button" aria-pressed={period === days} onClick={() => setPeriod(days)}
              className={`rounded-md px-3 py-1 text-xs font-medium ${period === days ? "bg-indigo-600 text-on-accent" : "text-gray-400"}`}>{days} dias</button>
          ))}
        </div>
      </div>
      <div className={`grid grid-cols-4 gap-1.5 sm:grid-cols-7 ${period === 30 ? "xl:grid-cols-10" : ""}`}>
        {forecast.days.map((day, index) => (
          <div key={day.key} className="min-w-0 rounded-lg border border-gray-700 bg-gray-950 p-2 text-center"
            title={`${fmt.format(day.date)} · ${day.count} cartões em ${day.decks} baralhos`}>
            <p className="text-[11px] text-gray-400">{index === 0 ? "Hoje" : fmt.format(day.date)}</p>
            <p className="mt-1 font-semibold tabular-nums text-white">{day.count}</p>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-gray-800" aria-hidden="true"><div className="h-full rounded-full bg-indigo-500" style={{ width: (day.count / max * 100) + "%" }} /></div>
            <p className="mt-1 text-[10px] text-gray-400">{day.decks} {day.decks === 1 ? "baralho" : "baralhos"}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-gray-400">{forecast.later > 0 ? `${forecast.later} cartões agendados após este período. ` : ""}A agenda considera apenas datas já programadas; novas avaliações podem alterar a distribuição.</p>
    </section>
  );
}
