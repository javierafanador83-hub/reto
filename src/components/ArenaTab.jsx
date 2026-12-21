import React from 'react';
import { Zap, Receipt, Briefcase, Trophy, Target, ArrowUpRight, Sparkles } from 'lucide-react';
import ArcadeBattleBar from './ArcadeBattleBar.jsx';
import GrowthChart from './GrowthChart.jsx';
import { formatMoney } from '../api.js';

export default function ArenaTab({ duel, finance, onOpenModal, onGoToTab }) {
  const sym = duel.currencySymbol || '$';
  const summary = finance?.summary;
  const recentStrategies = (duel.strategies || []).slice(0, 4);

  return (
    <div className="space-y-5">
      {/* Main Arcade VS Battle Bar */}
      <ArcadeBattleBar duel={duel} />

      {/* Quick Action Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          onClick={() => onOpenModal('extra')}
          className="group p-4 rounded-2xl bg-[#00F0FF] hover:bg-[#38f5ff] text-black font-bold text-left transition flex items-center justify-between cursor-pointer shadow-[0_0_25px_rgba(0,240,255,0.2)]"
        >
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider opacity-80">
              Suma al ranking
            </div>
            <div className="text-base font-extrabold mt-0.5">+ Ingreso Extra</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-black/15 flex items-center justify-center group-hover:scale-105 transition">
            <Zap className="w-5 h-5" />
          </div>
        </button>

        <button
          onClick={() => onOpenModal('expense')}
          className="group p-4 rounded-2xl noir-card hover:border-[#FF2E63]/70 text-white text-left transition flex items-center justify-between cursor-pointer"
        >
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
              Control personal
            </div>
            <div className="text-base font-bold mt-0.5">+ Registrar Gasto</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FF2E63]/15 border border-[#FF2E63]/30 text-[#FF2E63] flex items-center justify-center group-hover:scale-105 transition">
            <Receipt className="w-5 h-5" />
          </div>
        </button>

        <button
          onClick={() => onOpenModal('base')}
          className="group p-4 rounded-2xl noir-card hover:border-white/50 text-white text-left transition flex items-center justify-between cursor-pointer"
        >
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
              No cuenta en VS
            </div>
            <div className="text-base font-bold mt-0.5">+ Sueldo Base</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-neutral-900 border border-neutral-700 text-neutral-200 flex items-center justify-center group-hover:scale-105 transition">
            <Briefcase className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Combined 2027 Pot + Personal Snapshot */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Combined Goal Card */}
        <div className="noir-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-400 uppercase tracking-wider">
              <Target className="w-4 h-4 text-white" />
              Ingresos Extra Combinados {duel.year}
            </div>
            <span className="text-xs font-mono font-bold text-white bg-neutral-900 border border-neutral-800 px-2 py-0.5 rounded-md">
              {duel.goalProgressPct}%
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold font-mono text-white">
              {formatMoney(duel.combinedExtra, sym)}
            </span>
            <span className="text-xs font-mono text-neutral-500">
              / {formatMoney(duel.yearlyGoal, sym)} meta
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-neutral-900 border border-neutral-800 overflow-hidden">
            <div
              className="h-full bg-white rounded-full clash-transition"
              style={{ width: `${duel.goalProgressPct}%` }}
            />
          </div>

          {duel.stake ? (
            <div className="pt-1 flex items-center gap-2 text-xs text-amber-300/90">
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Apuesta del año: {duel.stake}</span>
            </div>
          ) : (
            <p className="text-xs text-neutral-500">
              Meta sugerida del video: {formatMoney(200, sym)}/sem cada uno = {formatMoney(20800, sym)} al año.
            </p>
          )}
        </div>

        {/* Personal Finance Quick Glance */}
        <div className="noir-card rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-neutral-400 uppercase tracking-wider">
              Tu Resumen Financiero (Privado)
            </span>
            <button
              onClick={() => onGoToTab('finance')}
              className="inline-flex items-center gap-1 text-xs text-neutral-300 hover:text-white cursor-pointer"
            >
              Ver detalle <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800">
              <div className="text-[10px] font-mono text-neutral-500">BASE (NO VS)</div>
              <div className="text-sm font-mono font-bold text-white mt-0.5 truncate">
                {formatMoney(summary?.totalBase || 0, sym)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800">
              <div className="text-[10px] font-mono text-[#FF2E63]">GASTADO</div>
              <div className="text-sm font-mono font-bold text-white mt-0.5 truncate">
                {formatMoney(summary?.totalExpense || 0, sym)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800">
              <div className="text-[10px] font-mono text-emerald-400">BALANCE</div>
              <div className="text-sm font-mono font-bold text-emerald-300 mt-0.5 truncate">
                {formatMoney(summary?.netBalance || 0, sym)}
              </div>
            </div>
          </div>

          <div className="text-xs text-neutral-400 flex items-center justify-between pt-1">
            <span>Tasa de ahorro neta:</span>
            <span className="font-mono font-bold text-white">{summary?.savingsRate ?? 0}%</span>
          </div>
        </div>
      </div>

      {/* Growth Chart */}
      <GrowthChart duel={duel} />

      {/* Latest Duel Breakdowns */}
      <div className="noir-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#00F0FF]" />
            <h3 className="text-sm font-bold text-white">Últimos ingresos extra del duelo</h3>
          </div>
          <button
            onClick={() => onGoToTab('strategies')}
            className="text-xs text-neutral-400 hover:text-white cursor-pointer"
          >
            Ver todas →
          </button>
        </div>

        {recentStrategies.length === 0 ? (
          <div className="p-5 rounded-xl bg-neutral-950 border border-dashed border-neutral-800 text-center text-xs text-neutral-400">
            Aún no hay ingresos extra registrados. ¡Sé el primero en golpear la barra VS!
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentStrategies.map((s) => (
              <div
                key={s.id}
                className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                        s.side === 'p1'
                          ? 'bg-[#00F0FF]/15 text-[#00F0FF]'
                          : 'bg-[#FF2E63]/15 text-[#FF2E63]'
                      }`}
                    >
                      {s.displayName}
                    </span>
                    <span className="text-[11px] font-mono text-neutral-500">{s.category}</span>
                    <span className="text-[11px] font-mono text-neutral-600">· {s.txDate}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">{s.title}</div>
                  {s.breakdown && (
                    <p className="text-xs text-neutral-400 leading-relaxed line-clamp-2">
                      {s.breakdown}
                    </p>
                  )}
                </div>
                <div className="font-mono font-extrabold text-sm text-white shrink-0">
                  +{formatMoney(s.amount, sym)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
