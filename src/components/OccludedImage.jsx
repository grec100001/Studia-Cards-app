/**
 * Exibe uma imagem com uma área retangular oculta (Frente) ou destacada (Verso),
 * usando coordenadas normalizadas [ymin, xmin, ymax, xmax] na escala 0..1000.
 */
export default function OccludedImage({ src, occlusion, revealed = false, maxHeightClass = "max-h-56" }) {
  if (!src) return null;

  const hasBox =
    occlusion &&
    typeof occlusion.ymin === "number" &&
    typeof occlusion.xmin === "number" &&
    typeof occlusion.ymax === "number" &&
    typeof occlusion.xmax === "number";

  const boxStyle = hasBox
    ? {
        top: `${Math.max(0, Math.min(100, occlusion.ymin / 10))}%`,
        left: `${Math.max(0, Math.min(100, occlusion.xmin / 10))}%`,
        height: `${Math.max(3, Math.min(100, (occlusion.ymax - occlusion.ymin) / 10))}%`,
        width: `${Math.max(4, Math.min(100, (occlusion.xmax - occlusion.xmin) / 10))}%`,
      }
    : null;

  return (
    <div className="relative inline-block overflow-hidden rounded-lg border border-gray-700 bg-gray-950">
      <img
        src={src}
        alt="Material do card"
        className={`block max-w-full ${maxHeightClass} object-contain select-none`}
      />
      {boxStyle && !revealed && (
        <div
          style={boxStyle}
          className="absolute bg-amber-400 border-2 border-amber-200 rounded shadow-md flex items-center justify-center text-gray-950 font-bold text-xs select-none"
          title="Área ocultada para revisão"
        >
          ?
        </div>
      )}
      {boxStyle && revealed && (
        <div
          style={boxStyle}
          className="absolute border-2 border-emerald-400 bg-emerald-400/20 rounded pointer-events-none"
          title="Área revelada"
        />
      )}
    </div>
  );
}
