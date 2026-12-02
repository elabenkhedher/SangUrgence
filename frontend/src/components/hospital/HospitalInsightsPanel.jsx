/**
 * @file HospitalInsightsPanel.jsx
 * Panneau d'aide à la décision : Top 3 des hôpitaux proches en surplus (distance Haversine)
 * et fiche interactive de compatibilité sanguine selon le protocole CNTS.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  Navigation,
  ArrowRight,
  GitCompareArrows,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  BLOOD_COMPATIBILITY,
  BLOOD_GROUP_OPTIONS,
  formatBloodGroup,
  haversineDistanceKm,
} from './bloodGroupUtils.js';

export function HospitalInsightsPanel({
  selectedHospital,
  allHospitals,
  focusedBloodGroup,
  onSelectHospital,
  onOpenAiModal,
}) {
  const defaultBloodGroup = useMemo(() => {
    if (focusedBloodGroup) return focusedBloodGroup;
    const firstCritical = selectedHospital?.stocks?.find((s) => s.isCritical);
    return firstCritical?.bloodGroup || 'O_NEG';
  }, [focusedBloodGroup, selectedHospital]);

  const [manualGroup, setManualGroup] = useState(null);

  useEffect(() => {
    setManualGroup(null);
  }, [selectedHospital?.id, focusedBloodGroup]);

  const activeGroup = manualGroup || defaultBloodGroup;

  const nearestTransfers = useMemo(() => {
    if (!selectedHospital || !allHospitals?.length) return [];

    return allHospitals
      .filter((h) => h.id !== selectedHospital.id)
      .map((h) => {
        const stock = h.stocks.find((s) => s.bloodGroup === activeGroup);
        if (!stock || stock.unitsAvailable <= stock.criticalThreshold) {
          return null;
        }
        return {
          id: h.id,
          name: h.name,
          city: h.city,
          unitsAvailable: stock.unitsAvailable,
          criticalThreshold: stock.criticalThreshold,
          surplus: stock.unitsAvailable - stock.criticalThreshold,
          distanceKm: haversineDistanceKm(
            selectedHospital.coordinates,
            h.coordinates
          ),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 3);
  }, [allHospitals, selectedHospital, activeGroup]);

  const compat = BLOOD_COMPATIBILITY[activeGroup] || BLOOD_COMPATIBILITY.O_NEG;

  if (!selectedHospital) return null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Carte 1 : Transferts Inter-Hôpitaux Haversine */}
      <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Navigation className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Transferts Proches (Haversine)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Top 3 centres en surplus pour{' '}
                  <strong className="text-[#E11D48]">
                    {formatBloodGroup(activeGroup)}
                  </strong>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {nearestTransfers.length > 0 ? (
              nearestTransfers.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectHospital(item.id)}
                  className="group flex w-full items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left transition hover:border-sky-300 hover:bg-sky-50/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {idx + 1}. {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.city} •{' '}
                      <span className="font-semibold text-emerald-700">
                        {item.unitsAvailable} poches (+{item.surplus})
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-lg bg-white px-2 py-1 font-mono text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                      {item.distanceKm} km
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600" />
                  </div>
                </button>
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                Aucun surplus disponible pour {formatBloodGroup(activeGroup)}.
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            Chaîne du froid 2–6 °C requise
          </span>
          <button
            type="button"
            onClick={onOpenAiModal}
            className="inline-flex items-center gap-1 font-bold text-[#E11D48] hover:underline"
          >
            <Sparkles className="h-3 w-3" />
            Analyser avec IA
          </button>
        </div>
      </section>

      {/* Carte 2 : Compatibilité Rapide & Règles CNTS */}
      <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#E11D48]">
                <GitCompareArrows className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Compatibilité &amp; Protocole CNTS
                </h4>
                <p className="text-[11px] text-slate-500">{compat.note}</p>
              </div>
            </div>
          </div>

          {/* Sélecteur rapide des 8 groupes */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {BLOOD_GROUP_OPTIONS.map((opt) => {
              const isSelected = activeGroup === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setManualGroup(opt.value)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                    isSelected
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-[#F8FAFC] text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Peut donner à
              </span>
              <p className="mt-1 text-xs font-bold leading-relaxed text-slate-800">
                {compat.donateTo.join(' • ')}
              </p>
            </div>
            <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-sky-800">
                Peut recevoir de
              </span>
              <p className="mt-1 text-xs font-bold leading-relaxed text-slate-800">
                {compat.receiveFrom.join(' • ')}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-500">
          <span>Don CNTS : 56 j • 18–65 ans • ≥ 50 kg</span>
          <span>CGR : 42 j • Plaq. : 5 j</span>
        </div>
      </section>
    </div>
  );
}
