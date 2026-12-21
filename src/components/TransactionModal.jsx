import React, { useState, useEffect } from 'react';
import { X, Zap, Receipt, Briefcase, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { api } from '../api.js';

const EXTRA_CATEGORIES = [
  'Freelance',
  'Negocio propio',
  'Reventa',
  'Servicio local',
  'Contenido / Digital',
  'Comisión / Ventas',
  'Inversión / Trading',
  'Otro extra',
];

const EXPENSE_CATEGORIES = [
  'Comida',
  'Vivienda / Renta',
  'Transporte',
  'Servicios / Internet',
  'Ocio / Salidas',
  'Salud',
  'Educación',
  'Ahorro / Inversión',
  'Compras',
  'Otros',
];

export default function TransactionModal({
  open,
  initialType = 'extra',
  currencySymbol = '$',
  onClose,
  onSaved,
}) {
  const [type, setType] = useState(initialType);
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXTRA_CATEGORIES[0]);
  const [breakdown, setBreakdown] = useState('');
  const [paidFrom, setPaidFrom] = useState('base');
  const [shareInDuel, setShareInDuel] = useState(true);
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setType(initialType);
      setAmount('');
      setTitle('');
      setBreakdown('');
      setError('');
      setPaidFrom('base');
      setShareInDuel(true);
      setTxDate(new Date().toISOString().slice(0, 10));
      if (initialType === 'extra') setCategory(EXTRA_CATEGORIES[0]);
      else if (initialType === 'expense') setCategory(EXPENSE_CATEGORIES[0]);
      else setCategory('Sueldo Base 9-5');
    }
  }, [open, initialType]);

  function switchType(next) {
    setType(next);
    setError('');
    if (next === 'extra') setCategory(EXTRA_CATEGORIES[0]);
    else if (next === 'expense') setCategory(EXPENSE_CATEGORIES[0]);
    else setCategory('Sueldo Base 9-5');
  }

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.createTransaction({
        type,
        amount: Number(amount),
        title,
        category,
        breakdown,
        paidFrom,
        shareInDuel,
        txDate,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg noir-card rounded-t-2xl sm:rounded-2xl border border-neutral-700 overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800">
          <div>
            <h2 className="text-base font-bold text-white">Registrar movimiento</h2>
            <p className="text-xs text-neutral-400">Control personal + marcador del duelo</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-neutral-800 hover:border-neutral-600 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-neutral-950 border border-neutral-800">
            <button
              type="button"
              onClick={() => switchType('extra')}
              className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                type === 'extra'
                  ? 'bg-[#00F0FF] text-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Extra (VS)
            </button>
            <button
              type="button"
              onClick={() => switchType('expense')}
              className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                type === 'expense'
                  ? 'bg-[#FF2E63] text-white'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              Gasto
            </button>
            <button
              type="button"
              onClick={() => switchType('base')}
              className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                type === 'base'
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Sueldo Base
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Rule indicator banner */}
          {type === 'extra' && (
            <div className="p-3 rounded-xl bg-[#00F0FF]/10 border border-[#00F0FF]/30 text-xs text-cyan-200 flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#00F0FF] shrink-0" />
              <span>
                <strong>SÍ CUENTA PARA EL RANKING:</strong> Este monto empujará la barra de lucha VS inmediatamente.
              </span>
            </div>
          )}
          {type === 'base' && (
            <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-700 text-xs text-neutral-300 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-white shrink-0" />
              <span>
                <strong>REGLA #1 · NO CUENTA PARA EL RANKING:</strong> Solo suma a tu balance personal y es privado.
              </span>
            </div>
          )}
          {type === 'expense' && (
            <div className="p-3 rounded-xl bg-[#FF2E63]/10 border border-[#FF2E63]/30 text-xs text-rose-200 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#FF2E63] shrink-0" />
              <span>
                <strong>CONTROL PERSONAL (PRIVADO):</strong> Registra en qué gastaste tu dinero para medir tu ahorro real.
              </span>
            </div>
          )}

          {/* Amount + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Monto ({currencySymbol})
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3.5 py-2.5 text-lg font-mono font-bold text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Fecha</label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3 py-2.5 text-sm font-mono text-white outline-none"
              />
            </div>
          </div>

          {/* Concept / Title */}
          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              {type === 'extra'
                ? 'Título del ingreso extra'
                : type === 'expense'
                ? 'Concepto del gasto'
                : 'Concepto del sueldo base'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'extra'
                  ? 'ej. Diseño de página web para barbería'
                  : type === 'expense'
                  ? 'ej. Supermercado de la semana'
                  : 'ej. Pago quincenal de nómina'
              }
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-neutral-600 outline-none"
            />
          </div>

          {/* Category */}
          {type !== 'base' && (
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Categoría</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              >
                {(type === 'extra' ? EXTRA_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Paid from selector for expenses */}
          {type === 'expense' && (
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">¿De qué dinero salió este gasto?</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaidFrom('base')}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    paidFrom === 'base'
                      ? 'bg-white text-black border-white'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white'
                  }`}
                >
                  💼 Sueldo Base
                </button>
                <button
                  type="button"
                  onClick={() => setPaidFrom('extra')}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    paidFrom === 'extra'
                      ? 'bg-[#00F0FF] text-black border-[#00F0FF]'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white'
                  }`}
                >
                  ⚡ Ingresos Extra
                </button>
              </div>
            </div>
          )}

          {/* Breakdown: How earned / What spent on */}
          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              {type === 'extra'
                ? 'Desglose: ¿Cómo te lo ganaste? (obligatorio)'
                : type === 'expense'
                ? 'Desglose: ¿En qué te lo gastaste? (obligatorio)'
                : 'Nota (opcional)'}
            </label>
            <textarea
              rows={3}
              required={type !== 'base'}
              value={breakdown}
              onChange={(e) => setBreakdown(e.target.value)}
              placeholder={
                type === 'extra'
                  ? 'Cuenta el paso a paso: cómo conseguiste el cliente, qué vendiste o qué estrategia funcionó...'
                  : type === 'expense'
                  ? 'Detalla en qué se fue el dinero (ej. comida del lunes a viernes, factura luz, etc.)...'
                  : 'Opcional: quincena, bono laboral, etc.'
              }
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-neutral-600 outline-none resize-none"
            />
          </div>

          {type === 'extra' && (
            <label className="flex items-center gap-2.5 text-xs text-neutral-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={shareInDuel}
                onChange={(e) => setShareInDuel(e.target.checked)}
                className="accent-[#00F0FF] w-4 h-4 rounded"
              />
              <span>Compartir el desglose de estrategia con mi compañero en el duelo</span>
            </label>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-white hover:bg-neutral-200 disabled:opacity-60 text-black font-bold text-sm py-3 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {loading
                ? 'Guardando...'
                : type === 'extra'
                ? 'Sumar al Ranking VS'
                : type === 'expense'
                ? 'Guardar Gasto Personal'
                : 'Guardar Sueldo Base'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
