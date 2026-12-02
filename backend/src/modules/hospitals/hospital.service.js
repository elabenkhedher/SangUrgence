/**
 * @file hospital.service.js
 * Logique métier du module Hôpitaux : lecture des hôpitaux et stocks critiques dans SQLite,
 * mise à jour sécurisée des stocks (jamais négatif) et contrat partagé getHospitalById / incrementStock.
 */
import { GraphQLError } from 'graphql';
import { db } from '../../shared/db.js';
import { BLOOD_GROUPS } from '../../shared/seedData.js';

const BLOOD_GROUP_ORDER = new Map(
  BLOOD_GROUPS.map((bg, index) => [bg, index])
);

const sortStocks = (stocks) =>
  stocks.sort(
    (a, b) =>
      (BLOOD_GROUP_ORDER.get(a.bloodGroup) ?? 99) -
      (BLOOD_GROUP_ORDER.get(b.bloodGroup) ?? 99)
  );

const mapStockRow = (row) => ({
  bloodGroup: row.blood_group,
  unitsAvailable: row.units_available,
  criticalThreshold: row.critical_threshold,
  isCritical: row.units_available <= row.critical_threshold,
  hospitalId: row.hospital_id,
  hospitalName: row.hospital_name,
});

const mapHospitalRow = (row, stockRows) => ({
  id: row.id,
  name: row.name,
  city: row.city,
  address: row.address,
  coordinates: {
    lat: row.lat,
    lng: row.lng,
  },
  stocks: sortStocks(stockRows.map(mapStockRow)),
});

const selectAllHospitalsStmt = db.prepare(`
  SELECT id, name, city, address, lat, lng
  FROM hospitals
  ORDER BY rowid ASC
`);

const selectHospitalsByCityStmt = db.prepare(`
  SELECT id, name, city, address, lat, lng
  FROM hospitals
  WHERE LOWER(city) = LOWER(?)
  ORDER BY rowid ASC
`);

const selectHospitalByIdStmt = db.prepare(`
  SELECT id, name, city, address, lat, lng
  FROM hospitals
  WHERE id = ?
`);

const selectAllStocksStmt = db.prepare(`
  SELECT
    bs.hospital_id,
    h.name AS hospital_name,
    bs.blood_group,
    bs.units_available,
    bs.critical_threshold
  FROM blood_stocks bs
  INNER JOIN hospitals h ON h.id = bs.hospital_id
`);

const selectStocksByHospitalStmt = db.prepare(`
  SELECT
    bs.hospital_id,
    h.name AS hospital_name,
    bs.blood_group,
    bs.units_available,
    bs.critical_threshold
  FROM blood_stocks bs
  INNER JOIN hospitals h ON h.id = bs.hospital_id
  WHERE bs.hospital_id = ?
`);

const selectCriticalStocksStmt = db.prepare(`
  SELECT
    bs.hospital_id,
    h.name AS hospital_name,
    bs.blood_group,
    bs.units_available,
    bs.critical_threshold
  FROM blood_stocks bs
  INNER JOIN hospitals h ON h.id = bs.hospital_id
  WHERE bs.units_available <= bs.critical_threshold
  ORDER BY h.rowid ASC
`);

const selectSingleStockStmt = db.prepare(`
  SELECT
    bs.hospital_id,
    h.name AS hospital_name,
    bs.blood_group,
    bs.units_available,
    bs.critical_threshold
  FROM blood_stocks bs
  INNER JOIN hospitals h ON h.id = bs.hospital_id
  WHERE bs.hospital_id = ? AND bs.blood_group = ?
`);

const updateStockUnitsStmt = db.prepare(`
  UPDATE blood_stocks
  SET units_available = ?
  WHERE hospital_id = ? AND blood_group = ?
`);

/**
 * Retourne la liste des hôpitaux depuis SQLite, filtrée optionnellement par ville.
 */
export function getHospitals(city) {
  const normalizedCity = city?.trim();
  const hospitalRows = normalizedCity
    ? selectHospitalsByCityStmt.all(normalizedCity)
    : selectAllHospitalsStmt.all();

  if (hospitalRows.length === 0) {
    return [];
  }

  const allStockRows = selectAllStocksStmt.all();
  const stocksByHospital = new Map();

  for (const row of allStockRows) {
    if (!stocksByHospital.has(row.hospital_id)) {
      stocksByHospital.set(row.hospital_id, []);
    }
    stocksByHospital.get(row.hospital_id).push(row);
  }

  return hospitalRows.map((h) =>
    mapHospitalRow(h, stocksByHospital.get(h.id) || [])
  );
}

/**
 * [CONTRAT BINÔME 2] Récupère un hôpital par son identifiant depuis SQLite.
 * @param {string} id
 * @returns {object|null}
 */
export function getHospitalById(id) {
  const hospitalRow = selectHospitalByIdStmt.get(id);
  if (!hospitalRow) return null;

  const stockRows = selectStocksByHospitalStmt.all(id);
  return mapHospitalRow(hospitalRow, stockRows);
}

/**
 * Retourne tous les stocks critiques depuis SQLite (units_available <= critical_threshold).
 */
export function getCriticalStocks() {
  const rows = selectCriticalStocksStmt.all();
  return rows.map(mapStockRow);
}

/**
 * Met à jour de façon persistante le stock d'un groupe sanguin dans SQLite.
 * Lève une GraphQLError si le nouveau stock devait être inférieur à 0.
 */
export function updateBloodStock(hospitalId, bloodGroup, delta) {
  if (!Number.isInteger(delta)) {
    throw new GraphQLError(
      'La variation de stock (delta) doit être un entier valide.',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  const hospitalRow = selectHospitalByIdStmt.get(hospitalId);
  if (!hospitalRow) {
    throw new GraphQLError(
      `Hôpital introuvable pour l'identifiant "${hospitalId}".`,
      { extensions: { code: 'NOT_FOUND' } }
    );
  }

  const stockRow = selectSingleStockStmt.get(hospitalId, bloodGroup);
  if (!stockRow) {
    throw new GraphQLError(
      `Groupe sanguin "${bloodGroup}" introuvable pour l'hôpital "${hospitalRow.name}".`,
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  const nextUnits = stockRow.units_available + delta;
  if (nextUnits < 0) {
    throw new GraphQLError(
      `Opération impossible : le stock de ${bloodGroup} à ${hospitalRow.name} ne peut pas devenir négatif (stock actuel : ${stockRow.units_available}, retrait demandé : ${Math.abs(delta)}).`,
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  updateStockUnitsStmt.run(nextUnits, hospitalId, bloodGroup);

  const updatedRow = selectSingleStockStmt.get(hospitalId, bloodGroup);
  return mapStockRow(updatedRow);
}

/**
 * [CONTRAT BINÔME 2] Incrémente le stock d'un groupe sanguin dans SQLite suite à un don validé.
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
