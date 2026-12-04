const CUSTOM_PROMPT_STORAGE_KEY = "studia-cards-custom-prompt";

export const DIFFICULTY_LEVELS = [
  {
    id: "facil",
    label: "Fácil",
    instruction:
      "Nível FÁCIL: priorize definições diretas, conceitos essenciais e perguntas objetivas de primeiro contato.",
  },
  {
    id: "medio",
    label: "Médio",
    instruction:
      "Nível MÉDIO: equilibre conceitos principais, relações de causa e efeito e aplicação prática.",
  },
  {
    id: "dificil",
    label: "Difícil",
    instruction:
      "Nível DIFÍCIL: crie perguntas aprofundadas sobre detalhes técnicos, comparações, exceções e casos práticos complexos.",
  },
];

export const CARD_COUNT_OPTIONS = [
  { value: "1", label: "1 card" },
  { value: "3", label: "3 cards" },
  { value: "5", label: "5 cards" },
  { value: "10", label: "10 cards" },
  { value: "auto", label: "Automático" },
];

export const PROMPT_SCRIPTS = [
  {
    id: "padrao",
    label: "Padrão (Equilibrado)",
    description: "Cobre os pontos centrais com perguntas curtas e independentes.",
    instruction:
      "Cubra primeiro os conceitos centrais. Teste uma ideia por card. Escreva perguntas que façam sentido fora da ordem original e respostas curtas com o contexto indispensável.",
  },
  {
    id: "extracao_total",
    label: "Extração Completa",
    description: "Percorre a fonte por seção para cobrir fatos, números, etapas e exceções.",
    instruction:
      "Percorra a fonte por seção e confira a cobertura antes de responder. Inclua definições, fatos, valores com unidades, regras, etapas e exceções relevantes. Divida itens independentes em cards próprios e reúna repetições. Se houver um limite de cards, priorize os fatos essenciais e as exceções que mudam a aplicação de uma regra.",
  },
  {
    id: "oclusao_imagem",
    label: "Oclusão de Imagem",
    description: "Oculta partes/rótulos de imagens ou capturas de tela na frente do card e revela no verso.",
    instruction:
      "Crie um card por região relevante da imagem, como um rótulo, valor ou estrutura. Delimite apenas a região que esconde a resposta e deixe o contexto visível. Na frente, dê uma pista que permita localizar a região sem revelar a resposta. No verso, registre o elemento ocultado. Use apenas regiões legíveis e evite caixas duplicadas.",
  },
  {
    id: "definicoes",
    label: "Definições e Conceitos",
    description: "Foco em termos-chave, vocabulário técnico e significados exatos.",
    instruction:
      "Peça a definição, a função ou o critério que distingue cada conceito. Separe conceitos facilmente confundidos quando a diferença for relevante e inclua um exemplo curto apenas quando ele ajudar a fixar a definição.",
  },
  {
    id: "pratico",
    label: "Aplicação Prática",
    description: "Cenários reais, resolução de problemas e perguntas de 'como/por quê'.",
    instruction:
      "Crie situações curtas que exijam escolher uma ação, interpretar um resultado ou aplicar uma regra do material. Dê somente as pistas necessárias e responda com a decisão e uma justificativa breve. Inclua condições e exceções quando alterarem a decisão.",
  },
  {
    id: "custom",
    label: "Personalizado",
    description: "Escreva sua própria instrução de prompt para o ChatGPT ou Gemini seguir.",
    instruction: "",
  },
];

export function getStoredCustomPrompt() {
  try {
    return localStorage.getItem(CUSTOM_PROMPT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredCustomPrompt(text) {
  const trimmed = text.trim();
  if (!trimmed) {
    localStorage.removeItem(CUSTOM_PROMPT_STORAGE_KEY);
    return;
  }
  localStorage.setItem(CUSTOM_PROMPT_STORAGE_KEY, trimmed);
}

export function buildFlashcardPrompt({ count, difficulty, promptScript, customPrompt, observation }) {
  const script = PROMPT_SCRIPTS.find((item) => item.id === promptScript) ?? PROMPT_SCRIPTS[0];
  const level = DIFFICULTY_LEVELS.find((item) => item.id === difficulty) ?? DIFFICULTY_LEVELS[1];
  const isOcclusion = script.id === "oclusao_imagem";
  const instruction = script.id === "custom" ? customPrompt.trim() : script.instruction;
  const quantity = count === "auto"
    ? "Escolha a quantidade de cards conforme a densidade do material, evitando redundâncias."
    : count === "1" ? "Crie exatamente 1 card." : `Crie exatamente ${count} cards.`;

  const sections = [
    "Crie cards para estudo por repetição espaçada. Use o idioma do material, salvo indicação do usuário.",
    instruction,
    `${quantity} ${level.instruction}`,
  ];

  if (isOcclusion) {
    sections.push([
      "Analise as imagens anexadas à conversa. Se nenhuma estiver disponível, peça que o usuário anexe uma.",
      "Para cada card, informe imageIndex (0 para a primeira imagem, 1 para a segunda e assim por diante) e box_2d com 4 inteiros [ymin, xmin, ymax, xmax] entre 0 e 1000. Normalize y pela altura da imagem e x pela largura. Use uma caixa com largura e altura positivas.",
    ].join("\n"));
  } else {
    sections.push(
      "Use o texto, o tema ou os anexos fornecidos na conversa. Se nenhum estiver disponível, peça o material ou o tema antes de criar os cards. Quando houver fonte, baseie as respostas nela.",
    );
  }

  const example = isOcclusion
    ? '[{"front":"Pergunta","back":"Resposta","imageIndex":0,"box_2d":[100,200,300,400]}]'
    : '[{"front":"Pergunta","back":"Resposta"}]';
  sections.push(
    `Ao gerar os cards, responda somente com um array JSON válido. Use strings nos campos front e back e preserve os nomes dos campos. Formato:\n${example}`,
  );

  const note = observation.trim();
  if (note) sections.push(`Observações do usuário:\n${note}`);
  return sections.filter(Boolean).join("\n\n");
}

export function parseFlashcardResponse(text) {
  const json = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)?.[1] ?? text.trim();
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("Selecione um arquivo JSON válido ou cole o JSON completo dos cards.");
  }

  if (parsed?.format === "studia-cards") {
    throw new Error("Para restaurar este arquivo, use Opções → Importar cópia.");
  }

  const cards = Array.isArray(parsed) ? parsed : [parsed];
  if (!cards.length || !cards.every((item) =>
    typeof item?.front === "string" && item.front.trim() &&
    typeof item?.back === "string" && item.back.trim()
  )) {
    throw new Error('O JSON deve conter cards com os campos "front" e "back" preenchidos.');
  }

  return cards.map((item) => ({
    front: item.front.trim(),
    back: item.back.trim(),
  }));
}
