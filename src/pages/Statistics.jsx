import { Link, useSearchParams } from "react-router-dom";
import { useCards } from "../hooks/useCards";
import { getDueCards } from "../utils/sm2";

const number = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent" });
const accuracyPercent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

function getProgress(cards) {
  const today = new Date().toDateString();
  let newCount = 0;
  let learning = 0;
  let established = 0;
  let reviewedToday = 0;
  let correct = 0;
  let incorrect = 0;

  for (const card of cards) {
    const lastReview = card.lastReviewDate ? new Date(card.lastReviewDate) : null;
    const hasReview = Number.isFinite(lastReview?.getTime());
    const repetitions = card.repetitions ?? 0;
    correct += card.correctReviews ?? 0;
    incorrect += card.incorrectReviews ?? 0;

    if (lastReview?.toDateString() === today) reviewedToday += 1;

    if (repetitions >= 3) {
      established += 1;
    } else if (hasReview || repetitions > 0) {
      learning += 1;
    } else {
      newCount += 1;
    }
  }

  return { newCount, learning, established, reviewedToday, correct, incorrect };
}

export default function Statistics() {
  const { cards, decks } = useCards();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDeck = decks.find((deck) => deck.id === searchParams.get("deck"));
  const scopedCards = selectedDeck ? cards.filter((card) => card.deckId === selectedDeck.id) : cards;
  const total = scopedCards.length;
  const { newCount, learning, established, reviewedToday, correct, incorrect } = getProgress(scopedCards);
  const responses = correct + incorrect;
  const accuracy = responses > 0 ? correct / responses : null;
  const accuracyColor = accuracy < 0.5 ? "bg-red-500" : accuracy < 0.7 ? "bg-orange-500" : "bg-emerald-500";
  const ratings = [
    { label: "Errei", keys: [0], color: "bg-red-500" },
    { label: "Difícil", keys: [1, 2], color: "bg-orange-500" },
    { label: "Ok", keys: [3], color: "bg-yellow-500" },
    { label: "Fácil", keys: [4], color: "bg-green-500" },
    { label: "Fácil demais", keys: [5], color: "bg-teal-500" },
  ].map(r => ({ ...r, count: scopedCards.reduce((sum, card) => sum + r.keys.reduce((n, k) => n + (card.ratingCounts?.[k] ?? 0), 0), 0) }));
  const classified = ratings.reduce((sum, r) => sum + r.count, 0);
  const legacy = Math.max(0, responses - classified);
  const reviewed = learning + established;
  const metrics = [
    { label: "Total de cards", value: total },
    { label: "Cards já revisados", value: reviewed },
    { label: "Na fila agora", value: getDueCards(scopedCards).length },
    { label: "Cards revisados hoje", value: reviewedToday },
    { label: "Acertos", value: correct },
    { label: "Erros", value: incorrect },
  ];
  const stages = [
    { label: "Novos", count: newCount, color: "bg-slate-400", detail: "Primeiro estudo pendente" },
    { label: "Em aprendizagem", count: learning, color: "bg-indigo-400", detail: "Menos de três revisões bem-sucedidas seguidas" },
    { label: "Consolidados", count: established, color: "bg-teal-400", detail: "Três ou mais revisões bem-sucedidas seguidas" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Estatísticas</h2>
          <p className="mt-1 text-sm text-gray-400">
            {selectedDeck ? `Desempenho em ${selectedDeck.name}` : "Desempenho em todos os baralhos"}
          </p>
        </div>
        <label className="flex w-full flex-col gap-1.5 text-sm text-gray-300 sm:w-64">
          Baralho
          <select
            value={selectedDeck?.id ?? ""}
            onChange={(event) => setSearchParams(event.target.value ? { deck: event.target.value } : {})}
            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
          >
            <option value="">Visão geral</option>
            {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
          </select>
        </label>
      </header>

      {total === 0 ? (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-6">
          <p className="text-gray-300">
            {selectedDeck ? "Este baralho ainda não tem cards." : "Você ainda não tem cards."}
          </p>
          <Link to="/create" className="mt-3 inline-block font-medium text-indigo-300 hover:underline">
            Criar card
          </Link>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {metrics.map(({ label, value }) => (
              <div key={label} className="rounded-xl border border-gray-800 bg-gray-900 p-4">
                <dt className="text-sm text-gray-400">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">{number.format(value)}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="accuracy-label" className="rounded-xl border border-gray-800 bg-gray-900 p-4 sm:p-6">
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
            <div className="mt-5 space-y-3">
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

          <section aria-labelledby="study-progress" className="rounded-xl border border-gray-800 bg-gray-900 p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-1">
              <h3 id="study-progress" className="font-semibold text-white">Progresso de estudo</h3>
              <p className="text-sm tabular-nums text-gray-300">{percent.format(reviewed / total)} dos cards já revisados</p>
            </div>
            <div aria-hidden="true" className="mb-4 flex h-3 overflow-hidden rounded-full bg-gray-800">
              {stages.map(({ label, count, color }) => (
                <div key={label} className={color} style={{ width: `${(count / total) * 100}%` }} />
              ))}
            </div>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
          </section>
        </>
      )}
    </div>
  );
}

