import { useMemo } from "react";
import { getActivity, activityLevel, dayStart, dayKey } from "../utils/studyActivity";
const colors = ["var(--activity-empty, #64748b30)", "#14532d", "#15803d", "#22c55e", "#86efac"];
const levels = ["0", "1 a 5", "6 a 15", "16 a 30", "31 ou mais"];

export default function StudyHeatmap({ cards, now }) {
  // 48 calendar weeks, including the current week. Future days are blank.
  const today = new Date(now);
  const elapsed = (today.getDay() + 6) % 7;
  const start = dayStart(now, -(47 * 7 + elapsed));
  const day = dayKey(now);
  const activity = useMemo(() => getActivity(cards, now, 47 * 7 + elapsed + 1), [cards, day]);
  const cells = Array.from({ length: 48 * 7 }, (_, index) =>
    activity.days[index] ?? { key: "future-" + index, date: dayStart(start, index), future: true });
  return (
    <section aria-labelledby="frequency-title" className="w-full max-w-3xl rounded-xl border border-gray-800 bg-gray-900 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 id="frequency-title" className="text-sm font-semibold text-white">Frequência de estudos <span className="font-normal text-xs text-gray-400">· 48 semanas</span></h3>
        <p className="text-xs text-gray-400">{activity.activeDays} dias estudados · {activity.streak} {activity.streak === 1 ? "dia seguido" : "dias seguidos"}</p>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <div className="max-w-full overflow-x-auto pb-1"><div role="img" aria-label={`Calendário das últimas 48 semanas, ${activity.total} avaliações em ${activity.activeDays} dias`}
          className="grid w-max gap-[3px]" style={{ gridTemplateRows: "repeat(7, 9px)", gridAutoFlow: "column", gridAutoColumns: "9px" }}>
          {cells.map(day => <span key={day.key} className="rounded-[2px]"
            title={day.future ? "" : day.date.toLocaleDateString("pt-BR") + " · " + day.count + " avaliações"}
            style={{ backgroundColor: day.future ? "transparent" : colors[activityLevel(day.count)] }} />)}
        </div></div>
        <div className="flex flex-col items-center gap-1.5 text-xs text-gray-400">
          <span>{activity.total} avaliações registradas</span>
          <div className="flex items-center gap-1">
            <span>Menos</span>
            {colors.map((color, i) => <span key={color} title={levels[i] + " avaliações"} className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: color }} />)}
            <span>Mais</span>
          </div>
        </div>
      </div>
      {!activity.known && <p className="mt-1 text-[11px] text-gray-400">O mapa será preenchido com as novas avaliações.</p>}
    </section>
  );
}
