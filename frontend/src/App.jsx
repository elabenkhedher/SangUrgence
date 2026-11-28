import { useState } from 'react';
import { HeartPulse, Hospital, Users, Clock, ShieldCheck } from 'lucide-react';
import { HospitalDashboard } from './pages/HospitalDashboard.jsx';

// ============================================================================
// [ZONE DE FUSION BINÔME 2]
// Lorsque Binôme 2 aura créé src/pages/DonorPortal.jsx, décommenter l'import
// ci-dessous et remplacer le bloc placeholder dans le rendu par <DonorPortal /> :
//
// import { DonorPortal } from './pages/DonorPortal.jsx';
// ============================================================================

export default function App() {
  const [activeView, setActiveView] = useState('hospital');

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F8FAFC] text-slate-900">
      {/* Barre supérieure sticky avec effet backdrop-blur */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E11D48] text-white shadow-sm shadow-rose-500/25">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  SangUrgence
                </h1>
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
                  </span>
                  Apollo &amp; WS Connecté
                </span>
              </div>
              <p className="text-xs font-medium text-slate-500">
                Centre National de Gestion des Dons de Sang • 24 Gouvernorats
              </p>
            </div>
          </div>

          {/* Switch élégant entre Vue Hôpital et Vue Donneur */}
          <nav
            aria-label="Navigation principale"
            className="inline-flex rounded-xl border border-[#E2E8F0] bg-slate-100/90 p-1 shadow-2xs"
          >
            <button
              type="button"
              onClick={() => setActiveView('hospital')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
                activeView === 'hospital'
                  ? 'bg-white text-[#E11D48] shadow-xs ring-1 ring-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Hospital className="h-4 w-4" />
              <span>Vue Hôpital (Binôme 1)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('donor')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
                activeView === 'donor'
                  ? 'bg-white text-[#E11D48] shadow-xs ring-1 ring-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Vue Donneur (Binôme 2)</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Contenu principal */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {activeView === 'hospital' ? (
          <HospitalDashboard />
        ) : (
          <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-[#E2E8F0] bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/60">
              <Clock className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-slate-900">
              Vue Donneur — En attente de fusion (Binôme 2)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Cet espace est réservé au portail temps réel{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
                src/pages/DonorPortal.jsx
              </code>
              . La connexion WebSocket (
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                ws://localhost:4000/graphql
              </code>
              ) et les donneurs initiaux répartis sur les grandes villes sont prêts.
            </p>
            <div className="mt-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-left text-xs text-slate-600 space-y-2">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                <span>Fonctionnalités prévues à la fusion :</span>
              </div>
              <ul className="list-disc pl-5 space-y-1">
                <li>Inscription et contrôle d&apos;éligibilité (&gt; 56 jours depuis le dernier don).</li>
                <li>Réception instantanée des alertes urgentes via GraphQL Subscriptions.</li>
                <li>
                  Promesse de don (<code className="rounded bg-slate-200/70 px-1">pledgeDonation</code>)
                  incrémentant automatiquement le stock de l&apos;hôpital.
                </li>
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
