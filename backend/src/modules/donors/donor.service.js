/**
 * @file donor.service.js
 * Logique métier du module Donneurs : gestion SQLite des donneurs, calcul d'éligibilité
 * médicale (délai légal de 56 jours), calcul de distance Haversine et enregistrement des dons.
 */
import crypto from 'node:crypto';
import { GraphQLError } from 'graphql';
import { db } from '../../shared/db.js';
import { BLOOD_GROUPS } from '../../shared/seedData.js';
import {
  getHospitalById,
  incrementStock,
} from '../hospitals/hospital.service.js';

export const MIN_DONATION_INTERVAL_DAYS = 56;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const EARTH_RADIUS_KM = 6371;

const normalizeText = (value) =>
  (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

function validateCoordinates(coordinates) {
  const lat = coordinates?.lat;
  const lng = coordinates?.lng;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    throw new GraphQLError(
      'Les coordonnées GPS (lat, lng) doivent être valides (lat ∈ [-90, 90], lng ∈ [-180, 180]).',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }
}

/**
 * Calcule la distance géodésique (formule de Haversine) en kilomètres entre deux coordonnées { lat, lng }.
 */
export function haversineDistanceKm(coordA, coordB) {
  if (
    !coordA ||
    !coordB ||
    !Number.isFinite(coordA.lat) ||
    !Number.isFinite(coordA.lng) ||
    !Number.isFinite(coordB.lat) ||
    !Number.isFinite(coordB.lng)
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(coordB.lat - coordA.lat);
  const dLng = toRad(coordB.lng - coordA.lng);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(coordA.lat)) *
      Math.cos(toRad(coordB.lat)) *
      Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

/**
 * Évalue l'éligibilité médicale d'un donneur selon le délai légal de 56 jours.
 */
export function evaluateDonorEligibility(lastDonationDate) {
  if (lastDonationDate == null || String(lastDonationDate).trim() === '') {
    return {
      isEligible: true,
      eligibilityReason:
        'Aucun don précédent enregistré — éligible au don de sang.',
    };
  }

  const lastDonationMs = Date.parse(lastDonationDate);
  if (Number.isNaN(lastDonationMs)) {
    return {
      isEligible: false,
      eligibilityReason: 'Date du dernier don invalide.',
    };
  }

  const diffMs = Date.now() - lastDonationMs;
  if (diffMs < 0) {
    return {
      isEligible: false,
      eligibilityReason: 'Date du dernier don située dans le futur.',
    };
  }

  const daysElapsed = Math.floor(diffMs / MS_PER_DAY);
  if (daysElapsed >= MIN_DONATION_INTERVAL_DAYS) {
    return {
      isEligible: true,
      eligibilityReason: `Éligible (${daysElapsed} jours écoulés depuis le dernier don, minimum requis : ${MIN_DONATION_INTERVAL_DAYS} jours).`,
    };
  }

  const remainingDays = MIN_DONATION_INTERVAL_DAYS - daysElapsed;
  return {
    isEligible: false,
    eligibilityReason: `Non éligible (${daysElapsed} jour(s) écoulé(s) depuis le dernier don ; encore ${remainingDays} jour(s) d'attente avant le délai légal de ${MIN_DONATION_INTERVAL_DAYS} jours).`,
  };
}

const mapDonorRow = (row, distanceKm = null) => {
  const { isEligible, eligibilityReason } = evaluateDonorEligibility(
    row.last_donation_date
  );

  return {
    id: row.id,
    fullName: row.full_name,
    bloodGroup: row.blood_group,
    city: row.city,
    phone: row.phone,
    email: row.email,
    coordinates: {
      lat: row.lat,
      lng: row.lng,
    },
    lastDonationDate: row.last_donation_date ?? null,
    isAvailable: Boolean(row.is_available),
    isEligible,
    eligibilityReason,
    distanceKm,
  };
};

const selectAllDonorsStmt = db.prepare(`
  SELECT
    id, full_name, blood_group, city, phone, email,
    lat, lng, last_donation_date, is_available
  FROM donors
  ORDER BY rowid ASC
`);

const selectDonorsByBloodGroupStmt = db.prepare(`
  SELECT
    id, full_name, blood_group, city, phone, email,
    lat, lng, last_donation_date, is_available
  FROM donors
  WHERE blood_group = ?
  ORDER BY rowid ASC
`);

const selectAvailableDonorsByBloodGroupStmt = db.prepare(`
  SELECT
    id, full_name, blood_group, city, phone, email,
    lat, lng, last_donation_date, is_available
  FROM donors
  WHERE blood_group = ? AND is_available = 1
  ORDER BY rowid ASC
`);

const selectDonorByIdStmt = db.prepare(`
  SELECT
    id, full_name, blood_group, city, phone, email,
    lat, lng, last_donation_date, is_available
  FROM donors
  WHERE id = ?
`);

const insertDonorStmt = db.prepare(`
  INSERT INTO donors (
    id, full_name, blood_group, city, phone, email,
    lat, lng, last_donation_date, is_available
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const updateDonorAvailabilityStmt = db.prepare(`
  UPDATE donors
  SET is_available = ?
  WHERE id = ?
`);

const updateDonorLastDonationStmt = db.prepare(`
  UPDATE donors
  SET last_donation_date = ?
  WHERE id = ?
`);

/**
 * Retourne la liste des donneurs avec filtres optionnels (groupe sanguin, éligibilité, ville).
 */
export function getDonors({ bloodGroup, onlyEligible, city } = {}) {
  if (bloodGroup && !BLOOD_GROUPS.includes(bloodGroup)) {
    throw new GraphQLError(`Groupe sanguin invalide : "${bloodGroup}".`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const rows = bloodGroup
    ? selectDonorsByBloodGroupStmt.all(bloodGroup)
    : selectAllDonorsStmt.all();

  const normalizedCity = normalizeText(city);
  let donors = rows.map((row) => mapDonorRow(row, null));

  if (normalizedCity) {
    donors = donors.filter((d) => normalizeText(d.city) === normalizedCity);
  }

  if (onlyEligible === true) {
    donors = donors.filter((d) => d.isEligible);
  }

  return donors;
}

/**
 * Retourne un donneur par son identifiant depuis SQLite.
 */
export function getDonorById(id) {
  const row = selectDonorByIdStmt.get(id);
  return row ? mapDonorRow(row, null) : null;
}

/**
 * [CONTRAT BINÔME 2 -> ALERTS]
 * Recherche les donneurs disponibles et médicalement éligibles dans un rayon donné (Haversine),
 * triés par distance croissante.
 */
export function findMatchingEligibleDonors(
  bloodGroup,
  coordinates,
  maxDistanceKm = 25
) {
  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    throw new GraphQLError(`Groupe sanguin invalide : "${bloodGroup}".`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  validateCoordinates(coordinates);

  const radiusKm = maxDistanceKm ?? 25;
  if (!Number.isFinite(radiusKm) || radiusKm < 0) {
    throw new GraphQLError(
      'Le rayon maximal (maxDistanceKm) doit être un nombre positif ou nul.',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  const rows = selectAvailableDonorsByBloodGroupStmt.all(bloodGroup);

  return rows
    .map((row) => {
      const donor = mapDonorRow(row, null);
      if (!donor.isEligible) {
        return null;
      }

      const distanceKm = haversineDistanceKm(coordinates, donor.coordinates);
      if (distanceKm === null || distanceKm > radiusKm) {
        return null;
      }

      return {
        ...donor,
        distanceKm,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Recherche les donneurs éligibles et disponibles à proximité d'une position GPS.
 */
export function getNearbyEligibleDonors({
  bloodGroup,
  lat,
  lng,
  maxDistanceKm = 25,
}) {
  return findMatchingEligibleDonors(bloodGroup, { lat, lng }, maxDistanceKm);
}

/**
 * Enregistre un nouveau donneur dans SQLite.
 */
export function registerDonor(input) {
  const fullName = input?.fullName?.trim();
  const city = input?.city?.trim();
  const phone = input?.phone?.trim();
  const email = input?.email?.trim();
  const bloodGroup = input?.bloodGroup;

  if (!fullName || !city || !phone || !email) {
    throw new GraphQLError(
      'Les champs fullName, city, phone et email sont obligatoires.',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    throw new GraphQLError(`Groupe sanguin invalide : "${bloodGroup}".`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  validateCoordinates({ lat: input?.lat, lng: input?.lng });

  let normalizedLastDonationDate = null;
  if (
    input?.lastDonationDate != null &&
    String(input.lastDonationDate).trim() !== ''
  ) {
    const parsedMs = Date.parse(input.lastDonationDate);
    if (Number.isNaN(parsedMs)) {
      throw new GraphQLError(
        'Le champ lastDonationDate doit être une date ISO valide.',
        { extensions: { code: 'BAD_USER_INPUT' } }
      );
    }
    if (parsedMs > Date.now()) {
      throw new GraphQLError(
        'Le champ lastDonationDate ne peut pas être dans le futur.',
        { extensions: { code: 'BAD_USER_INPUT' } }
      );
    }
    normalizedLastDonationDate = new Date(parsedMs).toISOString();
  }

  const id = `donor-${crypto.randomUUID()}`;
  const isAvailable = input?.isAvailable ?? true;

  insertDonorStmt.run(
    id,
    fullName,
    bloodGroup,
    city,
    phone,
    email,
    input.lat,
    input.lng,
    normalizedLastDonationDate,
    isAvailable ? 1 : 0
  );

  return getDonorById(id);
}

/**
 * Met à jour la disponibilité d'un donneur dans SQLite.
 */
export function updateDonorAvailability(donorId, isAvailable) {
  if (typeof isAvailable !== 'boolean') {
    throw new GraphQLError(
      'Le champ isAvailable doit être un booléen valide.',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  const existing = selectDonorByIdStmt.get(donorId);
  if (!existing) {
    throw new GraphQLError(
      `Donneur introuvable pour l'identifiant "${donorId}".`,
      { extensions: { code: 'NOT_FOUND' } }
    );
  }

  updateDonorAvailabilityStmt.run(isAvailable ? 1 : 0, donorId);
  return getDonorById(donorId);
}

/**
 * Enregistre un don effectué : met à jour last_donation_date à la date ISO actuelle
 * et incrémente le stock de l'hôpital via hospital.service.js.
 */
export function recordDonation(donorId, hospitalId, units = 1) {
  if (!Number.isInteger(units) || units <= 0) {
    throw new GraphQLError(
      'Le nombre de poches (units) doit être un entier strictement positif.',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  const donor = getDonorById(donorId);
  if (!donor) {
    throw new GraphQLError(
      `Donneur introuvable pour l'identifiant "${donorId}".`,
      { extensions: { code: 'NOT_FOUND' } }
    );
  }

  if (!donor.isEligible) {
    throw new GraphQLError(
      `Don impossible pour ${donor.fullName} : ${donor.eligibilityReason}`,
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  const hospital = getHospitalById(hospitalId);
  if (!hospital) {
    throw new GraphQLError(
      `Hôpital introuvable pour l'identifiant "${hospitalId}".`,
      { extensions: { code: 'NOT_FOUND' } }
    );
  }

  const nowIso = new Date().toISOString();

  // Transaction atomique : mettre à jour le dernier don et incrémenter le stock hôpital ensemble
  db.exec('BEGIN');
  try {
    updateDonorLastDonationStmt.run(nowIso, donorId);
    incrementStock(hospitalId, donor.bloodGroup, units);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getDonorById(donorId);
}

export const donorService = {
  getDonors,
  getDonorById,
  getNearbyEligibleDonors,
  findMatchingEligibleDonors,
  registerDonor,
  updateDonorAvailability,
  recordDonation,
  evaluateDonorEligibility,
  haversineDistanceKm,
};

export default donorService;
