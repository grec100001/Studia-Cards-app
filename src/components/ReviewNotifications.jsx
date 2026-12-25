import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useCards } from "../hooks/useCards";
import { getDueCards } from "../utils/sm2";
import { isReviewAlertSnoozed, SNOOZE_MS } from "../utils/reviewAlertSettings";
import { notificationPanelPosition } from "../utils/notificationLayout";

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
  const panel = useRef(null);
  const bell = useRef(null);
  const dropdown = useRef(null);
  const pendingSound = useRef(false);
  const seen = useRef(new Set());
  const audio = useRef(null);
  const snoozed = isReviewAlertSnoozed(settings, now);
  const wasSnoozed = useRef(snoozed);
  const due = getDueCards(cards, now);
  const signature = JSON.stringify(due.map(c => JSON.stringify([c.id, c.nextReviewDate ?? null])).sort());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("focus", tick);  };
  }, []);
  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!panel.current?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    function position() {
      const element = dropdown.current;
      const anchor = bell.current;
      if (!element || !anchor) return;
      const frame = {
        left: viewport?.offsetLeft ?? 0,
        top: viewport?.offsetTop ?? 0,
        width: viewport?.width ?? document.documentElement.clientWidth,
        height: viewport?.height ?? document.documentElement.clientHeight,
      };
      // Keep the whole panel within the viewport; long lists scroll inside it.
      element.style.maxWidth = Math.max(0, frame.width - 24) + "px";
      element.style.maxHeight = Math.max(0, frame.height - 24) + "px";
      const { width, height } = element.getBoundingClientRect();
      const next = notificationPanelPosition(anchor.getBoundingClientRect(), { width, height }, frame);
      element.style.left = next.left + "px";
      element.style.top = next.top + "px";
    }
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(position) : null;
    if (dropdown.current) observer?.observe(dropdown.current);
    if (panel.current) observer?.observe(panel.current);
    const nav = panel.current?.closest("nav");
    if (nav) observer?.observe(nav);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      observer?.disconnect();
    };
  }, [open, signature]);
  function beep() {
    const ctx = audio.current;
    if (!settings.enabled || isReviewAlertSnoozed(settings)) { pendingSound.current = false; return; }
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
  }, [settings.sound, settings.enabled, snoozed]);
  useEffect(() => {
    const ids = JSON.parse(signature);
    const fresh = ids.some(id => !seen.current.has(id));
    const resumed = wasSnoozed.current && !snoozed;
    wasSnoozed.current = snoozed;
    seen.current = new Set(ids);
    if (!ids.length || snoozed || !settings.enabled) { setNotice(false); pendingSound.current = false; }
    else if ((fresh || resumed) && settings.enabled) {
      setNotice(true);
      if (settings.sound) beep();
    }
  }, [signature, settings.enabled, settings.sound, snoozed]);
  async function change(field, value) {
    const next = { ...settings, [field]: value };
    setSettings(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    if (field === "enabled") {
      setNotice(value && due.length > 0 && !snoozed);
      if (!value) pendingSound.current = false;
    }
    if (field === "sound" && !value) pendingSound.current = false;
    if (field === "sound" && value && settings.enabled && !snoozed) {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!audio.current || audio.current.state === "closed") audio.current = new Audio();
        await audio.current.resume(); beep();
      } catch {}
    }
  }
  useEffect(() => {
    function sync(event) { if (event.key === key) setSettings(load()); }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function suspend() {
    setNotice(false);
    pendingSound.current = false;
    change("snoozedUntil", Date.now() + SNOOZE_MS);
  }
  const groups = decks.map(d => ({...d, count: due.filter(c => c.deckId === d.id).length})).filter(d => d.count);
  const reviewLink = <Link to="/review" onClick={() => { setOpen(false); setNotice(false); }} className="block rounded-lg bg-indigo-600 px-3 py-2 text-center text-sm text-on-accent">Revisar agora</Link>;
  return (
    <div ref={panel} className="relative">
      <button ref={bell} type="button" aria-label={due.length + " cartões pendentes"} aria-expanded={open}
        onClick={() => { setOpen(v => !v); setNotice(false); if (settings.sound) { try { const Audio = window.AudioContext || window.webkitAudioContext; if (Audio && (!audio.current || audio.current.state === "closed")) audio.current = new Audio(); audio.current?.resume().catch(() => {}); } catch {} } }}
        className="relative rounded-lg border border-gray-700 px-3 py-2 text-white" title="Revisões pendentes">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
        {due.length > 0 && <span className="absolute -top-2 -right-2 rounded-full bg-red-700 px-1.5 text-xs text-white">{due.length}</span>}
      </button>
      {open && <section ref={dropdown} className="fixed left-3 top-3 z-[110] w-64 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain break-words rounded-xl border border-gray-700 bg-gray-950 p-4 shadow-xl text-sm text-white">
        <div className="flex justify-between items-center"><strong>Revisões pendentes</strong><button onClick={() => setOpen(false)} aria-label="Fechar">✕</button></div>
        <p className="my-2">{due.length} cartão(ões) disponível(is)</p>
        {groups.map(d => <p key={d.id} className="text-gray-400">{d.name}: {d.count}</p>)}
        <div className="my-3">{reviewLink}</div>
        <label className="flex gap-2 my-2"><input type="checkbox" checked={settings.enabled} onChange={e => change("enabled", e.target.checked)} /> Avisos na aplicação</label>
        <label className="flex gap-2 my-2"><input type="checkbox" checked={settings.sound} onChange={e => change("sound", e.target.checked)} /> Aviso sonoro</label>
        {snoozed ? <div className="mt-3 border-t border-gray-700 pt-3">
          <p className="text-xs text-gray-300">Avisos suspensos até {new Date(settings.snoozedUntil).toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"})}.</p>
          <button type="button" className="mt-2 w-full rounded-lg border border-gray-700 px-3 py-2 text-sm" onClick={() => change("snoozedUntil", 0)}>Retomar notificações</button>
        </div> : <button type="button" disabled={!settings.enabled} onClick={suspend}
          className="mt-2 w-full rounded-lg border border-gray-700 px-3 py-2 text-sm disabled:opacity-40">Suspender por 30 minutos</button>}
      </section>}
      {notice && !open && !snoozed && settings.enabled && <section role="status" className="studia-notice-toast fixed right-4 top-24 z-[100] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl border border-gray-700 bg-gray-950 p-4 shadow-xl text-white">
        <div className="flex justify-between"><strong>Hora de revisar!</strong><button onClick={() => { setNotice(false); }} aria-label="Dispensar aviso">✕</button></div>
        <p className="my-2 text-sm">{due.length} cartão(ões) pendente(s) em seus baralhos.</p>
        {reviewLink}
      </section>}
    </div>
  );
}

