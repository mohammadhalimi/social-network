// src/graphql/resolvers/chat/chat.mutations.ts
import { ChatService } from '../../../modules/chat/chat.service';
import { requireAuth } from '../try-catch/requireAuth';
import { mapUser } from '../helpers/mapUser';

const chatService = new ChatService();

export const chatMutations = {
    startPrivateChat: async (_: any, { userId }: any, context: any) => {
        const currentUserId = requireAuth(context);
        const conversation = await chatService.startPrivateChat(currentUserId, userId);

        return {
            success: true,
            message: 'چت ایجاد شد.',
            conversation: {
                ...conversation,
                participants: conversation.participants.map((p: any) => ({
                    ...p,
                    user: mapUser(p.user)
                })),
                lastMessage: conversation.lastMessage
                    ? { ...conversation.lastMessage, sender: mapUser(conversation.lastMessage.sender) }
                    : null,
                unreadCount: 0,
            }
        };
    },

    sendMessage: async (_: any, { conversationId, content, mediaUrl, type }: any, context: any) => {
        const userId = requireAuth(context);
        const message = await chatService.sendMessage(conversationId, userId, content, mediaUrl, type);

        return {
            success: true,
            message: 'پیام ارسال شد.',
            messageData: { ...message, sender: mapUser(message.sender) }
        };
    },

    editMessage: async (_: any, { messageId, content }: any, context: any) => {
        const userId = requireAuth(context);
        const message = await chatService.editMessage(messageId, userId, content);

        return {
            success: true,
            message: 'پیام ویرایش شد.',
            messageData: { ...message, sender: mapUser(message.sender) }
        };
    },

    deleteMessage: async (_: any, { messageId }: any, context: any) => {
        const userId = requireAuth(context);
        const message = await chatService.deleteMessage(messageId, userId);

        return {
            success: true,
            message: 'پیام حذف شد.',
            messageData: { ...message, sender: mapUser(message.sender) }
        };
    },

    blockUser: async (_: any, { userId }: any, context: any) => {
        const currentUserId = requireAuth(context);
        await chatService.blockUser(currentUserId, userId);
        return { success: true, message: 'کاربر بلاک شد.' };
    },
};