import Papa from "papaparse";

const FRONT_HEADERS = new Set(["frente", "front", "pergunta", "question", "termo", "term"]);
const BACK_HEADERS = new Set(["verso", "back", "resposta", "answer", "definição", "definition"]);
const DECK_HEADERS = new Set(["baralho", "deck"]);

export function parseCardCsv(text) {
  const { data, errors } = Papa.parse(text, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t"],
  });

  if (!data.length) throw new Error("O arquivo CSV está vazio.");
  if (errors.length) throw new Error("Não foi possível ler o CSV. Confira as aspas e o separador das colunas.");

  const header = data[0].map((value) => value.trim().toLowerCase());
  const hasHeader = FRONT_HEADERS.has(header[0]) && BACK_HEADERS.has(header[1]) &&
    (header.length === 2 || (header.length === 3 && DECK_HEADERS.has(header[2])));
  const rows = hasHeader ? data.slice(1) : data;
  if (!rows.length) throw new Error("O arquivo CSV não contém cards.");

  return rows.map((row, index) => {
    const [front, back, deckName] = row.map((value) => value.trim());
    if (row.length < 2 || row.length > 3 || !front || !back) {
      const record = index + (hasHeader ? 2 : 1);
      throw new Error(`Confira o registro ${record} do CSV. Preencha a frente e o verso. O baralho é opcional.`);
    }
    return { front, back, deckName };
  });
}
