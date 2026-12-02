/**
 * @file bloodGroupUtils.js
 * Utilitaires partagés côté Espace Hôpital : libellés des groupes sanguins, régions tunisiennes,
 * matrice de compatibilité transfusionnelle, distance Haversine et extraction d'erreurs GraphQL.
 */
export const BLOOD_GROUP_LABELS = {
  A_POS: 'A+',
  A_NEG: 'A-',
  B_POS: 'B+',
  B_NEG: 'B-',
  AB_POS: 'AB+',
  AB_NEG: 'AB-',
  O_POS: 'O+',
  O_NEG: 'O-',
};

export const BLOOD_GROUP_OPTIONS = Object.entries(BLOOD_GROUP_LABELS).map(
  ([value, label]) => ({
    value,
    label,
  })
);

export const URGENCY_OPTIONS = [
  {
    value: 'NORMAL',
    label: 'Normale',
    description: 'Besoin planifié ou réapprovisionnement préventif',
  },
  {
    value: 'URGENT',
    label: 'Urgente',
    description: 'Tension sur le stock nécessitant un don rapide',
  },
  {
    value: 'CRITICAL',
    label: 'Critique',
    description: 'Urgence vitale immédiate — diffusion prioritaire',
  },
];

const REGION_BY_GOVERNORATE = {
  Tunis: { name: 'Grand Tunis', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  Ariana: { name: 'Grand Tunis', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  'Ben Arous': { name: 'Grand Tunis', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  'La Manouba': { name: 'Grand Tunis', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  Bizerte: { name: 'Nord & Cap Bon', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  Nabeul: { name: 'Nord & Cap Bon', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  Zaghouan: { name: 'Nord & Cap Bon', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  Béja: { name: 'Nord & Cap Bon', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  Jendouba: { name: 'Nord & Cap Bon', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  'Le Kef': { name: 'Nord & Cap Bon', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  Siliana: { name: 'Nord & Cap Bon', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  Sousse: { name: 'Centre & Sahel', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  Monastir: { name: 'Centre & Sahel', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  Mahdia: { name: 'Centre & Sahel', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  Kairouan: { name: 'Centre & Sahel', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  Kasserine: { name: 'Centre & Sahel', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  'Sidi Bouzid': { name: 'Centre & Sahel', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  Sfax: { name: 'Sud', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  Gabès: { name: 'Sud', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  Médenine: { name: 'Sud', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  Tataouine: { name: 'Sud', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  Gafsa: { name: 'Sud', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  Tozeur: { name: 'Sud', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  Kébili: { name: 'Sud', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
};

export function getRegionInfo(city) {
  return (
    REGION_BY_GOVERNORATE[city] || {
      name: 'Tunisie',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export const BLOOD_COMPATIBILITY = {
  O_NEG: {
    donateTo: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    receiveFrom: ['O-'],
    note: 'Donneur universel (CGR)',
  },
  O_POS: {
    donateTo: ['O+', 'A+', 'B+', 'AB+'],
    receiveFrom: ['O-', 'O+'],
    note: 'Compatible Rhésus +',
  },
  A_NEG: {
    donateTo: ['A-', 'A+', 'AB-', 'AB+'],
    receiveFrom: ['O-', 'A-'],
    note: 'Donneur A / AB',
  },
  A_POS: {
    donateTo: ['A+', 'AB+'],
    receiveFrom: ['O-', 'O+', 'A-', 'A+'],
    note: 'Receveur O & A',
  },
  B_NEG: {
    donateTo: ['B-', 'B+', 'AB-', 'AB+'],
    receiveFrom: ['O-', 'B-'],
    note: 'Donneur B / AB',
  },
  B_POS: {
    donateTo: ['B+', 'AB+'],
    receiveFrom: ['O-', 'O+', 'B-', 'B+'],
    note: 'Receveur O & B',
  },
  AB_NEG: {
    donateTo: ['AB-', 'AB+'],
    receiveFrom: ['O-', 'A-', 'B-', 'AB-'],
    note: 'Receveur Rhésus -',
  },
  AB_POS: {
    donateTo: ['AB+'],
    receiveFrom: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    note: 'Receveur universel (CGR)',
  },
};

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

export function formatBloodGroup(bloodGroup) {
  return BLOOD_GROUP_LABELS[bloodGroup] || bloodGroup;
}

export function extractGraphQLErrorMessage(error) {
  if (!error) return 'Une erreur inconnue est survenue.';

  if (Array.isArray(error.errors) && error.errors.length > 0) {
    return error.errors.map((e) => e.message).join(' • ');
  }

  if (typeof error.bodyText === 'string' && error.bodyText.trim()) {
    try {
      const parsed = JSON.parse(error.bodyText);
      if (Array.isArray(parsed.errors) && parsed.errors.length > 0) {
        return parsed.errors.map((e) => e.message).join(' • ');
      }
    } catch {
      // Ignorer si ce n'est pas du JSON
    }
  }

  return error.message || 'Erreur lors de la communication avec le serveur GraphQL.';
}
