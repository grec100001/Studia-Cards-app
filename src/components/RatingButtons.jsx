const ratings = [
  { quality: 0, label: "Errei", emoji: "😵", color: "bg-red-700 hover:bg-red-600" },
  { quality: 2, label: "Difícil", emoji: "😓", color: "bg-orange-700 hover:bg-orange-600" },
  { quality: 3, label: "Ok", emoji: "😐", color: "bg-yellow-700 hover:bg-yellow-600" },
  { quality: 4, label: "Fácil", emoji: "😊", color: "bg-green-700 hover:bg-green-600" },
  { quality: 5, label: "Fácil demais", emoji: "🚀", color: "bg-teal-700 hover:bg-teal-600" },
];

export default function RatingButtons({ onRate }) {
  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-2xl">
      <p className="text-sm text-gray-400">Como foi? (Avalie sua resposta)</p>
      <div className="flex gap-2 flex-wrap justify-center">
        {ratings.map(({ quality, label, emoji, color }) => (
          <button
            key={quality}
            onClick={() => onRate(quality)}
            className={`${color} text-on-accent font-medium px-5 py-2.5 rounded-xl transition-colors text-sm`}
          >
            {emoji} {label}
          </button>
        ))}
      </div>
    </div>
  );
}
