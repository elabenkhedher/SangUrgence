/**
 * @file apollo/client.js
 * Configure le client Apollo : sépare automatiquement les requêtes HTTP (Queries/Mutations)
 * des connexions WebSocket (Subscriptions) via splitLink et gère le cache normalisé.
 */
import { ApolloClient, HttpLink, InMemoryCache, split } from '@apollo/client';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient } from 'graphql-ws';

// Détection dynamique de l'hôte (fonctionne en local sur localhost comme sur IP LAN entre 2 PC)
const GRAPHQL_HOST =
  import.meta.env.VITE_API_HOST ||
  (typeof window !== 'undefined' && window.location.hostname) ||
  'localhost';
const GRAPHQL_PORT = import.meta.env.VITE_API_PORT || '4000';
const isHttps =
  typeof window !== 'undefined' && window.location.protocol === 'https:';

const HTTP_URL =
  import.meta.env.VITE_GRAPHQL_HTTP_URL ||
  `${isHttps ? 'https' : 'http'}://${GRAPHQL_HOST}:${GRAPHQL_PORT}/graphql`;
const WS_URL =
  import.meta.env.VITE_GRAPHQL_WS_URL ||
  `${isHttps ? 'wss' : 'ws'}://${GRAPHQL_HOST}:${GRAPHQL_PORT}/graphql`;

const httpLink = new HttpLink({
  uri: HTTP_URL,
});

// Client WebSocket prêt pour les Subscriptions temps réel (Binôme 2)
const wsLink = new GraphQLWsLink(
  createClient({
    url: WS_URL,
    retryAttempts: 5,
    shouldRetry: () => true,
  })
);

// Routage automatique : Subscriptions -> WebSocket, Queries & Mutations -> HTTP
const splitLink = split(
  ({ query }) => {
    const definition = getMainDefinition(query);
    return (
      definition.kind === 'OperationDefinition' &&
      definition.operation === 'subscription'
    );
  },
  wsLink,
  httpLink
);

export const client = new ApolloClient({
  link: splitLink,
  cache: new InMemoryCache({
    typePolicies: {
      BloodStock: {
        keyFields: ['hospitalId', 'bloodGroup'],
      },
    },
  }),
});
