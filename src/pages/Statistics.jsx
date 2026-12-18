import { Link, useSearchParams } from "react-router-dom";
import { useCards } from "../hooks/useCards";
import { useReviewClock } from "../hooks/useReviewClock";
import { getStudyStatistics } from "../utils/statistics";

const number = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent" });
const accuracyPercent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export default function Statistics() {
  const { cards, decks } = useCards();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDeck = decks.find((deck) => deck.id === searchParams.get("deck"));
  const scopedCards = selectedDeck ? cards.filter((card) => card.deckId === selectedDeck.id) : cards;
  const now = useReviewClock();
  const { total, newCount, learning, established, studiedToday, dueNow, scheduled, unscheduled,
    correct, incorrect, responses, accuracy, ratings, classified, legacy, studied } =
    getStudyStatistics(scopedCards, now);
  const accuracyColor = accuracy < 0.5 ? "bg-red-500" : accuracy < 0.7 ? "bg-orange-500" : "bg-emerald-500";
  const metrics = [
    { label: "Cards cadastrados", value: total, detail: "Cartões existentes no filtro selecionado." },
    { label: "Cards estudados hoje", value: studiedToday, detail: "Cartões distintos avaliados hoje." },
    { label: "Total de respostas", value: responses, detail: "Todas as avaliações registradas, inclusive repetições." },
    { label: "Revisões pendentes agora", value: dueNow, detail: "Já chegou o horário da revisão." },
    { label: "Revisões futuras", value: scheduled, detail: "Cartões cuja próxima revisão ainda não venceu." },
    { label: "Sem revisão agendada", value: unscheduled, detail: "Cartões estudados sem revisão ativa." },
  ];
  const stages = [
    { label: "Nunca estudados", count: newCount, color: "bg-slate-400", detail: "Ainda sem nenhuma avaliação." },
    { label: "Em aprendizagem", count: learning, color: "bg-indigo-400", detail: "Já avaliados, com menos de três acertos seguidos." },
    { label: "Consolidados", count: established, color: "bg-teal-400", detail: "Três ou mais acertos consecutivos; ainda podem precisar de revisão." },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
      <header className="flex flex-wrap items-end justify-between gap-4 lg:col-span-2">
        <div>
          <h2 className="text-2xl font-bold text-white">Estatísticas</h2>
          <p className="mt-1 text-sm text-gray-400">
            {selectedDeck ? `${selectedDeck.name} · ${number.format(total)} de ${number.format(cards.length)} cards da coleção` : `Todos os baralhos · ${number.format(cards.length)} cards na coleção`}
          </p>
        </div>
        <label className="flex w-full flex-col gap-1.5 text-sm text-gray-300 sm:w-64">
          Baralho
          <select
            value={selectedDeck?.id ?? ""}
            onChange={(event) => setSearchParams(event.target.value ? { deck: event.target.value } : {})}
            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
          >
            <option value="">Todos os baralhos ({number.format(cards.length)})</option>
            {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name} ({number.format(cards.filter(card => card.deckId === deck.id).length)})</option>)}
          </select>
        </label>
      </header>

      {total === 0 ? (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-6 lg:col-span-2">
          <p className="text-gray-300">
            {selectedDeck ? "Este baralho ainda não tem cards." : "Você ainda não tem cards."}
          </p>
          <Link to="/create" className="mt-3 inline-block font-medium text-indigo-300 hover:underline">
            Criar card
          </Link>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:col-span-2">
            {metrics.map(({ label, value, detail }) => (
              <div key={label} className="rounded-xl border border-gray-800 bg-gray-900 p-3">
                <dt className="text-sm text-gray-400">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">{number.format(value)}</dd>
                <dd className="mt-1 text-xs text-gray-400">{detail}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="accuracy-label" className="rounded-xl border border-gray-800 bg-gray-900 p-4">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-1">
              <h3 id="accuracy-label" className="font-semibold text-white">Porcentagem de acertos</h3>
              {accuracy !== null && (
                <span className="text-lg font-semibold tabular-nums text-white">{accuracyPercent.format(accuracy)}</span>
              )}
            </div>
            {accuracy === null ? (
              <p className="text-sm text-gray-400">Nenhuma resposta registrada para calcular a porcentagem.</p>
            ) : (
              <div
                role="meter"
                aria-labelledby="accuracy-label"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={accuracy * 100}
                aria-valuetext={accuracyPercent.format(accuracy)}
                className="h-3 overflow-hidden rounded-full bg-gray-800"
              >
                <div className={`h-full ${accuracyColor}`} style={{ width: `${accuracy * 100}%` }} />
              </div>
            )}
            <p className="mt-3 text-sm text-gray-300">{number.format(correct)} acertos · {number.format(incorrect)} erros · {number.format(responses)} avaliações</p>
            <div className="mt-3 space-y-2">
              <h4 className="font-semibold text-white">Distribuição por botão</h4>
              {ratings.map(r => (
                <div key={r.label}>
                  <div className="flex justify-between gap-2 text-sm text-gray-300">
                    <span>{r.label}</span>
                    <span className="tabular-nums">{number.format(r.count)} · {classified ? accuracyPercent.format(r.count / classified) : "0%"}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-gray-800 overflow-hidden">
                    <div className={`h-full ${r.color}`} style={{ width: `${classified ? r.count / classified * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
              <p className="text-xs text-gray-400">{number.format(classified)} avaliações com classificação registrada. {classified === 0 ? "Os 0% indicam ausência de avaliações detalhadas, não desempenho." : ""} {legacy > 0 ? number.format(legacy) + " avaliações antigas sem classificação por botão, mantidas no total de acertos e erros." : ""}</p>
            </div>
            <p className="mt-3 text-sm text-gray-400">
              Nas avaliações, “Ok”, “Fácil” e “Fácil demais” contam como acertos. “Difícil” e “Errei” contam como erros.
            </p>
          </section>

          <section aria-labelledby="study-progress" className="rounded-xl border border-gray-800 bg-gray-900 p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1">
              <h3 id="study-progress" className="font-semibold text-white">Progresso de estudo</h3>
              <p className="text-sm tabular-nums text-gray-300">{number.format(studied)} de {number.format(total)} cards já estudados · {percent.format(studied / total)}</p>
            </div>
            <div aria-hidden="true" className="mb-3 flex h-3 overflow-hidden rounded-full bg-gray-800">
              {stages.map(({ label, count, color }) => (
                <div key={label} className={color} style={{ width: `${(count / total) * 100}%` }} />
              ))}
            </div>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {stages.map(({ label, count, color, detail }) => (
                <div key={label}>
                  <dt className="flex items-center gap-2 text-sm font-medium text-gray-200">
                    <span aria-hidden="true" className={`size-2.5 rounded-full ${color}`} />
                    {label}
                  </dt>
                  <dd className="mt-1 pl-[1.125rem] text-sm text-gray-400">
                    <span className="font-semibold tabular-nums text-white">{number.format(count)}</span>
                    <span className="block">{detail}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-gray-400">As revisões pendentes, futuras e sem agendamento somam os cartões já estudados; os nunca estudados só entram na fila após a primeira avaliação.</p>
          </section>
          <p className="text-xs text-gray-400 lg:col-span-2">Estatísticas calculadas a partir dos cartões presentes na coleção atual e de suas avaliações registradas.</p>
        </>
      )}
    </div>
  );
}

