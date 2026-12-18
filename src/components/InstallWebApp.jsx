import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { downloadFile } from "../utils/downloadFile";

const standalone = () => window.matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone === true;

// Capture the event even if it fires before React mounts the menu.
let deferredPrompt = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
  });
  window.addEventListener("appinstalled", () => { deferredPrompt = null; });
}

export default function InstallWebApp({ className }) {
  const dialogRef = useRef(null);
  const [installed, setInstalled] = useState(standalone);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const refresh = () => setInstalled(standalone());
    const onInstalled = () => setInstalled(true);
    media.addEventListener("change", refresh);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      media.removeEventListener("change", refresh);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (busy || installed) return;
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      setBusy(true);
      try {
        await prompt.prompt();
        // The browser displays its own confirmation and installation result.
        return;
      } catch {
        // If the browser cannot show the prompt, provide manual instructions.
      } finally {
        setBusy(false);
      }
    }
    dialogRef.current?.showModal();
  }

  function downloadShortcut() {
    const url = new URL(import.meta.env.BASE_URL, window.location.origin);
    downloadFile("[InternetShortcut]\r\nURL=" + url.href + "\r\n", "application/internet-shortcut", "Studia Cards.url");
  }

  return (
    <>
      <button type="button" className={className} onClick={install} disabled={busy || installed}>
        {installed ? "Studia Cards instalado" : busy ? "Abrindo instalação…" : "Instalar como aplicativo"}
      </button>
      <p className="px-3 pb-2 text-xs text-gray-400">
        Abra o Studia Cards em uma janela própria, com atalho no computador.
      </p>
      {createPortal(<dialog ref={dialogRef} aria-labelledby="install-title"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 backdrop:bg-black/70">
        <h2 id="install-title" className="text-lg font-semibold text-white">Instalar Studia Cards</h2>
        <p className="mt-2 text-sm">Use a opção de aplicativo web do seu navegador. A instalação depende do navegador e do sistema.</p>
        <ul className="mt-3 space-y-2 text-sm">
          <li><strong>Chrome ou Edge:</strong> procure o ícone de instalação na barra de endereços ou a opção de instalar este site no menu.</li>
          <li><strong>Firefox no Windows:</strong> clique no ícone de aplicativos web na barra de endereços, quando disponível.</li>
          <li><strong>Outros navegadores:</strong> procure a opção de adicionar à tela inicial ou instalar o site.</li>
        </ul>
        <p className="mt-3 text-xs text-gray-400">A janela instalada usa os dados do perfil do navegador. O acesso ao site e a sincronização na nuvem continuam dependendo da conexão.</p>
        <button type="button" onClick={downloadShortcut}
          className="mt-4 w-full rounded-lg border border-gray-700 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800">
          Baixar atalho do Windows (.url)
        </button>
        <p className="mt-1 text-xs text-gray-400">O arquivo .url abre o site no navegador padrão, em uma aba normal.</p>
        <form method="dialog" className="mt-4 flex justify-end">
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500">Fechar</button>
        </form>
      </dialog>, document.body)}
    </>
  );
}
