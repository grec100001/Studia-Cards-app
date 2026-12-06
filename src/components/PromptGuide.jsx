import { forwardRef, useImperativeHandle, useRef } from "react";

const confirmationKey = "studia-cards-prompt-guide-confirmed";
let confirmedDay;

function hasConfirmedToday() {
  const today = new Date().toDateString();
  if (confirmedDay === today) return true;
  try {
    return localStorage.getItem(confirmationKey) === today;
  } catch {
    return false;
  }
}

const PromptGuide = forwardRef(function PromptGuide(_, ref) {
  const dialogRef = useRef(null);

  useImperativeHandle(ref, () => ({
    showIfNeeded() {
      if (!hasConfirmedToday()) dialogRef.current.showModal();
    },
  }), []);

  function confirmGuide() {
    confirmedDay = new Date().toDateString();
    try {
      localStorage.setItem(confirmationKey, confirmedDay);
    } catch {
      // Keep the confirmation in memory when storage is unavailable.
    }
    dialogRef.current.close();
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => event.preventDefault()}
      aria-labelledby="prompt-guide-title"
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 backdrop:bg-black/70 sm:p-6"
    >
      <h3 id="prompt-guide-title" className="text-lg font-semibold text-white">
        Como criar cards com ChatGPT, Gemini ou sua IA favorita
      </h3>
      <ol className="my-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
        <li>Escolha um modelo de prompt ou mantenha o <strong>Padrão (Equilibrado)</strong>.</li>
        <li>Selecione a quantidade de cards e o nível de dificuldade.</li>
        <li>Se quiser, escreva uma observação para indicar o tema ou o que deve receber mais atenção.</li>
        <li>Clique em <strong>Copiar prompt</strong> ou selecione o texto e copie manualmente.</li>
        <li>Abra o ChatGPT, o Gemini ou sua IA favorita. Entre na sua conta, se necessário.</li>
        <li>Cole o prompt, anexe à conversa os PDFs, imagens ou capturas de tela do material e envie.</li>
        <li>Volte a <strong>Importar cards</strong> e envie o arquivo JSON ou cole o JSON da resposta. Para oclusão, também baixe a imagem da IA e selecione-a em <strong>Imagens para oclusão</strong>. Confira a prévia antes de salvar.</li>
      </ol>
      <div className="text-right">
        <button type="button" onClick={confirmGuide} autoFocus className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
          Entendi
        </button>
      </div>
    </dialog>
  );
});

export default PromptGuide;
