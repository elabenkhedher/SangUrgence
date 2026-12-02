/**
 * @file alerts/resolvers.js
 * Résolveurs GraphQL du module Alertes : résolution imbriquée de hospital et matchingDonors,
 * mutations de création/statut et abonnement WebSocket filtré avec graphql-subscriptions.
 */
import { withFilter } from 'graphql-subscriptions';
import { pubsub as defaultPubsub } from '../../shared/pubsub.js';
import { getHospitalById } from '../hospitals/hospital.service.js';
import { findMatchingEligibleDonors } from '../donors/donor.service.js';
import { alertService, BLOOD_ALERT_CREATED } from './alert.service.js';

const normalizeCity = (value) =>
  (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const alertResolvers = {
  // Résolution des relations calculées lorsque non déjà pré-chargées par le service
  BloodAlert: {
    hospital: (alert) => alert.hospital ?? getHospitalById(alert.hospitalId),
    matchingDonors: (alert) => {
      if (Array.isArray(alert.matchingDonors)) {
        return alert.matchingDonors;
      }
      const hospital = alert.hospital ?? getHospitalById(alert.hospitalId);
      if (!hospital) return [];
      return findMatchingEligibleDonors(
        alert.bloodGroup,
        hospital.coordinates,
        alert.maxDistanceKm ?? 25
      );
    },
  },

  Query: {
    alerts: (_, { status }) => alertService.getAlerts(status),
    alert: (_, { id }) => alertService.getAlertById(id),
  },

  Mutation: {
    createBloodAlert: (_, { input }, context) =>
      alertService.createBloodAlert(input, context?.pubsub ?? defaultPubsub),
    updateAlertStatus: (_, { alertId, status }) =>
      alertService.updateAlertStatus(alertId, status),
  },

  // Abonnement temps réel : filtre chaque alerte publiée selon bloodGroup et city demandés
  Subscription: {
    bloodAlertCreated: {
      subscribe: withFilter(
        (_parent, _args, context) => {
          const activePubsub = context?.pubsub ?? defaultPubsub;
          // graphql-subscriptions v3 utilise asyncIterableIterator
          return activePubsub.asyncIterableIterator([BLOOD_ALERT_CREATED]);
        },
        (payload, variables) => {
          const alert = payload?.bloodAlertCreated;
          if (!alert) return false;

          if (
            variables?.bloodGroup &&
            alert.bloodGroup !== variables.bloodGroup
          ) {
            return false;
          }

          const targetCity = normalizeCity(variables?.city);
          if (targetCity) {
            const alertCity = normalizeCity(alert.hospital?.city);
            if (alertCity !== targetCity) {
              return false;
            }
          }

          return true;
        }
      ),
    },
  },
};
