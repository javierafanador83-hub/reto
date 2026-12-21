import React, { useState } from 'react';
import { Sparkles, Plus } from 'lucide-react';
import { api, formatMoney } from '../api.js';

const EMOJIS = ['🔥', '💡', '💰', '⚡'];

export default function StrategiesTab({ duel, onOpenModal, onDuelUpdated }) {
  const [filter, setFilter] = useState('all'); // 'all' | 'mine' | 'rival'
  const sym = duel.currencySymbol || '$';

  const items = (duel.strategies || []).filter((s) => {
    if (filter === 'mine') return s.isMe;
    if (filter === 'rival') return !s.isMe;
    return true;
  });

  async function handleReact(txId, emoji) {
    try {
      const res = await api.reactStrategy(txId, emoji);
      if (res.duel) onDuelUpdated(res.duel);
    } catch {
      // ignore transient errors
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#00F0FF]">
            <Sparkles className="w-3.5 h-3.5" />
            INTERCAMBIO DE ESTRATEGIAS DEL DUELO
          </div>
          <h2 className="text-xl font-bold text-white mt-0.5">Cómo se ganó cada dólar extra</h2>
        </div>

        <button
          onClick={() => onOpenModal('extra')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00F0FF] hover:bg-[#3df4ff] text-black text-xs font-bold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Publicar ingreso extra
        </button>
      </div>

      {/* Filter pills */}
      <div className="flex gap-2">
        {[
          { id: 'all', label: 'Todos' },
          { id: 'mine', label: 'Mis estrategias' },
          { id: 'rival', label: duel.player2 ? 'De mi compañero' : 'Rival' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filter === f.id
                ? 'bg-white text-black'
                : 'bg-neutral-950 text-neutral-400 border border-neutral-800 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="noir-card rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-white">Todavía no hay estrategias compartidas</p>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">
            Cada vez que registres un ingreso extra, tu desglose de cómo lo lograste aparecerá aquí para motivar y dar ideas a tu compañero.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article key={item.id} className="noir-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md ${
                        item.side === 'p1'
                          ? 'bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/30'
                          : 'bg-[#FF2E63]/15 text-[#FF2E63] border border-[#FF2E63]/30'
                      }`}
                    >
                      {item.displayName} {item.isMe ? '(Tú)' : ''}
                    </span>
                    <span className="text-xs font-mono text-neutral-400">{item.category}</span>
                    <span className="text-xs font-mono text-neutral-600">· {item.txDate}</span>
                  </div>
                  <h3 className="text-base font-bold text-white">{item.title}</h3>
                </div>
                <div className="text-lg font-mono font-extrabold text-white shrink-0">
                  +{formatMoney(item.amount, sym)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800/80 text-xs sm:text-sm text-neutral-300 leading-relaxed">
                {item.breakdown || 'Sin desglose adicional.'}
              </div>

              {/* Reactions */}
              <div className="flex items-center gap-2 pt-1">
                {EMOJIS.map((emoji) => {
                  const count = item.reactions?.[emoji] || 0;
                  const active = (item.myReactions || []).includes(emoji);
                  return (
                    <button
                      key={emoji}
                      onClick={() => handleReact(item.id, emoji)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition flex items-center gap-1 cursor-pointer ${
                        active
                          ? 'bg-white/15 border-white text-white'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-600'
                      }`}
                    >
                      <span>{emoji}</span>
                      {count > 0 && <span>{count}</span>}
                    </button>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
