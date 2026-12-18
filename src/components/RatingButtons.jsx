import { reviewIntervalLabel } from "../utils/sm2";

const ratings = [
  { quality: 0, label: "Errei", emoji: "😵", color: "bg-red-700 hover:bg-red-600" },
  { quality: 2, label: "Difícil", emoji: "😓", color: "bg-orange-700 hover:bg-orange-600" },
  { quality: 3, label: "Ok", emoji: "😐", color: "bg-yellow-700 hover:bg-yellow-600" },
  { quality: 4, label: "Fácil", emoji: "😊", color: "bg-green-700 hover:bg-green-600" },
  { quality: 5, label: "Fácil demais", emoji: "🚀", color: "bg-teal-700 hover:bg-teal-600" },
];

export default function RatingButtons({ onRate, card }) {
  const counts = ratings.map(({quality}) => (card?.ratingCounts?.[quality] ?? 0) + (quality === 2 ? card?.ratingCounts?.[1] ?? 0 : 0));
  const total = counts.reduce((a,b) => a+b, 0);
  const fmt = new Intl.NumberFormat("pt-BR", {style:"percent", maximumFractionDigits:1});
  return (
    <div className="studia-ratings flex flex-col items-center gap-2 w-full max-w-2xl">
      <p className="text-sm text-gray-400">Como foi? (Avalie sua resposta)</p>
      <div className="flex gap-2 flex-wrap justify-center">
        {ratings.map(({ quality, label, emoji, color }) => (
          <button
            key={quality}
            onClick={() => onRate(quality)}
            className={`studia-rating ${color} text-on-accent font-medium px-4 py-2 rounded-xl transition-colors text-sm`}
          >
            {emoji} {label}
            {card && <span className="block text-xs mt-1">{reviewIntervalLabel(card, quality)}</span>}
          </button>
        ))}
      </div>
      <div className="w-full overflow-x-auto text-sm text-gray-400">
        <table className="w-full text-left border-collapse">
          <caption className="text-left font-medium mb-2">Como escolher sua avaliação</caption>
          <thead><tr className="border-b border-gray-700">
            <th scope="col" className="px-2 py-1.5">Botão</th><th scope="col" className="px-2 py-1.5">Descrição</th><th scope="col" className="px-2 py-1.5">Tempo de repetição</th><th scope="col" className="px-2 py-1.5">Histórico do cartão</th>
          </tr></thead>
          <tbody>{ratings.map(({quality, label, emoji}, i) => (
            <tr key={quality} className="border-b border-gray-800">
              <th scope="row" className="px-2 py-1.5 font-medium">{emoji} {label}</th>
              <td className="px-2 py-1.5">{["Não lembrei da resposta", "Só reconheci ao ver a resposta", "Acertei com esforço", "Acertei sem dificuldade", "Lembrei imediatamente"][i]}</td>
              <td className="px-2 py-1.5 whitespace-nowrap">{card ? reviewIntervalLabel(card, quality) : "—"}</td>
              <td className="px-2 py-1.5 min-w-[100px]"><span className="tabular-nums">{fmt.format(total ? counts[i]/total : 0)} · {counts[i]}</span><div className="mt-1 h-2 rounded-full bg-gray-800 overflow-hidden"><div className={`h-full ${ratings[i].color.split(" ")[0]}`} style={{width: `${total ? counts[i]/total*100 : 0}%`}} /></div></td>
            </tr>
          ))}</tbody>
        </table>
        <p className="mt-2 text-xs">{total ? `${total} avaliações classificadas deste cartão.` : "Ainda não há avaliações detalhadas deste cartão; 0% indica ausência de dados."}</p>
        <p className="mt-2 text-xs">Os prazos combinam etapas curtas de aprendizagem, prazos definidos pela avaliação (Fácil: 10 dias) e ajustes adaptativos do SM-2.</p>
      </div>
    </div>
  );
}
