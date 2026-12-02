/**
 * @file EmergencyAlertForm.jsx
 * Formulaire de diffusion d'une alerte d'urgence depuis l'Espace Hôpital :
 * appelle la mutation createBloodAlert qui enregistre l'alerte et la publie sur WebSocket.
 */
import { useEffect, useState } from 'react';
import { gql } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import { Siren, Info, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import {
  BLOOD_GROUP_OPTIONS,
  URGENCY_OPTIONS,
  extractGraphQLErrorMessage,
  formatBloodGroup,
} from './bloodGroupUtils.js';

// Mutation prête pour l'intégration du module alerts (Binôme 2)
const CREATE_BLOOD_ALERT = gql`
  mutation CreateBloodAlert($input: CreateBloodAlertInput!) {
    createBloodAlert(input: $input) {
      id
      bloodGroup
      unitsNeeded
      urgency
      status
    }
  }
`;

export function EmergencyAlertForm({ hospital, preselectedBloodGroup }) {
  const [bloodGroup, setBloodGroup] = useState('O_NEG');
  const [unitsNeeded, setUnitsNeeded] = useState('3');
  const [urgency, setUrgency] = useState('CRITICAL');
  const [statusNotice, setStatusNotice] = useState(null);

  useEffect(() => {
    if (preselectedBloodGroup) {
      setBloodGroup(preselectedBloodGroup);
      setStatusNotice(null);
    }
  }, [preselectedBloodGroup]);

  const [createBloodAlert, { loading }] = useMutation(CREATE_BLOOD_ALERT);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!hospital) return;

    const parsedUnits = Number.parseInt(unitsNeeded, 10);
    if (!Number.isInteger(parsedUnits) || parsedUnits <= 0) return;

    setStatusNotice(null);

    try {
      const { data } = await createBloodAlert({
        variables: {
          input: {
            hospitalId: hospital.id,
            bloodGroup,
            unitsNeeded: parsedUnits,
            urgency,
          },
        },
      });

      setStatusNotice({
        type: 'success',
        title: 'Alerte diffusée aux donneurs compatibles',
        message: `Alerte ${formatBloodGroup(
          data.createBloodAlert.bloodGroup
        )} (${data.createBloodAlert.unitsNeeded} poches, niveau ${
          data.createBloodAlert.urgency
        }) créée avec succès.`,
      });
    } catch (err) {
      const rawMessage = extractGraphQLErrorMessage(err);
      const isModuleMissing =
        rawMessage.includes('createBloodAlert') ||
        rawMessage.includes('CreateBloodAlertInput') ||
        rawMessage.includes('Unknown type') ||
        rawMessage.includes('Cannot query field');

      if (isModuleMissing) {
        setStatusNotice({
          type: 'pending_module',
          title: 'Service d’alertes temporairement indisponible',
          message: `La demande d’alerte pour ${hospital.name} (${formatBloodGroup(
            bloodGroup
          )}, ${parsedUnits} poches, niveau ${urgency}) n’a pas pu être diffusée. Vérifiez que le service GraphQL d’alertes est actif.`,
        });
      } else {
        setStatusNotice({
          type: 'error',
          title: "Impossible de déclencher l'alerte",
          message: rawMessage,
        });
      }
    }
  };

  return (
    <section className="rounded-2xl border border-rose-200/90 bg-white p-5 shadow-2xs">
      <div className="flex items-center gap-3 border-b border-rose-100 pb-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E11D48] text-white shadow-xs shadow-rose-500/25">
          <Siren className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            Déclencher une Alerte d&apos;Urgence
          </h3>
          <p className="text-xs text-slate-500">
            Diffusion temps réel via{' '}
            <code className="rounded bg-rose-50 px-1 py-0.5 text-[11px] font-semibold text-[#E11D48]">
              createBloodAlert
            </code>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="alert-blood-group"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Groupe requis
            </label>
            <select
              id="alert-blood-group"
              value={bloodGroup}
              onChange={(e) => {
                setBloodGroup(e.target.value);
                setStatusNotice(null);
              }}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold text-slate-800 transition focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            >
              {BLOOD_GROUP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.value})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="alert-units-needed"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Quantité (poches)
            </label>
            <input
              id="alert-units-needed"
              type="number"
              min="1"
              step="1"
              required
              value={unitsNeeded}
              onChange={(e) => {
                setUnitsNeeded(e.target.value);
                setStatusNotice(null);
              }}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-bold text-slate-900 transition focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Niveau d&apos;urgence
          </span>
          <div className="grid grid-cols-3 gap-2">
            {URGENCY_OPTIONS.map((opt) => {
              const active = urgency === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setUrgency(opt.value);
                    setStatusNotice(null);
                  }}
                  className={`rounded-xl border px-2.5 py-2 text-center text-xs font-bold transition ${
                    active
                      ? opt.value === 'CRITICAL'
                        ? 'border-[#E11D48] bg-[#E11D48] text-white shadow-2xs'
                        : opt.value === 'URGENT'
                        ? 'border-amber-500 bg-amber-500 text-white shadow-2xs'
                        : 'border-sky-600 bg-sky-600 text-white shadow-2xs'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {statusNotice && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
              statusNotice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : statusNotice.type === 'pending_module'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            {statusNotice.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            ) : statusNotice.type === 'pending_module' ? (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
            )}
            <div>
              <p className="font-bold">{statusNotice.title}</p>
              <p className="mt-0.5 leading-relaxed">{statusNotice.message}</p>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !hospital}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-4 py-2.5 text-sm font-bold text-white shadow-xs shadow-rose-500/20 transition hover:bg-rose-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Siren className="h-4 w-4" />
          )}
          <span>Diffuser l&apos;Alerte d&apos;Urgence</span>
        </button>
      </form>
    </section>
  );
}
