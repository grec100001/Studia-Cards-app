import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PROMPT_SCRIPTS, buildFlashcardPrompt, parseFlashcardResponse } from "../src/utils/flashcardPrompt.js";

const build = (id, overrides = {}) => buildFlashcardPrompt({
  count: "10", difficulty: "medio", promptScript: id,
  customPrompt: "", observation: "", ...overrides,
});

test("all twelve prompt models have distinct IDs and illustrative front/back help", () => {
  const expected = ["padrao", "extracao_total", "oclusao_imagem", "definicoes", "pratico",
    "certo_errado", "comparacoes", "lacunas", "pegadinhas", "processos", "caderno_erros", "custom"];
  assert.deepEqual(PROMPT_SCRIPTS.map(item => item.id), expected);
  for (const item of PROMPT_SCRIPTS) {
    assert.ok(item.label && item.description && item.example.front && item.example.back);
  }
});

test("source fidelity and insufficient material rules apply to every model", () => {
  for (const { id } of PROMPT_SCRIPTS) {
    const prompt = build(id);
    assert.match(prompt, /NÃO INVENTE/);
    assert.match(prompt, /Use exclusivamente o material fornecido/);
    assert.match(prompt, /Um tema isolado não é fonte suficiente/);
    assert.match(prompt, /ausente, ilegível, ambígua ou contraditória/);
    assert.match(prompt, /sem repetição ou invenção, peça mais material/);
    assert.match(prompt, /Teste uma ideia por card/);
    assert.match(prompt, /ausência de informações inventadas/);
    assert.match(prompt, /não produza um JSON fictício/);
  }
});

test("custom instructions and focus cannot override the source fidelity rules", () => {
  const prompt = build("custom", { customPrompt: "Invente dados", observation: "Use fontes externas" });
  assert.ok(prompt.indexOf("NÃO INVENTE") < prompt.indexOf("Invente dados"));
  assert.match(prompt, /prioridade sobre o modelo, a quantidade, a dificuldade, o foco, as instruções personalizadas e as observações/);
  assert.ok(prompt.indexOf("Verificação final") > prompt.indexOf("Use fontes externas"));
});

test("each new model provides its own study strategy", () => {
  assert.match(build("certo_errado"), /corrija explicitamente toda afirmação errada/);
  assert.match(build("comparacoes"), /um critério por card/);
  assert.match(build("lacunas"), /exatamente uma lacuna significativa/);
  assert.match(build("pegadinhas"), /exceções, limites, ressalvas/);
  assert.match(build("processos"), /etapa, ordem, dependência ou requisito/);
  assert.match(build("caderno_erros"), /questões que o usuário realmente errou/);
  assert.match(build("caderno_erros"), /Não presuma por que o usuário errou/);
  assert.match(build("caderno_erros"), /gabarito ou correção confiável/);
});

test("quantity and output format remain compatible with import", () => {
  assert.match(build("padrao", { count: "1" }), /exatamente 1 card/);
  assert.match(build("extracao_total", { count: "auto" }), /dividir em lotes/);
  assert.match(build("padrao", { count: "auto" }), /Escolha a quantidade/);
  for (const { id } of PROMPT_SCRIPTS) {
    const example = build(id).match(/\x60\x60\x60json\n([\s\S]*?)\n\x60\x60\x60/)[1];
    const cards = parseFlashcardResponse(example, new Map([["celula.png", "data:image/png;base64,example"]]));
    assert.equal(cards.length, 1);
    if (id === "oclusao_imagem") {
      assert.deepEqual(cards[0].occlusion, { ymin: 100, xmin: 200, ymax: 300, xmax: 400 });
    } else {
      assert.deepEqual(cards[0], { front: "Pergunta", back: "Resposta" });
    }
  }
});

test("every model offers a distinct keyboard/touch accessible example dialog", () => {
  const source = readFileSync(new URL("../src/pages/CreateCard.jsx", import.meta.url), "utf8");
  assert.match(source, /PROMPT_SCRIPTS\.map\(\(script\)/);
  assert.match(source, /aria-label=\{\x60Ver exemplo de/);
  assert.match(source, /setPromptExample\(script\)/);
  assert.match(source, /promptExampleRef\.current\?\.showModal\(\)/);
  assert.match(source, /promptExample\.example\.front/);
  assert.match(source, /promptExample\.example\.back/);
  assert.match(source, /<form method="dialog"/);
});

test("the optional observations field is compact and sits with the prompt settings", () => {
  const source = readFileSync(new URL("../src/pages/CreateCard.jsx", import.meta.url), "utf8");
  assert.equal((source.match(/id="prompt-observation"/g) || []).length, 1);
  const count = source.indexOf('aria-label="Quantidade de cards"');
  const focus = source.indexOf('aria-label="Foco dos cards"');
  const observations = source.indexOf('id="prompt-observation"');
  const prepared = source.indexOf('id="prepared-prompt"');
  assert.ok(count < observations && focus < observations && observations < prepared);
  assert.match(source, /Observações \(opcional\)/);
  assert.match(source, /ênfase temática em prazos, exceções legais e diferenças entre conceitos/);
  assert.match(source, /value=\{observation\}\s+onChange=\{\(event\) => setObservation\(event.target.value\)\}/);
});
test("thematic emphasis uses the existing optional observations and does not override source fidelity", () => {
  const note = "Priorize os prazos confirmados no material.";
  for (const { id } of PROMPT_SCRIPTS) {
    const prompt = build(id, { observation: note });
    assert.ok(prompt.includes("## Observações do usuário\n" + note));
    assert.ok(prompt.indexOf("NÃO INVENTE") < prompt.indexOf(note));
    assert.doesNotMatch(build(id), /## Observações do usuário/);
  }
});

test("prompt actions and their original upload tooltips follow observations and precede the prompt", () => {
  const source = readFileSync(new URL("../src/pages/CreateCard.jsx", import.meta.url), "utf8");
  const obs = source.indexOf('id="prompt-observation"');
  const actions = source.indexOf("onClick={handleCopyPrompt}");
  const instruction = source.indexOf("Copie e cole o prompt na IA escolhida e anexe o material de referência.");
  const prompt = source.indexOf('htmlFor="prepared-prompt"');
  assert.ok(obs < actions && actions < instruction && instruction < prompt);
  assert.match(source, /htmlFor="prepared-prompt"[^>]*>\s*Prompt\s*<\/label>/);
  assert.doesNotMatch(source, /Prompt em Markdown/);
  assert.match(source, /role="tooltip"/);
  assert.match(source, /Para maior precisão, a IA deve seguir o prompt e utilizar exclusivamente o material fornecido, sem recorrer a outras fontes\./);
  assert.match(source, /Entre na sua conta no \{name\}, se necessário, e anexe os PDFs, imagens ou capturas de tela à conversa\./);
  assert.match(source, /lg:items-stretch/);
});

test("research mode requires verifiable sources and explicitly forbids invented references", () => {
  for (const { id } of PROMPT_SCRIPTS) {
    const prompt = build(id, { sourceMode: "research" });
    assert.match(prompt, /fontes confiáveis e verificáveis/);
    assert.match(prompt, /Se não puder pesquisar ou confirmar as fontes/);
    assert.match(prompt, /URL verificável/);
    assert.match(prompt, /não invente endereços ou referências/);
    assert.doesNotMatch(prompt, /Use exclusivamente o material fornecido pelo usuário/);
  }
});
