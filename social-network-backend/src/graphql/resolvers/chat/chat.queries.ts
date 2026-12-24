// src/graphql/resolvers/chat/chat.queries.ts
import prisma from '../../../lib/prisma';
import { requireAuth } from '../try-catch/requireAuth';
import { mapUser } from '../helpers/mapUser';

export const chatQueries = {
    getConversations: async (_: any, { limit = 20, offset = 0 }: any, context: any) => {
        const userId = requireAuth(context);

        const conversations = await prisma.conversation.findMany({
            where: {
                participants: { some: { userId, isDeleted: false } }
            },
            include: {
                participants: { include: { user: true } },
                lastMessage: { include: { sender: true } },
                groupInfo: true,
            },
            orderBy: { updatedAt: 'desc' },
            take: limit,
            skip: offset,
        });

        // ✅ اول blockedByMe رو حساب کن
        const enhancedConversations = await Promise.all(
            conversations.map(async (conv: any) => {
                let blockedByMe = false;
                if (conv.type === 'PRIVATE') {
                    const other = conv.participants.find((p: any) => p.userId !== userId);
                    if (other) {
                        const block = await prisma.block.findFirst({
                            where: { blockerId: userId, blockedId: other.userId }
                        });
                        blockedByMe = !!block;
                    }
                }
                return { ...conv, blockedByMe };
            })
        );

        // ✅ بعد همه چیز رو فرمت کن
        return enhancedConversations.map((conv: any) => ({
            ...conv,
            createdAt: new Date(conv.createdAt).toISOString(),
            updatedAt: new Date(conv.updatedAt).toISOString(),
            blockedByMe: conv.blockedByMe,
            participants: conv.participants.map((p: any) => ({
                ...p,
                user: mapUser(p.user)
            })),
            lastMessage: conv.lastMessage ? {
                ...conv.lastMessage,
                createdAt: new Date(conv.lastMessage.createdAt).toISOString(),
                editedAt: conv.lastMessage.editedAt ? new Date(conv.lastMessage.editedAt).toISOString() : null,
                sender: mapUser(conv.lastMessage.sender)
            } : null,
            unreadCount: 0,
        }));
    },

    getMessages: async (_: any, { conversationId, limit = 50, offset = 0 }: any, context: any) => {
        const userId = requireAuth(context);

        const participant = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId } }
        });
        if (!participant) throw new Error('شما عضو این چت نیستید.');

        const messages = await prisma.message.findMany({
            where: { conversationId },
            include: {
                sender: true,
                replyTo: { include: { sender: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: limit,
            skip: offset,
        });

        return messages.map((msg: any) => ({
            ...msg,
            createdAt: new Date(msg.createdAt).toISOString(),
            editedAt: msg.editedAt ? new Date(msg.editedAt).toISOString() : null,
            sender: mapUser(msg.sender)
        }));
    },
};