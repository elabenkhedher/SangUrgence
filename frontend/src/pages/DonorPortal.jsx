/**
 * @file DonorPortal.jsx
 * Page principale de l'Espace Donneur : affiche le flux temps réel des alertes,
 * l'annuaire des donneurs filtrable avec leur éligibilité (56 j) et les formulaires de don/inscription.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import {
  Users,
  ShieldCheck,
  Radio,
  Search,
  Filter,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Siren,
} from 'lucide-react';
import {
  BLOOD_GROUP_OPTIONS,
  extractGraphQLErrorMessage,
  formatBloodGroup,
} from '../components/hospital/bloodGroupUtils.js';
import {
  GET_DONORS,
  GET_HOSPITALS_FOR_DONOR,
  UPDATE_DONOR_AVAILABILITY,
  normalizeSearchText,
} from '../components/donor/donorQueries.js';
import { DonorCard } from '../components/donor/DonorCard.jsx';
import { LiveAlertsFeed } from '../components/donor/LiveAlertsFeed.jsx';
import { RegisterDonorForm } from '../components/donor/RegisterDonorForm.jsx';
import { RecordDonationForm } from '../components/donor/RecordDonationForm.jsx';

export function DonorPortal() {
  const apolloClient = useApolloClient();

  const [bloodGroupFilter, setBloodGroupFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [onlyEligibleOnly, setOnlyEligibleOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedDonorId, setSelectedDonorId] = useState('');
  const [selectedHospitalId, setSelectedHospitalId] = useState('');
  const [updatingDonorId, setUpdatingDonorId] = useState(null);
  const [availabilityError, setAvailabilityError] = useState(null);

  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);
  const donationPanelRef = useRef(null);

  const showToast = (message, subtext, variant = 'success') => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast({ message, subtext, variant });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const donorVariables = useMemo(() => {
    const vars = {};
    if (bloodGroupFilter) vars.bloodGroup = bloodGroupFilter;
    if (onlyEligibleOnly) vars.onlyEligible = true;
    if (cityFilter.trim()) vars.city = cityFilter.trim();
    return vars;
  }, [bloodGroupFilter, onlyEligibleOnly, cityFilter]);

  // Requête principale des donneurs (filtrage côté serveur + revalidation réseau)
  const {
    data: donorsData,
    loading: donorsLoading,
    error: donorsError,
    refetch: refetchDonors,
  } = useQuery(GET_DONORS, {
    variables: donorVariables,
    fetchPolicy: 'cache-and-network',
  });

  // Liste des hôpitaux pour les filtres par ville et le formulaire d'enregistrement de don
  const { data: hospitalsData } = useQuery(GET_HOSPITALS_FOR_DONOR);

  const [updateDonorAvailability] = useMutation(UPDATE_DONOR_AVAILABILITY);

  const hospitals = useMemo(
    () => hospitalsData?.hospitals ?? [],
    [hospitalsData]
  );

  const donorsFromQuery = useMemo(
    () => donorsData?.donors ?? [],
    [donorsData]
  );

  const knownCities = useMemo(() => {
    const set = new Set();
    for (const h of hospitals) set.add(h.city);
    for (const d of donorsFromQuery) set.add(d.city);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [hospitals, donorsFromQuery]);

  const filteredDonors = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    if (!q) return donorsFromQuery;
    return donorsFromQuery.filter(
      (d) =>
        normalizeSearchText(d.fullName).includes(q) ||
        normalizeSearchText(d.city).includes(q) ||
        normalizeSearchText(d.phone).includes(q) ||
        normalizeSearchText(d.email).includes(q)
    );
  }, [donorsFromQuery, searchQuery]);

  // Sélectionner un hôpital par défaut pour le formulaire de don
  useEffect(() => {
    if (!selectedHospitalId && hospitals.length > 0) {
      setSelectedHospitalId(hospitals[0].id);
    }
  }, [hospitals, selectedHospitalId]);

  // Sélectionner un donneur éligible par défaut pour le formulaire de don
  useEffect(() => {
    if (donorsFromQuery.length === 0) return;
    const stillExists = donorsFromQuery.some((d) => d.id === selectedDonorId);
    if (!stillExists) {
      const firstEligible = donorsFromQuery.find((d) => d.isEligible);
      setSelectedDonorId((firstEligible || donorsFromQuery[0]).id);
    }
  }, [donorsFromQuery, selectedDonorId]);

  const stats = useMemo(() => {
    const total = filteredDonors.length;
    const eligible = filteredDonors.filter((d) => d.isEligible).length;
    const available = filteredDonors.filter((d) => d.isAvailable).length;
    return { total, eligible, available };
  }, [filteredDonors]);

  const refreshAlertsAndDonors = async () => {
    await Promise.all([
      refetchDonors(),
      apolloClient.refetchQueries({ include: ['GetAlerts'] }),
    ]);
  };

  const handleToggleAvailability = async (donorId, nextAvailable) => {
    setUpdatingDonorId(donorId);
    setAvailabilityError(null);
    try {
      const { data } = await updateDonorAvailability({
        variables: { donorId, isAvailable: nextAvailable },
      });
      const updated = data.updateDonorAvailability;
      await apolloClient.refetchQueries({ include: ['GetAlerts'] });
      showToast(
        `${updated.fullName} : ${
          updated.isAvailable ? 'Disponible' : 'Indisponible'
        }`,
        'Disponibilité mise à jour dans SQLite'
      );
    } catch (err) {
      setAvailabilityError(extractGraphQLErrorMessage(err));
    } finally {
      setUpdatingDonorId(null);
    }
  };

  const handleSelectDonorForDonation = (donor) => {
    setSelectedDonorId(donor.id);
    // Privilégier un hôpital de la même ville si disponible
    const sameCityHospital = hospitals.find(
      (h) => normalizeSearchText(h.city) === normalizeSearchText(donor.city)
    );
    if (sameCityHospital) {
      setSelectedHospitalId(sameCityHospital.id);
    }
    donationPanelRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  const handleSelectDonorForAlert = (donorId, hospitalId) => {
    if (donorId) setSelectedDonorId(donorId);
    if (hospitalId) setSelectedHospitalId(hospitalId);
    donationPanelRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  const handleAlertReceived = (alert) => {
    showToast(
      `Nouvelle alerte ${formatBloodGroup(alert.bloodGroup)} — ${
        alert.hospital?.name || 'Hôpital'
      }`,
      `${alert.unitsNeeded} poche(s) requise(s) (${alert.urgency}) • ${
        alert.matchingDonors?.length || 0
      } donneur(s) compatible(s)`,
      'alert'
    );
  };

  const handleResetFilters = () => {
    setBloodGroupFilter('');
    setCityFilter('');
    setOnlyEligibleOnly(false);
    setSearchQuery('');
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Flux temps réel des alertes (useQuery alerts + useSubscription bloodAlertCreated) */}
      <LiveAlertsFeed
        cities={knownCities}
        onAlertReceived={handleAlertReceived}
        onSelectDonorForAlert={handleSelectDonorForAlert}
      />

      {/* Corps principal : Annuaire Donneurs + Formulaires latéraux */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <div className="min-w-0 space-y-5">
          {/* Barre de filtres + Mini-KPIs */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Réseau des Donneurs &amp; Éligibilité (56 jours)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Filtrez par groupe sanguin, ville ou éligibilité médicale CNTS
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-slate-700 tabular-nums">
                  {stats.total} donneur(s)
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 tabular-nums">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
                  {stats.eligible} éligible(s)
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 tabular-nums">
                  <Radio className="h-3.5 w-3.5" />
                  {stats.available} disponible(s)
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
              {/* Recherche texte */}
              <div className="lg:col-span-4">
                <label
                  htmlFor="donor-search"
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
                >
                  Recherche rapide
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="donor-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nom, ville, téléphone..."
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Effacer la recherche"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Filtre groupe sanguin */}
              <div className="lg:col-span-3">
                <label
                  htmlFor="donor-filter-group"
                  className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500"
                >
                  <Filter className="h-3 w-3 text-[#E11D48]" />
                  Groupe sanguin
                </label>
                <select
                  id="donor-filter-group"
                  value={bloodGroupFilter}
                  onChange={(e) => setBloodGroupFilter(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                >
                  <option value="">Tous les groupes</option>
                  {BLOOD_GROUP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} ({opt.value})
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtre ville */}
              <div className="lg:col-span-3">
                <label
                  htmlFor="donor-filter-city"
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
                >
                  Ville
                </label>
                <select
                  id="donor-filter-city"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-slate-800 focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                >
                  <option value="">Toutes les villes</option>
                  {knownCities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Bouton rafraîchir */}
              <div className="lg:col-span-2">
                <button
                  type="button"
                  onClick={refreshAlertsAndDonors}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${donorsLoading ? 'animate-spin' : ''}`}
                  />
                  <span>Actualiser</span>
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={onlyEligibleOnly}
                  onChange={(e) => setOnlyEligibleOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#E11D48] focus:ring-[#E11D48]"
                />
                <span>Afficher uniquement les donneurs éligibles (≥ 56 jours)</span>
              </label>

              {(bloodGroupFilter || cityFilter || onlyEligibleOnly || searchQuery) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-bold text-[#E11D48] hover:underline"
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          </section>

          {/* Erreurs réseau / mutation */}
          {(donorsError || availabilityError) && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
              <div>
                <p className="font-bold">Erreur GraphQL Donneurs</p>
                <p className="mt-0.5">
                  {availabilityError || extractGraphQLErrorMessage(donorsError)}
                </p>
              </div>
            </div>
          )}

          {/* Grille des donneurs */}
          {donorsLoading && filteredDonors.length === 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-56 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white"
                />
              ))}
            </div>
          ) : filteredDonors.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white p-10 text-center">
              <p className="text-sm font-bold text-slate-700">
                Aucun donneur ne correspond aux filtres sélectionnés.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-3 inline-flex items-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredDonors.map((donor) => (
                <DonorCard
                  key={donor.id}
                  donor={donor}
                  isUpdatingAvailability={updatingDonorId === donor.id}
                  isSelectedForDonation={donor.id === selectedDonorId}
                  onToggleAvailability={handleToggleAvailability}
                  onSelectForDonation={handleSelectDonorForDonation}
                />
              ))}
            </div>
          )}
        </div>

        {/* Colonne latérale sticky : Enregistrer un don + Inscrire un donneur */}
        <aside ref={donationPanelRef} className="min-w-0 space-y-5 xl:sticky xl:top-24">
          <RecordDonationForm
            donors={donorsFromQuery}
            hospitals={hospitals}
            selectedDonorId={selectedDonorId}
            selectedHospitalId={selectedHospitalId}
            onSelectDonorId={setSelectedDonorId}
            onSelectHospitalId={setSelectedHospitalId}
            onDonationRecorded={async (donor, hospital, units) => {
              await refreshAlertsAndDonors();
              showToast(
                `Don enregistré (${donor.fullName})`,
                `+${units} poche(s) ${formatBloodGroup(donor.bloodGroup)} ajoutée(s) à ${
                  hospital?.name || 'l’hôpital'
                }`
              );
            }}
          />

          <RegisterDonorForm
            hospitals={hospitals}
            onDonorRegistered={async (created) => {
              await refreshAlertsAndDonors();
              setSelectedDonorId(created.id);
              showToast(
                `${created.fullName} inscrit`,
                `${formatBloodGroup(created.bloodGroup)} • ${created.city}`
              );
            }}
          />
        </aside>
      </div>

      {/* Toast discret de confirmation ou d'alerte temps réel */}
      {toast && (
        <div
          role="status"
          className={`fixed top-20 right-5 z-50 flex max-w-sm items-center gap-3 rounded-2xl border bg-white px-4 py-3 shadow-lg shadow-slate-900/10 ${
            toast.variant === 'alert' ? 'border-rose-300' : 'border-emerald-200'
          }`}
        >
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              toast.variant === 'alert'
                ? 'bg-rose-50 text-[#E11D48]'
                : 'bg-emerald-50 text-[#10B981]'
            }`}
          >
            {toast.variant === 'alert' ? (
              <Siren className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 pr-2">
            <p className="truncate text-xs font-extrabold text-slate-900">
              {toast.message}
            </p>
            <p className="truncate text-[11px] font-medium text-slate-500">
              {toast.subtext}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fermer la notification"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
