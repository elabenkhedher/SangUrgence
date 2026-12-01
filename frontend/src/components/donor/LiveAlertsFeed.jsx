import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useSubscription } from '@apollo/client/react';
import {
  Siren,
  Radio,
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Loader2,
  AlertCircle,
  Droplet,
  Volume2,
  VolumeX,
  BellRing,
} from 'lucide-react';
import {
  BLOOD_GROUP_OPTIONS,
  extractGraphQLErrorMessage,
  formatBloodGroup,
} from '../hospital/bloodGroupUtils.js';
import {
  BLOOD_ALERT_CREATED_SUBSCRIPTION,
  GET_ALERTS,
  UPDATE_ALERT_STATUS,
  formatDateTimeFr,
  normalizeSearchText,
} from './donorQueries.js';
import {
  getAudioContextState,
  playAlertSound,
  unlockAlertAudio,
} from './alertSound.js';

const FLASH_DURATION_MS = 7000;

const URGENCY_STYLES = {
  CRITICAL: {
    label: 'Critique',
    badge: 'bg-[#E11D48] text-white',
    card: 'border-rose-200 bg-gradient-to-br from-rose-50/80 to-white',
  },
  URGENT: {
    label: 'Urgente',
    badge: 'bg-amber-500 text-white',
    card: 'border-amber-200 bg-gradient-to-br from-amber-50/70 to-white',
  },
  NORMAL: {
    label: 'Normale',
    badge: 'bg-sky-600 text-white',
    card: 'border-sky-200 bg-gradient-to-br from-sky-50/50 to-white',
  },
};

const STATUS_BADGES = {
  OPEN: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  RESOLVED: 'border-slate-200 bg-slate-100 text-slate-700',
  CANCELLED: 'border-rose-200 bg-rose-50 text-rose-800',
};

export function LiveAlertsFeed({
  cities,
  onAlertReceived,
  onSelectDonorForAlert,
}) {
  const [statusFilter, setStatusFilter] = useState('OPEN');
  const [subBloodGroup, setSubBloodGroup] = useState('');
  const [subCity, setSubCity] = useState('');
  const [realtimeBuffer, setRealtimeBuffer] = useState([]);
  const [realtimeIds, setRealtimeIds] = useState(() => new Set());
  const [flashingIds, setFlashingIds] = useState(() => new Set());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [audioState, setAudioState] = useState(() => getAudioContextState());
  const [updatingAlertId, setUpdatingAlertId] = useState(null);
  const [statusError, setStatusError] = useState(null);

  const soundEnabledRef = useRef(soundEnabled);
  const flashTimersRef = useRef(new Map());

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Débloquer l'AudioContext dès la première interaction utilisateur dans l'onglet
  useEffect(() => {
    if (audioState === 'running' || audioState === 'unsupported') return;

    const handleFirstGesture = async () => {
      const nextState = await unlockAlertAudio();
      setAudioState(nextState);
    };

    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [audioState]);

  // Nettoyage des minuteurs de clignotement au démontage
  useEffect(() => {
    const timers = flashTimersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const triggerAlertFlash = (alertId) => {
    const existingTimer = flashTimersRef.current.get(alertId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    setFlashingIds((prev) => {
      const next = new Set(prev);
      next.add(alertId);
      return next;
    });

    const timerId = setTimeout(() => {
      flashTimersRef.current.delete(alertId);
      setFlashingIds((prev) => {
        if (!prev.has(alertId)) return prev;
        const next = new Set(prev);
        next.delete(alertId);
        return next;
      });
    }, FLASH_DURATION_MS);

    flashTimersRef.current.set(alertId, timerId);
  };

  const handleToggleSound = async () => {
    try {
      if (!soundEnabled) {
        setSoundEnabled(true);
        const nextState = await unlockAlertAudio();
        setAudioState(nextState);
        if (nextState === 'running') {
          await playAlertSound('NORMAL');
        }
        return;
      }

      if (audioState === 'suspended') {
        const nextState = await unlockAlertAudio();
        setAudioState(nextState);
        if (nextState === 'running') {
          await playAlertSound('NORMAL');
        }
        return;
      }

      setSoundEnabled(false);
    } catch {
      // Protéger contre les restrictions audio du navigateur
    }
  };

  const handleTestSound = async () => {
    try {
      const nextState = await unlockAlertAudio();
      setAudioState(nextState);
      const result = await playAlertSound('CRITICAL');
      if (result?.state) {
        setAudioState(result.state);
      }
    } catch {
      // Protéger contre les restrictions audio du navigateur
    }
  };

  const {
    data: alertsData,
    loading: alertsLoading,
    error: alertsError,
    refetch: refetchAlerts,
  } = useQuery(GET_ALERTS, {
    variables: statusFilter ? { status: statusFilter } : {},
    fetchPolicy: 'cache-and-network',
  });

  const subscriptionVariables = useMemo(() => {
    const vars = {};
    if (subBloodGroup) vars.bloodGroup = subBloodGroup;
    if (subCity.trim()) vars.city = subCity.trim();
    return vars;
  }, [subBloodGroup, subCity]);

  const { error: subError, restart: restartSubscription } = useSubscription(
    BLOOD_ALERT_CREATED_SUBSCRIPTION,
    {
      variables: subscriptionVariables,
      onData({ data }) {
        const incoming = data?.data?.bloodAlertCreated;
        if (!incoming) return;

        setRealtimeIds((prev) => {
          const next = new Set(prev);
          next.add(incoming.id);
          return next;
        });

        triggerAlertFlash(incoming.id);

        if (soundEnabledRef.current) {
          try {
            playAlertSound(incoming.urgency)
              .then((result) => {
                if (result?.state) {
                  setAudioState(result.state);
                }
              })
              .catch(() => {});
          } catch {
            // Ignorer si l'autoplay audio est bloqué par le navigateur
          }
        }

        setRealtimeBuffer((prev) => [
          incoming,
          ...prev.filter((item) => item.id !== incoming.id),
        ]);

        onAlertReceived?.(incoming);
      },
    }
  );

  const [updateAlertStatus] = useMutation(UPDATE_ALERT_STATUS);

  const handleStatusChange = async (alertId, nextStatus) => {
    setUpdatingAlertId(alertId);
    setStatusError(null);
    try {
      await updateAlertStatus({
        variables: { alertId, status: nextStatus },
      });
      const existingTimer = flashTimersRef.current.get(alertId);
      if (existingTimer) {
        clearTimeout(existingTimer);
        flashTimersRef.current.delete(alertId);
      }
      setFlashingIds((prev) => {
        if (!prev.has(alertId)) return prev;
        const next = new Set(prev);
        next.delete(alertId);
        return next;
      });
      setRealtimeBuffer((prev) =>
        prev.map((a) => (a.id === alertId ? { ...a, status: nextStatus } : a))
      );
      await refetchAlerts();
    } catch (err) {
      setStatusError(extractGraphQLErrorMessage(err));
    } finally {
      setUpdatingAlertId(null);
    }
  };

  const displayedAlerts = useMemo(() => {
    const serverAlerts = alertsData?.alerts ?? [];
    const byId = new Map();

    // Les données serveur priment lorsqu'elles sont déjà synchronisées
    for (const alert of serverAlerts) {
      byId.set(alert.id, alert);
    }

    // Ajouter en tête les alertes reçues à l'instant via WebSocket si pas encore dans le cache serveur
    const merged = [];
    for (const rtAlert of realtimeBuffer) {
      if (!byId.has(rtAlert.id)) {
        merged.push(rtAlert);
      }
    }
    merged.push(...serverAlerts);

    return merged.filter((alert) => {
      if (statusFilter && alert.status !== statusFilter) return false;
      if (subBloodGroup && alert.bloodGroup !== subBloodGroup) return false;
      if (subCity.trim()) {
        if (
          normalizeSearchText(alert.hospital?.city) !==
          normalizeSearchText(subCity)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [alertsData, realtimeBuffer, statusFilter, subBloodGroup, subCity]);

  return (
    <section className="rounded-2xl border border-rose-200/90 bg-white shadow-xs overflow-hidden">
      {/* En-tête Temps Réel WebSocket */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100 bg-gradient-to-r from-rose-50/90 via-rose-50/40 to-white px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E11D48] text-white shadow-xs shadow-rose-500/25">
            <Siren className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-rose-950">
                Alertes d&apos;Urgence en Temps Réel
              </h2>
              {subError ? (
                <button
                  type="button"
                  onClick={() => restartSubscription()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-[#E11D48] hover:bg-rose-200"
                >
                  <AlertCircle className="h-3 w-3" />
                  WS déconnecté — Reconnecter
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
                  </span>
                  <Radio className="h-3 w-3 text-[#10B981]" />
                  WebSocket actif (bloodAlertCreated)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Écoute instantanée via{' '}
              <code className="rounded bg-rose-100/70 px-1 py-0.5 text-[11px] font-semibold text-rose-900">
                useSubscription
              </code>{' '}
              + alertes ouvertes chargées depuis SQLite
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {audioState !== 'unsupported' && (
            <>
              <button
                type="button"
                onClick={handleToggleSound}
                title={
                  !soundEnabled
                    ? 'Activer le son des alertes'
                    : audioState === 'suspended'
                    ? 'Cliquez pour autoriser le son des alertes dans le navigateur'
                    : 'Couper le son des alertes'
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  !soundEnabled
                    ? 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                    : audioState === 'suspended'
                    ? 'animate-pulse border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>
                  {!soundEnabled
                    ? 'Son coupé'
                    : audioState === 'suspended'
                    ? 'Activer le son'
                    : 'Son actif'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleTestSound}
                title="Tester la sirène d'alerte critique (débloque l'audio du navigateur)"
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-[#E11D48] transition hover:bg-rose-100 active:scale-[0.98]"
              >
                <BellRing className="h-3.5 w-3.5" />
                <span>Tester le son</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => refetchAlerts()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${alertsLoading ? 'animate-spin' : ''}`}
            />
            <span>Actualiser</span>
          </button>
        </div>
      </div>

      {/* Filtres Subscription & Statut */}
      <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-[#F8FAFC]/80 px-5 py-3.5 sm:grid-cols-3">
        <div>
          <label
            htmlFor="sub-blood-filter"
            className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500"
          >
            Filtrer abonnement : Groupe
          </label>
          <select
            id="sub-blood-filter"
            value={subBloodGroup}
            onChange={(e) => setSubBloodGroup(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#E11D48] focus:outline-none focus:ring-2 focus:ring-rose-500/15"
          >
            <option value="">Tous les groupes sanguins</option>
            {BLOOD_GROUP_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} ({opt.value})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="sub-city-filter"
            className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500"
          >
            Filtrer abonnement : Ville
          </label>
          <select
            id="sub-city-filter"
            value={subCity}
            onChange={(e) => setSubCity(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#E11D48] focus:outline-none focus:ring-2 focus:ring-rose-500/15"
          >
            <option value="">Toutes les villes</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Statut des alertes
          </span>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1">
            {[
              { value: 'OPEN', label: 'Ouvertes' },
              { value: 'RESOLVED', label: 'Résolues' },
              { value: 'CANCELLED', label: 'Annulées' },
              { value: '', label: 'Toutes' },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                  statusFilter === tab.value
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Corps de la liste d'alertes */}
      <div className="p-5">
        {(alertsError || statusError || subError) && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
            <span>
              {statusError ||
                extractGraphQLErrorMessage(alertsError || subError)}
            </span>
          </div>
        )}

        {alertsLoading && displayedAlerts.length === 0 ? (
          <div className="space-y-3">
            <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
          </div>
        ) : displayedAlerts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center">
            <Clock className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              Aucune alerte {statusFilter ? `(${statusFilter})` : ''} pour ces critères
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Déclenchez une alerte depuis l&apos;<strong>Espace Hôpital</strong> (dans un
              autre onglet ou en basculant d&apos;espace) : elle apparaîtra ici
              instantanément.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {displayedAlerts.map((alert) => {
              const urgencyStyle =
                URGENCY_STYLES[alert.urgency] || URGENCY_STYLES.URGENT;
              const isLive = realtimeIds.has(alert.id);
              const isFlashing = flashingIds.has(alert.id);
              const isUpdating = updatingAlertId === alert.id;

              return (
                <article
                  key={alert.id}
                  className={`rounded-2xl border p-4 transition-all duration-500 ${
                    isFlashing
                      ? 'animate-alert-beacon border-2 border-[#E11D48] bg-rose-50'
                      : urgencyStyle.card
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E11D48] text-sm font-extrabold text-white shadow-2xs ${
                          isFlashing ? 'ring-4 ring-rose-300/80 animate-pulse' : ''
                        }`}
                      >
                        {formatBloodGroup(alert.bloodGroup)}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-slate-900">
                            {alert.hospital?.name}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${urgencyStyle.badge}`}
                          >
                            {urgencyStyle.label}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              STATUS_BADGES[alert.status] || STATUS_BADGES.OPEN
                            }`}
                          >
                            {alert.status}
                          </span>
                          {isLive && (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white ${
                                isFlashing
                                  ? 'bg-[#E11D48] animate-pulse shadow-sm shadow-rose-500/40'
                                  : 'bg-emerald-600'
                              }`}
                            >
                              {isFlashing && (
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                              )}
                              Nouveau • Temps réel
                            </span>
                          )}
                        </div>

                        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <MapPin className="h-3.5 w-3.5 text-[#E11D48]" />
                            {alert.hospital?.city}
                          </span>
                          <span>•</span>
                          <span className="font-bold text-slate-900">
                            {alert.unitsNeeded} poche(s) requise(s)
                          </span>
                          <span>•</span>
                          <span>Rayon {alert.maxDistanceKm ?? 25} km</span>
                          <span>•</span>
                          <span className="text-slate-500">
                            {formatDateTimeFr(alert.createdAt)}
                          </span>
                        </p>

                        {alert.message && (
                          <p className="mt-1.5 text-xs font-medium text-slate-700">
                            « {alert.message} »
                          </p>
                        )}
                      </div>
                    </div>

                    {alert.status === 'OPEN' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleStatusChange(alert.id, 'RESOLVED')}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
                        >
                          {isUpdating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>Résoudre</span>
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleStatusChange(alert.id, 'CANCELLED')}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Annuler</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Donneurs éligibles correspondants */}
                  <div className="mt-3 border-t border-slate-200/70 pt-3">
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <Users className="h-3.5 w-3.5 text-[#E11D48]" />
                      <span>
                        Donneurs éligibles compatibles à proximité (
                        {alert.matchingDonors?.length || 0})
                      </span>
                    </div>

                    {alert.matchingDonors && alert.matchingDonors.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {alert.matchingDonors.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              onSelectDonorForAlert?.(d.id, alert.hospital?.id)
                            }
                            title="Cliquer pour préremplir un don pour cette alerte"
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-[#E11D48] hover:bg-rose-50"
                          >
                            <Droplet className="h-3.5 w-3.5 text-[#E11D48]" />
                            <span>{d.fullName}</span>
                            {typeof d.distanceKm === 'number' && (
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                                {d.distanceKm} km
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Aucun donneur éligible et disponible trouvé dans ce rayon.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
