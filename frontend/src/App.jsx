/**
 * @file App.jsx
 * Composant racine de l'interface : affiche la barre de navigation principale
 * et bascule entre l'Espace Hôpital et l'Espace Donneur.
 */
import { useState } from 'react';
import { HeartPulse, Hospital, Users } from 'lucide-react';
import { HospitalDashboard } from './pages/HospitalDashboard.jsx';
import { DonorPortal } from './pages/DonorPortal.jsx';
import { unlockAlertAudio } from './components/donor/alertSound.js';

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

          {/* Switch entre Espace Hôpital et Espace Donneur */}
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
              <span>Espace Hôpital</span>
            </button>

            <button
              type="button"
              onClick={() => {
                unlockAlertAudio();
                setActiveView('donor');
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
                activeView === 'donor'
                  ? 'bg-white text-[#E11D48] shadow-xs ring-1 ring-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Espace Donneur</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Contenu principal */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {activeView === 'hospital' ? (
          <HospitalDashboard />
        ) : (
          <DonorPortal />
        )}
      </main>
    </div>
  );
}
