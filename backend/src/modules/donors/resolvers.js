/**
 * @file donors/resolvers.js
 * Relie les champs GraphQL du module Donneurs aux fonctions métier de donor.service.js.
 */
import { donorService, evaluateDonorEligibility } from './donor.service.js';

export const donorResolvers = {
  // Champs calculés dynamiquement si absents de l'objet source
  Donor: {
    isEligible: (donor) =>
      typeof donor.isEligible === 'boolean'
        ? donor.isEligible
        : evaluateDonorEligibility(donor.lastDonationDate).isEligible,
    eligibilityReason: (donor) =>
      donor.eligibilityReason ??
      evaluateDonorEligibility(donor.lastDonationDate).eligibilityReason,
  },

  // Requêtes de lecture et de recherche géographique
  Query: {
    donors: (_, { bloodGroup, onlyEligible, city }) =>
      donorService.getDonors({ bloodGroup, onlyEligible, city }),
    donor: (_, { id }) => donorService.getDonorById(id),
    nearbyEligibleDonors: (_, { bloodGroup, lat, lng, maxDistanceKm }) =>
      donorService.getNearbyEligibleDonors({
        bloodGroup,
        lat,
        lng,
        maxDistanceKm: maxDistanceKm ?? 25,
      }),
  },

  // Mutations d'écriture dans SQLite (avec crédit du stock hôpital lors d'un don)
  Mutation: {
    registerDonor: (_, { input }) => donorService.registerDonor(input),
    updateDonorAvailability: (_, { donorId, isAvailable }) =>
      donorService.updateDonorAvailability(donorId, isAvailable),
    recordDonation: (_, { donorId, hospitalId, units }) =>
      donorService.recordDonation(donorId, hospitalId, units ?? 1),
  },
};
