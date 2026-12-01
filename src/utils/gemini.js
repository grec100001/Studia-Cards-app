const API_KEY_STORAGE_KEY = "studia-cards-gemini-key";
const CUSTOM_PROMPT_STORAGE_KEY = "studia-cards-custom-prompt";
const FALLBACK_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
];
const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);
const MAX_TOTAL_BYTES = 25 * 1024 * 1024; // 25 MB para manter conversão Base64 fluida no navegador

export const GEMINI_MODELS = [
  { id: "auto", label: "Automático (alterna se congestionado)" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
  { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (alta disponibilidade)" },
];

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
    description: "Perguntas objetivas e respostas concisas cobrindo os pontos principais.",
    instruction:
      "Crie flashcards atômicos: uma pergunta clara por card e uma resposta direta e precisa.",
  },
  {
    id: "extracao_total",
    label: "Extração Completa (100% da fonte)",
    description: "Extrai absolutamente toda a informação de textos ou fontes pequenas sem omitir nada.",
    instruction:
      "MODO EXTRAÇÃO COMPLETA (100% DA FONTE): extraia TODA informação presente no material — cada fato, dado numérico, definição, regra, exceção, etapa e detalhe — sem resumir ou deixar nada de fora.",
  },
  {
    id: "oclusao_imagem",
    label: "Oclusão de Imagem",
    description: "Oculta partes/rótulos de imagens ou prints na frente do card e revela no verso.",
    instruction:
      "MODO OCLUSÃO DE IMAGEM: identifique elementos, termos, rótulos, valores ou regiões específicas da(s) imagem(ns) anexada(s) e crie cards ocultando uma região diferente por card.",
  },
  {
    id: "definicoes",
    label: "Definições e Conceitos",
    description: "Foco em termos-chave, vocabulário técnico e significados exatos.",
    instruction:
      "Foque em definições exatas, termos técnicos e conceitos fundamentais (ex.: 'O que é...?', 'Qual a função de...?').",
  },
  {
    id: "pratico",
    label: "Aplicação Prática",
    description: "Cenários reais, resolução de problemas e perguntas de 'como/por quê'.",
    instruction:
      "Crie perguntas de raciocínio aplicado e cenários práticos (ex.: 'Como resolver...?', 'Em qual situação usar...?', 'Por que acontece...?').",
  },
  {
    id: "custom",
    label: "Personalizado",
    description: "Escreva sua própria instrução de script para o Gemini seguir.",
    instruction: "",
  },
];

export function getStoredApiKey() {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredApiKey(key) {
  const trimmed = key.trim();
  if (!trimmed) {
    localStorage.removeItem(API_KEY_STORAGE_KEY);
    return;
  }
  localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
}

export function clearStoredApiKey() {
  localStorage.removeItem(API_KEY_STORAGE_KEY);
}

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

export function getEffectiveApiKey(explicitKey = "") {
  return (
    explicitKey.trim() ||
    getStoredApiKey().trim() ||
    (import.meta.env.VITE_GEMINI_API_KEY || "").trim()
  );
}

export function isSupportedAttachment(file) {
  if (!file || !file.type) return false;
  return file.type === "application/pdf" || file.type.startsWith("image/");
}

function fileToInlinePart(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      if (commaIndex === -1) {
        reject(new Error(`Falha ao ler o arquivo "${file.name}".`));
        return;
      }
      resolve({
        inlineData: {
          mimeType: file.type,
          data: result.slice(commaIndex + 1),
        },
      });
    };
    reader.onerror = () => {
      reject(new Error(`Não foi possível ler o arquivo "${file.name}".`));
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Reduz/comprime imagem para caber com folga no localStorage ao salvar cards de oclusão.
 */
function compressImageToDataUrl(file, maxWidth = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        reject(new Error(`Falha ao processar a imagem "${file.name}".`));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Não foi possível carregar a imagem "${file.name}".`));
    };
    img.src = objectUrl;
  });
}

function getQuantityInstruction(count, promptScript) {
  if (count === "auto") {
    if (promptScript === "extracao_total") {
      return "quantos flashcards forem necessários para extrair 100% do conteúdo da fonte sem omitir nenhum fato ou detalhe";
    }
    return "a quantidade ideal de flashcards proporcional à densidade do conteúdo (sem redundâncias)";
  }
  if (count === 1 || count === "1") {
    return "exatamente 1 flashcard de alta qualidade";
  }
  return `${count} flashcards de alta qualidade`;
}

function buildStandardPromptText(text, count, difficulty, promptScript, customPrompt, hasFiles) {
  const trimmed = text.trim();
  const difficultyObj =
    DIFFICULTY_LEVELS.find((d) => d.id === difficulty) || DIFFICULTY_LEVELS[1];
  const scriptObj =
    PROMPT_SCRIPTS.find((s) => s.id === promptScript) || PROMPT_SCRIPTS[0];

  const scriptInstruction =
    promptScript === "custom" && customPrompt.trim()
      ? `INSTRUÇÃO DO SCRIPT PERSONALIZADO: ${customPrompt.trim()}`
      : scriptObj.instruction;

  const quantityText = getQuantityInstruction(count, promptScript);

  const header = `${scriptInstruction}\n${difficultyObj.instruction}`;

  if (hasFiles && trimmed) {
    return (
      `${header}\n\nAnalise os arquivos anexados (PDFs, imagens ou prints) e considere as instruções/conteúdo abaixo ` +
      `para gerar ${quantityText}:\n\n${trimmed}`
    );
  }
  if (hasFiles) {
    return (
      `${header}\n\nAnalise atentamente todo o conteúdo dos arquivos anexados (textos, diagramas, tabelas, slides ou anotações) ` +
      `e gere ${quantityText}.`
    );
  }
  return `${header}\n\nGere ${quantityText} com base no conteúdo abaixo:\n\n${trimmed}`;
}

function buildOcclusionPromptText(text, count, difficulty, imageCount) {
  const trimmed = text.trim();
  const difficultyObj =
    DIFFICULTY_LEVELS.find((d) => d.id === difficulty) || DIFFICULTY_LEVELS[1];
  const quantityText =
    count === "auto"
      ? "um flashcard para cada rótulo, termo ou região-chave visível (sem sobrepor áreas idênticas)"
      : count === 1 || count === "1"
        ? "exatamente 1 flashcard de oclusão"
        : `${count} flashcards de oclusão, cada um ocultando uma parte distinta da imagem`;

  const indexGuide =
    imageCount > 1
      ? `Há ${imageCount} imagens anexadas (índices 0 a ${imageCount - 1}). Informe em 'imageIndex' a qual imagem pertence cada card.`
      : "Use 'imageIndex': 0 para a imagem anexada.";

  return (
    `MODO OCLUSÃO DE IMAGEM.\n${difficultyObj.instruction}\n${indexGuide}\n\n` +
    `Identifique textos, legendas, termos, fórmulas, números ou partes específicas importantes na imagem e gere ${quantityText}.\n` +
    `Para cada card:\n` +
    `- 'box_2d': array com 4 inteiros [ymin, xmin, ymax, xmax] na escala normalizada de 0 a 1000 delimitando exatamente a região a ser ocultada.\n` +
    `- 'front': pergunta curta ou dica para ajudar a lembrar o que está ocultado (sem revelar a resposta).\n` +
    `- 'back': o texto/conceito exato que estava na região ocultada e uma explicação breve se necessário.` +
    (trimmed ? `\n\nFoco/instruções extras do usuário:\n${trimmed}` : "")
  );
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatApiError(status, apiMessage) {
  if (status === 400 || status === 401 || status === 403) {
    return `Chave da Gemini API inválida ou arquivo não suportado (${status})${apiMessage ? `: ${apiMessage}` : "."}`;
  }
  if (status === 429) {
    return "Limite de requisições da Gemini API atingido. Aguarde alguns instantes e tente novamente.";
  }
  if (status === 503) {
    return "Os modelos Gemini estão com alta demanda no momento (erro 503). Tente novamente em alguns segundos.";
  }
  return `Erro na Gemini API (${status})${apiMessage ? `: ${apiMessage}` : "."}`;
}

async function requestModel({ model, apiKey, payload }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let apiMessage = "";
    try {
      const errData = await response.json();
      apiMessage = errData?.error?.message || "";
    } catch {
      // Ignora falha ao ler corpo de erro
    }
    const err = new Error(formatApiError(response.status, apiMessage));
    err.status = response.status;
    throw err;
  }

  return response.json();
}

function buildResponseSchema(isOcclusion) {
  if (isOcclusion) {
    return {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          imageIndex: {
            type: "INTEGER",
            description: "Índice 0-based da imagem anexada correspondente.",
          },
          box_2d: {
            type: "ARRAY",
            items: { type: "INTEGER" },
            description: "Caixa delimitadora normalizada [ymin, xmin, ymax, xmax] de 0 a 1000.",
          },
          front: {
            type: "STRING",
            description: "Pergunta ou dica exibida junto com a imagem ocultada.",
          },
          back: {
            type: "STRING",
            description: "Conteúdo ocultado revelado no verso do card.",
          },
        },
        required: ["imageIndex", "box_2d", "front", "back"],
      },
    };
  }

  return {
    type: "ARRAY",
    items: {
      type: "OBJECT",
      properties: {
        front: {
          type: "STRING",
          description: "Pergunta ou conceito na frente do flashcard.",
        },
        back: {
          type: "STRING",
          description: "Resposta direta e clara no verso do flashcard.",
        },
      },
      required: ["front", "back"],
    },
  };
}

function normalizeBox2d(box) {
  if (!Array.isArray(box) || box.length !== 4) return null;
  const nums = box.map((n) => Number(n));
  if (nums.some((n) => Number.isNaN(n))) return null;
  const [ymin, xmin, ymax, xmax] = nums;
  if (ymax <= ymin || xmax <= xmin) return null;
  return {
    ymin: Math.max(0, Math.min(1000, ymin)),
    xmin: Math.max(0, Math.min(1000, xmin)),
    ymax: Math.max(0, Math.min(1000, ymax)),
    xmax: Math.max(0, Math.min(1000, xmax)),
  };
}

/**
 * Gera flashcards estruturados usando a API REST do Gemini,
 * com fallback automático em caso de sobrecarga e suporte a scripts de prompt e oclusão de imagem.
 */
export async function generateFlashcardsWithGemini(
  text = "",
  {
    apiKey = "",
    count = 5,
    difficulty = "medio",
    promptScript = "padrao",
    customPrompt = "",
    files = [],
    model = "auto",
  } = {}
) {
  const resolvedKey = getEffectiveApiKey(apiKey);
  if (!resolvedKey) {
    throw new Error(
      "Configure sua chave da Gemini API antes de gerar os cards."
    );
  }

  const isOcclusion = promptScript === "oclusao_imagem";
  const imageFiles = files.filter((f) => f?.type?.startsWith("image/"));

  if (isOcclusion && imageFiles.length === 0) {
    throw new Error(
      "Para usar Oclusão de Imagem, anexe ou cole (Ctrl+V) pelo menos uma imagem ou print."
    );
  }

  if (promptScript === "custom" && !customPrompt.trim() && !text.trim()) {
    throw new Error(
      "Escreva a instrução do script personalizado antes de gerar os cards."
    );
  }

  if (!text.trim() && files.length === 0) {
    throw new Error(
      "Informe um texto/tema ou anexe pelo menos um PDF, imagem ou print."
    );
  }

  const totalBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new Error(
      "Os arquivos anexados ultrapassam 25 MB no total. Envie arquivos menores ou divida em etapas."
    );
  }

  const filesToSend = isOcclusion ? imageFiles : files;
  const [fileParts, compressedImages] = await Promise.all([
    Promise.all(filesToSend.map(fileToInlinePart)),
    isOcclusion ? Promise.all(imageFiles.map((f) => compressImageToDataUrl(f))) : Promise.resolve([]),
  ]);

  const promptText = isOcclusion
    ? buildOcclusionPromptText(text, count, difficulty, imageFiles.length)
    : buildStandardPromptText(text, count, difficulty, promptScript, customPrompt, filesToSend.length > 0);

  const payload = {
    systemInstruction: {
      parts: [
        {
          text:
            "Você é um tutor especialista em aprendizagem ativa e repetição espaçada. " +
            "Crie flashcards claros, atômicos e precisos a partir do material enviado pelo usuário, " +
            "no mesmo idioma do conteúdo de origem (preferencialmente português).",
        },
      ],
    },
    contents: [
      {
        parts: [{ text: promptText }, ...fileParts],
      },
    ],
    generationConfig: {
      temperature: 0.35,
      responseMimeType: "application/json",
      responseSchema: buildResponseSchema(isOcclusion),
    },
  };

  const candidatesToTry =
    model === "auto"
      ? FALLBACK_MODELS
      : [model, ...FALLBACK_MODELS.filter((m) => m !== model)];

  let data = null;
  let modelUsed = candidatesToTry[0];
  let lastError = null;

  for (let i = 0; i < candidatesToTry.length; i++) {
    const candidateModel = candidatesToTry[i];
    try {
      data = await requestModel({ model: candidateModel, apiKey: resolvedKey, payload });
      modelUsed = candidateModel;
      break;
    } catch (err) {
      lastError = err;
      const shouldFallback = RETRYABLE_STATUSES.has(err.status) && i < candidatesToTry.length - 1;
      if (!shouldFallback) {
        throw err;
      }
      await wait(400);
    }
  }

  if (!data) {
    throw lastError || new Error("Não foi possível gerar os cards com a Gemini API.");
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("A Gemini API não retornou conteúdo para gerar os cards.");
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Não foi possível interpretar o JSON retornado pela Gemini API.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("Formato inesperado retornado pela Gemini API.");
  }

  const cards = parsed
    .filter((item) => item && typeof item.front === "string" && typeof item.back === "string")
    .map((item) => {
      const base = {
        front: item.front.trim(),
        back: item.back.trim(),
      };
      if (isOcclusion) {
        const idx =
          typeof item.imageIndex === "number" &&
          item.imageIndex >= 0 &&
          item.imageIndex < compressedImages.length
            ? item.imageIndex
            : 0;
        const occlusion = normalizeBox2d(item.box_2d);
        if (compressedImages[idx]) {
          base.imageDataUrl = compressedImages[idx];
        }
        if (occlusion) {
          base.occlusion = occlusion;
        }
      }
      return base;
    })
    .filter((item) => item.front && item.back);

  return { cards, modelUsed };
}
