/**
 * @file DonorCard.jsx
 * Affiche la fiche d'un donneur avec son groupe sanguin, son statut d'éligibilité (56 jours),
 * la raison détaillée, un bouton de disponibilité et un accès rapide à l'enregistrement d'un don.
 */
import {
  Phone,
  Mail,
  MapPin,
  Calendar,
  ShieldCheck,
  Clock,
  Droplet,
  Power,
  Loader2,
  Compass,
} from 'lucide-react';
import { formatBloodGroup, getRegionInfo } from '../hospital/bloodGroupUtils.js';
import { formatDateFr } from './donorQueries.js';

export function DonorCard({
  donor,
  isUpdatingAvailability,
  isSelectedForDonation,
  onToggleAvailability,
  onSelectForDonation,
}) {
  const regionInfo = getRegionInfo(donor.city);

  return (
    <article
      className={`flex h-full flex-col justify-between rounded-2xl border p-4 transition-all duration-200 ${
        isSelectedForDonation
          ? 'border-[#E11D48] bg-rose-50/40 ring-2 ring-[#E11D48]/30 shadow-sm'
          : donor.isEligible
          ? 'border-[#E2E8F0] bg-white shadow-2xs hover:border-slate-300 hover:shadow-md'
          : 'border-slate-200/90 bg-slate-50/70 shadow-2xs'
      }`}
    >
      <div>
        {/* En-tête : Groupe sanguin + Nom + Badges */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold tracking-tight text-white shadow-2xs ${
                donor.isEligible ? 'bg-[#E11D48]' : 'bg-slate-500'
              }`}
            >
              {formatBloodGroup(donor.bloodGroup)}
            </div>

            <div className="min-w-0">
              <h4 className="truncate text-sm font-extrabold text-slate-900">
                {donor.fullName}
              </h4>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <MapPin className="h-3 w-3 text-[#E11D48]" />
                  {donor.city}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${regionInfo.badgeClass}`}
                >
                  {regionInfo.name}
                </span>
              </div>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
              donor.isEligible
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {donor.isEligible ? (
              <>
                <ShieldCheck className="h-3 w-3 text-[#10B981]" />
                Éligible
              </>
            ) : (
              <>
                <Clock className="h-3 w-3 text-amber-600" />
                Délai &lt; 56 j
              </>
            )}
          </span>
        </div>

        {/* Raison d'éligibilité (règle des 56 jours) */}
        <div
          className={`mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
            donor.isEligible
              ? 'border-emerald-100 bg-emerald-50/60 text-emerald-900'
              : 'border-amber-200/80 bg-amber-50/70 text-amber-900'
          }`}
        >
          <p className="font-semibold">{donor.eligibilityReason}</p>
        </div>

        {/* Métadonnées du donneur */}
        <dl className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-slate-600">
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Dernier don
            </dt>
            <dd className="font-semibold text-slate-800">
              {formatDateFr(donor.lastDonationDate)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              Téléphone
            </dt>
            <dd className="font-mono text-[11px] font-semibold text-slate-700">
              {donor.phone}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <Mail className="h-3.5 w-3.5 text-slate-400" />
              Email
            </dt>
            <dd className="truncate font-medium text-slate-700">{donor.email}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <Compass className="h-3.5 w-3.5 text-slate-400" />
              GPS
            </dt>
            <dd className="font-mono text-[11px] text-slate-500">
              {donor.coordinates.lat.toFixed(4)}, {donor.coordinates.lng.toFixed(4)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Actions : disponibilité + enregistrer un don */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          disabled={isUpdatingAvailability}
          onClick={() => onToggleAvailability(donor.id, !donor.isAvailable)}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
            donor.isAvailable
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          {isUpdatingAvailability ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Power className="h-3.5 w-3.5" />
          )}
          <span>{donor.isAvailable ? 'Disponible' : 'Indisponible'}</span>
        </button>

        <button
          type="button"
          disabled={!donor.isEligible}
          onClick={() => onSelectForDonation(donor)}
          title={
            donor.isEligible
              ? 'Préparer un enregistrement de don pour ce donneur'
              : donor.eligibilityReason
          }
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
        >
          <Droplet className="h-3.5 w-3.5" />
          <span>Enregistrer un don</span>
        </button>
      </div>
    </article>
  );
}
