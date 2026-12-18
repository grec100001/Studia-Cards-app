import { useEffect, useRef, useState } from "react";
import { appendDictation, createDictationSession, DICTATION_HINT } from "../utils/voiceDictation";

const phaseLabels = {
  starting: "Preparando",
  listening: "Ouvindo",
  finishing: "Transcrevendo",
};

export default function VoiceDictationButton({ value, onChange }) {
  const sessionRef = useRef(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const [phase, setPhase] = useState("idle");
  const [interim, setInterim] = useState("");
  const [message, setMessage] = useState("");
  valueRef.current = value;
  onChangeRef.current = onChange;
  const active = phase !== "idle";

  useEffect(() => () => {
    sessionRef.current?.dispose();
    sessionRef.current = null;
  }, []);

  function toggleDictation() {
    if (sessionRef.current) {
      sessionRef.current.stop();
      return;
    }

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setMessage("O reconhecimento de voz não está disponível neste navegador. Você ainda pode digitar normalmente.");
      return;
    }

    setMessage("");
    setInterim("");
    let recognition;
    try {
      recognition = new Recognition();
    } catch {
      setMessage("Não foi possível iniciar o reconhecimento de voz neste navegador.");
      return;
    }

    const session = createDictationSession(recognition, {
      onPhase: setPhase,
      onInterim: setInterim,
      onTranscript(transcript) {
        const next = appendDictation(valueRef.current, transcript);
        valueRef.current = next;
        onChangeRef.current(next);
      },
      onFinished(feedback) {
        sessionRef.current = null;
        setPhase("idle");
        setMessage(feedback);
      },
    });
    sessionRef.current = session;
    session.start();
  }

  return (
    <div className="relative flex shrink-0 items-center">
      <button
        type="button"
        onClick={toggleDictation}
        aria-pressed={active}
        aria-label={active ? "Parar ditado" : "Ditar observações"}
        title={DICTATION_HINT}
        className={`rounded-lg border px-2.5 py-1.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400 ${active ? "border-red-500 bg-red-950 text-red-300" : "border-gray-700 bg-gray-950 text-white hover:bg-gray-800"}`}
      >
        <span aria-hidden="true">{active ? "⏹" : "🎙️"}</span>
        {active && <span className="ml-1">{phaseLabels[phase]}</span>}
      </button>
      {(interim || message) && (
        <p role="status" className="absolute right-0 top-full z-10 mt-2 w-56 rounded-lg border border-gray-700 bg-gray-950 p-2 text-xs text-gray-300 shadow">
          {interim || message}
        </p>
      )}
    </div>
  );
}
