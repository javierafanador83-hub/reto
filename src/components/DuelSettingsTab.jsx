import React, { useState } from 'react';
import { Copy, Check, Save, LogOut, ShieldCheck, Swords, User } from 'lucide-react';
import { api } from '../api.js';

export default function DuelSettingsTab({ user, duel, onUserUpdated, onDuelUpdated, onLogout }) {
  const [copied, setCopied] = useState(false);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [baseSalaryMonthly, setBaseSalaryMonthly] = useState(String(user.baseSalaryMonthly || 0));
  const [dailyMantra, setDailyMantra] = useState(user.dailyMantra || '');
  const [duelTitle, setDuelTitle] = useState(duel.title);
  const [yearlyGoal, setYearlyGoal] = useState(String(duel.yearlyGoal));
  const [stake, setStake] = useState(duel.stake || '');
  const [savedMsg, setSavedMsg] = useState('');

  function copyInvite() {
    const text = `¡Acepta el reto DUELO 2027 (Tú vs Tu Bro)! Crea tu cuenta y únete con este ID de duelo: ${duel.code}`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  async function saveProfile(e) {
    e.preventDefault();
    setSavedMsg('');
    const res = await api.updateProfile({
      displayName,
      baseSalaryMonthly: Number(baseSalaryMonthly || 0),
      dailyMantra,
    });
    onUserUpdated(res.user);
    setSavedMsg('Perfil guardado correctamente.');
    setTimeout(() => setSavedMsg(''), 2500);
  }

  async function saveDuel(e) {
    e.preventDefault();
    setSavedMsg('');
    const res = await api.updateDuel({
      title: duelTitle,
      yearlyGoal: Number(yearlyGoal || 20800),
      stake,
    });
    onDuelUpdated(res.duel);
    setSavedMsg('Configuración del duelo actualizada.');
    setTimeout(() => setSavedMsg(''), 2500);
  }

  return (
    <div className="space-y-5">
      {/* Shareable Duel ID Banner */}
      <div className="noir-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-neutral-700">
        <div className="space-y-1">
          <div className="text-[11px] font-mono text-[#00F0FF] uppercase tracking-wider">
            ID DE TU DUELO ACTIVO
          </div>
          <div className="text-3xl font-mono font-black tracking-[0.15em] text-white">
            {duel.code}
          </div>
          <p className="text-xs text-neutral-400">
            {duel.player2
              ? `En batalla contra ${duel.player1.isMe ? duel.player2.displayName : duel.player1.displayName}.`
              : 'Envía este ID a tu compañero para que se una desde su cuenta.'}
          </p>
        </div>

        <button
          onClick={copyInvite}
          className="inline-flex items-center justify-center gap-2 bg-white hover:bg-neutral-200 text-black font-bold text-xs px-4 py-3 rounded-xl transition cursor-pointer shrink-0"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? '¡Invitación copiada!' : 'Copiar invitación + ID'}</span>
        </button>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 font-medium">
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Personal Profile & Base Salary */}
        <form onSubmit={saveProfile} className="noir-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-white" />
            <h3 className="text-sm font-bold text-white">Tu Perfil & Sueldo Base</h3>
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Nombre visible</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3 py-2 text-sm text-white outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-neutral-400">Sueldo base mensual de referencia</label>
              <span className="text-[10px] font-mono text-neutral-500">NO CUENTA VS</span>
            </div>
            <input
              type="number"
              min="0"
              step="0.01"
              value={baseSalaryMonthly}
              onChange={(e) => setBaseSalaryMonthly(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3 py-2 text-sm font-mono text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Frase de motivación diaria</label>
            <input
              type="text"
              value={dailyMantra}
              onChange={(e) => setDailyMantra(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3 py-2 text-sm text-white outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-white hover:bg-neutral-200 text-black font-bold text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Guardar perfil
          </button>
        </form>

        {/* Duel Settings */}
        <form onSubmit={saveDuel} className="noir-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-[#00F0FF]" />
            <h3 className="text-sm font-bold text-white">Reglas y Meta del Duelo</h3>
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Título del duelo</label>
            <input
              type="text"
              required
              value={duelTitle}
              onChange={(e) => setDuelTitle(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3 py-2 text-sm text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              Meta anual combinada ({duel.currency})
            </label>
            <input
              type="number"
              min="100"
              required
              value={yearlyGoal}
              onChange={(e) => setYearlyGoal(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3 py-2 text-sm font-mono text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Apuesta / Premio de fin de año</label>
            <input
              type="text"
              value={stake}
              onChange={(e) => setStake(e.target.value)}
              placeholder="ej. El perdedor paga la cena"
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3 py-2 text-sm text-white placeholder-neutral-600 outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-white font-bold text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Actualizar duelo
          </button>
        </form>
      </div>

      {/* Rule #1 Box + Logout */}
      <div className="noir-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-white shrink-0 mt-0.5" />
          <div className="text-xs text-neutral-400 space-y-0.5">
            <div className="text-white font-bold">Regla #1 del Duelo 2027</div>
            <p>
              El sueldo de tu trabajo normal 9-5 sirve para tu control personal de gastos y ahorro, pero <strong className="text-white">nunca suma al marcador</strong>. Solo cuentan los ingresos extra que resuelves por tu cuenta.
            </p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/60 text-rose-300 text-xs font-bold transition cursor-pointer shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" /> Cerrar sesión
        </button>
      </div>
    </div>
  );
}
