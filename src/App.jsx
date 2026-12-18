import { useEffect, useState } from "react";
import ReviewNotifications from "./components/ReviewNotifications";
import CollectionOptions from "./components/CollectionOptions";
import { CardsProvider, useCards } from "./hooks/useCards";
import { Routes, Route, Link, Navigate, useLocation } from "react-router-dom";
import { readTopic } from "./utils/afn";
import Home from "./pages/Home";
import Study from "./pages/Study";
import Decks from "./pages/Decks";
import CreateCard from "./pages/CreateCard";
import Statistics from "./pages/Statistics";
import Review from "./pages/Review";

function NavLink({ to, children }) {
  const { pathname } = useLocation();
  const active = (pathname.replace(/\/+$/, "") || "/") === to;
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
        to === "/review"
          ? `bg-gradient-to-r from-orange-700 to-red-700 text-on-accent hover:from-orange-800 hover:to-red-800 ${active ? "ring-2 ring-orange-400 ring-offset-2 ring-offset-gray-950" : ""}`
          : active
          ? "bg-indigo-600 text-on-accent"
          : "text-gray-400 hover:text-white hover:bg-gray-800"
      }`}
    >
      {children}
    </Link>
  );
}

export default function App() {
  return (
    <CardsProvider>
      <AppContent />
    </CardsProvider>
  );
}

function AppContent() {
  const { search } = useLocation();
  const topic = readTopic(search);
  const review = new URLSearchParams(search).get("modo") === "revisar";
  const landing = !topic ? <Home /> : review
    ? <Navigate replace to={"/review" + search} />
    : <CreateCard key={topic.id} topic={topic} />;
  const { storageError, accountScope } = useCards();
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <nav className="border-b border-gray-800 px-4 py-2 grid grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[auto_1fr_auto] md:gap-3 md:px-6">
        <span className="relative block min-w-0 w-full max-w-[392px] md:w-[clamp(218px,calc(50vw_-_250px),392px)]">
          <img src={import.meta.env.BASE_URL + "studia-fundo.webp"} alt="" width={1080} height={162} className="block w-full h-auto" />
          <svg role="img" aria-label="Studia Cards" viewBox="0 0 164 32"
            className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[56%] max-w-[164px]">
            <text x="82" y="25" textAnchor="middle" textLength="159" lengthAdjust="spacingAndGlyphs"
              fontFamily="Georgia, serif" fontWeight="bold" fontSize="28" fill="#071627">Studia Cards</text>
          </svg>
        </span>
        <div className="col-span-2 row-start-2 flex flex-wrap justify-center gap-x-3 gap-y-2 md:col-span-1 md:col-start-2 md:row-start-1 md:justify-start md:gap-x-2">
          <NavLink to="/">Início</NavLink>
          <NavLink to="/decks">Meus Decks</NavLink>
          <NavLink to="/study">Estudar</NavLink>
          <NavLink to="/create">+ Criar Card</NavLink>
          <NavLink to="/stats">Estatísticas</NavLink>
          <NavLink to="/review">Revisão</NavLink>
        </div>
        <div className="col-start-2 row-start-1 md:col-start-3 flex items-start justify-end gap-2"><ReviewNotifications key={accountScope || "guest"} /><CollectionOptions /></div>
      </nav>

      {/* Conteúdo */}
      <main className="flex-1 w-full min-w-0 px-4 sm:px-8 md:px-[min(6vw,2cm)] py-8">
        {!online && (
          <p role="status" className="mb-4 rounded-lg border border-gray-700 px-4 py-2 text-sm text-gray-300">
            Modo offline · a sincronização será retomada quando a conexão voltar.
          </p>
        )}
        {storageError && (
          <p role="alert" className="mb-4 rounded-lg border border-amber-700 px-4 py-3 text-sm text-amber-200">
            O navegador não conseguiu salvar as mudanças. Exporte uma cópia de segurança antes de fechar a página.
          </p>
        )}
        <Routes key={accountScope || "guest"}>
          <Route path="/" element={landing} />
          <Route path="/decks" element={<Decks />} />
          <Route path="/study" element={<Study />} />
          <Route path="/create" element={<CreateCard />} />
          <Route path="/stats" element={<Statistics />} />
          <Route path="/review" element={<Review key={topic?.id || "all"} topic={topic} />} />
        </Routes>
      </main>

      {/* Footer */}
      <footer className="grid items-center px-4 py-4 text-center text-gray-600 text-[10px] md:grid-cols-[1fr_auto_1fr] md:px-6">
        <span className="md:col-start-2">Studia Cards — Repetição Espaçada • 2026</span>
        {!/Mac|iPhone|iPad|iPod/.test(navigator.platform || "") && (
          <span className="hidden items-center gap-1.5 justify-self-end text-gray-400 text-xs md:inline-flex"
            title="Pressione F11 novamente para sair da tela cheia, quando disponível no navegador.">
            <kbd className="rounded border border-gray-700 px-1.5 py-0.5 font-sans font-medium">F11</kbd>
            Tela cheia
          </span>
        )}
      </footer>
    </div>
  );
}

