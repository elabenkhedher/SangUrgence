import { mergeTypeDefs, mergeResolvers } from '@graphql-tools/merge';
import { makeExecutableSchema } from '@graphql-tools/schema';

import { baseTypeDefs } from './shared/baseTypeDefs.js';
import { hospitalTypeDefs } from './modules/hospitals/typeDefs.js';
import { hospitalResolvers } from './modules/hospitals/resolvers.js';

// ============================================================================
// [ZONE DE FUSION BINÔME 2]
// Lors de l'intégration des modules de Binôme 2, décommenter les imports
// ci-dessous et les ajouter aux tableaux typeDefsArray et resolversArray :
//
// import { donorTypeDefs } from './modules/donors/typeDefs.js';
// import { donorResolvers } from './modules/donors/resolvers.js';
// import { alertTypeDefs } from './modules/alerts/typeDefs.js';
// import { alertResolvers } from './modules/alerts/resolvers.js';
// ============================================================================

const typeDefsArray = [
  baseTypeDefs,
  hospitalTypeDefs,
  // donorTypeDefs,
  // alertTypeDefs,
];

const resolversArray = [
  hospitalResolvers,
  // donorResolvers,
  // alertResolvers,
];

export const typeDefs = mergeTypeDefs(typeDefsArray);
export const resolvers = mergeResolvers(resolversArray);

export const schema = makeExecutableSchema({
  typeDefs,
  resolvers,
});
