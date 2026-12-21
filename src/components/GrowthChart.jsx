import React from 'react';
import { formatMoney } from '../api.js';

export default function GrowthChart({ duel }) {
  const series = duel.series || [];
  const sym = duel.currencySymbol || '$';

  if (series.length === 0) {
    return (
      <div className="noir-card rounded-2xl p-5 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Curva de Crecimiento Extra</h3>
          <span className="text-[11px] font-mono text-neutral-500">IGUAL GANAS</span>
        </div>
        <div className="h-36 rounded-xl bg-neutral-950 border border-dashed border-neutral-800 flex flex-col items-center justify-center text-center px-4">
          <p className="text-xs text-neutral-400">
            Cuando tú o tu compañero registren sus primeros ingresos extra, aquí verán su curva acumulada semana a semana.
          </p>
        </div>
      </div>
    );
  }

  const points = [{ week: 'Inicio', p1: 0, p2: 0 }, ...series];
  const maxVal = Math.max(
    100,
    ...points.map((pt) => Math.max(pt.p1, pt.p2))
  );

  const W = 520;
  const H = 160;
  const padX = 16;
  const padY = 18;
  const innerW = W - padX * 2;
  const innerH = H - padY * 2;

  const toX = (i) => padX + (points.length === 1 ? innerW : (i / (points.length - 1)) * innerW);
  const toY = (v) => padY + innerH - (v / maxVal) * innerH;

  const path1 = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(p.p1)}`).join(' ');
  const path2 = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(p.p2)}`).join(' ');

  return (
    <div className="noir-card rounded-2xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">Evolución de Ingresos Extra</h3>
          <p className="text-xs text-neutral-500">
            Aunque vayas 2.º, tu curva sigue subiendo todo el año.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono">
          <span className="inline-flex items-center gap-1.5 text-neutral-300">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00F0FF]" />
            {duel.player1.displayName}
          </span>
          {duel.player2 && (
            <span className="inline-flex items-center gap-1.5 text-neutral-300">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF2E63]" />
              {duel.player2.displayName}
            </span>
          )}
        </div>
      </div>

      <div className="w-full overflow-hidden rounded-xl bg-neutral-950 border border-neutral-800/80 p-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-40 overflow-visible">
          {/* Subtle horizontal grid lines */}
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padY + innerH * (1 - ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padX}
                  y1={y}
                  x2={W - padX}
                  y2={y}
                  stroke="#1f1f24"
                  strokeDasharray="3 4"
                />
                <text
                  x={W - padX}
                  y={y - 4}
                  textAnchor="end"
                  fill="#52525b"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatMoney(Math.round(maxVal * ratio), sym)}
                </text>
              </g>
            );
          })}

          {/* Player 2 Line */}
          {duel.player2 && (
            <path
              d={path2}
              fill="none"
              stroke="#FF2E63"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Player 1 Line */}
          <path
            d={path1}
            fill="none"
            stroke="#00F0FF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Latest dots */}
          <circle
            cx={toX(points.length - 1)}
            cy={toY(points[points.length - 1].p1)}
            r="4.5"
            fill="#00F0FF"
            stroke="#050505"
            strokeWidth="2"
          />
          {duel.player2 && (
            <circle
              cx={toX(points.length - 1)}
              cy={toY(points[points.length - 1].p2)}
              r="4.5"
              fill="#FF2E63"
              stroke="#050505"
              strokeWidth="2"
            />
          )}
        </svg>

        <div className="flex justify-between text-[10px] font-mono text-neutral-500 px-2 pt-1">
          <span>{points[0].week}</span>
          {points.length > 2 && <span>{points[Math.floor(points.length / 2)].week}</span>}
          <span>{points[points.length - 1].week}</span>
        </div>
      </div>
    </div>
  );
}
