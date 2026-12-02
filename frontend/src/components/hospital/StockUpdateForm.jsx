/**
 * @file StockUpdateForm.jsx
 * Formulaire d'ajustement manuel d'un stock sanguin (+ Ajouter / - Retirer)
 * relié à la mutation GraphQL updateBloodStock.
 */
import { useEffect, useState } from 'react';
import { PackagePlus, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { BLOOD_GROUP_OPTIONS, formatBloodGroup } from './bloodGroupUtils.js';

export function StockUpdateForm({
  hospital,
  preselectedBloodGroup,
  onSubmitDelta,
  loading,
  errorMessage,
  successMessage,
  onClearFeedback,
}) {
  const [bloodGroup, setBloodGroup] = useState('O_NEG');
  const [operation, setOperation] = useState('ADD');
  const [quantity, setQuantity] = useState('1');

  useEffect(() => {
    if (preselectedBloodGroup) {
      setBloodGroup(preselectedBloodGroup);
    }
  }, [preselectedBloodGroup]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsedQty = Number.parseInt(quantity, 10);
    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      return;
    }

    const delta = operation === 'REMOVE' ? -parsedQty : parsedQty;
    await onSubmitDelta(bloodGroup, delta);
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          <PackagePlus className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-slate-900">
            Ajuster un Stock Sanguin
          </h3>
          <p className="truncate text-xs text-slate-500">
            <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">updateBloodStock</code>
            {hospital ? ` • ${hospital.name}` : ''}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="stock-blood-group"
            className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Groupe sanguin
          </label>
          <select
            id="stock-blood-group"
            value={bloodGroup}
            onChange={(e) => {
              setBloodGroup(e.target.value);
              onClearFeedback?.();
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Opération
            </span>
            <div className="grid grid-cols-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              <button
                type="button"
                onClick={() => {
                  setOperation('ADD');
                  onClearFeedback?.();
                }}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  operation === 'ADD'
                    ? 'bg-[#10B981] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                + Ajouter
              </button>
              <button
                type="button"
                onClick={() => {
                  setOperation('REMOVE');
                  onClearFeedback?.();
                }}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  operation === 'REMOVE'
                    ? 'bg-[#E11D48] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                - Retirer
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="stock-quantity"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Quantité
            </label>
            <input
              id="stock-quantity"
              type="number"
              min="1"
              step="1"
              required
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value);
                onClearFeedback?.();
              }}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm font-bold text-slate-900 transition focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>
        </div>

        {errorMessage && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
            <div>
              <p className="font-bold">Opération refusée par le serveur</p>
              <p className="mt-0.5 leading-relaxed text-rose-800">{errorMessage}</p>
            </div>
          </div>
        )}

        {successMessage && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            <p className="font-medium leading-relaxed">{successMessage}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !hospital}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>
            {operation === 'ADD' ? 'Ajouter' : 'Retirer'} {quantity || 0} poche(s){' '}
            {formatBloodGroup(bloodGroup)}
          </span>
        </button>
      </form>
    </section>
  );
}
