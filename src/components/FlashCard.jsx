import OccludedImage from "./OccludedImage";

export default function FlashCard({ card, flipped, onFlip }) {
  const hasImage = Boolean(card.imageDataUrl);

  return (
    <div
      onClick={() => { if (!window.getSelection()?.toString()) onFlip(); }}
      role="button" tabIndex={0}
      onKeyDown={event => { if (["Enter", " "].includes(event.key)) { event.preventDefault(); onFlip(); } }}
      className={`perspective w-full max-w-2xl cursor-pointer ${
        hasImage ? "min-h-[25rem]" : "min-h-80"
      }`}
    >
      <div className={`card-inner ${flipped ? "flipped" : ""} ${hasImage ? "min-h-[25rem]" : "min-h-80"}`}>
        {/* Frente */}
        <div aria-hidden={flipped} className="card-face bg-gray-900 border border-gray-700 flex flex-col items-center justify-center gap-3 p-6 min-w-0">
          {hasImage && (
            <OccludedImage
              src={card.imageDataUrl}
              occlusion={card.occlusion}
              revealed={false}
              maxHeightClass="max-h-60"
            />
          )}
          <p className={`${hasImage ? "text-base" : "text-xl"} text-white text-center leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]`}>
            {card.front}
          </p>
        </div>

        {/* Verso */}
        <div aria-hidden={!flipped} className="card-face card-back bg-indigo-950 border border-indigo-700 flex flex-col items-center justify-center gap-3 p-6 min-w-0">
          {hasImage && (
            <OccludedImage
              src={card.imageDataUrl}
              occlusion={card.occlusion}
              revealed={true}
              maxHeightClass="max-h-60"
            />
          )}
          <p className={`${hasImage ? "text-base font-medium" : "text-xl"} text-indigo-100 text-center leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]`}>
            {card.back}
          </p>
        </div>
      </div>
    </div>
  );
}
