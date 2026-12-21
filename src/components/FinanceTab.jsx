import React, { useState } from 'react';
import {
  Briefcase,
  Zap,
  Receipt,
  Wallet,
  Trash2,
  Search,
  Plus,
  Lock,
  TrendingUp,
  PieChart,
} from 'lucide-react';
import { api, formatMoney } from '../api.js';

export default function FinanceTab({ finance, currencySymbol = '$', onOpenModal, onRefresh }) {
  const [filter, setFilter] = useState('all'); // 'all' | 'extra' | 'expense' | 'base'
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const summary = finance?.summary || {
    baseSalaryMonthly: 0,
    totalBase: 0,
    totalExtra: 0,
    totalIncome: 0,
    totalExpense: 0,
    expenseFromBase: 0,
    expenseFromExtra: 0,
    netBalance: 0,
    savingsRate: 0,
    expenseBreakdown: [],
    extraBreakdown: [],
  };

  const transactions = (finance?.transactions || []).filter((t) => {
    if (filter !== 'all' && t.type !== filter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.breakdown || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function handleDelete(id) {
    setDeletingId(id);
    try {
      await api.deleteTransaction(id);
      await onRefresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-400">
            <Lock className="w-3 h-3" />
            SOLO VISIBLE PARA TI · CONTROL DE GASTOS PERSONALES
          </div>
          <h2 className="text-xl font-bold text-white mt-0.5">Mis Finanzas 2027</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onOpenModal('extra')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#00F0FF] hover:bg-[#3df4ff] text-black text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Extra
          </button>
          <button
            onClick={() => onOpenModal('expense')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FF2E63] hover:bg-[#ff4777] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Gasto
          </button>
          <button
            onClick={() => onOpenModal('base')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-neutral-200 text-black text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Sueldo Base
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="noir-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-neutral-400">SUELDO BASE</span>
            <Briefcase className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono text-white">
            {formatMoney(summary.totalBase, currencySymbol)}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
            <span className="px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-400">
              NO CUENTA VS
            </span>
            {summary.baseSalaryMonthly > 0 && (
              <span>Ref: {formatMoney(summary.baseSalaryMonthly, currencySymbol)}/m</span>
            )}
          </div>
        </div>

        <div className="noir-card rounded-2xl p-4 space-y-1.5 border-[#00F0FF]/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#00F0FF]">INGRESOS EXTRA</span>
            <Zap className="w-4 h-4 text-[#00F0FF]" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono text-white">
            {formatMoney(summary.totalExtra, currencySymbol)}
          </div>
          <div className="text-[10px] font-mono">
            <span className="px-1.5 py-0.5 rounded bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/30">
              SÍ CUENTA EN RANKING
            </span>
          </div>
        </div>

        <div className="noir-card rounded-2xl p-4 space-y-1.5 border-[#FF2E63]/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#FF2E63]">GASTOS TOTALES</span>
            <Receipt className="w-4 h-4 text-[#FF2E63]" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono text-white">
            {formatMoney(summary.totalExpense, currencySymbol)}
          </div>
          <div className="text-[10px] font-mono text-neutral-400">
            Base: {formatMoney(summary.expenseFromBase, currencySymbol)} · Extra:{' '}
            {formatMoney(summary.expenseFromExtra, currencySymbol)}
          </div>
        </div>

        <div className="noir-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-emerald-400">BALANCE NETO</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <div
            className={`text-xl sm:text-2xl font-extrabold font-mono ${
              summary.netBalance >= 0 ? 'text-emerald-300' : 'text-rose-400'
            }`}
          >
            {formatMoney(summary.netBalance, currencySymbol)}
          </div>
          <div className="text-[10px] font-mono text-neutral-400">
            Ahorro neto: <strong className="text-white">{summary.savingsRate}%</strong> de ingresos
          </div>
        </div>
      </div>

      {/* Category Breakdowns: Expenses vs Extra Sources */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Expense Breakdown */}
        <div className="noir-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-[#FF2E63]" />
              <h3 className="text-sm font-bold text-white">¿En qué se fue tu dinero?</h3>
            </div>
            <span className="text-xs font-mono text-neutral-500">GASTOS</span>
          </div>

          {summary.expenseBreakdown.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">
              Aún no has registrado gastos personales.
            </p>
          ) : (
            <div className="space-y-2.5">
              {summary.expenseBreakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-300 font-medium">{item.category}</span>
                    <span className="font-mono text-white">
                      {formatMoney(item.amount, currencySymbol)}{' '}
                      <span className="text-neutral-500">({item.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-900 overflow-hidden">
                    <div
                      className="h-full bg-[#FF2E63] rounded-full"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Extra Income Sources Breakdown */}
        <div className="noir-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#00F0FF]" />
              <h3 className="text-sm font-bold text-white">¿De dónde vienen tus extras?</h3>
            </div>
            <span className="text-xs font-mono text-neutral-500">RANKING</span>
          </div>

          {summary.extraBreakdown.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">
              Registra tus primeros ingresos extra para ver qué categoría te rinde más.
            </p>
          ) : (
            <div className="space-y-2.5">
              {summary.extraBreakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-300 font-medium">{item.category}</span>
                    <span className="font-mono text-white">
                      {formatMoney(item.amount, currencySymbol)}{' '}
                      <span className="text-neutral-500">({item.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-900 overflow-hidden">
                    <div
                      className="h-full bg-[#00F0FF] rounded-full"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Ledger with Breakdowns */}
      <div className="noir-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'extra', label: '⚡ Extras' },
              { id: 'expense', label: '💸 Gastos' },
              { id: 'base', label: '💼 Sueldo Base' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-black'
                    : 'bg-neutral-950 text-neutral-400 border border-neutral-800 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar concepto o desglose..."
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-neutral-600 outline-none"
            />
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="p-8 rounded-xl bg-neutral-950 border border-dashed border-neutral-800 text-center text-xs text-neutral-500">
            No hay movimientos que coincidan con este filtro.
          </div>
        ) : (
          <div className="space-y-2.5">
            {transactions.map((t) => (
              <div
                key={t.id}
                className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {t.type === 'extra' && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/30">
                        EXTRA · CUENTA VS
                      </span>
                    )}
                    {t.type === 'expense' && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#FF2E63]/15 text-[#FF2E63] border border-[#FF2E63]/30">
                        GASTO · {t.paidFrom === 'extra' ? 'DESDE EXTRA' : 'DESDE BASE'}
                      </span>
                    )}
                    {t.type === 'base' && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300">
                        SUELDO BASE · NO VS
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-neutral-400">{t.category}</span>
                    <span className="text-[11px] font-mono text-neutral-600">· {t.txDate}</span>
                  </div>

                  <div className="text-sm font-semibold text-white">{t.title}</div>

                  {t.breakdown && (
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      <span className="text-neutral-500 font-medium">
                        {t.type === 'extra'
                          ? 'Cómo se ganó: '
                          : t.type === 'expense'
                          ? 'En qué se gastó: '
                          : 'Nota: '}
                      </span>
                      {t.breakdown}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div
                    className={`font-mono font-bold text-sm ${
                      t.type === 'expense'
                        ? 'text-[#FF2E63]'
                        : t.type === 'extra'
                        ? 'text-[#00F0FF]'
                        : 'text-white'
                    }`}
                  >
                    {t.type === 'expense' ? '-' : '+'}
                    {formatMoney(t.amount, currencySymbol)}
                  </div>
                  <button
                    onClick={() => handleDelete(t.id)}
                    disabled={deletingId === t.id}
                    title="Eliminar movimiento"
                    className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
