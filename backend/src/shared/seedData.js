/**
 * @file seedData.js
 * Jeu de données initiales de la plateforme : 28 hôpitaux répartis sur les 24 gouvernorats
 * tunisiens (avec stocks par groupe sanguin) et 7 donneurs de test (éligibles et non éligibles).
 */
// Utilitaire retournant une date ISO située "days" jours dans le passé
const daysAgoIso = (days) => {
  const date = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return date.toISOString();
};

export const BLOOD_GROUPS = [
  'A_POS',
  'A_NEG',
  'B_POS',
  'B_NEG',
  'AB_POS',
  'AB_NEG',
  'O_POS',
  'O_NEG',
];

const DEFAULT_THRESHOLDS = {
  A_POS: 6,
  A_NEG: 4,
  B_POS: 5,
  B_NEG: 3,
  AB_POS: 3,
  AB_NEG: 3,
  O_POS: 6,
  O_NEG: 5,
};

/**
 * Génère les 8 groupes sanguins avec des stocks sains par défaut,
 * tout en permettant des surcharges ciblées (ex: stocks critiques de démo).
 */
const buildStocks = (baseUnits, overrides = {}) =>
  BLOOD_GROUPS.map((bloodGroup) => {
    const defaultThreshold = DEFAULT_THRESHOLDS[bloodGroup];
    const override = overrides[bloodGroup];

    if (typeof override === 'number') {
      return {
        bloodGroup,
        unitsAvailable: override,
        criticalThreshold: defaultThreshold,
      };
    }

    if (override && typeof override === 'object') {
      return {
        bloodGroup,
        unitsAvailable: override.unitsAvailable ?? baseUnits[bloodGroup] ?? 10,
        criticalThreshold: override.criticalThreshold ?? defaultThreshold,
      };
    }

    return {
      bloodGroup,
      unitsAvailable: baseUnits[bloodGroup] ?? 10,
      criticalThreshold: defaultThreshold,
    };
  });

/**
 * 28 hôpitaux publics et CHU couvrant les 24 gouvernorats de Tunisie.
 * Contient 8 stocks critiques répartis sur les 4 grandes régions, dont O_NEG (2 / 5)
 * au CHU Charles Nicolle (hosp-1) pour le scénario de démonstration.
 */
export const hospitals = [
  // === GRAND TUNIS ===
  {
    id: 'hosp-1',
    name: 'CHU Charles Nicolle',
    city: 'Tunis',
    address: 'Boulevard du 9 Avril 1938, 1006 Tunis',
    coordinates: { lat: 36.8008, lng: 10.1658 },
    stocks: buildStocks(
      { A_POS: 18, A_NEG: 8, B_POS: 14, B_NEG: 6, AB_POS: 9, AB_NEG: 5, O_POS: 16, O_NEG: 2 },
      { O_NEG: { unitsAvailable: 2, criticalThreshold: 5 } } // CRITIQUE (démo O-)
    ),
  },
  {
    id: 'hosp-2',
    name: 'CHU La Rabta',
    city: 'Tunis',
    address: 'Rue Jebel Lakhdhar, 1007 Tunis',
    coordinates: { lat: 36.8054, lng: 10.1563 },
    stocks: buildStocks({ A_POS: 22, A_NEG: 7, B_POS: 15, B_NEG: 6, AB_POS: 8, AB_NEG: 5, O_POS: 19, O_NEG: 8 }),
  },
  {
    id: 'hosp-3',
    name: 'Hôpital Habib Thameur',
    city: 'Tunis',
    address: '8 Rue Ali Ben Ayed, Montfleury, 1008 Tunis',
    coordinates: { lat: 36.7905, lng: 10.1722 },
    stocks: buildStocks({ A_POS: 15, A_NEG: 6, B_POS: 11, B_NEG: 5, AB_POS: 7, AB_NEG: 4, O_POS: 14, O_NEG: 7 }),
  },
  {
    id: 'hosp-4',
    name: 'Hôpital Abderrahmen Mami',
    city: 'Ariana',
    address: "Rue de l'Hôpital, 2080 Ariana",
    coordinates: { lat: 36.8626, lng: 10.1872 },
    stocks: buildStocks(
      { A_POS: 14, A_NEG: 7, B_POS: 10, B_NEG: 5, AB_POS: 6, AB_NEG: 1, O_POS: 13, O_NEG: 7 },
      { AB_NEG: { unitsAvailable: 1, criticalThreshold: 3 } } // CRITIQUE
    ),
  },
  {
    id: 'hosp-5',
    name: 'Centre de Traumatologie et des Grands Brûlés',
    city: 'Ben Arous',
    address: 'Avenue du 1er Mai, 2013 Ben Arous',
    coordinates: { lat: 36.7519, lng: 10.2248 },
    stocks: buildStocks({ A_POS: 19, A_NEG: 8, B_POS: 13, B_NEG: 6, AB_POS: 8, AB_NEG: 5, O_POS: 21, O_NEG: 9 }),
  },
  {
    id: 'hosp-6',
    name: 'Hôpital Razi',
    city: 'La Manouba',
    address: '1 Rue des Orangers, 2010 La Manouba',
    coordinates: { lat: 36.8108, lng: 10.0972 },
    stocks: buildStocks({ A_POS: 12, A_NEG: 6, B_POS: 9, B_NEG: 5, AB_POS: 6, AB_NEG: 4, O_POS: 11, O_NEG: 6 }),
  },

  // === NORD & CAP BON ===
  {
    id: 'hosp-7',
    name: 'CHU Habib Bougatfa',
    city: 'Bizerte',
    address: 'Rue du 1er Juin, 7000 Bizerte',
    coordinates: { lat: 37.2744, lng: 9.8739 },
    stocks: buildStocks(
      { A_POS: 16, A_NEG: 3, B_POS: 12, B_NEG: 5, AB_POS: 7, AB_NEG: 4, O_POS: 15, O_NEG: 7 },
      { A_NEG: { unitsAvailable: 3, criticalThreshold: 4 } } // CRITIQUE
    ),
  },
  {
    id: 'hosp-8',
    name: 'CHU Mohamed Taher Maamouri',
    city: 'Nabeul',
    address: 'Route de Mrezga, 8000 Nabeul',
    coordinates: { lat: 36.4472, lng: 10.7131 },
    stocks: buildStocks({ A_POS: 17, A_NEG: 7, B_POS: 13, B_NEG: 6, AB_POS: 8, AB_NEG: 5, O_POS: 18, O_NEG: 8 }),
  },
  {
    id: 'hosp-9',
    name: 'Hôpital Régional de Zaghouan',
    city: 'Zaghouan',
    address: "Avenue de l'Indépendance, 1100 Zaghouan",
    coordinates: { lat: 36.4029, lng: 10.1429 },
    stocks: buildStocks({ A_POS: 11, A_NEG: 6, B_POS: 9, B_NEG: 5, AB_POS: 5, AB_NEG: 4, O_POS: 12, O_NEG: 6 }),
  },
  {
    id: 'hosp-10',
    name: 'Hôpital Régional de Béja',
    city: 'Béja',
    address: 'Avenue Habib Bourguiba, 9000 Béja',
    coordinates: { lat: 36.7256, lng: 9.1817 },
    stocks: buildStocks({ A_POS: 13, A_NEG: 6, B_POS: 10, B_NEG: 5, AB_POS: 6, AB_NEG: 4, O_POS: 14, O_NEG: 7 }),
  },
  {
    id: 'hosp-11',
    name: 'Hôpital Régional de Jendouba',
    city: 'Jendouba',
    address: 'Avenue Fattouma Bourguiba, 8100 Jendouba',
    coordinates: { lat: 36.5011, lng: 8.7802 },
    stocks: buildStocks(
      { A_POS: 12, A_NEG: 6, B_POS: 9, B_NEG: 5, AB_POS: 6, AB_NEG: 4, O_POS: 13, O_NEG: 2 },
      { O_NEG: { unitsAvailable: 2, criticalThreshold: 4 } } // CRITIQUE
    ),
  },
  {
    id: 'hosp-12',
    name: 'Hôpital Régional du Kef',
    city: 'Le Kef',
    address: 'Avenue Hédi Chaker, 7100 Le Kef',
    coordinates: { lat: 36.1742, lng: 8.7049 },
    stocks: buildStocks({ A_POS: 11, A_NEG: 6, B_POS: 8, B_NEG: 5, AB_POS: 5, AB_NEG: 4, O_POS: 12, O_NEG: 6 }),
  },
  {
    id: 'hosp-13',
    name: 'Hôpital Régional de Siliana',
    city: 'Siliana',
    address: 'Avenue de la République, 6100 Siliana',
    coordinates: { lat: 36.0849, lng: 9.3708 },
    stocks: buildStocks({ A_POS: 10, A_NEG: 5, B_POS: 8, B_NEG: 4, AB_POS: 5, AB_NEG: 4, O_POS: 11, O_NEG: 6 }),
  },

  // === CENTRE & SAHEL ===
  {
    id: 'hosp-14',
    name: 'CHU Sahloul',
    city: 'Sousse',
    address: 'Route Ceinture Sahloul, 4054 Sousse',
    coordinates: { lat: 35.8342, lng: 10.5987 },
    stocks: buildStocks(
      { A_POS: 18, A_NEG: 7, B_POS: 14, B_NEG: 6, AB_POS: 8, AB_NEG: 5, O_POS: 4, O_NEG: 8 },
      { O_POS: { unitsAvailable: 4, criticalThreshold: 6 } } // CRITIQUE
    ),
  },
  {
    id: 'hosp-15',
    name: 'CHU Farhat Hached',
    city: 'Sousse',
    address: 'Avenue Ibn El Jazzar, 4000 Sousse',
    coordinates: { lat: 35.8294, lng: 10.6292 },
    stocks: buildStocks({ A_POS: 16, A_NEG: 7, B_POS: 12, B_NEG: 5, AB_POS: 7, AB_NEG: 4, O_POS: 15, O_NEG: 7 }),
  },
  {
    id: 'hosp-16',
    name: 'CHU Fattouma Bourguiba',
    city: 'Monastir',
    address: 'Avenue du 1er Juin, 5000 Monastir',
    coordinates: { lat: 35.7643, lng: 10.8113 },
    stocks: buildStocks({ A_POS: 17, A_NEG: 8, B_POS: 13, B_NEG: 6, AB_POS: 7, AB_NEG: 5, O_POS: 16, O_NEG: 8 }),
  },
  {
    id: 'hosp-17',
    name: 'CHU Tahar Sfar',
    city: 'Mahdia',
    address: 'Route de Hiboun, 5100 Mahdia',
    coordinates: { lat: 35.5175, lng: 11.0458 },
    stocks: buildStocks({ A_POS: 14, A_NEG: 6, B_POS: 11, B_NEG: 5, AB_POS: 6, AB_NEG: 4, O_POS: 13, O_NEG: 7 }),
  },
  {
    id: 'hosp-18',
    name: 'CHU Ibn El Jazzar',
    city: 'Kairouan',
    address: 'Avenue Beit El Hikma, 3100 Kairouan',
    coordinates: { lat: 35.6781, lng: 10.0963 },
    stocks: buildStocks(
      { A_POS: 14, A_NEG: 6, B_POS: 10, B_NEG: 2, AB_POS: 6, AB_NEG: 4, O_POS: 13, O_NEG: 6 },
      { B_NEG: { unitsAvailable: 2, criticalThreshold: 4 } } // CRITIQUE
    ),
  },
  {
    id: 'hosp-19',
    name: 'Hôpital Régional de Kasserine',
    city: 'Kasserine',
    address: 'Avenue des Martyrs, 1200 Kasserine',
    coordinates: { lat: 35.1676, lng: 8.8365 },
    stocks: buildStocks({ A_POS: 12, A_NEG: 6, B_POS: 9, B_NEG: 5, AB_POS: 5, AB_NEG: 4, O_POS: 12, O_NEG: 6 }),
  },
  {
    id: 'hosp-20',
    name: 'Hôpital Régional de Sidi Bouzid',
    city: 'Sidi Bouzid',
    address: 'Avenue Habib Bourguiba, 9100 Sidi Bouzid',
    coordinates: { lat: 35.0382, lng: 9.4849 },
    stocks: buildStocks({ A_POS: 11, A_NEG: 5, B_POS: 9, B_NEG: 5, AB_POS: 6, AB_NEG: 4, O_POS: 11, O_NEG: 6 }),
  },

  // === SUD ===
  {
    id: 'hosp-21',
    name: 'CHU Habib Bourguiba',
    city: 'Sfax',
    address: 'Route El Ain Km 0.5, 3029 Sfax',
    coordinates: { lat: 34.7406, lng: 10.7523 },
    stocks: buildStocks(
      { A_POS: 18, A_NEG: 2, B_POS: 14, B_NEG: 6, AB_POS: 8, AB_NEG: 5, O_POS: 17, O_NEG: 8 },
      { A_NEG: { unitsAvailable: 2, criticalThreshold: 5 } } // CRITIQUE
    ),
  },
  {
    id: 'hosp-22',
    name: 'CHU Hédi Chaker',
    city: 'Sfax',
    address: 'Route El Ain Km 0.5, 3029 Sfax',
    coordinates: { lat: 34.7418, lng: 10.7501 },
    stocks: buildStocks({ A_POS: 16, A_NEG: 7, B_POS: 12, B_NEG: 5, AB_POS: 7, AB_NEG: 4, O_POS: 15, O_NEG: 7 }),
  },
  {
    id: 'hosp-23',
    name: 'Hôpital Régional Mohamed Ben Sassi',
    city: 'Gabès',
    address: 'Mtorrech, 6014 Gabès',
    coordinates: { lat: 33.8962, lng: 10.0725 },
    stocks: buildStocks({ A_POS: 14, A_NEG: 6, B_POS: 10, B_NEG: 5, AB_POS: 6, AB_NEG: 4, O_POS: 13, O_NEG: 6 }),
  },
  {
    id: 'hosp-24',
    name: 'Hôpital Régional de Médenine',
    city: 'Médenine',
    address: 'Route de Tataouine, 4100 Médenine',
    coordinates: { lat: 33.3472, lng: 10.4917 },
    stocks: buildStocks({ A_POS: 12, A_NEG: 6, B_POS: 9, B_NEG: 5, AB_POS: 5, AB_NEG: 4, O_POS: 11, O_NEG: 6 }),
  },
  {
    id: 'hosp-25',
    name: 'Hôpital Régional de Tataouine',
    city: 'Tataouine',
    address: 'Cité Mahrajène, 3200 Tataouine',
    coordinates: { lat: 32.9297, lng: 10.4518 },
    stocks: buildStocks({ A_POS: 10, A_NEG: 5, B_POS: 8, B_NEG: 4, AB_POS: 5, AB_NEG: 4, O_POS: 10, O_NEG: 6 }),
  },
  {
    id: 'hosp-26',
    name: 'Hôpital Régional Houcine Bouzaiene',
    city: 'Gafsa',
    address: 'Avenue Habib Bourguiba, 2100 Gafsa',
    coordinates: { lat: 34.425, lng: 8.7842 },
    stocks: buildStocks(
      { A_POS: 13, A_NEG: 6, B_POS: 9, B_NEG: 5, AB_POS: 6, AB_NEG: 4, O_POS: 12, O_NEG: 1 },
      { O_NEG: { unitsAvailable: 1, criticalThreshold: 4 } } // CRITIQUE
    ),
  },
  {
    id: 'hosp-27',
    name: 'Hôpital Régional Hédi Jaballah',
    city: 'Tozeur',
    address: 'Route de Nefta, 2200 Tozeur',
    coordinates: { lat: 33.9197, lng: 8.1335 },
    stocks: buildStocks({ A_POS: 10, A_NEG: 5, B_POS: 8, B_NEG: 4, AB_POS: 5, AB_NEG: 4, O_POS: 11, O_NEG: 6 }),
  },
  {
    id: 'hosp-28',
    name: 'Hôpital Régional de Kébili',
    city: 'Kébili',
    address: 'Avenue des Martyrs, 4200 Kébili',
    coordinates: { lat: 33.7044, lng: 8.969 },
    stocks: buildStocks({ A_POS: 10, A_NEG: 5, B_POS: 8, B_NEG: 4, AB_POS: 5, AB_NEG: 4, O_POS: 10, O_NEG: 6 }),
  },
];

/**
 * Donneurs de test répartis dans les grandes villes de Tunisie pour le module Binôme 2 (donors).
 * Inclut des donneurs éligibles (dernier don > 56 jours) et un donneur non éligible (15 jours).
 */
export const donors = [
  {
    id: 'donor-1',
    fullName: 'Yasmine Ben Ali',
    bloodGroup: 'O_NEG',
    city: 'Tunis',
    phone: '+216 22 410 112',
    email: 'yasmine.benali@example.tn',
    coordinates: { lat: 36.8065, lng: 10.1815 },
    lastDonationDate: daysAgoIso(92), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-2',
    fullName: 'Mehdi Trabelsi',
    bloodGroup: 'O_NEG',
    city: 'Tunis',
    phone: '+216 55 830 245',
    email: 'mehdi.trabelsi@example.tn',
    coordinates: { lat: 36.8189, lng: 10.1658 },
    lastDonationDate: daysAgoIso(15), // NON éligible (< 56 jours : 15 jours)
    isAvailable: true,
  },
  {
    id: 'donor-3',
    fullName: 'Salma Gharbi',
    bloodGroup: 'A_NEG',
    city: 'Bizerte',
    phone: '+216 98 320 674',
    email: 'salma.gharbi@example.tn',
    coordinates: { lat: 37.2781, lng: 9.8692 },
    lastDonationDate: daysAgoIso(140), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-4',
    fullName: 'Amine Khelifi',
    bloodGroup: 'A_POS',
    city: 'Nabeul',
    phone: '+216 24 711 908',
    email: 'amine.khelifi@example.tn',
    coordinates: { lat: 36.4561, lng: 10.7376 },
    lastDonationDate: daysAgoIso(75), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-5',
    fullName: 'Karim Mansouri',
    bloodGroup: 'O_POS',
    city: 'Sousse',
    phone: '+216 29 540 889',
    email: 'karim.mansouri@example.tn',
    coordinates: { lat: 35.8256, lng: 10.6084 },
    lastDonationDate: daysAgoIso(64), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-6',
    fullName: 'Nour Bouazizi',
    bloodGroup: 'A_NEG',
    city: 'Sfax',
    phone: '+216 50 612 334',
    email: 'nour.bouazizi@example.tn',
    coordinates: { lat: 34.7478, lng: 10.7662 },
    lastDonationDate: daysAgoIso(110), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-7',
    fullName: 'Oussama Hammami',
    bloodGroup: 'O_NEG',
    city: 'Gabès',
    phone: '+216 21 904 512',
    email: 'oussama.hammami@example.tn',
    coordinates: { lat: 33.8815, lng: 10.0982 },
    lastDonationDate: daysAgoIso(84), // Éligible (> 56 jours)
    isAvailable: true,
  },
  // === DONNEURS SUPPLÉMENTAIRES DE TEST (TOUS ÉLIGIBLES & DISPONIBLES) ===
  {
    id: 'donor-8',
    fullName: 'Ines Chaabane',
    bloodGroup: 'O_NEG',
    city: 'Tunis',
    phone: '+216 23 415 890',
    email: 'ines.chaabane@example.tn',
    coordinates: { lat: 36.8042, lng: 10.1711 },
    lastDonationDate: daysAgoIso(120), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-9',
    fullName: 'Sami Mejri',
    bloodGroup: 'O_NEG',
    city: 'Tunis',
    phone: '+216 52 741 306',
    email: 'sami.mejri@example.tn',
    coordinates: { lat: 36.7952, lng: 10.1605 },
    lastDonationDate: null, // Primo-donneur : éligible immédiatement
    isAvailable: true,
  },
  {
    id: 'donor-10',
    fullName: 'Meriem Jebali',
    bloodGroup: 'AB_NEG',
    city: 'Ariana',
    phone: '+216 94 218 530',
    email: 'meriem.jebali@example.tn',
    coordinates: { lat: 36.8588, lng: 10.1912 },
    lastDonationDate: daysAgoIso(95), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-11',
    fullName: 'Youssef Ayari',
    bloodGroup: 'A_POS',
    city: 'Tunis',
    phone: '+216 26 609 411',
    email: 'youssef.ayari@example.tn',
    coordinates: { lat: 36.8125, lng: 10.1538 },
    lastDonationDate: daysAgoIso(80), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-12',
    fullName: 'Rania Kammoun',
    bloodGroup: 'B_POS',
    city: 'Ben Arous',
    phone: '+216 58 132 774',
    email: 'rania.kammoun@example.tn',
    coordinates: { lat: 36.7545, lng: 10.2202 },
    lastDonationDate: null, // Primo-donneur : éligible immédiatement
    isAvailable: true,
  },
  {
    id: 'donor-13',
    fullName: 'Hatem Zbidi',
    bloodGroup: 'AB_POS',
    city: 'Tunis',
    phone: '+216 92 845 109',
    email: 'hatem.zbidi@example.tn',
    coordinates: { lat: 36.798, lng: 10.178 },
    lastDonationDate: daysAgoIso(160), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-14',
    fullName: 'Chaima Dridi',
    bloodGroup: 'B_NEG',
    city: 'Kairouan',
    phone: '+216 27 334 620',
    email: 'chaima.dridi@example.tn',
    coordinates: { lat: 35.6752, lng: 10.1005 },
    lastDonationDate: daysAgoIso(105), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-15',
    fullName: 'Bilel Sassi',
    bloodGroup: 'O_NEG',
    city: 'Jendouba',
    phone: '+216 51 908 214',
    email: 'bilel.sassi@example.tn',
    coordinates: { lat: 36.5034, lng: 8.7825 },
    lastDonationDate: daysAgoIso(70), // Éligible (> 56 jours)
    isAvailable: true,
  },
  {
    id: 'donor-16',
    fullName: 'Emna Belhaj',
    bloodGroup: 'O_NEG',
    city: 'Gafsa',
    phone: '+216 25 480 993',
    email: 'emna.belhaj@example.tn',
    coordinates: { lat: 34.4281, lng: 8.7875 },
    lastDonationDate: null, // Primo-donneur : éligible immédiatement
    isAvailable: true,
  },
  {
    id: 'donor-17',
    fullName: 'Tarek Maalej',
    bloodGroup: 'O_POS',
    city: 'Sfax',
    phone: '+216 97 712 458',
    email: 'tarek.maalej@example.tn',
    coordinates: { lat: 34.7445, lng: 10.758 },
    lastDonationDate: daysAgoIso(88), // Éligible (> 56 jours)
    isAvailable: true,
  },
];
