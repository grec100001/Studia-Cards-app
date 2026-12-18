// Orchestrates a short, cancellable Web Speech API dictation session.
export const DICTATION_HINT = "O reconhecimento de voz depende da compatibilidade e da versão do seu navegador.";

export function createDictationSession(recognition, { onPhase, onInterim, onTranscript, onFinished }, {
  setTimer = setTimeout, clearTimer = clearTimeout,
  startupTimeout = 60000, listeningTimeout = 30000, finishingTimeout = 8000,
} = {}) {
  let timer = null;
  let phase = "idle";
  let done = false;
  let interim = "";
  const handlers = ["onstart", "onaudiostart", "onspeechstart", "onspeechend", "onaudioend", "onresult", "onerror", "onend"];

  function clearWatchdog() {
    if (timer !== null) clearTimer(timer);
    timer = null;
  }

  function finish(message = "", { abort = false, silent = false, keepInterim = false } = {}) {
    if (done) return;
    done = true;
    clearWatchdog();
    for (const handler of handlers) recognition[handler] = null;
    if (abort) {
      try { recognition.abort(); } catch { /* The browser may have ended the session already. */ }
    }
    if (!silent) {
      if (keepInterim && interim) {
        onTranscript(interim);
        message = "O navegador devolveu um texto preliminar. Revise a observação.";
      }
      onInterim("");
      onFinished(message);
    }
  }

  function watch(ms, message) {
    clearWatchdog();
    timer = setTimer(() => finish(message, { abort: true, keepInterim: true }), ms);
  }

  function setPhase(next) {
    phase = next;
    onPhase(next);
  }

  recognition.lang = "pt-BR";
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  function started() {
    if (done || phase === "finishing") return;
    setPhase("listening");
    watch(listeningTimeout, "Nenhum resultado recebido. Confirme que o microfone está permitido para este site e tente novamente.");
  }

  function processing() {
    if (done) return;
    setPhase("finishing");
    watch(finishingTimeout, "O navegador não concluiu a transcrição. Tente novamente ou use a digitação manual.");
  }

  recognition.onstart = started;
  recognition.onaudiostart = started;
  recognition.onspeechstart = started;
  recognition.onspeechend = processing;
  recognition.onaudioend = processing;

  recognition.onresult = event => {
    if (done) return;
    const finalParts = [];
    const interimParts = [];
    for (let i = 0; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript?.trim();
      if (!text) continue;
      (result.isFinal ? finalParts : interimParts).push(text);
    }
    const finalText = finalParts.join(" ");
    if (finalText) {
      onTranscript(finalText);
      finish("", { abort: true });
      return;
    }
    interim = interimParts.join(" ");
    onInterim(interim);
    if (phase !== "finishing") started();
  };

  recognition.onerror = event => {
    const messages = {
      "not-allowed": "O microfone ou o reconhecimento de voz está bloqueado. Confira as permissões do site e do navegador.",
      "service-not-allowed": "O serviço de reconhecimento de voz está bloqueado nas configurações do navegador.",
      "audio-capture": "O navegador não conseguiu acessar o microfone. Verifique o dispositivo de entrada.",
      "no-speech": "Nenhuma fala foi reconhecida. Confira o microfone e tente novamente.",
      "network": "O serviço de reconhecimento de voz não respondeu. Verifique a conexão e tente novamente.",
      "language-not-supported": "O navegador não conseguiu reconhecer português. Confira o modelo de voz instalado.",
      "aborted": "O ditado foi interrompido.",
    };
    finish(messages[event.error] || "Não foi possível reconhecer a voz. Tente novamente ou digite a observação.", { abort: true });
  };

  recognition.onend = () => finish("Nenhuma fala foi reconhecida. Confira o microfone e tente novamente.", { keepInterim: true });

  return {
    start() {
      if (done || phase !== "idle") return;
      setPhase("starting");
      watch(startupTimeout, "O reconhecimento de voz não iniciou. Confira as permissões e o modelo de voz do navegador.");
      try { recognition.start(); } catch {
        finish("Não foi possível iniciar o ditado. Verifique as permissões do microfone.", { abort: true });
      }
    },
    stop() {
      if (done) return;
      if (phase === "finishing") {
        finish("Ditado interrompido.", { abort: true, keepInterim: true });
        return;
      }
      processing();
      try { recognition.stop(); } catch {
        finish("O navegador encerrou a escuta sem devolver texto.", { abort: true, keepInterim: true });
      }
    },
    dispose() { finish("", { abort: true, silent: true }); },
  };
}

export function appendDictation(current, transcript) {
  return current + (current && !/\s$/.test(current) ? " " : "") + transcript;
}
