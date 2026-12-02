/**
 * @file hospitals/resolvers.js
 * Relie les opérations GraphQL du module Hôpitaux aux services hospitaliers et à l'assistant IA RAG.
 */
import { hospitalService } from './hospital.service.js';
import { askHospitalAssistant } from './aiAssistant.service.js';

export const hospitalResolvers = {
  // Recalcule dynamiquement le statut critique d'un stock par rapport à son seuil
  BloodStock: {
    isCritical: (stock) => stock.unitsAvailable <= stock.criticalThreshold,
  },

  Query: {
    hospitals: (_, { city }) => hospitalService.getHospitals(city),
    hospital: (_, { id }) => hospitalService.getHospitalById(id),
    criticalStocks: () => hospitalService.getCriticalStocks(),
    askHospitalAssistant: (_, { question, hospitalId }) =>
      askHospitalAssistant(question, hospitalId),
  },

  Mutation: {
    updateBloodStock: (_, { input }) =>
      hospitalService.updateBloodStock(
        input.hospitalId,
        input.bloodGroup,
        input.delta
      ),
  },
};
