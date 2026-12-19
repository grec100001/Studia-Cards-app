import { useMemo } from "react";
import ActivityStatistics from "../components/ActivityStatistics";
import { Link, useSearchParams } from "react-router-dom";
import { useCards } from "../hooks/useCards";
import { useReviewClock } from "../hooks/useReviewClock";
import { useVisualStyle } from "../hooks/useVisualStyle";
import { getStudyStatistics, getStatisticsPeriod, STATISTICS_PERIODS } from "../utils/statistics";

const number = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent" });
const accuracyPercent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export default function Statistics() {
  const { cards, decks } = useCards();
  const glass = useVisualStyle() === "glass";
  const [searchParams, setSearchParams] = useSearchParams();
  const period = getStatisticsPeriod(searchParams.get("period"));
  const changeFilter = (key, value) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });
  };
  const selectedDeck = decks.find((deck) => deck.id === searchParams.get("deck"));
  const scopedCards = useMemo(() => selectedDeck ? cards.filter((card) => card.deckId === selectedDeck.id) : cards, [cards, selectedDeck?.id]);
  const now = useReviewClock();
  const stats = getStudyStatistics(scopedCards, now, period.value);
  const { total, newCount, learning, established, studiedInPeriod, dueNow, scheduled, unscheduled,
    correct, incorrect, responses, accuracy, ratings, fsrsRatings, sm2Classified, fsrsClassified, classified, legacy, undatedResponses } = stats;
  const accuracyColor = accuracy < 0.5 ? "bg-red-500" : accuracy < 0.7 ? "bg-orange-500" : "bg-emerald-500";
  const metrics = [
    { label: "Cards cadastrados", tone: "neutral", value: total, detail: "Cartões existentes no filtro selecionado." },
    { label: "Cards estudados no período", tone: "today", value: studiedInPeriod, detail: "Cartões distintos avaliados no período." },
    { label: "Total de respostas", tone: "responses", value: responses, detail: "Avaliações do período, inclusive repetições." },
    { label: "Revisões pendentes agora", tone: "due", value: dueNow, detail: "Já chegou o horário da revisão." },
    { label: "Revisões futuras", tone: "future", value: scheduled, detail: "Cartões cuja próxima revisão ainda não venceu." },
    { label: "Sem revisão agendada", tone: "muted", value: unscheduled, detail: "Cartões estudados sem revisão ativa." },
  ];
  const stages = [
    { label: "Nunca estudados", tone: "new", color: "bg-slate-400", count: newCount, detail: "Ainda sem nenhuma avaliação." },
    { label: "Em aprendizagem", tone: "learning", color: "bg-indigo-400", count: learning, detail: "Já avaliados, com menos de três acertos seguidos." },
    { label: "Consolidados", tone: "established", color: "bg-teal-400", count: established, detail: "Três ou mais acertos consecutivos; ainda podem precisar de revisão." },
  ];

  return (
    <div className="studia-stats grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
      <header className="flex flex-wrap items-end justify-between gap-4 lg:col-span-2">
        <div>
          <h2 className="studia-page-title text-2xl font-bold text-white">Estatísticas</h2>
          <p className="mt-1 text-sm text-gray-400">
            {selectedDeck ? `${selectedDeck.name} · ${number.format(total)} de ${number.format(cards.length)} cards da coleção` : `Todos os decks · ${number.format(cards.length)} cards na coleção`} · {period.label}
          </p>
        </div>
        <div className="grid w-full min-w-0 grid-cols-2 gap-3 sm:w-auto sm:min-w-[24rem]">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm text-gray-300">
            Período
            <select
              value={period.value}
              onChange={(event) => changeFilter("period", event.target.value)}
              className="w-full min-w-0 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              {STATISTICS_PERIODS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm text-gray-300">
            Deck
            <select
              value={selectedDeck?.id ?? ""}
              onChange={(event) => changeFilter("deck", event.target.value)}
              className="w-full min-w-0 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="">Todos os decks ({number.format(cards.length)})</option>
              {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name} ({number.format(cards.filter(card => card.deckId === deck.id).length)})</option>)}
            </select>
          </label>
        </div>
      </header>

      {total === 0 ? (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-6 lg:col-span-2">
          <p className="text-gray-300">
            {selectedDeck ? "Este deck ainda não tem cards." : "Você ainda não tem cards."}
          </p>
          <Link to="/create" className="mt-3 inline-block font-medium text-indigo-300 hover:underline">
            Criar card
          </Link>
        </div>
      ) : (
        <>
          <dl className={`stats-metrics grid grid-cols-2 gap-3 md:grid-cols-3 lg:col-span-2 ${glass ? "xl:grid-cols-6" : ""}`}>
            {metrics.map(({ label, value, detail, tone }) => (
              <div key={label} data-tone={tone} className="stats-metric rounded-xl border border-gray-800 bg-gray-900 p-3">
                <dt className="text-sm text-gray-400">{label}</dt>
                <dd className="stats-metric-value mt-1 text-2xl font-semibold tabular-nums text-white">{number.format(value)}</dd>
                <dd className="mt-1 text-xs text-gray-400">{detail}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="accuracy-label" className="stats-panel rounded-xl border border-gray-800 bg-gray-900 p-4">
            <div className={glass ? "mb-3" : "mb-3 flex flex-wrap items-baseline justify-between gap-1"}>
              <h3 id="accuracy-label" className="stats-panel-title font-semibold text-white">Porcentagem de acertos</h3>
              {accuracy !== null && (
                <span className={glass ? "stats-hero-number mt-1 block font-semibold tabular-nums" : "text-lg font-semibold tabular-nums text-white"} data-accuracy={accuracy < 0.5 ? "low" : accuracy < 0.7 ? "medium" : "high"}>{accuracyPercent.format(accuracy)}</span>
              )}
            </div>
            {accuracy === null ? (
              <p className="text-sm text-gray-400">Nenhuma resposta registrada no período para calcular a porcentagem.</p>
            ) : (
              <div
                role="meter"
                aria-labelledby="accuracy-label"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={accuracy * 100}
                aria-valuetext={accuracyPercent.format(accuracy)}
                className="stats-track h-3 overflow-hidden rounded-full bg-gray-800"
              >
                <div className={`h-full ${accuracyColor}`} style={{ width: `${accuracy * 100}%` }} />
              </div>
            )}
            <p className="mt-3 text-sm text-gray-300">{number.format(correct)} acertos · {number.format(incorrect)} erros · {number.format(responses)} avaliações</p>
            <div className="stats-rating-section mt-3 space-y-2">
              <h4 className="stats-panel-title font-semibold text-white">Distribuição por botão</h4>
              {[
                { name: "SM-2 adaptado", group: ratings, count: sm2Classified },
                { name: "FSRS", group: fsrsRatings, count: fsrsClassified },
              ].map(({ name, group, count }) => (
                <div key={name} className="space-y-2">
                  <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <strong className="text-sm font-bold text-white">{name}</strong>
                    <span className="text-xs text-gray-400">· {number.format(count)} avaliações</span>
                  </p>
                  {count === 0 && <p className="text-xs text-gray-400">Nenhuma avaliação deste modelo no período e deck selecionados.</p>}
                  {group.map(r => (
                    <div key={r.label} className="stats-rating-row text-sm text-gray-300">
                      <span>{r.label}</span>
                      <div className={`stats-track rounded-full bg-gray-800 overflow-hidden ${glass ? "h-2.5" : "h-2"}`} aria-hidden="true">
                        <div className={`h-full ${r.color}`} style={{ width: `${count ? r.count / count * 100 : 0}%` }} />
                      </div>
                      <span className="stats-rating-value tabular-nums">{number.format(r.count)} · {count ? accuracyPercent.format(r.count / count) : "0%"}</span>
                    </div>
                  ))}
                </div>
              ))}
              <p className="text-xs text-gray-400">{number.format(classified)} avaliações com classificação registrada. {classified === 0 ? "Os 0% indicam ausência de avaliações detalhadas, não desempenho." : ""} {legacy > 0 ? number.format(legacy) + " avaliações antigas sem classificação por botão, mantidas no total de acertos e erros." : ""}</p>
            </div>
            {undatedResponses > 0 && <p className="mt-2 text-xs text-gray-400">{number.format(undatedResponses)} avaliações antigas sem data individual incluídas nos totais de todos os períodos.</p>}
            <p className="mt-3 text-sm text-gray-400">
              No SM-2, “Ok”, “Fácil” e “Fácil demais” são acertos. “Difícil” e “Errei” são erros. No FSRS, somente “Errei” é erro; “Difícil” é um acerto com esforço.
            </p>
          </section>

          <section aria-labelledby="study-progress" className="stats-panel rounded-xl border border-gray-800 bg-gray-900 p-4">
            <div className={glass ? "" : "mb-2 flex flex-wrap items-baseline justify-between gap-1"}>
              <h3 id="study-progress" className="stats-panel-title font-semibold text-white">Progresso de estudo</h3>
              {glass ? <>
                <p className="stats-hero-number mt-1 font-semibold tabular-nums">{percent.format(studiedInPeriod / total)}</p>
                <p className="mb-3 text-sm tabular-nums text-gray-300">{number.format(studiedInPeriod)} de {number.format(total)} cards estudados no período</p>
              </> : <p className="text-sm tabular-nums text-gray-300">{number.format(studiedInPeriod)} de {number.format(total)} cards estudados no período · {percent.format(studiedInPeriod / total)}</p>}
            </div>
            <h4 className="mb-2 mt-3 text-sm font-semibold text-gray-300">Estágios atuais da coleção</h4>
            {!glass && <div aria-hidden="true" className="mb-3 flex h-3 overflow-hidden rounded-full bg-gray-800">
              {stages.map(({ label, count, color }) => <div key={label} className={color} style={{ width: `${count / total * 100}%` }} />)}
            </div>}
            <div className={glass ? "stats-progress-body" : ""}>
              {glass && <div className="stats-ring" aria-hidden="true"
                style={{ "--stage-new-end": `${newCount / total * 100}%`, "--stage-learning-end": `${(newCount + learning) / total * 100}%` }}>
                <div className="stats-ring-center">
                  <span className="text-2xl font-bold tabular-nums text-white">{number.format(total)}</span>
                  <span className="text-xs text-gray-400">cards</span>
                </div>
              </div>}
              <dl className={glass ? "stats-stages" : "grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1"}>
                {stages.map(({ label, count, tone, color, detail }) => (
                  <div key={label} className={glass ? "stats-stage" : ""}>
                    <dt className="flex items-center gap-2 text-sm font-medium text-gray-200">
                      <span aria-hidden="true" data-tone={tone} className={`size-2.5 shrink-0 rounded-full ${glass ? "stats-stage-dot" : color}`} />
                      {label}
                    </dt>
                    <dd className="mt-1 pl-[1.125rem] text-sm text-gray-400">
                      <span className="font-semibold tabular-nums text-white">{number.format(count)}{glass ? ` · ${percent.format(count / total)}` : ""}</span>
                      <span className={glass ? "block text-xs" : "block"}>{detail}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <p className="mt-4 text-xs text-gray-400">As revisões pendentes, futuras e sem agendamento somam os cartões já estudados; os nunca estudados só entram na fila após a primeira avaliação.</p>
          </section>
          <ActivityStatistics cards={scopedCards} now={now} period={period} stats={stats} />
          <p className="text-xs text-gray-400 lg:col-span-2">O período filtra as avaliações dos cards presentes na coleção atual. Cards cadastrados, estágios e revisões pendentes, futuras ou sem agendamento mostram a situação atual do deck.</p>
        </>
      )}
    </div>
  );
}

