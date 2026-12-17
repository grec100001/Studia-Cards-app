import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useCards } from "../hooks/useCards";
import { getDueCards } from "../utils/sm2";

const key = "studia-review-alerts";
function load() {
  try { return { enabled: true, sound: false, ...JSON.parse(localStorage.getItem(key) || "{}") }; }
  catch { return { enabled: true, sound: false }; }
}

export default function ReviewNotifications() {
  const { cards, decks } = useCards();
  const [settings, setSettings] = useState(load);
  const [now, setNow] = useState(Date.now);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState(false);
  const [test, setTest] = useState(false);
  const pendingSound = useRef(false);
  const seen = useRef(new Set());
  const audio = useRef(null);
  const due = getDueCards(cards);
  const signature = JSON.stringify(due.map(c => JSON.stringify([c.id, c.nextReviewDate ?? null])).sort());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("focus", tick);  };
  }, []);
  function beep() {
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") { pendingSound.current = true; return; }
    pendingSound.current = false;
    // Two gentle chimes, approximately 1.5 seconds in total.
    const start = ctx.currentTime;
    [660, 880].forEach((frequency, i) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      const t = start + i * 0.75;
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.15, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.74);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.75);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    });
  }
  useEffect(() => {
    if (!settings.sound) return;
    async function unlock() {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!audio.current || audio.current.state === "closed") audio.current = new Audio();
        await audio.current.resume();
        if (pendingSound.current) beep();
      } catch {}
    }
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, [settings.sound]);
  useEffect(() => {
    const ids = JSON.parse(signature);
    const fresh = ids.some(id => !seen.current.has(id));
    seen.current = new Set(ids);
    if (!ids.length && !test) setNotice(false);
    else if (fresh && settings.enabled) {
      setNotice(true);
      if (settings.sound) beep();
    }
  }, [signature, settings.enabled, settings.sound]);
  async function testAlert() {
    setOpen(false); setTest(true); setNotice(true);
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!audio.current || audio.current.state === "closed") audio.current = new Audio();
      await audio.current.resume(); beep();
    } catch {}
  }
  async function change(field, value) {
    const next = { ...settings, [field]: value };
    setSettings(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    if (field === "enabled") setNotice(value && due.length > 0);
    if (field === "sound" && value) {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!audio.current || audio.current.state === "closed") audio.current = new Audio();
        await audio.current.resume(); beep();
      } catch {}
    }
  }
  const groups = decks.map(d => ({...d, count: due.filter(c => c.deckId === d.id).length})).filter(d => d.count);
  const reviewLink = <Link to="/study" onClick={() => { setOpen(false); setNotice(false); setTest(false); }} className="block rounded-lg bg-indigo-600 px-3 py-2 text-center text-sm text-on-accent">Revisar agora</Link>;
  return (
    <div className="relative">
      <button type="button" aria-label={due.length + " cartões pendentes"} aria-expanded={open}
        onClick={() => { setOpen(v => !v); setNotice(false); if (settings.sound) { try { const Audio = window.AudioContext || window.webkitAudioContext; if (Audio && (!audio.current || audio.current.state === "closed")) audio.current = new Audio(); audio.current?.resume().catch(() => {}); } catch {} } }}
        className="relative rounded-lg border border-gray-700 px-3 py-2 text-white" title="Revisões pendentes">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
        {due.length > 0 && <span className="absolute -top-2 -right-2 rounded-full bg-red-700 px-1.5 text-xs text-white">{due.length}</span>}
      </button>
      {open && <section className="absolute right-0 top-full z-40 mt-2 w-64 max-w-[80vw] rounded-xl border border-gray-700 bg-gray-950 p-4 shadow-xl text-sm text-white">
        <div className="flex justify-between items-center"><strong>Revisões pendentes</strong><button onClick={() => setOpen(false)} aria-label="Fechar">✕</button></div>
        <p className="my-2">{due.length} cartão(ões) disponível(is)</p>
        {groups.map(d => <p key={d.id} className="text-gray-400">{d.name}: {d.count}</p>)}
        <div className="my-3">{reviewLink}</div>
        <label className="flex gap-2 my-2"><input type="checkbox" checked={settings.enabled} onChange={e => change("enabled", e.target.checked)} /> Avisos na aplicação</label>
        <label className="flex gap-2 my-2"><input type="checkbox" checked={settings.sound} onChange={e => change("sound", e.target.checked)} /> Aviso sonoro</label>
        <button type="button" onClick={testAlert} className="w-full rounded-lg border border-gray-700 px-3 py-2 my-2">Testar pop-up e som</button>
        <p className="text-xs text-gray-400">O navegador pode exigir um clique para liberar o som a cada abertura.</p>
      </section>}
      {notice && !open && <section role="status" className="fixed right-4 top-24 z-[100] w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-700 bg-gray-950 p-4 shadow-xl text-white">
        <div className="flex justify-between"><strong>{test ? "Teste de notificação" : "Hora de revisar!"}</strong><button onClick={() => { setNotice(false); setTest(false); }} aria-label="Dispensar aviso">✕</button></div>
        <p className="my-2 text-sm">{test ? "O aviso visual está funcionando. Confira se ouviu o som." : due.length + " cartão(ões) pendente(s) em seus baralhos."}</p>
        {reviewLink}
      </section>}
    </div>
  );
}
