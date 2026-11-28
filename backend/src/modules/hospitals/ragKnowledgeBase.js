/**
 * Base de connaissances médicale structurée pour le moteur RAG (Binôme 1).
 * Chaque chunk contient : id, title, category, keywords, content.
 */
export const ragKnowledgeBase = [
  // === COMPATIBILITÉ SANGUINE (8 GROUPES) ===
  {
    id: 'compat-o-neg',
    title: 'Compatibilité O-',
    category: 'Compatibilité sanguine',
    keywords: [
      'O-',
      'O_NEG',
      'O négatif',
      'donneur universel',
      'compatibilité',
      'transfusion',
      'recevoir',
      'donner',
    ],
    content:
      "Le groupe O- (O_NEG) est le donneur universel de globules rouges : ses poches peuvent être transfusées à tous les groupes sanguins (O-, O+, A-, A+, B-, B+, AB-, AB+), ce qui le rend vital en urgence absolue sans groupage préalable. En revanche, un patient O- ne peut recevoir que du sang O-.",
  },
  {
    id: 'compat-o-pos',
    title: 'Compatibilité O+',
    category: 'Compatibilité sanguine',
    keywords: [
      'O+',
      'O_POS',
      'O positif',
      'compatibilité',
      'transfusion',
      'recevoir',
      'donner',
    ],
    content:
      'Le groupe O+ (O_POS) peut donner ses globules rouges à tous les groupes Rhésus positif : O+, A+, B+ et AB+. Un patient O+ peut recevoir du sang des groupes O- et O+ uniquement.',
  },
  {
    id: 'compat-a-neg',
    title: 'Compatibilité A-',
    category: 'Compatibilité sanguine',
    keywords: [
      'A-',
      'A_NEG',
      'A négatif',
      'compatibilité',
      'transfusion',
      'recevoir',
      'donner',
    ],
    content:
      'Le groupe A- (A_NEG) peut donner ses globules rouges aux groupes A-, A+, AB- et AB+. Un patient A- peut recevoir uniquement du sang des groupes O- et A-.',
  },
  {
    id: 'compat-a-pos',
    title: 'Compatibilité A+',
    category: 'Compatibilité sanguine',
    keywords: [
      'A+',
      'A_POS',
      'A positif',
      'compatibilité',
      'transfusion',
      'recevoir',
      'donner',
    ],
    content:
      'Le groupe A+ (A_POS) peut donner ses globules rouges aux groupes A+ et AB+. Un patient A+ peut recevoir du sang des groupes O-, O+, A- et A+.',
  },
  {
    id: 'compat-b-neg',
    title: 'Compatibilité B-',
    category: 'Compatibilité sanguine',
    keywords: [
      'B-',
      'B_NEG',
      'B négatif',
      'compatibilité',
      'transfusion',
      'recevoir',
      'donner',
    ],
    content:
      'Le groupe B- (B_NEG) peut donner ses globules rouges aux groupes B-, B+, AB- et AB+. Un patient B- peut recevoir uniquement du sang des groupes O- et B-.',
  },
  {
    id: 'compat-b-pos',
    title: 'Compatibilité B+',
    category: 'Compatibilité sanguine',
    keywords: [
      'B+',
      'B_POS',
      'B positif',
      'compatibilité',
      'transfusion',
      'recevoir',
      'donner',
    ],
    content:
      'Le groupe B+ (B_POS) peut donner ses globules rouges aux groupes B+ et AB+. Un patient B+ peut recevoir du sang des groupes O-, O+, B- et B+.',
  },
  {
    id: 'compat-ab-neg',
    title: 'Compatibilité AB-',
    category: 'Compatibilité sanguine',
    keywords: [
      'AB-',
      'AB_NEG',
      'AB négatif',
      'compatibilité',
      'transfusion',
      'recevoir',
      'donner',
    ],
    content:
      'Le groupe AB- (AB_NEG) peut donner ses globules rouges aux groupes AB- et AB+. Un patient AB- peut recevoir du sang des groupes O-, A-, B- et AB-.',
  },
  {
    id: 'compat-ab-pos',
    title: 'Compatibilité AB+',
    category: 'Compatibilité sanguine',
    keywords: [
      'AB+',
      'AB_POS',
      'AB positif',
      'receveur universel',
      'compatibilité',
      'transfusion',
      'recevoir',
      'donner',
    ],
    content:
      "Le groupe AB+ (AB_POS) est le receveur universel de globules rouges : un patient AB+ peut recevoir du sang de tous les groupes (O-, O+, A-, A+, B-, B+, AB-, AB+). En revanche, ses globules rouges ne peuvent être transfusés qu'à un receveur AB+.",
  },

  // === PROTOCOLES D'URGENCE ===
  {
    id: 'proto-critical-stock',
    title: 'Protocole Stock Critique',
    category: "Protocoles d'urgence",
    keywords: [
      'critique',
      'seuil',
      'pénurie',
      'alerte',
      'urgence',
      'protocole',
      'isCritical',
      'stock',
    ],
    content:
      "Un stock passe en état CRITIQUE dès que le nombre de poches disponibles est inférieur ou égal au seuil critique de l'établissement (unitsAvailable <= criticalThreshold). La conduite à tenir impose : 1) vérifier les substituts compatibles immédiats (ex. O- en urgence vitale), 2) déclencher une alerte d'urgence (URGENT ou CRITICAL) vers les donneurs éligibles, 3) solliciter un transfert inter-hôpitaux prioritaire.",
  },
  {
    id: 'proto-interhospital-transfer',
    title: 'Transfert Inter-Hôpitaux (Haversine)',
    category: "Protocoles d'urgence",
    keywords: [
      'transfert',
      'inter-hôpitaux',
      'proximité',
      'distance',
      'Haversine',
      'surplus',
      'approvisionnement',
      'transport',
    ],
    content:
      "En cas de tension critique sur un groupe sanguin, la régulation priorise les transferts inter-hôpitaux depuis les centres disposant d'un surplus (stock supérieur au seuil critique) les plus proches géographiquement selon la distance Haversine (en km). Le transport s'effectue en caisson isotherme validé entre 2 °C et 6 °C avec traçabilité des lots.",
  },

  // === CONSERVATION & LOGISTIQUE ===
  {
    id: 'log-rbc-storage',
    title: 'Conservation Globules Rouges (CGR)',
    category: 'Conservation & Logistique',
    keywords: [
      'conservation',
      'globules rouges',
      'CGR',
      '42 jours',
      'température',
      'chaîne du froid',
      'durée de vie',
      'logistique',
    ],
    content:
      'Les concentrés de globules rouges (CGR) se conservent au maximum 42 jours entre +2 °C et +6 °C en enceinte réfrigérée sécurisée. Le respect strict de la chaîne du froid et la rotation FIFO (premier périmé, premier sorti) sont obligatoires pour éviter toute hémolyse ou perte de poches.',
  },
  {
    id: 'log-platelets-plasma',
    title: 'Conservation Plaquettes & Plasma',
    category: 'Conservation & Logistique',
    keywords: [
      'plaquettes',
      '5 jours',
      'plasma',
      'congelé',
      '1 an',
      '12 mois',
      'conservation',
      'durée de vie',
      'logistique',
    ],
    content:
      "Les concentrés plaquettaires ont une durée de vie très courte de 5 jours seulement, conservés entre +20 °C et +24 °C sous agitation continue. Le plasma frais congelé (PFC) se conserve jusqu'à 1 an (12 mois) à une température inférieure ou égale à -25 °C.",
  },

  // === RÈGLES DE DON EN TUNISIE (CNTS) ===
  {
    id: 'cnts-tunisia-rules',
    title: 'Règles de Don en Tunisie (CNTS)',
    category: 'Règles de don (CNTS)',
    keywords: [
      'CNTS',
      'Tunisie',
      'donneur',
      'éligibilité',
      '56 jours',
      'âge',
      '18 ans',
      '65 ans',
      'poids',
      '50 kg',
      'délai',
    ],
    content:
      "Selon les règles du Centre National de Transfusion Sanguine (CNTS) en Tunisie, un donneur de sang total doit être âgé de 18 à 65 ans, peser au minimum 50 kg, être en bonne santé lors de l'entretien médical pré-don, et respecter un délai légal minimum de 56 jours (8 semaines) entre deux dons de sang total.",
  },
];
