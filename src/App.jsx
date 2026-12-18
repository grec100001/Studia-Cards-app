import { useEffect, useState } from "react";
import { useVisualStyle } from "./hooks/useVisualStyle";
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

function NavIcon({ to }) {
  const shapes = {
    "/": <><path d="m3 10 9-7 9 7"/><path d="M5 9v12h5v-7h4v7h5V9"/></>,
    "/decks": <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    "/study": <path d="M6 4.5v15l14-7.5L6 4.5Z"/>,
    "/create": <><path d="M12 5v14M5 12h14"/></>,
    "/stats": <><path d="M4 20V12M12 20V4M20 20v-11"/></>,
    "/review": <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  };
  return (
    <svg className="studia-nav-icon" aria-hidden="true" focusable="false"
      width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {shapes[to]}
    </svg>
  );
}

function NavLink({ to, children }) {
  const { pathname } = useLocation();
  const glass = useVisualStyle() === "glass";
  const active = (pathname.replace(/\/+$/, "") || "/") === to;
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={`studia-nav-link px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
        to === "/review"
          ? `bg-gradient-to-r from-orange-700 to-red-700 text-on-accent hover:from-orange-800 hover:to-red-800 ${!glass && active ? "ring-2 ring-orange-400 ring-offset-2 ring-offset-gray-950" : ""}`
          : active
          ? "bg-indigo-600 text-on-accent"
          : "text-gray-400 hover:text-white hover:bg-gray-800"
      }`}
    >
      {glass && <NavIcon to={to} />}
      {!glass && to === "/create" ? "+ " : ""}{children}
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
    <div className="app-shell flex flex-col">
      {/* Navbar */}
      <nav className="studia-nav border-b border-gray-800 px-4 py-1.5 grid grid-cols-[1fr_auto] items-center gap-2 md:grid-cols-[auto_1fr_auto] md:gap-3 md:px-6">
        <span className="studia-brand relative block min-w-0 w-full max-w-[261px]">
          <img src={import.meta.env.BASE_URL + "studia-fundo.webp"} alt="" width={1080} height={162} className="block w-full h-auto" />
          <svg role="img" aria-label="Studia Cards" viewBox="0 0 164 32"
            className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[56%] max-w-[109px]">
            <text x="82" y="25" textAnchor="middle" textLength="159" lengthAdjust="spacingAndGlyphs"
              fontFamily="Georgia, serif" fontWeight="bold" fontSize="28" fill="#071627">Studia Cards</text>
          </svg>
        </span>
        <div className="studia-nav-menu col-span-2 row-start-2 flex flex-wrap justify-center gap-x-3 gap-y-2 md:col-span-1 md:col-start-2 md:row-start-1 md:justify-start md:gap-x-2">
          <NavLink to="/">Início</NavLink>
          <NavLink to="/decks">Meus Decks</NavLink>
          <NavLink to="/study">Estudar</NavLink>
          <NavLink to="/create">Criar Card</NavLink>
          <NavLink to="/stats">Estatísticas</NavLink>
          <NavLink to="/review">Revisão</NavLink>
        </div>
        <div className="col-start-2 row-start-1 md:col-start-3 flex items-start justify-end gap-2"><ReviewNotifications key={accountScope || "guest"} /><CollectionOptions /></div>
      </nav>

      {/* Conteúdo */}
      <main className="flex-1 w-full min-w-0 px-4 sm:px-8 md:px-[min(6vw,2cm)] app-main">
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
      <footer className="px-4 py-2 text-center text-gray-600 text-[10px]">
        Studia Cards — Repetição Espaçada • 2026
      </footer>
    </div>
  );
}
