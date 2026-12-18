import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center home-layout text-center">
      <div>
        <h1 className="text-4xl lg:text-5xl font-bold text-white mb-2">
          Estude com <span className="text-indigo-400">inteligência</span>
        </h1>
        <p className="text-gray-400 text-lg max-w-lg mx-auto">
          Studia Cards usa um modelo híbrido de repetição espaçada, que combina
          o SM-2 adaptado com etapas de aprendizagem. Crie cards manualmente
          ou use modelos de prompt para gerar cards com IA.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 lg:p-5">
          <div className="text-3xl mb-2">🧠</div>
          <h3 className="font-semibold text-white mb-1">Modelo híbrido de revisão</h3>
          <p className="text-gray-400 text-sm">SM-2 adaptado, etapas curtas de aprendizagem e prazos definidos pela avaliação do cartão.</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 lg:p-5">
          <div className="text-3xl mb-2">✨</div>
          <h3 className="font-semibold text-white mb-1">Gere cards com IA usando prompts prontos</h3>
          <p className="text-gray-400 text-sm">Copie um prompt e gere cards na sua IA favorita.</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 lg:p-5">
          <div className="text-3xl mb-2">📊</div>
          <h3 className="font-semibold text-white mb-1">Progresso Visual</h3>
          <p className="text-gray-400 text-sm">Acompanhe sua evolução com estatísticas detalhadas.</p>
        </div>
      </div>

      <div className="flex gap-4">
        <Link
          to="/study"
          className="bg-indigo-600 hover:bg-indigo-500 text-on-accent font-semibold px-6 py-2.5 rounded-xl transition-colors"
        >
          Estudar agora
        </Link>
        <Link
          to="/create"
          className="bg-gray-800 hover:bg-gray-700 text-white font-semibold px-6 py-2.5 rounded-xl transition-colors"
        >
          Criar cards
        </Link>
      </div>
    </div>
  );
}
