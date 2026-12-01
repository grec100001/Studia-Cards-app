import { Routes, Route, Link, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import Study from "./pages/Study";
import Decks from "./pages/Decks";
import CreateCard from "./pages/CreateCard";

function NavLink({ to, children }) {
  const { pathname } = useLocation();
  const active = pathname === to;
  return (
    <Link
      to={to}
      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
        active
          ? "bg-indigo-600 text-white"
          : "text-gray-400 hover:text-white hover:bg-gray-800"
      }`}
    >
      {children}
    </Link>
  );
}

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <nav className="border-b border-gray-800 px-6 py-4 flex items-center gap-6">
        <span className="text-xl font-bold text-indigo-400">⚡ Studia Cards</span>
        <div className="flex gap-2">
          <NavLink to="/">Início</NavLink>
          <NavLink to="/decks">Meus Decks</NavLink>
          <NavLink to="/study">Estudar</NavLink>
          <NavLink to="/create">+ Criar Card</NavLink>
        </div>
      </nav>

      {/* Conteúdo */}
      <main className="flex-1 container mx-auto px-6 py-8 max-w-4xl">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/decks" element={<Decks />} />
          <Route path="/study" element={<Study />} />
          <Route path="/create" element={<CreateCard />} />
        </Routes>
      </main>

      {/* Footer */}
      <footer className="text-center text-gray-600 text-xs py-4">
        Studia Cards — Repetição Espaçada com SM-2 • Feito com ⚡ Antigravity
      </footer>
    </div>
  );
}
