import React, { useState } from 'react';
import { Swords, Plus, KeyRound, LogOut, ShieldAlert, ArrowRight, Trophy } from 'lucide-react';
import { api } from '../api.js';

const CURRENCIES = [
  { code: 'USD', label: 'USD ($)' },
  { code: 'MXN', label: 'MXN ($)' },
  { code: 'COP', label: 'COP ($)' },
  { code: 'DOP', label: 'DOP (RD$)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'PEN', label: 'PEN (S/)' },
  { code: 'ARS', label: 'ARS ($)' },
  { code: 'CLP', label: 'CLP ($)' },
  { code: 'CRC', label: 'CRC (₡)' },
  { code: 'GTQ', label: 'GTQ (Q)' },
];

export default function LobbyScreen({ user, onDuelReady, onLogout }) {
  const [title, setTitle] = useState('TÚ VS TU BRO 2027');
  const [currency, setCurrency] = useState('USD');
  const [yearlyGoal, setYearlyGoal] = useState('20800');
  const [stake, setStake] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [loadingJoin, setLoadingJoin] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setLoadingCreate(true);
    try {
      const res = await api.createDuel({
        title,
        currency,
        yearlyGoal: Number(yearlyGoal || 20800),
        stake,
      });
      onDuelReady(res.duel);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingCreate(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setError('');
    setLoadingJoin(true);
    try {
      const res = await api.joinDuel(joinCode);
      onDuelReady(res.duel);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingJoin(false);
    }
  }

  return (
    <div className="min-h-screen noir-grid px-4 py-8 flex flex-col items-center justify-center">
      <div className="w-full max-w-3xl space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-md bg-white text-black font-mono font-extrabold text-xs">
              VS 2027
            </span>
            <div>
              <div className="text-sm font-semibold text-white">Hola, {user.displayName}</div>
              <div className="text-xs font-mono text-neutral-500">@{user.username}</div>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white border border-neutral-800 px-3 py-1.5 rounded-lg transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Salir
          </button>
        </div>

        {/* Heading */}
        <div className="text-center space-y-2 py-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-800 bg-neutral-950 text-xs font-mono text-neutral-300">
            <Swords className="w-3.5 h-3.5 text-[#00F0FF]" />
            SALA DE EMPAREJAMIENTO
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Inicia o únete a tu Duelo 2027</h1>
          <p className="text-sm text-neutral-400 max-w-lg mx-auto">
            Uno de los dos crea la sala para generar un <span className="text-white font-mono">ID DE DUELO</span> único y el otro ingresa ese ID para activar la barra de lucha en tiempo real.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Two Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Create Duel */}
          <form onSubmit={handleCreate} className="noir-card rounded-2xl p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#00F0FF]/10 border border-[#00F0FF]/30 flex items-center justify-center text-[#00F0FF]">
                  <Plus className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-400">
                  JUGADOR 1
                </span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Crear nuevo duelo</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Genera un ID único para enviárselo a tu compañero.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-neutral-400 mb-1">Nombre del reto</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 focus:border-[#00F0FF] rounded-xl px-3 py-2 text-sm text-white outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Moneda</label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full bg-neutral-950 border border-neutral-800 focus:border-[#00F0FF] rounded-xl px-3 py-2 text-sm text-white outline-none font-mono"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Meta anual combinada</label>
                    <input
                      type="number"
                      min="100"
                      required
                      value={yearlyGoal}
                      onChange={(e) => setYearlyGoal(e.target.value)}
                      className="w-full bg-neutral-950 border border-neutral-800 focus:border-[#00F0FF] rounded-xl px-3 py-2 text-sm text-white outline-none font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-neutral-400 mb-1">
                    Apuesta o premio (opcional)
                  </label>
                  <input
                    type="text"
                    value={stake}
                    onChange={(e) => setStake(e.target.value)}
                    placeholder="ej. El que pierda paga la cena de fin de año"
                    className="w-full bg-neutral-950 border border-neutral-800 focus:border-[#00F0FF] rounded-xl px-3 py-2 text-sm text-white placeholder-neutral-600 outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loadingCreate}
              className="w-full bg-white hover:bg-neutral-200 disabled:opacity-60 text-black font-bold text-sm py-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{loadingCreate ? 'Creando sala...' : 'Crear duelo y obtener ID'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Join Duel */}
          <form onSubmit={handleJoin} className="noir-card rounded-2xl p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#FF2E63]/10 border border-[#FF2E63]/30 flex items-center justify-center text-[#FF2E63]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-400">
                  JUGADOR 2
                </span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Unirme con ID de duelo</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  ¿Tu compañero ya creó la sala? Pega aquí el código para comenzar la batalla.
                </p>
              </div>

              <div className="pt-2">
                <label className="block text-xs text-neutral-400 mb-1.5">ID del Duelo</label>
                <input
                  type="text"
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="VS27-XXXX"
                  className="w-full bg-neutral-950 border border-neutral-800 focus:border-[#FF2E63] rounded-xl px-4 py-3.5 text-center text-xl font-mono font-bold tracking-[0.2em] text-white placeholder-neutral-700 outline-none uppercase"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-1.5 text-xs text-neutral-400">
                <div className="flex items-center gap-1.5 text-white font-semibold">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  Recordatorio de la Regla #1
                </div>
                <p className="leading-relaxed">
                  El sueldo de tu trabajo normal se registra en tu control personal pero <span className="text-white">nunca suma al marcador</span>. Solo cuentan tus ingresos extra por cuenta propia.
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={loadingJoin}
              className="w-full bg-[#FF2E63] hover:bg-[#ff4273] disabled:opacity-60 text-white font-bold text-sm py-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{loadingJoin ? 'Conectando...' : 'Unirme y empezar batalla'}</span>
              <Swords className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
