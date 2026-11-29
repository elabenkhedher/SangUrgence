export const alertTypeDefs = `#graphql
  type BloodAlert {
    id: ID!
    hospital: Hospital!
    bloodGroup: BloodGroup!
    unitsNeeded: Int!
    urgency: AlertUrgency!
    status: AlertStatus!
    message: String
    maxDistanceKm: Float!
    createdAt: String!
    matchingDonors: [Donor!]!
  }

  input CreateBloodAlertInput {
    hospitalId: ID!
    bloodGroup: BloodGroup!
    unitsNeeded: Int!
    urgency: AlertUrgency = URGENT
    maxDistanceKm: Float = 25
    message: String
  }

  extend type Query {
    alerts(status: AlertStatus): [BloodAlert!]!
    alert(id: ID!): BloodAlert
  }

  extend type Mutation {
    createBloodAlert(input: CreateBloodAlertInput!): BloodAlert!
    updateAlertStatus(alertId: ID!, status: AlertStatus!): BloodAlert!
  }

  extend type Subscription {
    bloodAlertCreated(bloodGroup: BloodGroup, city: String): BloodAlert!
  }
`;
