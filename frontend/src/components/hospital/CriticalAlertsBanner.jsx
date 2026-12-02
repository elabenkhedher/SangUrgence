/**
 * @file CriticalAlertsBanner.jsx
 * Bandeau supérieur de l'Espace Hôpital listant les stocks critiques nationaux
 * et permettant de focaliser en un clic l'hôpital et le groupe sanguin concernés.
 */
import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { formatBloodGroup } from './bloodGroupUtils.js';

export function CriticalAlertsBanner({
  criticalStocks,
  loading,
  selectedHospitalId,
  highlightedBloodGroup,
  onSelectCriticalAlert,
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs animate-pulse">
        <div className="h-5 w-72 rounded-lg bg-slate-200" />
      </div>
    );
  }

  if (!criticalStocks || criticalStocks.length === 0) {
    return (
      <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-emerald-900 shadow-2xs">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981] text-white">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold">
            Tous les stocks nationaux sont au-dessus des seuils critiques
          </p>
          <p className="text-xs text-emerald-700">
            Aucune pénurie détectée sur les 24 gouvernorats.
          </p>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-rose-200/90 bg-white shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-rose-50/90 via-rose-50/40 to-white px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E11D48] text-white shadow-xs shadow-rose-500/30">
            <AlertTriangle className="h-4 w-4 animate-pulse" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-rose-950 sm:text-sm">
                Alertes Critiques Nationales
              </h2>
              <span className="inline-flex items-center rounded-full bg-[#E11D48] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                {criticalStocks.length}{' '}
                {criticalStocks.length > 1 ? 'stocks critiques' : 'stock critique'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Sélectionnez une alerte pour ouvrir l&apos;hôpital et mettre en évidence le groupe concerné.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <span>{isExpanded ? 'Réduire' : 'Afficher la liste'}</span>
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {isExpanded && (
        <div className="border-t border-rose-100/80 bg-white px-4 py-3 sm:px-5">
          <div className="thin-scrollbar flex items-stretch gap-2.5 overflow-x-auto pb-1.5">
            {criticalStocks.map((item) => {
              const isCurrentHospital = item.hospitalId === selectedHospitalId;
              const isHighlighted =
                isCurrentHospital && item.bloodGroup === highlightedBloodGroup;

              return (
                <button
                  key={`${item.hospitalId}-${item.bloodGroup}`}
                  type="button"
                  onClick={() =>
                    onSelectCriticalAlert(item.hospitalId, item.bloodGroup)
                  }
                  className={`group flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-all duration-150 ${
                    isHighlighted
                      ? 'border-[#E11D48] bg-[#E11D48] text-white shadow-sm shadow-rose-500/25'
                      : isCurrentHospital
                      ? 'border-rose-300 bg-rose-50 text-rose-950'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-800 hover:border-rose-300 hover:bg-rose-50/70'
                  }`}
                >
                  <span
                    className={`inline-flex h-7 min-w-8 items-center justify-center rounded-lg px-1.5 text-xs font-extrabold ${
                      isHighlighted
                        ? 'bg-white/20 text-white'
                        : 'bg-rose-100 text-[#E11D48]'
                    }`}
                  >
                    {formatBloodGroup(item.bloodGroup)}
                  </span>

                  <div className="min-w-0">
                    <p className="font-bold whitespace-nowrap">{item.hospitalName}</p>
                    <p
                      className={`text-[11px] tabular-nums ${
                        isHighlighted ? 'text-rose-100' : 'text-rose-600 font-semibold'
                      }`}
                    >
                      {item.unitsAvailable} / {item.criticalThreshold} poches
                    </p>
                  </div>

                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
