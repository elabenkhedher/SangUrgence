export const baseTypeDefs = `#graphql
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

  enum AlertUrgency {
    NORMAL
    URGENT
    CRITICAL
  }

  enum AlertStatus {
    OPEN
    RESOLVED
    CANCELLED
  }

  type Coordinates {
    lat: Float!
    lng: Float!
  }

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
