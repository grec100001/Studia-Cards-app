import { useCards } from "../hooks/useCards";
import { previewReviewIntervals } from "../utils/scheduler";
import { countsForRatings, FSRS_RATINGS, SM2_RATINGS } from "../utils/schedulerData";

export default function RatingButtons({ onRate, card }) {
  const { schedulerSettings: settings } = useCards();
  const fsrs = settings.algorithm === "fsrs";
  const ratings = fsrs ? FSRS_RATINGS : SM2_RATINGS;
  const counts = countsForRatings(card, ratings, settings.algorithm);
  const total = counts.reduce((a,b) => a+b, 0);
  const fmt = new Intl.NumberFormat("pt-BR", {style:"percent", maximumFractionDigits:1});
  const intervals = card ? previewReviewIntervals(card, settings) : {};
  return (
    <div className="studia-ratings flex flex-col items-center gap-2 w-full max-w-2xl">
      <p className="text-sm text-gray-400">Como foi? (Avalie sua resposta) · {fsrs ? "FSRS" : "SM-2"}</p>
      <div className="flex gap-2 flex-wrap justify-center">
        {ratings.map(({ quality, label, emoji, color }) => (
          <button
            key={quality}
            onClick={() => onRate(quality)}
            className={`studia-rating ${color} text-on-accent font-medium px-4 py-2 rounded-xl transition-colors text-sm`}
          >
            {emoji} {label}
            {card && <span className="block text-xs mt-1">{intervals[quality]}</span>}
          </button>
        ))}
      </div>
      <div className="w-full overflow-x-auto text-sm text-gray-400">
        <table className="w-full text-left border-collapse">
          <caption className="text-left font-medium mb-2">Como escolher sua avaliação</caption>
          <thead><tr className="border-b border-gray-700">
            <th scope="col" className="px-2 py-1.5">Botão</th><th scope="col" className="px-2 py-1.5">Descrição</th><th scope="col" className="px-2 py-1.5">Tempo de repetição</th><th scope="col" className="px-2 py-1.5">Histórico do cartão</th>
          </tr></thead>
          <tbody>{ratings.map(({quality, label, emoji, description}, i) => (
            <tr key={quality} className="border-b border-gray-800">
              <th scope="row" className="px-2 py-1.5 font-medium">{emoji} {label}</th>
              <td className="px-2 py-1.5">{description}</td>
              <td className="px-2 py-1.5 whitespace-nowrap">{card ? intervals[quality] : "—"}</td>
              <td className="px-2 py-1.5 min-w-[100px]"><span className="tabular-nums">{fmt.format(total ? counts[i]/total : 0)} · {counts[i]}</span><div className="mt-1 h-2 rounded-full bg-gray-800 overflow-hidden"><div className={`h-full ${ratings[i].color.split(" ")[0]}`} style={{width: `${total ? counts[i]/total*100 : 0}%`}} /></div></td>
            </tr>
          ))}</tbody>
        </table>
        <p className="mt-2 text-xs">{total ? `${total} avaliações deste cartão neste algoritmo.` : "Ainda não há avaliações detalhadas deste cartão; 0% indica ausência de dados."}</p>
        <p className="mt-2 text-xs">{fsrs ? "O FSRS calcula os prazos com base na memória estimada e na retenção desejada. Difícil é um acerto; se não lembrou, escolha Errei." : "Os prazos combinam etapas curtas de aprendizagem, prazos definidos pela avaliação (Fácil: 10 dias) e ajustes adaptativos do SM-2."}</p>
      </div>
    </div>
  );
}
