/**
 * @file StockCard.jsx
 * Carte représentant le stock d'un groupe sanguin dans un hôpital : niveau disponible,
 * seuil critique, statut CRITIQUE/Normal, boutons rapides -1/+1 et préparation d'alerte.
 */
import {
  Droplet,
  Plus,
  Minus,
  AlertOctagon,
  ShieldCheck,
  Loader2,
  Siren,
} from 'lucide-react';
import { formatBloodGroup } from './bloodGroupUtils.js';

export function StockCard({
  stock,
  onQuickAdjust,
  isUpdating,
  isHighlighted,
  onPrepareAlert,
}) {
  const { bloodGroup, unitsAvailable, criticalThreshold, isCritical } = stock;

  const isWarning = !isCritical && unitsAvailable <= criticalThreshold * 1.5;

  const ratio =
    criticalThreshold > 0
      ? Math.min(100, Math.round((unitsAvailable / (criticalThreshold * 3)) * 100))
      : 100;

  return (
    <article
      className={`relative flex h-full min-w-0 flex-col justify-between rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 ${
        isHighlighted
          ? 'border-[#E11D48] bg-gradient-to-b from-rose-50/90 to-white shadow-[0_6px_28px_-4px_rgba(225,29,72,0.28)] ring-2 ring-[#E11D48] ring-offset-2'
          : isCritical
          ? 'border-rose-200 bg-gradient-to-b from-rose-50/75 to-white shadow-[0_4px_20px_-6px_rgba(225,29,72,0.2)] ring-1 ring-rose-300/70 hover:shadow-[0_8px_26px_-6px_rgba(225,29,72,0.28)]'
          : 'border-[#E2E8F0] bg-white shadow-2xs hover:border-slate-300 hover:shadow-md'
      }`}
    >
      {/* Ligne 1 : Badge Groupe + Statut (jamais écrasés) */}
      <div className="flex items-center justify-between gap-2">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold tracking-tight shadow-2xs ${
            isCritical ? 'bg-[#E11D48] text-white' : 'bg-slate-900 text-white'
          }`}
        >
          {formatBloodGroup(bloodGroup)}
        </div>

        {isCritical ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E11D48] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-2xs animate-pulse">
            <AlertOctagon className="h-3 w-3" />
            CRITIQUE
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/90 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3 w-3 text-[#10B981]" />
            Normal
          </span>
        )}
      </div>

      {/* Ligne 2 : Nombre de poches + Seuil + Barre de progression */}
      <div className="my-4">
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-extrabold leading-none tracking-tight text-slate-900 tabular-nums">
            {unitsAvailable}
          </span>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
            {unitsAvailable <= 1 ? 'poche' : 'poches'}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Droplet
              className={`h-3 w-3 shrink-0 ${
                isCritical
                  ? 'fill-[#E11D48] text-[#E11D48]'
                  : isWarning
                  ? 'text-amber-500'
                  : 'text-[#10B981]'
              }`}
            />
            Seuil : <strong className="text-slate-700 tabular-nums">{criticalThreshold}</strong>
          </span>
          <span className="font-mono text-[10px] font-semibold text-slate-400">
            {bloodGroup}
          </span>
        </div>

        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${
              isCritical
                ? 'bg-[#E11D48]'
                : isWarning
                ? 'bg-amber-500'
                : 'bg-[#10B981]'
            }`}
            style={{ width: `${Math.max(unitsAvailable > 0 ? 8 : 0, ratio)}%` }}
          />
        </div>
      </div>

      {/* Ligne 3 : Contrôles rapides uniformes (hauteur identique sur toutes les cartes) */}
      <div className="mt-auto flex items-center gap-1.5">
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onQuickAdjust(bloodGroup, -1)}
          title="Retirer 1 poche"
          className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-[#E11D48] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isUpdating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Minus className="h-3.5 w-3.5" />
          )}
          <span>1</span>
        </button>

        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onQuickAdjust(bloodGroup, 1)}
          title="Ajouter 1 poche"
          className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isUpdating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          <span>1</span>
        </button>

        {isCritical && onPrepareAlert && (
          <button
            type="button"
            onClick={() => onPrepareAlert(bloodGroup)}
            title={`Préparer une alerte ${formatBloodGroup(bloodGroup)}`}
            className="flex h-[34px] w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-[#E11D48] transition hover:bg-rose-100 active:scale-[0.98]"
          >
            <Siren className="h-4 w-4" />
          </button>
        )}
      </div>
    </article>
  );
}
