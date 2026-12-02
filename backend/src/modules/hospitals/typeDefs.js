/**
 * @file hospitals/typeDefs.js
 * Définit le schéma GraphQL du module Hôpitaux : types Hospital, BloodStock, AiAssistantResponse,
 * input UpdateBloodStockInput, queries de consultation/RAG et mutation de mise à jour des stocks.
 */
export const hospitalTypeDefs = `#graphql
  # Stock d'un groupe sanguin pour un hôpital donné (isCritical calculé selon le seuil)
  type BloodStock {
    bloodGroup: BloodGroup!
    unitsAvailable: Int!
    criticalThreshold: Int!
    isCritical: Boolean!
    hospitalId: ID!
    hospitalName: String!
  }

  # Établissement hospitalier avec ses coordonnées GPS et l'inventaire des 8 groupes
  type Hospital {
    id: ID!
    name: String!
    city: String!
    address: String!
    coordinates: Coordinates!
    stocks: [BloodStock!]!
  }

  # Réponse structurée retournée par l'assistant médical RAG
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
