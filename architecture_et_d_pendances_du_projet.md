# 🩸 Plateforme GraphQL de Gestion des Dons de Sang et Alertes d'Urgence
**Architecture Technique, Contrat d'Interface & Dépendances (Binôme 1 & Binôme 2)**

---

## 1. Vue d'ensemble de l'Architecture

Le projet repose sur une **architecture monolithique modulaire orientée domaines** (esprit SOA) avec un point d'entrée unique `/graphql` supportant les **Queries**, **Mutations** et **Subscriptions temps réel (WebSockets)**.

### Arborescence complète du projet

```text
blood-donation-graphql/
├── backend/
│   ├── package.json
│   └── src/
│       ├── shared/
│       │   ├── baseTypeDefs.js        # Enums communs (BloodGroup, AlertUrgency, AlertStatus) & Coordinates
│       │   ├── pubsub.js              # Instance PubSub partagée pour les Subscriptions temps réel
│       │   └── seedData.js            # Jeu de données initiales (Hôpitaux, Stocks critiques dont O-, Donneurs)
│       ├── modules/
│       │   ├── hospitals/             # [EXCLUSIF BINÔME 1]
│       │   │   ├── typeDefs.js        # Types Hospital, BloodStock, Queries & Mutations
│       │   │   ├── resolvers.js       # Résolveurs + calcul dynamique isCritical
│       │   │   └── hospital.service.js# Logique métier & signatures partagées
│       │   ├── donors/                # [EXCLUSIF BINÔME 2]
│       │   │   ├── typeDefs.js
│       │   │   ├── resolvers.js
│       │   │   └── donor.service.js
│       │   └── alerts/                # [EXCLUSIF BINÔME 2]
│       │       ├── typeDefs.js
│       │       ├── resolvers.js
│       │       └── alert.service.js
│       ├── schema.js                  # Fusion automatique (mergeTypeDefs / mergeResolvers / makeExecutableSchema)
│       └── server.js                  # Serveur Express + Apollo Server + graphql-ws (WebSockets) sur /graphql
│
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── apollo/
        │   └── client.js              # Configuration Apollo Client (HTTP + WebSocket split link)
        ├── pages/
        │   ├── HospitalDashboard.jsx  # [EXCLUSIF BINÔME 1] Vue Hôpital (stocks, badges critiques, formulaires)
        │   └── DonorPortal.jsx        # [EXCLUSIF BINÔME 2] Vue Donneur temps réel
        ├── components/
        │   ├── hospital/              # Composants dédiés au Dashboard Hôpital (Binôme 1)
        │   └── donor/                 # Composants dédiés à l'Espace Donneur (Binôme 2)
        └── App.jsx                    # Navigation simple entre Vue Hôpital et Vue Donneur
```

---

## 2. Contrat d'Interface Commun (Règles d'Indépendance)

Pour éviter tout conflit Git et permettre des tests autonomes :

### A. Enums GraphQL partagés (`src/shared/baseTypeDefs.js`)
> **Note GraphQL** : Les caractères `+` et `-` n'étant pas autorisés dans les noms d'Enums GraphQL, on utilise la convention standard ci-dessous :
- `enum BloodGroup`: `A_POS`, `A_NEG`, `B_POS`, `B_NEG`, `AB_POS`, `AB_NEG`, `O_POS`, `O_NEG`
- `enum AlertUrgency`: `NORMAL`, `URGENT`, `CRITICAL`
- `enum AlertStatus`: `OPEN`, `RESOLVED`, `CANCELLED`
- `type Coordinates`: `{ lat: Float!, lng: Float! }`

### B. Signatures de Services figées
Les modules communiquent exclusivement via ces fonctions :
1. **Exposées par Binôme 1 (`hospital.service.js`)** :
   - `hospitalService.getHospitalById(id)`
   - `hospitalService.incrementStock(hospitalId, bloodGroup, units)`
2. **Exposées par Binôme 2 (`donor.service.js`)** :
   - `donorService.findMatchingEligibleDonors(bloodGroup, coordinates, maxDistanceKm)`

---

## 3. Périmètre Détaillé du Binôme 1 (50%)

1. **Infrastructure Serveur (`server.js`, `schema.js`, `shared/`)** :
   - Serveur Apollo Server v4 monté sur Express (`/graphql`).
   - Support WebSockets via `graphql-ws` + `ws` dès l'initialisation.
   - Fusion dynamique des schémas/résolveurs avec `@graphql-tools/merge` et `@graphql-tools/schema`.
   - Jeu de données `seedData.js` prêt pour la démo (plusieurs hôpitaux, un manque critique en `O_NEG`, des donneurs éligibles et non éligibles).
2. **Module Hôpitaux (`src/modules/hospitals/`)** :
   - Types `Hospital` et `BloodStock` avec champ calculé `isCritical: Boolean!` (`unitsAvailable <= criticalThreshold`).
   - Queries : `hospitals(city: String)`, `hospital(id: ID!)`, `criticalStocks`.
   - Mutation : `updateBloodStock(input: UpdateBloodStockInput!)` avec validation stricte empêchant un stock négatif.
3. **Frontend — Vue Hôpital (`HospitalDashboard.jsx`)** :
   - Sélection d'un hôpital et affichage de ses 8 groupes sanguins.
   - Mise en évidence visuelle (badges rouges) des stocks où `isCritical === true`.
   - Formulaire connecté à `updateBloodStock` (ajout/retrait de poches).
   - Formulaire de déclenchement d'alerte d'urgence (prêt à appeler `createBloodAlert` de Binôme 2).

---

## 4. Dépendances Techniques

### Backend (`backend/package.json`)

**Commande d'installation :**
```bash
npm init -y
npm install @apollo/server express cors graphql graphql-ws ws graphql-subscriptions @graphql-tools/merge @graphql-tools/schema
npm install -D nodemon
```

| Package | Rôle |
| :--- | :--- |
| `@apollo/server` | Serveur GraphQL principal (Apollo Server v4) |
| `express` & `cors` | Serveur HTTP et gestion CORS pour le frontend |
| `graphql` | Moteur et spécification GraphQL |
| `graphql-ws` & `ws` | Protocole WebSockets natif pour les Subscriptions temps réel |
| `graphql-subscriptions` | Moteur événementiel `PubSub` pour diffuser les alertes |
| `@graphql-tools/merge` | Fusion modulaire (`mergeTypeDefs`, `mergeResolvers`) |
| `@graphql-tools/schema` | Création du schéma exécutable (`makeExecutableSchema`) |
| `nodemon` *(dev)* | Rechargement automatique du serveur en développement |

### Frontend (`frontend/package.json`)

**Commande d'installation :**
```bash
npm create vite@latest frontend -- --template react
cd frontend
npm install @apollo/client graphql graphql-ws lucide-react
npm install -D tailwindcss @tailwindcss/vite
```

| Package | Rôle |
| :--- | :--- |
| `react` & `vite` | Application web moderne et rapide |
| `@apollo/client` | Client GraphQL (Queries, Mutations, Cache, Subscriptions) |
| `graphql` & `graphql-ws` | Support GraphQL et connexion WebSocket côté client |
| `tailwindcss` | Design moderne, responsive et badges d'alertes critiques |
| `lucide-react` | Icônes médicales et d'interface (sang, alertes, hôpital) |

---

## 5. Protocole de Validation Autonome (Binôme 1)

1. Lancer le backend (`npm run dev`) et ouvrir Apollo Sandbox sur `http://localhost:4000/graphql`.
2. Exécuter la query `hospitals` et vérifier que `isCritical` retourne `true` sur les stocks faibles (notamment `O_NEG`).
3. Exécuter la mutation `updateBloodStock` :
   - Tester une incrémentation/décrémentation valide et vérifier le recalcul immédiat de `isCritical`.
   - Tester un retrait supérieur au stock disponible et vérifier que l'erreur est levée (jamais de stock négatif).
4. Lancer le frontend (`npm run dev`), ouvrir la **Vue Hôpital**, et vérifier l'affichage des stocks, les badges critiques et les interactions des formulaires.