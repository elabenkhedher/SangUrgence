import { donorService, evaluateDonorEligibility } from './donor.service.js';

export const donorResolvers = {
  Donor: {
    isEligible: (donor) =>
      typeof donor.isEligible === 'boolean'
        ? donor.isEligible
        : evaluateDonorEligibility(donor.lastDonationDate).isEligible,
    eligibilityReason: (donor) =>
      donor.eligibilityReason ??
      evaluateDonorEligibility(donor.lastDonationDate).eligibilityReason,
  },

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

  Mutation: {
    registerDonor: (_, { input }) => donorService.registerDonor(input),
    updateDonorAvailability: (_, { donorId, isAvailable }) =>
      donorService.updateDonorAvailability(donorId, isAvailable),
    recordDonation: (_, { donorId, hospitalId, units }) =>
      donorService.recordDonation(donorId, hospitalId, units ?? 1),
  },
};
