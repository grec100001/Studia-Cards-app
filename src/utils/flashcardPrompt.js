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
  { value: "5", label: "5 cards" },
  { value: "10", label: "10 cards" },
  { value: "20", label: "20 cards" },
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
    description: "Aproveita todo o material, incluindo tabelas, figuras, exemplos e exceções. Use Automático para cobertura integral.",
    instruction: [
      "Leia o material inteiro, na ordem, de ponta a ponta. Antes de escrever, faça um inventário interno de todas as páginas, seções, tabelas, figuras e legendas.",
      "Transforme cada informação estudável em um card independente. Inclua conceitos, fatos, datas, valores e unidades, relações, etapas, exemplos, condições, exceções e conteúdo que apareça apenas em tabelas, diagramas ou notas. Preserve o contexto necessário e elimine apenas duplicatas e conteúdo sem valor para estudo.",
      "Ao final, confira o inventário seção por seção e complete as lacunas. Com quantidade automática, distribua os cards pelo material inteiro e use quantos forem necessários. Com quantidade fixa, percorra a fonte inteira antes de selecionar os pontos mais importantes e distribua os cards entre as seções relevantes.",
    ].join("\n"),
  },
  {
    id: "oclusao_imagem",
    label: "Oclusão de Imagem",
    description: "Gera ou aproveita uma imagem real para esconder uma parte na frente e revelá-la no verso.",
    instruction: [
      "Use as imagens anexadas quando já houver um visual apropriado. Caso contrário, gere e entregue um arquivo de imagem real em PNG, JPEG ou WebP, como um diagrama anotado, baseado no material. Use a ferramenta de geração de imagens quando necessário.",
      "Entregue a imagem como arquivo baixável. Uma descrição, um diagrama em texto, Markdown, SVG em código ou base64 no chat não serve. Se não conseguir entregar a imagem, peça ao usuário que forneça um arquivo visual e aguarde.",
      "Use a imagem completa, sem desenhar a máscara nela. Crie um card por região relevante e legível. Coloque em front uma pista curta e em back a resposta que será revelada com a imagem. A pista e a resposta complementam o visual.",
    ].join("\n"),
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
  const instruction = script.id === "custom"
    ? customPrompt.trim()
    : script.instruction.split("\n").map((line) => `- ${line}`).join("\n");
  const quantity = count === "auto"
    ? "Escolha a quantidade de cards conforme a densidade do material, evitando redundâncias."
    : count === "1" ? "Crie exatamente 1 card." : `Crie exatamente ${count} cards.`;

  const sections = [
    "# Criação de cards para o Studia Cards",
    "Crie cards para estudo por repetição espaçada. Use o idioma do material, salvo indicação do usuário.",
    instruction && `## Modelo — ${script.label}\n${instruction}`,
    `## Quantidade e dificuldade\n- ${quantity}\n- ${level.instruction}`,
    "## Material de referência\n- Use o texto, o tema ou os PDFs, imagens e capturas anexados à conversa. Quando houver fonte, baseie as respostas nela.\n- Se faltar material ou tema, peça que o usuário o envie. Se encontrar páginas ilegíveis ou ausentes, solicite-as antes de apresentar a extração como completa.",
  ];

  const note = observation.trim();
  if (note) sections.push(`## Observações do usuário\n${note}`);

  const example = isOcclusion
    ? '[{"front":"Qual é a estrutura coberta?","back":"Núcleo","imageFile":"celula.png","box_2d":[100,200,300,400]}]'
    : '[{"front":"Pergunta","back":"Resposta"}]';
  if (isOcclusion) {
    sections.push([
      "## Entrega da imagem e da oclusão",
      "- Além do arquivo de imagem, entregue um JSON separado para importar. Use em `imageFile` o nome exato do arquivo baixável, com a extensão.",
      "- Para cada card, inclua `box_2d` com quatro inteiros `[ymin, xmin, ymax, xmax]` de 0 a 1000, medidos na versão final da imagem. Normalize y pela altura e x pela largura. A caixa deve cobrir a resposta inteira e ter largura e altura positivas.",
    ].join("\n"));
  }

  const output = isOcclusion
    ? "Junto à imagem, forneça o array JSON em um arquivo .json ou em um único bloco de código json."
    : "Forneça apenas o array JSON, em um arquivo .json ou em um único bloco de código json.";
  sections.push(`## Formato dos cards\n${output} Use texto em \`front\` e \`back\` e mantenha os nomes dos campos.\n\n\`\`\`json\n${example}\n\`\`\``);
  return sections.filter(Boolean).join("\n\n");
}

function normalizeImageName(filename) {
  return filename.trim().split(/[\\/]/).pop().normalize("NFC").toLowerCase();
}

export class MissingOcclusionImageError extends Error {
  constructor(filename) {
    super(filename ? `Selecione a imagem de referência para "${filename}".` : "Selecione as imagens na ordem indicada no JSON.");
    this.filename = filename;
    this.imageKey = filename ? normalizeImageName(filename) : undefined;
  }
}

export function parseFlashcardResponse(text, images = new Map(), imageAssignments = new Map()) {
  const json = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)?.[1] ?? text.trim();
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("Selecione um arquivo JSON válido ou cole o JSON completo dos cards.");
  }

  if (parsed?.format === "studia-cards") {
    throw new Error("Para restaurar este arquivo, use Opções → Restaurar progresso.");
  }

  const cards = Array.isArray(parsed) ? parsed : [parsed];
  if (!cards.length || !cards.every((item) =>
    typeof item?.front === "string" && item.front.trim() &&
    typeof item?.back === "string" && item.back.trim()
  )) {
    throw new Error('O JSON deve conter cards com os campos "front" e "back" preenchidos.');
  }

  const selectedImages = [...images];
  const referencedNames = new Set(cards
    .filter((item) => typeof item.imageFile === "string" && item.imageFile.trim())
    .map((item) => normalizeImageName(item.imageFile)));
  const hasIndexedImages = cards.some((item) =>
    item.imageIndex != null && !(typeof item.imageFile === "string" && item.imageFile.trim())
  );

  return cards.map((item, index) => {
    const card = { front: item.front.trim(), back: item.back.trim() };
    if (item.imageFile == null && item.box_2d == null && item.imageIndex == null) return card;

    const filename = typeof item.imageFile === "string" ? item.imageFile.trim() : "";
    const box = item.box_2d;
    if (!filename && !Number.isInteger(item.imageIndex)) {
      throw new Error(`Informe o nome do arquivo de imagem no card ${index + 1}.`);
    }
    if (!Array.isArray(box) || box.length !== 4 ||
        !box.every((value) => Number.isInteger(value) && value >= 0 && value <= 1000) ||
        box[0] >= box[2] || box[1] >= box[3]) {
      throw new Error(`Confira as coordenadas de oclusão no card ${index + 1}.`);
    }

    let imageDataUrl;
    if (filename) {
      const key = normalizeImageName(filename);
      const matches = selectedImages.filter(([name]) => normalizeImageName(name) === key);
      imageDataUrl = images.get(imageAssignments.get(key)) ?? images.get(filename);
      if (!imageDataUrl && matches.length === 1) imageDataUrl = matches[0][1];
      if (!imageDataUrl && referencedNames.size === 1 && !hasIndexedImages && selectedImages.length === 1) {
        imageDataUrl = selectedImages[0][1];
      }
      if (!imageDataUrl) throw new MissingOcclusionImageError(filename);
    } else {
      imageDataUrl = selectedImages[item.imageIndex]?.[1];
      if (!imageDataUrl) throw new MissingOcclusionImageError();
    }

    const [ymin, xmin, ymax, xmax] = box;
    return { ...card, imageDataUrl, occlusion: { ymin, xmin, ymax, xmax } };
  });
}
