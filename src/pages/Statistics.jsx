import { deckDisplayName } from "../utils/deckFolders";
import { useMemo } from "react";
import WeeklyRetention from "../components/WeeklyRetention";
import { schedulerSettings as normalizeSchedulerSettings } from "../utils/schedulerData";
import { estimatedRecall } from "../utils/scheduler";
import { dayKey } from "../utils/studyActivity";
import { retentionTone, weeklyRetentionTarget } from "../utils/weeklyRetention";
import { Link, useSearchParams } from "react-router-dom";
import { useCards } from "../hooks/useCards";
import { useReviewClock } from "../hooks/useReviewClock";
import { useVisualStyle } from "../hooks/useVisualStyle";
import { getAlgorithmStudyStatistics, getStatisticsPeriod, STATISTICS_PERIODS } from "../utils/statistics";

const number = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent" });
const accuracyPercent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export default function Statistics() {
  const { cards, decks, folders, schedulerSettings } = useCards();
  const activeSettings = normalizeSchedulerSettings(schedulerSettings);
  const algorithm = activeSettings.algorithm;
  const modelName = algorithm === "fsrs" ? "FSRS" : "SM-2 adaptado";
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
  const scopedDecks = useMemo(() => selectedDeck ? [selectedDeck] : decks, [decks, selectedDeck?.id]);
  const now = useReviewClock();
  const day = dayKey(now);
  const stats = getAlgorithmStudyStatistics(scopedCards, now, period.value, algorithm);
  const { total, newCount, learning, established, studiedInPeriod, dueNow, scheduled, unscheduled,
    correct, incorrect, responses, accuracy, ratings, undatedResponses, unclassifiedResponses } = stats;
  const tone = retentionTone(accuracy, weeklyRetentionTarget(activeSettings));
  const accuracyColor = tone === "low" ? "bg-red-500" : tone === "near" ? "bg-orange-500" : "bg-emerald-500";
  const memory = useMemo(() => {
    if (algorithm !== "fsrs") return null;
    const estimates = scopedCards.map(card => estimatedRecall(card, now)).filter(value => value !== null);
    return estimates.length ? { count: estimates.length, average: estimates.reduce((sum, value) => sum + value, 0) / estimates.length } : null;
  }, [scopedCards, algorithm, day]);
  const metrics = [
    { label: "Cards cadastrados", tone: "neutral", value: total, detail: "Cartões existentes no filtro selecionado." },
    { label: "Cards estudados no período", tone: "today", value: studiedInPeriod, detail: "Cartões distintos avaliados neste modelo." },
    { label: "Total de respostas", tone: "responses", value: responses, detail: "Avaliações deste modelo, inclusive repetições." },
    { label: "Revisões pendentes agora", tone: "due", value: dueNow, detail: "Agendadas neste modelo e já vencidas." },
    { label: "Revisões futuras", tone: "future", value: scheduled, detail: "Agendadas neste modelo para depois." },
    { label: "Sem revisão agendada", tone: "muted", value: unscheduled, detail: "Cards deste modelo sem prazo ativo." },
  ];
  const stages = [
    { label: "Sem avaliação no modelo", tone: "new", color: "bg-slate-400", count: newCount, detail: "Sem registros de avaliações neste algoritmo." },
    { label: "Em aprendizagem", tone: "learning", color: "bg-indigo-400", count: learning, detail: "Avaliados, sem três acertos consecutivos comprovados neste modelo." },
    { label: "Consolidados", tone: "established", color: "bg-teal-400", count: established, detail: "Três ou mais acertos consecutivos registrados neste modelo." },
  ];

  return (
    <div className="studia-stats grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
      <header className="flex flex-wrap items-end justify-between gap-4 lg:col-span-2">
        <div>
          <h2 className="studia-page-title text-2xl font-bold text-white">Estatísticas</h2>
          <p className="mt-1 text-sm text-gray-400">
            {selectedDeck ? `${selectedDeck.name} · ${number.format(total)} de ${number.format(cards.length)} cards da coleção` : `Todos os decks · ${number.format(cards.length)} cards na coleção`} · {period.label} · {modelName}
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
              {decks.map((deck) => <option key={deck.id} value={deck.id}>{deckDisplayName(deck, folders)} ({number.format(cards.filter(card => card.deckId === deck.id).length)})</option>)}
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
                <span className={glass ? "stats-hero-number mt-1 block font-semibold tabular-nums" : "text-lg font-semibold tabular-nums text-white"} data-accuracy={tone === "low" ? "low" : tone === "near" ? "medium" : "high"}>{accuracyPercent.format(accuracy)}</span>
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
            <div className="stats-rating-section mt-3 space-y-2 sm:mt-4 sm:space-y-3">
              <h4 className="stats-panel-title font-semibold text-white">Distribuição por botão</h4>
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <strong className="text-sm font-bold text-white">{modelName}</strong>
                <span className="text-xs text-gray-400">· {number.format(responses)} avaliações</span>
              </p>
              {responses === 0 && <p className="text-xs text-gray-400">Nenhuma avaliação deste modelo no período e deck selecionados.</p>}
              {ratings.map(r => (
                <div key={r.label} className="stats-rating-row text-sm text-gray-300 sm:min-h-7 sm:py-1">
                  <span>{r.label}</span>
                  <div className={`stats-track rounded-full bg-gray-800 overflow-hidden ${glass ? "h-2.5" : "h-2"}`} aria-hidden="true">
                    <div className={`h-full ${r.color}`} style={{ width: `${responses ? r.count / responses * 100 : 0}%` }} />
                  </div>
                  <span className="stats-rating-value tabular-nums">{number.format(r.count)} · {responses ? accuracyPercent.format(r.count / responses) : "—"}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-400 sm:mt-4">{algorithm === "fsrs"
              ? "FSRS: Difícil, Ok e Fácil são acertos. Errei é erro."
              : "SM-2: Ok, Fácil e Fácil demais são acertos. Difícil e Errei são erros."}</p>
            {undatedResponses > 0 && <p className="mt-1 text-xs text-gray-400">{number.format(undatedResponses)} avaliações antigas classificadas neste modelo, mas sem data, incluídas nos totais.</p>}
            {unclassifiedResponses > 0 && <p className="mt-1 text-xs text-gray-400">Registros antigos sem identificação do algoritmo não entram nos totais.</p>}
          </section>

          <section aria-labelledby="study-progress" className="stats-panel rounded-xl border border-gray-800 bg-gray-900 p-4">
            <div className={glass ? "" : "mb-2 flex flex-wrap items-baseline justify-between gap-1"}>
              <h3 id="study-progress" className="stats-panel-title font-semibold text-white">Progresso de estudo</h3>
              {glass ? <>
                <p className="stats-hero-number mt-1 font-semibold tabular-nums">{percent.format(studiedInPeriod / total)}</p>
                <p className="mb-3 text-sm tabular-nums text-gray-300">{number.format(studiedInPeriod)} de {number.format(total)} cards estudados no período</p>
              </> : <p className="text-sm tabular-nums text-gray-300">{number.format(studiedInPeriod)} de {number.format(total)} cards estudados no período · {percent.format(studiedInPeriod / total)}</p>}
            </div>
            <h4 className="mb-2 mt-3 text-sm font-semibold text-gray-300">Estágios no modelo selecionado</h4>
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
            {memory && <p className="mt-3 text-xs text-gray-400">Memória estimada atual · FSRS: <strong className="text-gray-200">{accuracyPercent.format(memory.average)}</strong> ({number.format(memory.count)} cards com estado FSRS). Estimativa, não garantia.</p>}
            <p className="mt-3 text-xs text-gray-400">Os estágios consideram o histórico registrado deste modelo, independentemente do período.</p>
          </section>
          <WeeklyRetention key={`${period.value}-${algorithm}-${selectedDeck?.id ?? "all"}`} cards={scopedCards} decks={scopedDecks} now={now} period={period} settings={activeSettings} />
          <p className="text-xs text-gray-400 lg:col-span-2">Avaliações, progresso e retenção referem-se apenas ao modelo selecionado ({modelName}). O total de cards é da coleção filtrada. Os agendamentos refletem as revisões do modelo; a fila de Revisão continua reunindo todos os cards agendados.</p>
        </>
      )}
    </div>
  );
}

