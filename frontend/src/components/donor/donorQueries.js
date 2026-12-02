/**
 * @file donorQueries.js
 * Centralise les fragments, queries, mutations et subscription GraphQL de l'Espace Donneur,
 * ainsi que les fonctions utilitaires de formatage de dates et de recherche.
 */
import { gql } from '@apollo/client';

export const DONOR_FIELDS = gql`
  fragment DonorFields on Donor {
    id
    fullName
    bloodGroup
    city
    phone
    email
    coordinates {
      lat
      lng
    }
    lastDonationDate
    isAvailable
    isEligible
    eligibilityReason
    distanceKm
  }
`;

export const BLOOD_ALERT_FIELDS = gql`
  fragment BloodAlertFields on BloodAlert {
    id
    bloodGroup
    unitsNeeded
    urgency
    status
    message
    maxDistanceKm
    createdAt
    hospital {
      id
      name
      city
      address
      coordinates {
        lat
        lng
      }
    }
    matchingDonors {
      id
      fullName
      bloodGroup
      city
      phone
      isAvailable
      isEligible
      eligibilityReason
      distanceKm
    }
  }
`;

export const GET_DONORS = gql`
  ${DONOR_FIELDS}
  query GetDonors($bloodGroup: BloodGroup, $onlyEligible: Boolean, $city: String) {
    donors(bloodGroup: $bloodGroup, onlyEligible: $onlyEligible, city: $city) {
      ...DonorFields
    }
  }
`;

export const GET_HOSPITALS_FOR_DONOR = gql`
  query GetHospitalsForDonor {
    hospitals {
      id
      name
      city
      coordinates {
        lat
        lng
      }
    }
  }
`;

export const GET_ALERTS = gql`
  ${BLOOD_ALERT_FIELDS}
  query GetAlerts($status: AlertStatus) {
    alerts(status: $status) {
      ...BloodAlertFields
    }
  }
`;

export const REGISTER_DONOR = gql`
  ${DONOR_FIELDS}
  mutation RegisterDonor($input: RegisterDonorInput!) {
    registerDonor(input: $input) {
      ...DonorFields
    }
  }
`;

export const UPDATE_DONOR_AVAILABILITY = gql`
  ${DONOR_FIELDS}
  mutation UpdateDonorAvailability($donorId: ID!, $isAvailable: Boolean!) {
    updateDonorAvailability(donorId: $donorId, isAvailable: $isAvailable) {
      ...DonorFields
    }
  }
`;

export const RECORD_DONATION = gql`
  ${DONOR_FIELDS}
  mutation RecordDonation($donorId: ID!, $hospitalId: ID!, $units: Int) {
    recordDonation(donorId: $donorId, hospitalId: $hospitalId, units: $units) {
      ...DonorFields
    }
  }
`;

export const UPDATE_ALERT_STATUS = gql`
  ${BLOOD_ALERT_FIELDS}
  mutation UpdateAlertStatus($alertId: ID!, $status: AlertStatus!) {
    updateAlertStatus(alertId: $alertId, status: $status) {
      ...BloodAlertFields
    }
  }
`;

export const BLOOD_ALERT_CREATED_SUBSCRIPTION = gql`
  ${BLOOD_ALERT_FIELDS}
  subscription OnBloodAlertCreated($bloodGroup: BloodGroup, $city: String) {
    bloodAlertCreated(bloodGroup: $bloodGroup, city: $city) {
      ...BloodAlertFields
    }
  }
`;

export const formatDateFr = (isoString) => {
  if (!isoString) return 'Aucun don enregistré';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
};

export const formatDateTimeFr = (isoString) => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const normalizeSearchText = (value) =>
  (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
