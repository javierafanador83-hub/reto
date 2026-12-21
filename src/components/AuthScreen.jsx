import React, { useState } from 'react';
import {
  Swords,
  ShieldAlert,
  ShieldCheck,
  Zap,
  ArrowRight,
  Lock,
  User,
  Wallet,
  Eye,
  EyeOff,
  Check,
  X,
} from 'lucide-react';
import { api, backendMode, validatePasswordClient } from '../api.js';

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [baseSalaryMonthly, setBaseSalaryMonthly] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const pwdCheck = validatePasswordClient(password);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (mode === 'register' && !pwdCheck.isValid) {
      setError(
        'La contraseña debe tener mínimo 8 caracteres, mayúscula, minúscula, número y un carácter especial (ej. !@#$%&*_-).'
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await api.register({
          username,
          displayName,
          password,
          baseSalaryMonthly: Number(baseSalaryMonthly || 0),
        });
        onAuthenticated(res.user, res.duel);
      } else {
        const res = await api.login({ username, password });
        onAuthenticated(res.user, res.duel);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen noir-grid flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Minimal Noir x Arcade VS Hero Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-neutral-800 bg-neutral-950 text-xs font-mono tracking-wider text-neutral-300">
            <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
            ROUND 2027 · REGLA #1: SIN 9-5
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            TÚ{' '}
            <span className="inline-block px-2 py-0.5 mx-1 bg-white text-black rounded-md font-mono text-2xl align-middle">
              VS
            </span>{' '}
            TU BRO
          </h1>
          <p className="text-sm text-neutral-400 max-w-sm mx-auto leading-relaxed">
            Compite por quién genera más{' '}
            <span className="text-white font-medium">ingresos extra</span> en 2027 mientras
            controlas tu sueldo base y tus gastos personales.
          </p>

          {/* Mini Arcade Clash Preview Strip */}
          <div className="pt-2">
            <div className="relative h-3 w-full rounded-full bg-neutral-900 border border-neutral-800 overflow-visible flex">
              <div className="h-full rounded-l-full cyan-bar" style={{ width: '56%' }} />
              <div className="h-full rounded-r-full magenta-bar flex-1" />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-lg bg-white text-black font-mono font-extrabold text-[11px] flex items-center justify-center border-2 border-black shadow-lg"
                style={{ left: '56%' }}
              >
                VS
              </div>
            </div>
            <div className="flex justify-between text-[11px] font-mono text-neutral-500 mt-2">
              <span className="text-[#00F0FF]">JUGADOR 1 · EXTRA</span>
              <span className="text-[#FF2E63]">EXTRA · JUGADOR 2</span>
            </div>
          </div>
        </div>

        {/* Auth Card */}
        <div className="noir-card rounded-2xl p-6 shadow-2xl space-y-5">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-neutral-950 border border-neutral-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                mode === 'login' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                mode === 'register' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-400 mb-1.5">
                Usuario
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ej. carlos27"
                  className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-neutral-600 outline-none transition font-mono"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">
                  Nombre en la arena
                </label>
                <div className="relative">
                  <Swords className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="ej. Carlos"
                    className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-neutral-600 outline-none transition"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-neutral-400 mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'register'
                      ? 'Ej. Duelo2027! (con carácter especial)'
                      : 'Tu contraseña'
                  }
                  className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl pl-9 pr-10 py-2.5 text-sm text-white placeholder-neutral-600 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Live Strong Password Checklist on Register */}
              {mode === 'register' && (
                <div className="mt-2.5 p-3 rounded-xl bg-neutral-950 border border-neutral-800/90 space-y-1.5">
                  <div className="text-[11px] font-mono text-neutral-400 flex items-center justify-between">
                    <span>SEGURIDAD DE CONTRASEÑA</span>
                    <span
                      className={
                        pwdCheck.isValid ? 'text-emerald-400 font-bold' : 'text-neutral-500'
                      }
                    >
                      {pwdCheck.isValid ? 'SEGURA ✓' : 'REQUERIDO'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <RuleItem ok={pwdCheck.minLength} label="Mínimo 8 caracteres" />
                    <RuleItem ok={pwdCheck.hasUpper && pwdCheck.hasLower} label="Mayúscula y minúscula" />
                    <RuleItem ok={pwdCheck.hasNumber} label="Al menos 1 número" />
                    <RuleItem ok={pwdCheck.hasSpecial} label="1 carácter especial (!@#$)" />
                  </div>
                </div>
              )}
            </div>

            {mode === 'register' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-neutral-400">
                    Sueldo base mensual (opcional)
                  </label>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-400">
                    NO SUMA AL RANKING
                  </span>
                </div>
                <div className="relative">
                  <Wallet className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={baseSalaryMonthly}
                    onChange={(e) => setBaseSalaryMonthly(e.target.value)}
                    placeholder="0.00 (solo para tu control personal)"
                    className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-neutral-600 outline-none transition font-mono"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || (mode === 'register' && !pwdCheck.isValid)}
              className="w-full bg-white hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold text-sm py-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                'Entrando...'
              ) : (
                <>
                  <span>{mode === 'register' ? 'Crear cuenta y entrar' : 'Entrar a la arena'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Security & Backend Status Footer */}
        <div className="space-y-1.5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-xs text-neutral-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              Solo se guarda el <strong>hash cifrado</strong> (salt + pepper en servidor), nunca tu contraseña.
            </span>
          </div>
          <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-neutral-600">
            <Zap className="w-3 h-3 text-[#00F0FF]" />
            <span>
              SERVIDOR: {backendMode === 'supabase' ? 'SUPABASE SEGURO (CLOUD)' : 'LOCAL DEV'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function RuleItem({ ok, label }) {
  return (
    <div className={`flex items-center gap-1.5 ${ok ? 'text-emerald-400' : 'text-neutral-500'}`}>
      {ok ? <Check className="w-3 h-3 shrink-0" /> : <X className="w-3 h-3 shrink-0" />}
      <span>{label}</span>
    </div>
  );
}
