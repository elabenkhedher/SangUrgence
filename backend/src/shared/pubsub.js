import { PubSub } from 'graphql-subscriptions';

/**
 * Instance unique de PubSub partagée entre tous les modules
 * pour la diffusion des Subscriptions temps réel (WebSockets).
 */
export const pubsub = new PubSub();

export default pubsub;
