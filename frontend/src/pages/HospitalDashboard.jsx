/**
 * @file HospitalDashboard.jsx
 * Page principale de l'Espace Hôpital : gestion des 28 hôpitaux tunisiens, alertes critiques
 * nationales, ajustement des stocks sanguins, diffusion d'alertes et assistant IA RAG.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { gql } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  Building2,
  MapPin,
  Filter,
  RefreshCw,
  AlertCircle,
  Droplets,
  Activity,
  Search,
  X,
  Compass,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { CriticalAlertsBanner } from '../components/hospital/CriticalAlertsBanner.jsx';
import { StockCard } from '../components/hospital/StockCard.jsx';
import { StockUpdateForm } from '../components/hospital/StockUpdateForm.jsx';
import { EmergencyAlertForm } from '../components/hospital/EmergencyAlertForm.jsx';
import { AiAssistantWidget } from '../components/hospital/AiAssistantWidget.jsx';
import { HospitalInsightsPanel } from '../components/hospital/HospitalInsightsPanel.jsx';
import {
  extractGraphQLErrorMessage,
  formatBloodGroup,
  getRegionInfo,
} from '../components/hospital/bloodGroupUtils.js';

const GET_HOSPITALS = gql`
  query GetHospitals($city: String) {
    hospitals(city: $city) {
      id
      name
      city
      address
      coordinates {
        lat
        lng
      }
      stocks {
        bloodGroup
        unitsAvailable
        criticalThreshold
        isCritical
        hospitalId
        hospitalName
      }
    }
  }
`;

const GET_CRITICAL_STOCKS = gql`
  query GetCriticalStocks {
    criticalStocks {
      hospitalId
      hospitalName
      bloodGroup
      unitsAvailable
      criticalThreshold
      isCritical
    }
  }
`;

const UPDATE_BLOOD_STOCK = gql`
  mutation UpdateBloodStock($input: UpdateBloodStockInput!) {
    updateBloodStock(input: $input) {
      hospitalId
      hospitalName
      bloodGroup
      unitsAvailable
      criticalThreshold
      isCritical
    }
  }
`;

const normalizeText = (value) =>
  (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function HospitalDashboard() {
  const [selectedCity, setSelectedCity] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [knownGovernorates, setKnownGovernorates] = useState([]);
  const [allHospitalsCache, setAllHospitalsCache] = useState([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState('');
  const [highlightedBloodGroup, setHighlightedBloodGroup] = useState(null);
  const [updatingGroup, setUpdatingGroup] = useState(null);
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);
  const [quickError, setQuickError] = useState(null);
  const [alertBloodGroup, setAlertBloodGroup] = useState(null);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);

  // Chargement des hôpitaux (filtré optionnellement par ville) et des stocks critiques nationaux
  const {
    data: hospitalsData,
    loading: hospitalsLoading,
    error: hospitalsError,
    refetch: refetchHospitals,
  } = useQuery(GET_HOSPITALS, {
    variables: selectedCity ? { city: selectedCity } : {},
  });

  const {
    data: criticalData,
    loading: criticalLoading,
    refetch: refetchCritical,
  } = useQuery(GET_CRITICAL_STOCKS);

  // Mutation de mise à jour des stocks avec rafraîchissement automatique des listes
  const [updateBloodStock, { loading: mutating }] = useMutation(
    UPDATE_BLOOD_STOCK,
    {
      refetchQueries: [
        {
          query: GET_HOSPITALS,
          variables: selectedCity ? { city: selectedCity } : {},
        },
        { query: GET_CRITICAL_STOCKS },
      ],
    }
  );

  const showToast = (message, subtext) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast({ message, subtext });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const hospitalsFromQuery = useMemo(
    () => hospitalsData?.hospitals ?? [],
    [hospitalsData]
  );

  // Mémoriser les 24 gouvernorats et le réseau complet dès le chargement initial
  useEffect(() => {
    if (!selectedCity && hospitalsFromQuery.length > 0) {
      setAllHospitalsCache(hospitalsFromQuery);
      const sorted = Array.from(
        new Set(hospitalsFromQuery.map((h) => h.city))
      ).sort((a, b) => a.localeCompare(b, 'fr'));
      setKnownGovernorates(sorted);
    }
  }, [hospitalsFromQuery, selectedCity]);

  // Filtrage intelligent en temps réel par nom d'hôpital ou gouvernorat
  const filteredHospitals = useMemo(() => {
    const q = normalizeText(searchQuery.trim());
    if (!q) return hospitalsFromQuery;

    return hospitalsFromQuery.filter(
      (h) =>
        normalizeText(h.name).includes(q) ||
        normalizeText(h.city).includes(q) ||
        normalizeText(h.address).includes(q)
    );
  }, [hospitalsFromQuery, searchQuery]);

  // Sélectionner automatiquement le premier hôpital disponible si besoin
  useEffect(() => {
    if (filteredHospitals.length === 0) {
      setSelectedHospitalId('');
      return;
    }

    const exists = filteredHospitals.some((h) => h.id === selectedHospitalId);
    if (!exists) {
      setSelectedHospitalId(filteredHospitals[0].id);
    }
  }, [filteredHospitals, selectedHospitalId]);

  const selectedHospital = useMemo(
    () => filteredHospitals.find((h) => h.id === selectedHospitalId) || null,
    [filteredHospitals, selectedHospitalId]
  );

  const hospitalStats = useMemo(() => {
    if (!selectedHospital) {
      return { totalUnits: 0, criticalCount: 0 };
    }
    return {
      totalUnits: selectedHospital.stocks.reduce(
        (sum, s) => sum + s.unitsAvailable,
        0
      ),
      criticalCount: selectedHospital.stocks.filter((s) => s.isCritical).length,
    };
  }, [selectedHospital]);

  const regionInfo = useMemo(
    () => (selectedHospital ? getRegionInfo(selectedHospital.city) : null),
    [selectedHospital]
  );

  const handleSelectCriticalAlert = (hospitalId, bloodGroup) => {
    setSelectedCity('');
    setSearchQuery('');
    setSelectedHospitalId(hospitalId);
    setHighlightedBloodGroup(bloodGroup);
    setAlertBloodGroup(bloodGroup);
    setQuickError(null);
    setFormError(null);
    setFormSuccess(null);
  };

  const handleQuickAdjust = async (bloodGroup, delta) => {
    if (!selectedHospital) return;
    setUpdatingGroup(bloodGroup);
    setQuickError(null);
    setFormError(null);
    setFormSuccess(null);

    try {
      const { data } = await updateBloodStock({
        variables: {
          input: {
            hospitalId: selectedHospital.id,
            bloodGroup,
            delta,
          },
        },
      });

      const updated = data.updateBloodStock;
      showToast(
        `${formatBloodGroup(updated.bloodGroup)} : ${updated.unitsAvailable} poche(s)`,
        `${selectedHospital.name} (${delta > 0 ? '+1' : '-1'}) • ${
          updated.isCritical ? 'Statut CRITIQUE' : 'Statut Normal'
        }`
      );
    } catch (err) {
      setQuickError(extractGraphQLErrorMessage(err));
    } finally {
      setUpdatingGroup(null);
    }
  };

  const handleFormDeltaSubmit = async (bloodGroup, delta) => {
    if (!selectedHospital) return;
    setFormError(null);
    setFormSuccess(null);
    setQuickError(null);

    try {
      const { data } = await updateBloodStock({
        variables: {
          input: {
            hospitalId: selectedHospital.id,
            bloodGroup,
            delta,
          },
        },
      });

      const updated = data.updateBloodStock;
      const summary = `${formatBloodGroup(updated.bloodGroup)} : ${
        updated.unitsAvailable
      } poche(s) (${updated.isCritical ? 'CRITIQUE' : 'Normal'})`;

      setFormSuccess(`Stock mis à jour — ${summary}.`);
      showToast(
        `Stock ${formatBloodGroup(updated.bloodGroup)} mis à jour`,
        `${selectedHospital.name} • ${updated.unitsAvailable} poche(s)`
      );
    } catch (err) {
      setFormError(extractGraphQLErrorMessage(err));
    }
  };

  const handleRefreshAll = async () => {
    setQuickError(null);
    await Promise.all([refetchHospitals(), refetchCritical()]);
    showToast('Données synchronisées', 'Stocks actualisés depuis Apollo Server');
  };

  const handleResetFilters = () => {
    setSelectedCity('');
    setSearchQuery('');
    setHighlightedBloodGroup(null);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Bandeau Alertes Critiques Nationales */}
      <CriticalAlertsBanner
        criticalStocks={criticalData?.criticalStocks}
        loading={criticalLoading}
        selectedHospitalId={selectedHospitalId}
        highlightedBloodGroup={highlightedBloodGroup}
        onSelectCriticalAlert={handleSelectCriticalAlert}
      />

      {/* Sélecteur National Intelligent */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          {/* Recherche rapide */}
          <div className="lg:col-span-4">
            <label
              htmlFor="hospital-search"
              className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              <Search className="h-3.5 w-3.5 text-[#E11D48]" />
              <span>Recherche rapide</span>
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="hospital-search"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setHighlightedBloodGroup(null);
                }}
                placeholder="Hôpital ou gouvernorat (ex: Sfax, Nicolle)..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-9 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Filtre par Gouvernorat (24 gouvernorats triés A-Z) */}
          <div className="lg:col-span-3">
            <label
              htmlFor="city-filter"
              className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              <Filter className="h-3.5 w-3.5 text-[#E11D48]" />
              <span>Gouvernorat / Ville</span>
            </label>
            <select
              id="city-filter"
              value={selectedCity}
              onChange={(e) => {
                setSelectedCity(e.target.value);
                setHighlightedBloodGroup(null);
                setQuickError(null);
                setFormError(null);
                setFormSuccess(null);
              }}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold text-slate-800 transition focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            >
              <option value="">
                Tous les gouvernorats ({knownGovernorates.length || 24})
              </option>
              {knownGovernorates.map((gov) => (
                <option key={gov} value={gov}>
                  {gov}
                </option>
              ))}
            </select>
          </div>

          {/* Sélecteur d'hôpital */}
          <div className="lg:col-span-4">
            <label
              htmlFor="hospital-selector"
              className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              <span className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#E11D48]" />
                <span>Centre hospitalier</span>
              </span>
              <span className="font-semibold lowercase text-slate-400">
                {filteredHospitals.length} résultat(s)
              </span>
            </label>
            <select
              id="hospital-selector"
              value={selectedHospitalId}
              onChange={(e) => {
                setSelectedHospitalId(e.target.value);
                setHighlightedBloodGroup(null);
                setQuickError(null);
                setFormError(null);
                setFormSuccess(null);
              }}
              disabled={filteredHospitals.length === 0}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-bold text-slate-900 transition focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15 disabled:opacity-60"
            >
              {filteredHospitals.length === 0 ? (
                <option value="">Aucun centre correspondant</option>
              ) : (
                filteredHospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} — {h.city}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Actualisation */}
          <div className="lg:col-span-1">
            <button
              type="button"
              onClick={handleRefreshAll}
              title="Actualiser les données GraphQL"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RefreshCw
                className={`h-4 w-4 ${hospitalsLoading ? 'animate-spin' : ''}`}
              />
              <span className="lg:hidden">Actualiser</span>
            </button>
          </div>
        </div>

        {/* Fiche Hôpital & 3 Mini-KPIs */}
        {selectedHospital && (
          <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-4 lg:grid-cols-12 lg:items-center">
            <div className="space-y-1.5 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
                  {selectedHospital.name}
                </h2>
                <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                  {selectedHospital.city}
                </span>
                {regionInfo && (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${regionInfo.badgeClass}`}
                  >
                    {regionInfo.name}
                  </span>
                )}
              </div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                <span>{selectedHospital.address}</span>
              </p>
            </div>

            {/* 3 Mini-KPIs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-6">
              <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Droplets className="h-3.5 w-3.5 text-[#E11D48]" />
                  Total poches
                </span>
                <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
                  {hospitalStats.totalUnits}
                </p>
              </div>

              <div
                className={`rounded-xl border px-3.5 py-2.5 ${
                  hospitalStats.criticalCount > 0
                    ? 'border-rose-200 bg-rose-50/70'
                    : 'border-emerald-200 bg-emerald-50/70'
                }`}
              >
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <Activity className="h-3.5 w-3.5" />
                  Groupes critiques
                </span>
                <p
                  className={`mt-1 text-xl font-extrabold tabular-nums ${
                    hospitalStats.criticalCount > 0
                      ? 'text-[#E11D48]'
                      : 'text-[#10B981]'
                  }`}
                >
                  {hospitalStats.criticalCount} / 8
                </p>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Compass className="h-3.5 w-3.5 text-slate-500" />
                  Coordonnées GPS
                </span>
                <p className="mt-1.5 font-mono text-xs font-semibold text-slate-700">
                  {selectedHospital.coordinates.lat.toFixed(4)},{' '}
                  {selectedHospital.coordinates.lng.toFixed(4)}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Erreur de connexion backend */}
      {hospitalsError && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D48]" />
          <div>
            <p className="font-bold">
              Impossible de joindre le serveur GraphQL (http://localhost:4000/graphql)
            </p>
            <p className="mt-0.5 text-xs text-rose-800">
              Vérifiez que le backend tourne (<code className="rounded bg-rose-100 px-1">cd backend && npm run dev</code>). Détail :{' '}
              {extractGraphQLErrorMessage(hospitalsError)}
            </p>
          </div>
        </div>
      )}

      {/* Erreur sur ajustement rapide (+1 / -1) */}
      {quickError && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 shadow-2xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D48]" />
            <div>
              <p className="font-bold">Opération refusée par le serveur GraphQL</p>
              <p className="mt-0.5 text-xs text-rose-800">{quickError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQuickError(null)}
            className="rounded-lg px-2.5 py-1 text-xs font-bold text-[#E11D48] hover:bg-rose-100"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Corps principal : Grille des 8 groupes sanguins + Assistant RAG + Panneaux d'action sticky */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_390px] xl:items-start">
        <div className="min-w-0 space-y-6">
          <div>
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900">
                  Inventaire des 8 Groupes Sanguins
                </h3>
                {highlightedBloodGroup && (
                  <button
                    type="button"
                    onClick={() => setHighlightedBloodGroup(null)}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-[#E11D48] hover:bg-rose-200"
                  >
                    <span>Focus : {formatBloodGroup(highlightedBloodGroup)}</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:inline text-xs font-medium text-slate-500">
                  Seuil dynamique (<code className="rounded bg-slate-200/70 px-1.5 py-0.5">isCritical</code>)
                </span>
                <button
                  type="button"
                  onClick={() => setIsAiModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
                >
                  <Sparkles className="h-3.5 w-3.5 text-rose-400" />
                  <span>SangFlow AI</span>
                </button>
              </div>
            </div>

            {hospitalsLoading && !selectedHospital ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-48 rounded-2xl border border-[#E2E8F0] bg-white p-4 animate-pulse"
                  />
                ))}
              </div>
            ) : selectedHospital ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {selectedHospital.stocks.map((stock) => (
                  <StockCard
                    key={stock.bloodGroup}
                    stock={stock}
                    onQuickAdjust={handleQuickAdjust}
                    isUpdating={mutating && updatingGroup === stock.bloodGroup}
                    isHighlighted={highlightedBloodGroup === stock.bloodGroup}
                    onPrepareAlert={(bg) => {
                      setAlertBloodGroup(bg);
                      setHighlightedBloodGroup(bg);
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  Aucun hôpital ne correspond à vos filtres actuels.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            )}
          </div>

          <HospitalInsightsPanel
            selectedHospital={selectedHospital}
            allHospitals={
              allHospitalsCache.length > 0 ? allHospitalsCache : hospitalsFromQuery
            }
            focusedBloodGroup={highlightedBloodGroup}
            onSelectHospital={(id) => {
              setSelectedCity('');
              setSearchQuery('');
              setSelectedHospitalId(id);
            }}
            onOpenAiModal={() => setIsAiModalOpen(true)}
          />
        </div>

        {/* Colonne latérale sticky sur grand écran */}
        <aside className="min-w-0 space-y-5 xl:sticky xl:top-24">
          <StockUpdateForm
            hospital={selectedHospital}
            preselectedBloodGroup={highlightedBloodGroup}
            onSubmitDelta={handleFormDeltaSubmit}
            loading={mutating && !updatingGroup}
            errorMessage={formError}
            successMessage={formSuccess}
            onClearFeedback={() => {
              setFormError(null);
              setFormSuccess(null);
            }}
          />

          <EmergencyAlertForm
            hospital={selectedHospital}
            preselectedBloodGroup={alertBloodGroup}
          />
        </aside>
      </div>

      {/* Modale & bouton flottant Assistant IA (RAG) */}
      <AiAssistantWidget
        hospital={selectedHospital}
        isOpen={isAiModalOpen}
        onOpen={() => setIsAiModalOpen(true)}
        onClose={() => setIsAiModalOpen(false)}
      />

      {/* Toast de confirmation discret */}
      {toast && (
        <div
          role="status"
          className="fixed top-20 right-5 z-50 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-lg shadow-slate-900/10"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="pr-2">
            <p className="text-xs font-extrabold text-slate-900">{toast.message}</p>
            <p className="text-[11px] font-medium text-slate-500">{toast.subtext}</p>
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
