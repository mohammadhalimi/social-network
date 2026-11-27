// src/graphql/resolvers/chat/chat.resolvers.ts
import { chatQueries } from './chat/chat.queries';
import { chatMutations } from './chat/chat.mutations';

export const chatResolvers = {
    Query: chatQueries,
    Mutation: {
        ...chatMutations,
    },
};