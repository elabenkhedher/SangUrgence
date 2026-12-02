/**
 * @file AiAssistantWidget.jsx
 * Fenêtre modale de l'assistant médical IA (RAG) permettant de poser des questions
 * contextualisées sur les stocks de l'hôpital sélectionné et les protocoles CNTS.
 */
import { useEffect, useRef, useState } from 'react';
import { gql } from '@apollo/client';
import { useLazyQuery } from '@apollo/client/react';
import {
  Sparkles,
  Send,
  BookOpen,
  Bot,
  User,
  Loader2,
  AlertCircle,
  Cpu,
  X,
} from 'lucide-react';
import { extractGraphQLErrorMessage } from './bloodGroupUtils.js';

const ASK_HOSPITAL_ASSISTANT = gql`
  query AskHospitalAssistant($question: String!, $hospitalId: ID) {
    askHospitalAssistant(question: $question, hospitalId: $hospitalId) {
      answer
      mode
      criticalCount
      sources
    }
  }
`;

const SUGGESTED_QUESTIONS = [
  'Compatibilité transfusionnelle O- ?',
  'Transfert urgent pour cet hôpital (distance Haversine) ?',
  'Durée de conservation CGR, plaquettes et plasma ?',
  'Règles de don en Tunisie (CNTS) ?',
];

export function AiAssistantWidget({ hospital, isOpen, onOpen, onClose }) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      answer:
        "Bonjour ! Je suis l'assistant médical RAG connecté en temps réel aux 24 gouvernorats. Posez-moi une question sur la compatibilité sanguine, les transferts inter-hôpitaux (Haversine), la conservation ou les règles CNTS.",
      mode: 'local-rag',
      criticalCount: null,
      sources: ['Référentiel Médical CNTS', 'Stocks Temps Réel'],
    },
  ]);

  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  const [askAssistant, { loading }] = useLazyQuery(ASK_HOSPITAL_ASSISTANT, {
    fetchPolicy: 'network-only',
  });

  // Fermer avec Échap et focaliser le champ de saisie à l'ouverture
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Défilement automatique vers le dernier message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  const submitQuestion = async (rawQuestion) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    const userMsgId = `u-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text: question },
    ]);
    setInput('');

    try {
      const result = await askAssistant({
        variables: {
          question,
          hospitalId: hospital?.id || null,
        },
      });

      if (result.error) {
        throw result.error;
      }

      const payload = result.data?.askHospitalAssistant;
      if (payload) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            answer: payload.answer,
            mode: payload.mode,
            criticalCount: payload.criticalCount,
            sources: payload.sources || [],
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text: extractGraphQLErrorMessage(err),
        },
      ]);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitQuestion(input);
  };

  return (
    <>
      {/* Bouton flottant d'accès rapide (mobile/tablette uniquement pour ne pas chevaucher les actions desktop) */}
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-xl shadow-slate-900/20 ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:bg-slate-800 active:scale-[0.98] xl:hidden"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#E11D48] text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>SangFlow AI</span>
        </button>
      )}

      {/* Fenêtre Modale */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rag-modal-title"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl"
          >
            {/* En-tête de la modale */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-5 py-4 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E11D48] text-white shadow-xs shadow-rose-500/30">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3
                      id="rag-modal-title"
                      className="text-sm font-extrabold tracking-tight"
                    >
                      Assistant Médical IA (RAG)
                    </h3>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      GraphQL RAG
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-300">
                    {hospital
                      ? `Contexte actif : ${hospital.name} (${hospital.city})`
                      : 'Contexte actif : Réseau National (24 gouvernorats)'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200">
                  <Cpu className="h-3.5 w-3.5 text-rose-400" />
                  <span>Top 3 Docs + Haversine</span>
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer l'assistant IA"
                  className="rounded-xl p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Suggestions rapides */}
            <div className="border-b border-slate-100 bg-[#F8FAFC] px-5 py-3">
              <div className="thin-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => submitQuestion(q)}
                    className="shrink-0 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-[#E11D48] disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Fil de discussion */}
            <div className="flex-1 space-y-4 overflow-y-auto bg-[#F8FAFC]/40 p-5">
              {messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end gap-2.5">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-slate-900 px-4 py-2.5 text-xs font-medium leading-relaxed text-white shadow-2xs sm:text-sm">
                        {msg.text}
                      </div>
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                        <User className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  );
                }

                if (msg.role === 'error') {
                  return (
                    <div
                      key={msg.id}
                      className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
                      <span>{msg.text}</span>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-2.5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-100 text-[#E11D48]">
                      <Bot className="h-4 w-4" />
                    </div>

                    <div className="max-w-[90%] flex-1 rounded-2xl rounded-tl-sm border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                          Mode : {msg.mode}
                        </span>
                        {typeof msg.criticalCount === 'number' && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            {msg.criticalCount} stock(s) critique(s) au national
                          </span>
                        )}
                      </div>

                      <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 sm:text-sm">
                        {msg.answer}
                      </p>

                      {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                          <span className="mr-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            <BookOpen className="h-3 w-3" />
                            Sources RAG :
                          </span>
                          {msg.sources.map((src) => (
                            <span
                              key={src}
                              className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-slate-600"
                            >
                              {src}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-100 text-[#E11D48]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  </div>
                  <span>Recherche RAG &amp; calcul Haversine en cours...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Champ de saisie */}
            <form
              onSubmit={handleFormSubmit}
              className="flex items-center gap-2 border-t border-[#E2E8F0] bg-white p-3.5"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Posez une question médicale ou logistique (ex: O-, transfert, CNTS)..."
                className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#E11D48] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Envoyer</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
