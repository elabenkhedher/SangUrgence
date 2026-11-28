import { ApolloClient, HttpLink, InMemoryCache, split } from '@apollo/client';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient } from 'graphql-ws';

const HTTP_URL = 'http://localhost:4000/graphql';
const WS_URL = 'ws://localhost:4000/graphql';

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
