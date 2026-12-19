import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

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
    } else if (typeof navigator.install === "function") {
      setBusy(true);
      try {
        // Target the Studia manifest explicitly, not another app on this origin.
        const manifest = document.querySelector('link[rel="manifest"]')?.href;
        if (!manifest) throw new Error("Manifesto indisponível");
        await navigator.install({ manifest });
        // Only appinstalled or a true standalone window confirms installation.
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
        // Unsupported or unavailable installation: show the browser instructions.
      } finally {
        setBusy(false);
      }
    }
    dialogRef.current?.showModal();
  }

  return (
    <>
      <button type="button" className={className} onClick={install} disabled={busy || installed}>
        {installed ? "Studia Cards instalado" : busy ? "Abrindo instalação…" : "Instalar Studia Cards"}
      </button>
      <p className="px-3 pb-2 text-xs text-gray-400">
        Abra em uma janela própria.
      </p>
      {createPortal(<dialog ref={dialogRef} aria-labelledby="install-title"
        className="m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 backdrop:bg-black/70">
        <h2 id="install-title" className="text-lg font-semibold text-white">Instalar Studia Cards</h2>
        <p className="mt-2 text-sm">Instale como aplicativo web pelo seu navegador:</p>
        <ul className="mt-3 space-y-2 text-sm">
          <li><strong>Firefox:</strong> clique no botão de aplicativos web na barra de endereços.</li>
          <li><strong>Chrome ou Edge:</strong> use o ícone de instalação na barra de endereços ou a opção de instalar o site no menu.</li>
          <li><strong>Outros navegadores:</strong> procure a opção de instalar ou adicionar à tela inicial.</li>
        </ul>
        <p className="mt-3 text-xs text-gray-400">Se o navegador oferecer abrir um mapa de estudos, cancele. Confira se o nome é Studia Cards. Uma instalação antiga pode precisar ser removida, sem apagar os dados do site.</p>
        <section aria-labelledby="offline-features" className="mt-4 border-t border-gray-700 pt-3 text-sm">
          <h3 id="offline-features" className="font-semibold text-white">Disponível sem internet</h3>
          <ul className="mt-2 space-y-1 text-gray-200">
            {["Abrir o aplicativo após o primeiro acesso online", "Consultar, criar e editar cartões e baralhos", "Estudar, revisar e registrar observações", "Consultar estatísticas locais"].map(label => (
              <li key={label} className="flex items-start gap-2">
                <span aria-hidden="true" className="font-bold text-green-400">✓</span>
                <span>{label}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-3 font-semibold text-white">Requer conexão</h3>
          <ul className="mt-2 space-y-1 text-gray-200">
            {["Primeiro acesso e atualização do aplicativo", "Login com Google", "Sincronização na nuvem"].map(label => (
              <li key={label} className="flex items-start gap-2">
                <span aria-hidden="true" className="font-bold text-red-400">✕</span>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </section>
        <form method="dialog" className="mt-4 flex justify-end">
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500">Fechar</button>
        </form>
      </dialog>, document.body)}
    </>
  );
}
