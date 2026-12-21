import React, { useEffect, useState } from 'react';
import { Crown, Flame, Copy, Check, Clock, ShieldCheck } from 'lucide-react';
import { formatMoney } from '../api.js';

function getNextSundayCountdown() {
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday
  const target = new Date(now);
  const daysUntilSunday = day === 0 ? 0 : 7 - day;
  target.setDate(now.getDate() + daysUntilSunday);
  target.setHours(23, 59, 59, 999);
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const d = Math.floor(diffMs / 86400000);
  const h = Math.floor((diffMs % 86400000) / 3600000);
  const m = Math.floor((diffMs % 3600000) / 60000);
  return { d, h, m, isSunday: day === 0 };
}

export default function ArcadeBattleBar({ duel }) {
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(getNextSundayCountdown);

  useEffect(() => {
    const id = setInterval(() => setCountdown(getNextSundayCountdown()), 30000);
    return () => clearInterval(id);
  }, []);

  const sym = duel.currencySymbol || '$';
  const p1 = duel.player1;
  const p2 = duel.player2;

  const p1Leads = p2 ? p1.extraTotal > p2.extraTotal : p1.extraTotal > 0;
  const p2Leads = p2 ? p2.extraTotal > p1.extraTotal : false;

  // Keep visual clash point between 10% and 90% so the VS emblem never clips off the edge
  const visualSplit = Math.min(90, Math.max(10, p1.pct));

  function copyCode() {
    navigator.clipboard?.writeText(duel.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="noir-card rounded-2xl p-4 sm:p-6 relative overflow-hidden">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-neutral-800/80">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full border border-neutral-700 bg-black text-[11px] font-mono font-bold tracking-wider text-white">
            ROUND {duel.year} · SEM {duel.currentWeek}/52
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-[11px] font-mono text-neutral-400">
            <ShieldCheck className="w-3 h-3 text-white" />
            REGLA #1: SOLO EXTRA
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-400 bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-lg">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            {countdown.isSunday ? (
              <span className="text-amber-300 font-semibold">HOY ES CHECK-IN DOMINICAL</span>
            ) : (
              <span>
                DOMINGO EN <strong className="text-white">{countdown.d}d {countdown.h}h</strong>
              </span>
            )}
          </div>
          <button
            onClick={copyCode}
            title="Copiar ID del duelo"
            className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-300 hover:text-white bg-neutral-950 border border-neutral-800 hover:border-neutral-600 px-2.5 py-1 rounded-lg transition cursor-pointer"
          >
            <span>ID: {duel.code}</span>
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Fighters Header */}
      <div className="grid grid-cols-2 gap-4 items-end mt-5">
        {/* Player 1 (Left - Cyan) */}
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {p1Leads && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
            <span className="text-sm sm:text-base font-bold text-white truncate">
              {p1.displayName}
            </span>
            {p1.isMe && (
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/40">
                TÚ
              </span>
            )}
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white tracking-tight">
            {formatMoney(p1.extraTotal, sym)}
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-neutral-400">
            <span className="text-[#00F0FF] font-semibold">{p1.pct}%</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-400" />
              {p1.activeWeeks} sem
            </span>
          </div>
        </div>

        {/* Player 2 (Right - Magenta) */}
        <div className="space-y-1 text-right">
          <div className="flex items-center justify-end gap-1.5 flex-wrap">
            {p2?.isMe && (
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#FF2E63]/15 text-[#FF2E63] border border-[#FF2E63]/40">
                TÚ
              </span>
            )}
            <span className="text-sm sm:text-base font-bold text-white truncate">
              {p2 ? p2.displayName : 'Esperando rival...'}
            </span>
            {p2Leads && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white tracking-tight">
            {p2 ? formatMoney(p2.extraTotal, sym) : formatMoney(0, sym)}
          </div>
          <div className="flex items-center justify-end gap-2 text-xs font-mono text-neutral-400">
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-400" />
              {p2 ? p2.activeWeeks : 0} sem
            </span>
            <span>·</span>
            <span className="text-[#FF2E63] font-semibold">{p2 ? p2.pct : 0}%</span>
          </div>
        </div>
      </div>

      {/* CENTER ARCADE VS CLASH BAR */}
      <div className="mt-5 mb-4">
        <div className="relative h-7 sm:h-8 w-full rounded-xl bg-neutral-950 border border-neutral-700 p-1">
          <div className="relative w-full h-full rounded-lg overflow-hidden flex bg-neutral-900">
            {/* Cyan Energy Bar */}
            <div
              className="h-full cyan-bar clash-transition relative"
              style={{ width: `${visualSplit}%` }}
            >
              <div className="absolute inset-y-0 right-0 w-3 bg-white/40 blur-[2px]" />
            </div>

            {/* Magenta Energy Bar */}
            <div className="h-full magenta-bar flex-1 relative">
              <div className="absolute inset-y-0 left-0 w-3 bg-white/40 blur-[2px]" />
            </div>
          </div>

          {/* Center Pulsing VS Clash Emblem */}
          <div
            className="vs-emblem clash-transition absolute top-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white text-black border-[3px] border-[#050505] flex items-center justify-center font-mono font-black text-sm tracking-tighter z-10 select-none"
            style={{ left: `${visualSplit}%` }}
          >
            VS
          </div>
        </div>

        {/* Scale markers */}
        <div className="flex justify-between text-[10px] font-mono text-neutral-600 mt-1.5 px-1">
          <span>100% {p1.displayName.slice(0, 10).toUpperCase()}</span>
          <span>50 / 50</span>
          <span>{(p2 ? p2.displayName : 'RIVAL').slice(0, 10).toUpperCase()} 100%</span>
        </div>
      </div>

      {/* Daily Motivation Banner */}
      <div className="mt-4 p-3.5 rounded-xl bg-black/80 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs sm:text-sm font-mono font-bold tracking-wide text-white">
            {duel.motivationHeadline}
          </div>
          <p className="text-xs text-neutral-400 leading-relaxed">{duel.motivationSub}</p>
        </div>

        {!p2 && (
          <button
            onClick={copyCode}
            className="shrink-0 inline-flex items-center justify-center gap-2 bg-white hover:bg-neutral-200 text-black font-bold text-xs px-3.5 py-2 rounded-lg transition cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'ID Copiado' : `Copiar ID: ${duel.code}`}</span>
          </button>
        )}
      </div>
    </section>
  );
}
