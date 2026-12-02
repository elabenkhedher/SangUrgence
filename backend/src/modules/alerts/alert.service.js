/**
 * @file alert.service.js
 * Logique métier du module Alertes : création d'alertes en SQLite, recherche des donneurs
 * compatibles à proximité via donor.service.js et publication des événements sur PubSub.
 */
import crypto from 'node:crypto';
import { GraphQLError } from 'graphql';
import { db } from '../../shared/db.js';
import { pubsub as defaultPubsub } from '../../shared/pubsub.js';
import { BLOOD_GROUPS } from '../../shared/seedData.js';
import { getHospitalById } from '../hospitals/hospital.service.js';
import { findMatchingEligibleDonors } from '../donors/donor.service.js';

export const BLOOD_ALERT_CREATED = 'BLOOD_ALERT_CREATED';

const VALID_URGENCIES = new Set(['NORMAL', 'URGENT', 'CRITICAL']);
const VALID_STATUSES = new Set(['OPEN', 'RESOLVED', 'CANCELLED']);

const mapAlertRow = (row) => ({
  id: row.id,
  hospitalId: row.hospital_id,
  bloodGroup: row.blood_group,
  unitsNeeded: row.units_needed,
  urgency: row.urgency,
  status: row.status,
  message: row.message ?? null,
  maxDistanceKm: row.max_distance_km ?? 25,
  createdAt: row.created_at,
});

const selectAllAlertsStmt = db.prepare(`
  SELECT
    id, hospital_id, blood_group, units_needed, urgency,
    status, message, max_distance_km, created_at
  FROM alerts
  ORDER BY created_at DESC, rowid DESC
`);

const selectAlertsByStatusStmt = db.prepare(`
  SELECT
    id, hospital_id, blood_group, units_needed, urgency,
    status, message, max_distance_km, created_at
  FROM alerts
  WHERE status = ?
  ORDER BY created_at DESC, rowid DESC
`);

const selectAlertByIdStmt = db.prepare(`
  SELECT
    id, hospital_id, blood_group, units_needed, urgency,
    status, message, max_distance_km, created_at
  FROM alerts
  WHERE id = ?
`);

const insertAlertStmt = db.prepare(`
  INSERT INTO alerts (
    id, hospital_id, blood_group, units_needed, urgency,
    status, message, max_distance_km, created_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const updateAlertStatusStmt = db.prepare(`
  UPDATE alerts
  SET status = ?
  WHERE id = ?
`);

/**
 * Retourne toutes les alertes depuis SQLite, filtrées optionnellement par statut.
 */
export function getAlerts(status) {
  if (status && !VALID_STATUSES.has(status)) {
    throw new GraphQLError(`Statut d'alerte invalide : "${status}".`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const rows = status
    ? selectAlertsByStatusStmt.all(status)
    : selectAllAlertsStmt.all();

  return rows.map(mapAlertRow);
}

/**
 * Retourne une alerte par son identifiant depuis SQLite.
 */
export function getAlertById(id) {
  const row = selectAlertByIdStmt.get(id);
  return row ? mapAlertRow(row) : null;
}

/**
 * Crée une alerte de besoin en sang, identifie les donneurs éligibles proches,
 * persiste dans SQLite et publie l'événement temps réel sur PubSub.
 */
export async function createBloodAlert(input, pubsub = defaultPubsub) {
  const hospitalId = input?.hospitalId;
  const bloodGroup = input?.bloodGroup;
  const unitsNeeded = input?.unitsNeeded;
  const urgency = input?.urgency ?? 'URGENT';
  const maxDistanceKm = input?.maxDistanceKm ?? 25;
  const message = input?.message?.trim() || null;

  if (!hospitalId) {
    throw new GraphQLError("L'identifiant de l'hôpital (hospitalId) est obligatoire.", {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    throw new GraphQLError(`Groupe sanguin invalide : "${bloodGroup}".`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  if (!Number.isInteger(unitsNeeded) || unitsNeeded <= 0) {
    throw new GraphQLError(
      'Le nombre de poches demandées (unitsNeeded) doit être un entier strictement positif.',
      { extensions: { code: 'BAD_USER_INPUT' } }
    );
  }

  if (!VALID_URGENCIES.has(urgency)) {
    throw new GraphQLError(`Niveau d'urgence invalide : "${urgency}".`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  if (!Number.isFinite(maxDistanceKm) || maxDistanceKm < 0) {
    throw new GraphQLError(
      'Le rayon maximal (maxDistanceKm) doit être un nombre positif ou nul.',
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

  // Recherche des donneurs éligibles et disponibles dans le rayon autour de l'hôpital
  const matchingDonors = findMatchingEligibleDonors(
    bloodGroup,
    hospital.coordinates,
    maxDistanceKm
  );

  const id = `alert-${crypto.randomUUID()}`;
  const status = 'OPEN';
  const createdAt = new Date().toISOString();

  // Persistance de l'alerte dans SQLite avant diffusion
  insertAlertStmt.run(
    id,
    hospital.id,
    bloodGroup,
    unitsNeeded,
    urgency,
    status,
    message,
    maxDistanceKm,
    createdAt
  );

  const alert = {
    id,
    hospitalId: hospital.id,
    hospital,
    bloodGroup,
    unitsNeeded,
    urgency,
    status,
    message,
    maxDistanceKm,
    createdAt,
    matchingDonors,
  };

  // Diffusion immédiate de l'alerte à tous les abonnés WebSocket via PubSub
  await (pubsub || defaultPubsub).publish(BLOOD_ALERT_CREATED, {
    bloodAlertCreated: alert,
  });

  return alert;
}

/**
 * Met à jour le statut d'une alerte (OPEN, RESOLVED, CANCELLED) dans SQLite.
 */
export function updateAlertStatus(alertId, status) {
  if (!VALID_STATUSES.has(status)) {
    throw new GraphQLError(`Statut d'alerte invalide : "${status}".`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  const existing = selectAlertByIdStmt.get(alertId);
  if (!existing) {
    throw new GraphQLError(
      `Alerte introuvable pour l'identifiant "${alertId}".`,
      { extensions: { code: 'NOT_FOUND' } }
    );
  }

  updateAlertStatusStmt.run(status, alertId);
  return getAlertById(alertId);
}

export const alertService = {
  getAlerts,
  getAlertById,
  createBloodAlert,
  updateAlertStatus,
};

export default alertService;
