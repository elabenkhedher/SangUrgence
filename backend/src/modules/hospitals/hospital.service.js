import { GraphQLError } from 'graphql';
import { hospitals } from '../../shared/seedData.js';

const formatStock = (hospital, stock) => ({
  bloodGroup: stock.bloodGroup,
  unitsAvailable: stock.unitsAvailable,
  criticalThreshold: stock.criticalThreshold,
  isCritical: stock.unitsAvailable <= stock.criticalThreshold,
  hospitalId: hospital.id,
  hospitalName: hospital.name,
});

const formatHospital = (hospital) => ({
  ...hospital,
  stocks: hospital.stocks.map((stock) => formatStock(hospital, stock)),
});

/**
 * Retourne la liste des hôpitaux, filtrée optionnellement par ville.
 */
export function getHospitals(city) {
  const normalizedCity = city?.trim().toLowerCase();

  const filtered = normalizedCity
    ? hospitals.filter((h) => h.city.toLowerCase() === normalizedCity)
    : hospitals;

  return filtered.map(formatHospital);
}

/**
 * [CONTRAT BINÔME 2] Récupère un hôpital par son identifiant.
 * @param {string} id
 * @returns {object|null}
 */
export function getHospitalById(id) {
  const hospital = hospitals.find((h) => h.id === id);
  return hospital ? formatHospital(hospital) : null;
}

/**
 * Retourne tous les stocks dont le niveau est inférieur ou égal au seuil critique.
 */
export function getCriticalStocks() {
  const critical = [];

  for (const hospital of hospitals) {
    for (const stock of hospital.stocks) {
      if (stock.unitsAvailable <= stock.criticalThreshold) {
        critical.push(formatStock(hospital, stock));
      }
    }
  }

  return critical;
}

/**
 * Met à jour le stock d'un groupe sanguin pour un hôpital donné.
 * Lève une GraphQLError si le nouveau stock devait être inférieur à 0.
 */
export function updateBloodStock(hospitalId, bloodGroup, delta) {
  if (!Number.isInteger(delta)) {
    throw new GraphQLError(
      'La variation de stock (delta) doit être un entier valide.',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  const hospital = hospitals.find((h) => h.id === hospitalId);
  if (!hospital) {
    throw new GraphQLError(
      `Hôpital introuvable pour l'identifiant "${hospitalId}".`,
      { extensions: { code: 'NOT_FOUND' } }
    );
  }

  const stock = hospital.stocks.find((s) => s.bloodGroup === bloodGroup);
  if (!stock) {
    throw new GraphQLError(
      `Groupe sanguin "${bloodGroup}" introuvable pour l'hôpital "${hospital.name}".`,
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  const nextUnits = stock.unitsAvailable + delta;
  if (nextUnits < 0) {
    throw new GraphQLError(
      `Opération impossible : le stock de ${bloodGroup} à ${hospital.name} ne peut pas devenir négatif (stock actuel : ${stock.unitsAvailable}, retrait demandé : ${Math.abs(delta)}).`,
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  stock.unitsAvailable = nextUnits;
  return formatStock(hospital, stock);
}

/**
 * [CONTRAT BINÔME 2] Incrémente le stock d'un groupe sanguin suite à un don validé.
 * @param {string} hospitalId
 * @param {string} bloodGroup
 * @param {number} units
 */
export function incrementStock(hospitalId, bloodGroup, units) {
  if (!Number.isInteger(units) || units <= 0) {
    throw new GraphQLError(
      'Le nombre de poches à incrémenter (units) doit être un entier strictement positif.',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  return updateBloodStock(hospitalId, bloodGroup, units);
}

export const hospitalService = {
  getHospitals,
  getHospitalById,
  getCriticalStocks,
  updateBloodStock,
  incrementStock,
};

export default hospitalService;
