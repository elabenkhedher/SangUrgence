import { hospitalService } from './hospital.service.js';
import { askHospitalAssistant } from './aiAssistant.service.js';

export const hospitalResolvers = {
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
