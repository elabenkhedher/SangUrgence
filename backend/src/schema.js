/**
 * @file schema.js
 * Assemble le schéma GraphQL exécutable en fusionnant le schéma de base
 * et les trois modules métiers indépendants (hospitals, donors, alerts).
 */
import { mergeTypeDefs, mergeResolvers } from '@graphql-tools/merge';
import { makeExecutableSchema } from '@graphql-tools/schema';

import { baseTypeDefs } from './shared/baseTypeDefs.js';
import { hospitalTypeDefs } from './modules/hospitals/typeDefs.js';
import { hospitalResolvers } from './modules/hospitals/resolvers.js';

// ============================================================================
// [ZONE DE FUSION BINÔME 2]
// Modules Donors & Alerts activés :
// ============================================================================
import { donorTypeDefs } from './modules/donors/typeDefs.js';
import { donorResolvers } from './modules/donors/resolvers.js';
import { alertTypeDefs } from './modules/alerts/typeDefs.js';
import { alertResolvers } from './modules/alerts/resolvers.js';

const typeDefsArray = [
  baseTypeDefs,
  hospitalTypeDefs,
  donorTypeDefs,
  alertTypeDefs,
];

const resolversArray = [
  hospitalResolvers,
  donorResolvers,
  alertResolvers,
];

// Fusion des définitions de types SDL et des résolveurs de tous les modules
export const typeDefs = mergeTypeDefs(typeDefsArray);
export const resolvers = mergeResolvers(resolversArray);

// Création du schéma exécutable final utilisé par Apollo Server et graphql-ws
export const schema = makeExecutableSchema({
  typeDefs,
  resolvers,
});
