/**
 * @file donors/typeDefs.js
 * Définit le schéma GraphQL du module Donneurs : type Donor (avec éligibilité et distance),
 * input RegisterDonorInput, queries de recherche et mutations d'inscription/disponibilité/don.
 */
export const donorTypeDefs = `#graphql
  # Représente un donneur avec son statut d'éligibilité (56 jours) et sa distance optionnelle
  type Donor {
    id: ID!
    fullName: String!
    bloodGroup: BloodGroup!
    city: String!
    phone: String!
    email: String!
    coordinates: Coordinates!
    lastDonationDate: String
    isAvailable: Boolean!
    isEligible: Boolean!
    eligibilityReason: String!
    distanceKm: Float
  }

  # Données nécessaires à l'inscription d'un nouveau donneur
  input RegisterDonorInput {
    fullName: String!
    bloodGroup: BloodGroup!
    city: String!
    phone: String!
    email: String!
    lat: Float!
    lng: Float!
    lastDonationDate: String
    isAvailable: Boolean = true
  }

  extend type Query {
    donors(bloodGroup: BloodGroup, onlyEligible: Boolean, city: String): [Donor!]!
    donor(id: ID!): Donor
    nearbyEligibleDonors(
      bloodGroup: BloodGroup!
      lat: Float!
      lng: Float!
      maxDistanceKm: Float = 25
    ): [Donor!]!
  }

  extend type Mutation {
    registerDonor(input: RegisterDonorInput!): Donor!
    updateDonorAvailability(donorId: ID!, isAvailable: Boolean!): Donor!
    recordDonation(donorId: ID!, hospitalId: ID!, units: Int = 1): Donor!
  }
`;
