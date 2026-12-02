/**
 * @file ragRetriever.js
 * Moteur de recherche documentaire (TF-IDF pondéré) et géospatiale (Haversine)
 * fournissant les 3 fiches médicales les plus pertinentes et les données hospitalières en direct.
 */
import { ragKnowledgeBase } from './ragKnowledgeBase.js';
import { hospitalService } from './hospital.service.js';

const BLOOD_GROUP_ALIASES = [
  { canonical: 'AB_NEG', token: 'bg_ab_neg', patterns: ['ab-', 'ab_neg', 'ab neg', 'ab negatif'] },
  { canonical: 'AB_POS', token: 'bg_ab_pos', patterns: ['ab+', 'ab_pos', 'ab pos', 'ab positif'] },
  { canonical: 'A_NEG', token: 'bg_a_neg', patterns: ['a-', 'a_neg', 'a neg', 'a negatif'] },
  { canonical: 'A_POS', token: 'bg_a_pos', patterns: ['a+', 'a_pos', 'a pos', 'a positif'] },
  { canonical: 'B_NEG', token: 'bg_b_neg', patterns: ['b-', 'b_neg', 'b neg', 'b negatif'] },
  { canonical: 'B_POS', token: 'bg_b_pos', patterns: ['b+', 'b_pos', 'b pos', 'b positif'] },
  { canonical: 'O_NEG', token: 'bg_o_neg', patterns: ['o-', 'o_neg', 'o neg', 'o negatif'] },
  { canonical: 'O_POS', token: 'bg_o_pos', patterns: ['o+', 'o_pos', 'o pos', 'o positif'] },
];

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

const STOP_WORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'au', 'aux', 'et', 'ou',
  'en', 'dans', 'sur', 'pour', 'par', 'avec', 'sans', 'est', 'sont', 'etre',
  'quel', 'quels', 'quelle', 'quelles', 'comment', 'combien', 'qui', 'que',
  'quoi', 'mon', 'ma', 'mes', 'cet', 'cette', 'ces', 'plus', 'moins', 'peut',
  'faut', 'faire', 'cas', 'entre', 'deux', 'si',
]);

export function normalizeText(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Détecte les groupes sanguins cités dans un texte (ex: "O-", "O_NEG", "AB positif").
 */
export function detectBloodGroups(text) {
  const norm = normalizeText(text);
  const found = [];

  for (const entry of BLOOD_GROUP_ALIASES) {
    for (const pat of entry.patterns) {
      const escaped = pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|[^a-z0-9_])${escaped}($|[^a-z0-9_])`, 'i');
      if (regex.test(norm)) {
        found.push(entry.canonical);
        break;
      }
    }
  }

  return found;
}

/**
 * Transforme un texte en liste de tokens normalisés (en préservant les groupes sanguins).
 */
function tokenize(text) {
  let norm = normalizeText(text);

  for (const entry of BLOOD_GROUP_ALIASES) {
    for (const pat of entry.patterns) {
      const escaped = pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|[^a-z0-9_])${escaped}($|[^a-z0-9_])`, 'gi');
      norm = norm.replace(regex, `$1 ${entry.token} $2`);
    }
  }

  return norm
    .split(/[^a-z0-9_]+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

/**
 * Distance géodésique Haversine en kilomètres entre deux coordonnées GPS.
 */
export function haversineDistanceKm(coordA, coordB) {
  if (!coordA || !coordB) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(coordB.lat - coordA.lat);
  const dLng = toRad(coordB.lng - coordA.lng);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(coordA.lat)) *
      Math.cos(toRad(coordB.lat)) *
      Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// Pré-calcul des tokens et fréquences documentaires (IDF) sur la base RAG
const indexedDocs = ragKnowledgeBase.map((doc) => {
  const titleTokens = tokenize(doc.title);
  const keywordTokens = tokenize(doc.keywords.join(' '));
  const categoryTokens = tokenize(doc.category);
  const contentTokens = tokenize(doc.content);
  const allUnique = new Set([
    ...titleTokens,
    ...keywordTokens,
    ...categoryTokens,
    ...contentTokens,
  ]);

  return {
    doc,
    titleTokens,
    keywordTokens,
    categoryTokens,
    contentTokens,
    allUnique,
    detectedGroups: detectBloodGroups(`${doc.title} ${doc.keywords.join(' ')}`),
  };
});

const docFrequency = new Map();
for (const item of indexedDocs) {
  for (const token of item.allUnique) {
    docFrequency.set(token, (docFrequency.get(token) || 0) + 1);
  }
}

const getIdf = (token) => {
  const df = docFrequency.get(token) || 0;
  return Math.log((indexedDocs.length + 1) / (df + 1)) + 1;
};

const countMatches = (queryTokens, targetTokens) => {
  const freq = new Map();
  for (const t of targetTokens) {
    freq.set(t, (freq.get(t) || 0) + 1);
  }

  let score = 0;
  for (const qt of queryTokens) {
    const tf = freq.get(qt) || 0;
    if (tf > 0) {
      score += (1 + Math.log(tf)) * getIdf(qt);
    }
  }
  return score;
};

/**
 * Sélectionne les Top 3 documents médicaux les plus pertinents (TF-IDF + matching pondéré).
 */
function retrieveMedicalDocs(question) {
  const queryTokens = tokenize(question);
  const queryGroups = detectBloodGroups(question);

  const scored = indexedDocs.map((item) => {
    let score =
      countMatches(queryTokens, item.titleTokens) * 2.5 +
      countMatches(queryTokens, item.keywordTokens) * 3.0 +
      countMatches(queryTokens, item.categoryTokens) * 1.5 +
      countMatches(queryTokens, item.contentTokens) * 1.0;

    // Bonus explicite si la question cite le groupe sanguin d'un chunk de compatibilité
    if (queryGroups.length > 0 && item.detectedGroups.length > 0) {
      const overlap = queryGroups.filter((g) => item.detectedGroups.includes(g));
      if (overlap.length > 0) {
        score += 6.0 * overlap.length;
      }
    }

    return { doc: item.doc, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const positive = scored.filter((s) => s.score > 0).slice(0, 3);
  if (positive.length > 0) {
    return positive.map((s) => s.doc);
  }

  // Repli si la question est très générique (ex: "situation actuelle ?")
  return ragKnowledgeBase
    .filter((d) =>
      ['proto-critical-stock', 'proto-interhospital-transfer', 'compat-o-neg'].includes(d.id)
    )
    .slice(0, 3);
}

/**
 * Trouve les 3 hôpitaux les plus proches disposant d'un surplus sur un groupe sanguin donné.
 */
function findNearestSurplusHospitals(referenceHospital, bloodGroup, allHospitals) {
  if (!referenceHospital || !bloodGroup) return [];

  return allHospitals
    .filter((h) => h.id !== referenceHospital.id)
    .map((h) => {
      const stock = h.stocks.find((s) => s.bloodGroup === bloodGroup);
      if (!stock || stock.unitsAvailable <= stock.criticalThreshold) {
        return null;
      }
      const surplus = stock.unitsAvailable - stock.criticalThreshold;
      const distanceKm = haversineDistanceKm(
        referenceHospital.coordinates,
        h.coordinates
      );

      return {
        hospitalId: h.id,
        hospitalName: h.name,
        city: h.city,
        bloodGroup,
        bloodGroupLabel: BLOOD_GROUP_LABELS[bloodGroup] || bloodGroup,
        unitsAvailable: stock.unitsAvailable,
        criticalThreshold: stock.criticalThreshold,
        surplus,
        distanceKm,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);
}

/**
 * Moteur de Retrieval principal :
 * 1) Top 3 documents médicaux (TF-IDF pondéré)
 * 2) Données temps réel depuis hospital.service.js + 3 hôpitaux en surplus les plus proches (Haversine)
 * 3) Liste des sources traçables pour l'UI et l'anti-hallucination
 */
export function retrieveContext(question, hospitalId) {
  const medicalDocs = retrieveMedicalDocs(question);
  const allHospitals = hospitalService.getHospitals();
  const criticalStocks = hospitalService.getCriticalStocks();
  const targetHospital = hospitalId
    ? hospitalService.getHospitalById(hospitalId)
    : null;

  const mentionedGroups = detectBloodGroups(question);

  // Déterminer le groupe sanguin prioritaire pour la recherche de transfert Haversine
  let focusBloodGroup = mentionedGroups[0] || null;
  let referenceHospital = targetHospital;

  if (!focusBloodGroup && targetHospital) {
    const targetCriticals = targetHospital.stocks
      .filter((s) => s.isCritical)
      .sort((a, b) => a.unitsAvailable - b.unitsAvailable);
    if (targetCriticals.length > 0) {
      focusBloodGroup = targetCriticals[0].bloodGroup;
    }
  }

  if (!focusBloodGroup && criticalStocks.length > 0) {
    focusBloodGroup = criticalStocks[0].bloodGroup;
    if (!referenceHospital) {
      referenceHospital = hospitalService.getHospitalById(
        criticalStocks[0].hospitalId
      );
    }
  }

  if (!referenceHospital && allHospitals.length > 0) {
    referenceHospital = allHospitals[0];
  }

  const nearestSurplusHospitals = focusBloodGroup
    ? findNearestSurplusHospitals(referenceHospital, focusBloodGroup, allHospitals)
    : [];

  const targetHospitalSummary = targetHospital
    ? {
        id: targetHospital.id,
        name: targetHospital.name,
        city: targetHospital.city,
        address: targetHospital.address,
        coordinates: targetHospital.coordinates,
        totalUnits: targetHospital.stocks.reduce(
          (sum, s) => sum + s.unitsAvailable,
          0
        ),
        criticalStocks: targetHospital.stocks.filter((s) => s.isCritical),
        allStocks: targetHospital.stocks,
      }
    : null;

  const liveDataContext = {
    totalHospitals: allHospitals.length,
    criticalCount: criticalStocks.length,
    criticalStocks,
    targetHospital: targetHospitalSummary,
    transferAnalysis: focusBloodGroup
      ? {
          referenceHospitalName: referenceHospital?.name || null,
          referenceCity: referenceHospital?.city || null,
          bloodGroup: focusBloodGroup,
          bloodGroupLabel: BLOOD_GROUP_LABELS[focusBloodGroup] || focusBloodGroup,
          nearestSurplusHospitals,
        }
      : null,
  };

  const sources = [...medicalDocs.map((doc) => doc.title)];

  if (targetHospital) {
    sources.push(`Stocks Temps Réel — ${targetHospital.name}`);
  } else {
    sources.push(`Réseau National (${allHospitals.length} hôpitaux)`);
  }

  if (criticalStocks.length > 0) {
    sources.push(`Stocks Critiques (${criticalStocks.length})`);
  }

  if (nearestSurplusHospitals.length > 0 && focusBloodGroup) {
    sources.push(
      `Proximité Haversine (${BLOOD_GROUP_LABELS[focusBloodGroup] || focusBloodGroup})`
    );
  }

  return {
    medicalDocs,
    liveDataContext,
    sources: Array.from(new Set(sources)),
  };
}
