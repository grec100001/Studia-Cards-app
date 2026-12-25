import { forwardRef } from "react";
import DailyNotice from "./DailyNotice";

const PromptGuide = forwardRef(function PromptGuide(_, ref) {
  return (
    <DailyNotice
      ref={ref}
      confirmationKey="studia-cards-prompt-guide-confirmed"
      title="Como criar cards com ChatGPT, Gemini ou sua IA favorita"
    >
      <ol className="my-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
        <li>Escolha um modelo de prompt ou mantenha o <strong>Padrão (Equilibrado)</strong>. Clique em <strong>ⓘ</strong> para ver um exemplo de frente e verso.</li>
        <li>Selecione a quantidade, a dificuldade e a <strong>fonte do conteúdo</strong>: Anexar material ou Pesquisar.</li>
        <li>Se quiser, escreva uma observação para indicar o tema ou o que deve receber mais atenção.</li>
        <li>Clique em <strong>Copiar prompt</strong> ou selecione o texto e copie manualmente.</li>
        <li>Abra o ChatGPT, o Gemini ou sua IA favorita. Entre na sua conta, se necessário.</li>
        <li>Cole o prompt. Em <strong>Anexar material</strong>, forneça os textos, PDFs ou imagens; a IA deve usar apenas esse conteúdo. Em <strong>Pesquisar</strong>, informe o assunto; a IA deverá consultar e identificar fontes confiáveis.</li>
        <li>Volte a <strong>Importar cards</strong> e envie o arquivo JSON ou cole o JSON da resposta. Para oclusão, também baixe a imagem da IA e selecione-a em <strong>Imagens para oclusão</strong>. Confira a prévia e compare as respostas com a fonte antes de salvar.</li>
      </ol>
    </DailyNotice>
  );
});

export default PromptGuide;
