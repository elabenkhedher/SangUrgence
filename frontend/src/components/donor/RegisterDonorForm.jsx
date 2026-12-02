/**
 * @file RegisterDonorForm.jsx
 * Formulaire d'inscription d'un nouveau donneur (mutation registerDonor) avec pré-remplissage
 * automatique des coordonnées GPS selon la ville choisie et date optionnelle du dernier don.
 */
import { useMemo, useState } from 'react';
import { useMutation } from '@apollo/client/react';
import {
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  BLOOD_GROUP_OPTIONS,
  extractGraphQLErrorMessage,
  formatBloodGroup,
} from '../hospital/bloodGroupUtils.js';
import { REGISTER_DONOR } from './donorQueries.js';

const getTodayLocalDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export function RegisterDonorForm({ hospitals, onDonorRegistered }) {
  const cityPresets = useMemo(() => {
    const map = new Map();
    for (const h of hospitals || []) {
      if (!map.has(h.city)) {
        map.set(h.city, h.coordinates);
      }
    }
    return Array.from(map.entries())
      .map(([city, coordinates]) => ({ city, coordinates }))
      .sort((a, b) => a.city.localeCompare(b.city, 'fr'));
  }, [hospitals]);

  const [fullName, setFullName] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O_NEG');
  const [city, setCity] = useState('Tunis');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [lat, setLat] = useState('36.8065');
  const [lng, setLng] = useState('10.1815');
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [registerDonor, { loading }] = useMutation(REGISTER_DONOR);

  const handleCityChange = (nextCity) => {
    setCity(nextCity);
    setFeedback(null);
    const preset = cityPresets.find(
      (item) => item.city.toLowerCase() === nextCity.trim().toLowerCase()
    );
    if (preset) {
      setLat(String(preset.coordinates.lat));
      setLng(String(preset.coordinates.lng));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const parsedLat = Number.parseFloat(lat);
    const parsedLng = Number.parseFloat(lng);

    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      setFeedback({
        type: 'error',
        message: 'Veuillez saisir des coordonnées GPS valides (latitude et longitude).',
      });
      return;
    }

    const isoLastDonation = lastDonationDate
      ? new Date(`${lastDonationDate}T00:00:00`).toISOString()
      : null;

    try {
      const { data } = await registerDonor({
        variables: {
          input: {
            fullName: fullName.trim(),
            bloodGroup,
            city: city.trim(),
            phone: phone.trim(),
            email: email.trim(),
            lat: parsedLat,
            lng: parsedLng,
            lastDonationDate: isoLastDonation,
            isAvailable,
          },
        },
      });

      const created = data.registerDonor;
      setFeedback({
        type: 'success',
        message: `${created.fullName} (${formatBloodGroup(
          created.bloodGroup
        )}, ${created.city}) inscrit avec succès — ${created.eligibilityReason}`,
      });

      setFullName('');
      setPhone('');
      setEmail('');
      setLastDonationDate('');
      setIsAvailable(true);

      onDonorRegistered?.(created);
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
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E11D48] text-white shadow-xs shadow-rose-500/20">
          <UserPlus className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            Inscrire un Nouveau Donneur
          </h3>
          <p className="text-xs text-slate-500">
            Appelle{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] font-semibold">
              registerDonor
            </code>{' '}
            &amp; calcule l&apos;éligibilité (56 j)
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <div>
          <label
            htmlFor="donor-fullname"
            className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Nom complet
          </label>
          <input
            id="donor-fullname"
            type="text"
            required
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setFeedback(null);
            }}
            placeholder="Ex : Sarra Ben Salem"
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="donor-blood-group"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Groupe sanguin
            </label>
            <select
              id="donor-blood-group"
              value={bloodGroup}
              onChange={(e) => {
                setBloodGroup(e.target.value);
                setFeedback(null);
              }}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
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
              htmlFor="donor-city"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Ville / Gouvernorat
            </label>
            <input
              id="donor-city"
              list="tunisian-cities-list"
              type="text"
              required
              value={city}
              onChange={(e) => handleCityChange(e.target.value)}
              placeholder="Ex : Tunis"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
            <datalist id="tunisian-cities-list">
              {cityPresets.map((item) => (
                <option key={item.city} value={item.city} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="donor-phone"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Téléphone
            </label>
            <input
              id="donor-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setFeedback(null);
              }}
              placeholder="+216 22 000 000"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>

          <div>
            <label
              htmlFor="donor-email"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Email
            </label>
            <input
              id="donor-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFeedback(null);
              }}
              placeholder="sarra@example.tn"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="donor-lat"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Latitude
            </label>
            <input
              id="donor-lat"
              type="number"
              step="any"
              required
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>
          <div>
            <label
              htmlFor="donor-lng"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Longitude
            </label>
            <input
              id="donor-lng"
              type="number"
              step="any"
              required
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
          <div>
            <label
              htmlFor="donor-last-donation"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              Dernier don (optionnel)
            </label>
            <input
              id="donor-last-donation"
              type="date"
              max={getTodayLocalDate()}
              value={lastDonationDate}
              onChange={(e) => {
                setLastDonationDate(e.target.value);
                setFeedback(null);
              }}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#E11D48] focus:ring-[#E11D48]"
            />
            <span>Disponible immédiatement</span>
          </label>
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
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-4 py-2.5 text-sm font-bold text-white shadow-xs shadow-rose-500/20 transition hover:bg-rose-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          <span>Inscrire le donneur</span>
        </button>
      </form>
    </section>
  );
}
