import { useState, useRef } from "react";
import AutoTextarea from "./AutoTextarea";
import FlashCard from "./FlashCard";
import RatingButtons from "./RatingButtons";
import CardHistoryDialog from "./CardHistoryDialog";

export default function StudyCard({ card, onRate, onNotesChange }) {
  const [flipped, setFlipped] = useState(false);
  const historyRef = useRef(null);

  return (
    <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(220px,300px)] gap-4 items-start">
      <div className="min-w-0 flex flex-col items-center gap-3">
        <FlashCard card={card} flipped={flipped} onFlip={() => setFlipped(v => !v)} />
        {flipped ? (
          <RatingButtons card={card} onRate={onRate} />
        ) : (
          <button
            onClick={() => setFlipped(true)}
            className="bg-indigo-600 hover:bg-indigo-500 text-on-accent font-semibold px-10 py-3 rounded-xl transition-colors"
          >
            Ver resposta
          </button>
        )}
      </div>
      <aside className={`studia-notes min-w-0 w-full rounded-xl border border-gray-700 bg-gray-900 p-4 flex flex-col gap-2 ${card.imageDataUrl ? "lg:min-h-[25rem]" : "lg:min-h-80"}`}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="card-notes" className="text-white font-semibold">Observações</label>
          <button type="button" aria-haspopup="dialog" onClick={() => historyRef.current?.showModal()}
            className="rounded-md border border-gray-700 px-2 py-1 text-xs text-gray-300 hover:text-white">Histórico</button>
          <CardHistoryDialog card={card} dialogRef={historyRef} />
        </div>
        <AutoTextarea id="card-notes" value={card.notes ?? ""}
          onChange={e => onNotesChange(e.target.value)}
          rows={7} placeholder="Anote dúvidas, exemplos ou dicas deste cartão..."
          className="w-full resize-y lg:flex-1 rounded-lg border border-gray-700 bg-gray-950 p-3 text-sm text-white" />
        <p className="text-xs text-gray-400 mt-2">Anotação individual do cartão, salva automaticamente na coleção.</p>
      </aside>
    </div>
  );
}
