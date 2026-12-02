/**
 * @file aiAssistant.service.js
 * Orchestre l'assistant médical RAG : récupère le contexte documentaire et temps réel,
 * interroge Gemini (si GEMINI_API_KEY est définie) ou bascule sur un résumé local déterministe.
 */
import { GraphQLError } from 'graphql';
import { retrieveContext, normalizeText } from './ragRetriever.js';

const BLOOD_GROUP_LABELS = {
  A_POS: 'A+',
  A_NEG: 'A-',
  B_POS: 'B+',
  B_NEG: 'B-',
  AB_POS: 'AB+',
  AB_NEG: 'AB-',
  O_POS: 'O+',
  O_NEG: 'O-',
};

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function formatBloodLabel(bg) {
  return BLOOD_GROUP_LABELS[bg] || bg;
}

/**
 * Construit le prompt strictement ancré sur le contexte RAG (anti-hallucination).
 */
function buildGroundedPrompt(question, { medicalDocs, liveDataContext, sources }) {
  const docsSection = medicalDocs
    .map(
      (doc, idx) =>
        `[DOC ${idx + 1}] (${doc.category}) ${doc.title}\n${doc.content}`
    )
    .join('\n\n');

  const hospitalBlock = liveDataContext.targetHospital
    ? {
        id: liveDataContext.targetHospital.id,
        name: liveDataContext.targetHospital.name,
        city: liveDataContext.targetHospital.city,
        totalUnits: liveDataContext.targetHospital.totalUnits,
        criticalStocks: liveDataContext.targetHospital.criticalStocks.map((s) => ({
          bloodGroup: formatBloodLabel(s.bloodGroup),
          unitsAvailable: s.unitsAvailable,
          criticalThreshold: s.criticalThreshold,
        })),
        allStocks: liveDataContext.targetHospital.allStocks.map((s) => ({
          bloodGroup: formatBloodLabel(s.bloodGroup),
          unitsAvailable: s.unitsAvailable,
          criticalThreshold: s.criticalThreshold,
          isCritical: s.isCritical,
        })),
      }
    : null;

  const criticalList = liveDataContext.criticalStocks.map((c) => ({
    hospitalName: c.hospitalName,
    bloodGroup: formatBloodLabel(c.bloodGroup),
    unitsAvailable: c.unitsAvailable,
    criticalThreshold: c.criticalThreshold,
  }));

  const liveJson = JSON.stringify(
    {
      totalHospitals: liveDataContext.totalHospitals,
      nationalCriticalCount: liveDataContext.criticalCount,
      nationalCriticalStocks: criticalList,
      targetHospital: hospitalBlock,
      haversineTransferSuggestions: liveDataContext.transferAnalysis,
    },
    null,
    2
  );

  return `Tu es l'assistant médical RAG de la plateforme nationale de dons de sang en Tunisie (SangUrgence).

RÈGLES STRICTES (ANTI-HALLUCINATION) :
1. Réponds UNIQUEMENT à partir des DOCUMENTS MÉDICAUX et des DONNÉES TEMPS RÉEL ci-dessous.
2. N'invente aucun hôpital, aucun chiffre de stock, aucune distance ni aucune règle médicale absente du contexte fourni.
3. Si une information n'est pas présente dans le contexte, dis-le explicitement sans extrapoler.
4. Réponds en français clair, structuré et concis, adapté à un personnel hospitalier.
5. Termine ta réponse en citant brièvement les sources utilisées parmi : ${sources.join(', ')}.

=== DOCUMENTS MÉDICAUX (TOP 3 RAG) ===
${docsSection}

=== DONNÉES TEMPS RÉEL (HOSPITAL SERVICE) ===
${liveJson}

=== QUESTION UTILISATEUR ===
${question}`;
}

/**
 * Fallback déterministe local si GEMINI_API_KEY est absente ou en erreur.
 * Synthétise proprement les documents RAG + les données temps réel retrouvées.
 */
function buildDeterministicFallbackAnswer(
  question,
  { medicalDocs, liveDataContext, sources }
) {
  const sections = [];
  const normQ = normalizeText(question);

  // 1. Synthèse des documents médicaux retrouvés
  if (medicalDocs.length > 0) {
    const docLines = medicalDocs.map(
      (doc) => `• ${doc.title} (${doc.category}) : ${doc.content}`
    );
    sections.push(`Référentiel médical retenu :\n${docLines.join('\n')}`);
  }

  // 2. État temps réel de l'hôpital sélectionné (si fourni)
  if (liveDataContext.targetHospital) {
    const h = liveDataContext.targetHospital;
    if (h.criticalStocks.length > 0) {
      const critText = h.criticalStocks
        .map(
          (s) =>
            `${formatBloodLabel(s.bloodGroup)} (${s.unitsAvailable}/${s.criticalThreshold} poches)`
        )
        .join(', ');
      sections.push(
        `État temps réel — ${h.name} (${h.city}) : ${h.totalUnits} poches au total, ${h.criticalStocks.length} groupe(s) critique(s) : ${critText}.`
      );
    } else {
      sections.push(
        `État temps réel — ${h.name} (${h.city}) : ${h.totalUnits} poches disponibles, aucun stock critique (0/8).`
      );
    }
  }

  // 3. Suggestions de transfert inter-hôpitaux par distance Haversine
  const transfer = liveDataContext.transferAnalysis;
  if (transfer && transfer.nearestSurplusHospitals.length > 0) {
    const list = transfer.nearestSurplusHospitals
      .map(
        (item, idx) =>
          `${idx + 1}. ${item.hospitalName} (${item.city}) — ${item.distanceKm} km • ${item.unitsAvailable} poches ${item.bloodGroupLabel} (+${item.surplus} au-dessus du seuil)`
      )
      .join('\n');

    sections.push(
      `Transferts inter-hôpitaux les plus proches (Haversine) pour ${transfer.bloodGroupLabel} depuis ${transfer.referenceHospitalName} :\n${list}`
    );
  }

  // 4. Panorama critique national si pertinent ou si aucun hôpital n'était ciblé
  const asksNational =
    !liveDataContext.targetHospital ||
    normQ.includes('critique') ||
    normQ.includes('national') ||
    normQ.includes('reseau') ||
    normQ.includes('stock') ||
    normQ.includes('penurie');

  if (asksNational) {
    if (liveDataContext.criticalCount > 0) {
      const topCrits = liveDataContext.criticalStocks
        .slice(0, 5)
        .map(
          (c) =>
            `${c.hospitalName} (${formatBloodLabel(c.bloodGroup)} : ${c.unitsAvailable}/${c.criticalThreshold})`
        )
        .join(' ; ');
      sections.push(
        `Situation nationale (${liveDataContext.totalHospitals} hôpitaux) : ${liveDataContext.criticalCount} stock(s) critique(s) détecté(s) — ${topCrits}${
          liveDataContext.criticalCount > 5 ? '…' : '.'
        }`
      );
    } else {
      sections.push(
        `Situation nationale (${liveDataContext.totalHospitals} hôpitaux) : aucun stock critique actuellement.`
      );
    }
  }

  sections.push(`Sources consultées : ${sources.join(' • ')}`);

  return sections.join('\n\n');
}

/**
 * Appelle l'API Gemini (gemini-2.5-flash) avec le contexte RAG injecté.
 */
async function callGeminiWithGroundedContext(prompt, apiKey) {
  const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 700,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API HTTP ${response.status}`);
  }

  const json = await response.json();
  const text = json?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text)
    .filter(Boolean)
    .join('\n')
    .trim();

  if (!text) {
    throw new Error('Réponse Gemini vide');
  }

  return text;
}

/**
 * Point d'entrée de l'Assistant IA RAG pour le module Hôpitaux.
 */
export async function askHospitalAssistant(question, hospitalId = null) {
  const cleanedQuestion = question?.trim();
  if (!cleanedQuestion) {
    throw new GraphQLError('La question posée à l’assistant ne peut pas être vide.', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const retrieved = retrieveContext(cleanedQuestion, hospitalId);
  const criticalCount = retrieved.liveDataContext.criticalCount;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (apiKey) {
    try {
      const prompt = buildGroundedPrompt(cleanedQuestion, retrieved);
      const answer = await callGeminiWithGroundedContext(prompt, apiKey);
      return {
        answer,
        mode: 'gemini-2.5-flash',
        criticalCount,
        sources: retrieved.sources,
      };
    } catch {
      // Bascule transparente vers le fallback déterministe local en cas d'erreur réseau/quota
    }
  }

  return {
    answer: buildDeterministicFallbackAnswer(cleanedQuestion, retrieved),
    mode: 'local-rag',
    criticalCount,
    sources: retrieved.sources,
  };
}
