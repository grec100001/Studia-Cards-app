import OccludedImage from "./OccludedImage";

export default function FlashCard({ card, flipped, onFlip }) {
  const hasImage = Boolean(card.imageDataUrl);

  return (
    <div
      onClick={onFlip}
      className={`perspective w-full max-w-2xl cursor-pointer ${
        hasImage ? "h-[25rem]" : "h-64"
      }`}
    >
      <div className={`card-inner ${flipped ? "flipped" : ""}`}>
        {/* Frente */}
        <div className="card-face bg-gray-900 border border-gray-700 flex flex-col items-center justify-center gap-3 p-6 overflow-hidden">
          {hasImage && (
            <OccludedImage
              src={card.imageDataUrl}
              occlusion={card.occlusion}
              revealed={false}
              maxHeightClass="max-h-60"
            />
          )}
          <p className={`${hasImage ? "text-base" : "text-xl"} text-white text-center leading-relaxed`}>
            {card.front}
          </p>
        </div>

        {/* Verso */}
        <div className="card-face card-back bg-indigo-950 border border-indigo-700 flex flex-col items-center justify-center gap-3 p-6 overflow-hidden">
          {hasImage && (
            <OccludedImage
              src={card.imageDataUrl}
              occlusion={card.occlusion}
              revealed={true}
              maxHeightClass="max-h-60"
            />
          )}
          <p className={`${hasImage ? "text-base font-medium" : "text-xl"} text-indigo-100 text-center leading-relaxed`}>
            {card.back}
          </p>
        </div>
      </div>
    </div>
  );
}
