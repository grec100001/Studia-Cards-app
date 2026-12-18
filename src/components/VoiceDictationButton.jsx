import { useEffect, useRef, useState } from "react";

const compatibilityHint = "O reconhecimento de voz depende da compatibilidade e da versão do seu navegador.";

export default function VoiceDictationButton({ value, onChange }) {
  const recognitionRef = useRef(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  valueRef.current = value;
  onChangeRef.current = onChange;

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try { recognition.abort(); } catch { /* Recognition may already have ended. */ }
    }
  }, []);

  function toggleDictation() {
    const active = recognitionRef.current;
    if (active) {
      try { active.stop(); } catch { /* Wait for the recognition end event. */ }
      return;
    }

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setMessage("O reconhecimento de voz não está disponível neste navegador. Você ainda pode digitar normalmente.");
      return;
    }

    setMessage("");
    let recognition;
    try {
      recognition = new Recognition();
    } catch {
      setMessage("Não foi possível iniciar o ditado neste navegador. Você ainda pode digitar normalmente.");
      return;
    }
    recognition.lang = "pt-BR";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognitionRef.current = recognition;

    recognition.onresult = event => {
      if (recognitionRef.current !== recognition) return;
      const parts = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) parts.push(event.results[i][0].transcript.trim());
      }
      const transcript = parts.filter(Boolean).join(" ");
      if (!transcript) return;
      const current = valueRef.current;
      const next = current + (current && !/\s$/.test(current) ? " " : "") + transcript;
      valueRef.current = next;
      onChangeRef.current(next);
    };

    recognition.onerror = event => {
      if (recognitionRef.current !== recognition) return;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMessage("Não foi possível acessar o microfone. Verifique as permissões do navegador.");
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        setMessage("Não foi possível reconhecer a voz. Tente novamente ou digite a observação.");
      } else if (event.error === "no-speech") {
        setMessage("Nenhuma fala foi reconhecida. Tente novamente.");
      }
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setListening(false);
    };

    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setMessage("Não foi possível iniciar o ditado. Verifique o microfone ou digite normalmente.");
    }
  }

  return (
    <div className="relative flex shrink-0 items-center">
      <button
        type="button"
        onClick={toggleDictation}
        aria-pressed={listening}
        aria-label={listening ? "Parar ditado" : "Ditar observações"}
        title={compatibilityHint}
        className={`rounded-lg border px-2.5 py-1.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400 ${listening ? "border-red-500 bg-red-950 text-red-300" : "border-gray-700 bg-gray-950 text-white hover:bg-gray-800"}`}
      >
        <span aria-hidden="true">{listening ? "⏹" : "🎙️"}</span>
        {listening && <span className="ml-1">Ouvindo</span>}
      </button>
      {message && (
        <p role="status" className="absolute right-0 top-full z-10 mt-2 w-56 rounded-lg border border-gray-700 bg-gray-950 p-2 text-xs text-gray-300 shadow">
          {message}
        </p>
      )}
    </div>
  );
}
