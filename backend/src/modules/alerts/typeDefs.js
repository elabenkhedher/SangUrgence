/**
 * @file alerts/typeDefs.js
 * Définit le schéma GraphQL du module Alertes : type BloodAlert, input CreateBloodAlertInput,
 * queries de consultation, mutations de création/statut et subscription temps réel bloodAlertCreated.
 */
export const alertTypeDefs = `#graphql
  # Alerte de besoin en sang liée à un hôpital et aux donneurs éligibles proches
  type BloodAlert {
    id: ID!
    hospital: Hospital!
    bloodGroup: BloodGroup!
    unitsNeeded: Int!
    urgency: AlertUrgency!
    status: AlertStatus!
    message: String
    maxDistanceKm: Float!
    createdAt: String!
    matchingDonors: [Donor!]!
  }

  # Paramètres d'entrée pour diffuser une nouvelle alerte d'urgence
  input CreateBloodAlertInput {
    hospitalId: ID!
    bloodGroup: BloodGroup!
    unitsNeeded: Int!
    urgency: AlertUrgency = URGENT
    maxDistanceKm: Float = 25
    message: String
  }

  extend type Query {
    alerts(status: AlertStatus): [BloodAlert!]!
    alert(id: ID!): BloodAlert
  }

  extend type Mutation {
    createBloodAlert(input: CreateBloodAlertInput!): BloodAlert!
    updateAlertStatus(alertId: ID!, status: AlertStatus!): BloodAlert!
  }

  # Diffusion temps réel via WebSocket (filtrable par groupe sanguin et ville)
  extend type Subscription {
    bloodAlertCreated(bloodGroup: BloodGroup, city: String): BloodAlert!
  }
`;
