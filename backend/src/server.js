/**
 * @file server.js
 * Point d'entrée principal du serveur backend SangUrgence.
 * Initialise Express, Apollo Server v4 (HTTP POST /graphql) et graphql-ws (WebSockets /graphql)
 * sur le même serveur HTTP afin de supporter Queries, Mutations et Subscriptions temps réel.
 */
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/use/ws';

import { schema } from './schema.js';
import { pubsub } from './shared/pubsub.js';
import { DB_PATH } from './shared/db.js';

const PORT = process.env.PORT || 4000;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  // Serveur WebSocket dédié aux Subscriptions GraphQL (prêt pour Binôme 2)
  const wsServer = new WebSocketServer({
    server: httpServer,
    path: '/graphql',
  });

  const serverCleanup = useServer(
    {
      schema,
      context: async () => ({ pubsub }),
    },
    wsServer
  );

  // Serveur Apollo v4 avec Apollo Sandbox activé sur /graphql
  const server = new ApolloServer({
    schema,
    plugins: [
      ApolloServerPluginDrainHttpServer({ httpServer }),
      ApolloServerPluginLandingPageLocalDefault({ embed: true }),
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await serverCleanup.dispose();
            },
          };
        },
      },
    ],
  });

  // Démarrer Apollo Server avant de brancher le middleware Express
  await server.start();

  // Point d'entrée unique HTTP GraphQL (Queries & Mutations)
  app.use(
    '/graphql',
    cors(),
    express.json(),
    expressMiddleware(server, {
      context: async () => ({ pubsub }),
    })
  );

  // Endpoint REST de vérification de santé du serveur
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'blood-donation-graphql-backend' });
  });

  httpServer.listen(PORT, () => {
    console.log(`🚀 Serveur HTTP & Apollo Sandbox prêt sur : http://localhost:${PORT}/graphql`);
    console.log(`🔌 Serveur WebSocket (graphql-ws) prêt sur   : ws://localhost:${PORT}/graphql`);
    console.log(`🗄️  Base SQLite active : ${DB_PATH}`);
  });
}

startServer().catch((err) => {
  console.error('❌ Erreur au démarrage du serveur GraphQL :', err);
  process.exit(1);
});
