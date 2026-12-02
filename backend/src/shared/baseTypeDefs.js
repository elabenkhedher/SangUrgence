/**
 * @file baseTypeDefs.js
 * Définit les types GraphQL partagés entre tous les modules :
 * les énumérations communes, le type Coordinates et les types racines extensibles.
 */
export const baseTypeDefs = `#graphql
  # Groupes sanguins standards (sans + / - car interdits dans les noms d'enum GraphQL)
  enum BloodGroup {
    A_POS
    A_NEG
    B_POS
    B_NEG
    AB_POS
    AB_NEG
    O_POS
    O_NEG
  }

  # Niveaux de priorité d'une alerte de besoin en sang
  enum AlertUrgency {
    NORMAL
    URGENT
    CRITICAL
  }

  # Cycle de vie d'une alerte
  enum AlertStatus {
    OPEN
    RESOLVED
    CANCELLED
  }

  # Position géographique (utilisée pour le calcul de distance Haversine)
  type Coordinates {
    lat: Float!
    lng: Float!
  }

  # Types racines vides étendus ensuite par chaque module avec "extend type"
  type Query {
    _empty: String
  }

  type Mutation {
    _empty: String
  }

  type Subscription {
    _empty: String
  }
`;
