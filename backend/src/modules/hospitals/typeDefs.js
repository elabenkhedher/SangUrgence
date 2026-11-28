export const hospitalTypeDefs = `#graphql
  type BloodStock {
    bloodGroup: BloodGroup!
    unitsAvailable: Int!
    criticalThreshold: Int!
    isCritical: Boolean!
    hospitalId: ID!
    hospitalName: String!
  }

  type Hospital {
    id: ID!
    name: String!
    city: String!
    address: String!
    coordinates: Coordinates!
    stocks: [BloodStock!]!
  }

  type AiAssistantResponse {
    answer: String!
    mode: String!
    criticalCount: Int!
    sources: [String!]!
  }

  input UpdateBloodStockInput {
    hospitalId: ID!
    bloodGroup: BloodGroup!
    delta: Int!
  }

  extend type Query {
    hospitals(city: String): [Hospital!]!
    hospital(id: ID!): Hospital
    criticalStocks: [BloodStock!]!
    askHospitalAssistant(question: String!, hospitalId: ID): AiAssistantResponse!
  }

  extend type Mutation {
    updateBloodStock(input: UpdateBloodStockInput!): BloodStock!
  }
`;
