/**
 * @file db.js
 * Gère la connexion SQLite (module natif node:sqlite), crée le schéma des tables
 * (hospitals, blood_stocks, donors, alerts) et initialise les données de démo si la base est vide.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  hospitals as initialHospitals,
  donors as initialDonors,
} from './seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../../data');
export const DB_PATH = path.join(DATA_DIR, 'blood_donation.db');

// Création automatique du dossier data/ et ouverture du fichier SQLite
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

// Activation du mode WAL (performances) et des clés étrangères, puis création des tables
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS hospitals (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    address TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS blood_stocks (
    hospital_id TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    units_available INTEGER NOT NULL CHECK (units_available >= 0),
    critical_threshold INTEGER NOT NULL CHECK (critical_threshold >= 0),
    PRIMARY KEY (hospital_id, blood_group),
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS donors (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    city TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    last_donation_date TEXT,
    is_available INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY,
    hospital_id TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    units_needed INTEGER NOT NULL CHECK (units_needed > 0),
    urgency TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    message TEXT,
    max_distance_km REAL NOT NULL DEFAULT 25,
    created_at TEXT NOT NULL,
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
  );
`);

/**
 * Insère les hôpitaux, stocks initiaux et donneurs de démonstration
 * uniquement si les tables correspondantes sont vides.
 */
function seedDatabaseIfEmpty() {
  const { count: hospitalCount } = db
    .prepare('SELECT COUNT(*) AS count FROM hospitals')
    .get();

  if (hospitalCount === 0) {
    const insertHospital = db.prepare(`
      INSERT INTO hospitals (id, name, city, address, lat, lng)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const insertStock = db.prepare(`
      INSERT INTO blood_stocks (hospital_id, blood_group, units_available, critical_threshold)
      VALUES (?, ?, ?, ?)
    `);

    db.exec('BEGIN');
    try {
      for (const h of initialHospitals) {
        insertHospital.run(
          h.id,
          h.name,
          h.city,
          h.address,
          h.coordinates.lat,
          h.coordinates.lng
        );

        for (const s of h.stocks) {
          insertStock.run(
            h.id,
            s.bloodGroup,
            s.unitsAvailable,
            s.criticalThreshold
          );
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const { count: donorCount } = db
    .prepare('SELECT COUNT(*) AS count FROM donors')
    .get();

  if (donorCount === 0) {
    const insertDonor = db.prepare(`
      INSERT INTO donors (
        id, full_name, blood_group, city, phone, email, lat, lng, last_donation_date, is_available
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN');
    try {
      for (const d of initialDonors) {
        insertDonor.run(
          d.id,
          d.fullName,
          d.bloodGroup,
          d.city,
          d.phone,
          d.email,
          d.coordinates.lat,
          d.coordinates.lng,
          d.lastDonationDate,
          d.isAvailable ? 1 : 0
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

seedDatabaseIfEmpty();

export default db;
