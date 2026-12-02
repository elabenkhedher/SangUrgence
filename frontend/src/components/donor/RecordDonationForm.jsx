/**
 * @file RecordDonationForm.jsx
 * Formulaire permettant de valider un don (mutation recordDonation) : met à jour la date
 * du dernier don, crédite le stock de l'hôpital et invalide le cache Apollo hospitalier.
 */
import { useEffect, useState } from 'react';
import { useMutation } from '@apollo/client/react';
import {
  HeartHandshake,
  CheckCircle2,
  AlertCircle,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import {
  extractGraphQLErrorMessage,
  formatBloodGroup,
} from '../hospital/bloodGroupUtils.js';
import { RECORD_DONATION } from './donorQueries.js';

export function RecordDonationForm({
  donors,
  hospitals,
  selectedDonorId,
  selectedHospitalId,
  onSelectDonorId,
  onSelectHospitalId,
  onDonationRecorded,
}) {
  const [units, setUnits] = useState('1');
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setFeedback(null);
  }, [selectedDonorId, selectedHospitalId]);

  const activeDonor = donors.find((d) => d.id === selectedDonorId) || null;

  const [recordDonation, { loading }] = useMutation(RECORD_DONATION, {
    update(cache) {
      // Invalider le cache hospitalier afin que la Vue Hôpital recharge les stocks mis à jour
      cache.evict({ fieldName: 'hospitals' });
      cache.evict({ fieldName: 'hospital' });
      cache.evict({ fieldName: 'criticalStocks' });
      cache.gc();
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDonorId || !selectedHospitalId) return;

    const parsedUnits = Number.parseInt(units, 10);
    if (!Number.isInteger(parsedUnits) || parsedUnits <= 0) return;

    setFeedback(null);

    try {
      const { data } = await recordDonation({
        variables: {
          donorId: selectedDonorId,
          hospitalId: selectedHospitalId,
          units: parsedUnits,
        },
      });

      const updatedDonor = data.recordDonation;
      const targetHospital = hospitals.find((h) => h.id === selectedHospitalId);

      setFeedback({
        type: 'success',
        message: `Don validé : ${updatedDonor.fullName} (+${parsedUnits} poche(s) ${formatBloodGroup(
          updatedDonor.bloodGroup
        )} ajoutée(s) à ${targetHospital?.name || selectedHospitalId}).`,
      });

      onDonationRecorded?.(updatedDonor, targetHospital, parsedUnits);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractGraphQLErrorMessage(err),
      });
    }
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
          <HeartHandshake className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            Enregistrer un Don de Sang
          </h3>
          <p className="text-xs text-slate-500">
            <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] font-semibold">
              recordDonation
            </code>{' '}
            → incrémente le stock hôpital
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <div>
          <label
            htmlFor="donation-donor-select"
            className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Donneur
          </label>
          <select
            id="donation-donor-select"
            value={selectedDonorId}
            onChange={(e) => onSelectDonorId(e.target.value)}
            required
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
          >
            {donors.length === 0 ? (
              <option value="">Aucun donneur disponible</option>
            ) : (
              donors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName} ({formatBloodGroup(d.bloodGroup)}, {d.city}) —{' '}
                  {d.isEligible ? 'Éligible' : 'Non éligible (<56j)'}
                </option>
              ))
            )}
          </select>
        </div>

        {activeDonor && !activeDonor.isEligible && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="font-medium leading-relaxed">
              {activeDonor.eligibilityReason}
            </p>
          </div>
        )}

        <div>
          <label
            htmlFor="donation-hospital-select"
            className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Hôpital destinataire
          </label>
          <select
            id="donation-hospital-select"
            value={selectedHospitalId}
            onChange={(e) => onSelectHospitalId(e.target.value)}
            required
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-sm font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
          >
            {hospitals.length === 0 ? (
              <option value="">Chargement des hôpitaux...</option>
            ) : (
              hospitals.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} — {h.city}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label
            htmlFor="donation-units"
            className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Quantité (poches)
          </label>
          <input
            id="donation-units"
            type="number"
            min="1"
            step="1"
            required
            value={units}
            onChange={(e) => {
              setUnits(e.target.value);
              setFeedback(null);
            }}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
          />
        </div>

        {feedback && (
          <div
            className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
            )}
            <p className="font-medium leading-relaxed">{feedback.message}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !selectedDonorId || !selectedHospitalId}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <HeartHandshake className="h-4 w-4" />
          )}
          <span>Valider le don et créditer le stock</span>
        </button>
      </form>
    </section>
  );
}
