import { getIO } from '../../../socket';
import prisma from '../../../lib/prisma';
import { mapUser } from '../helpers/mapUser';
import { requireAuth } from '../try-catch/requireAuth';
import { ChatService } from '../../../modules/chat/chat.service';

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
                createdAt: new Date(conversation.createdAt).toISOString(), // ✅ اضافه شد
                updatedAt: new Date(conversation.updatedAt).toISOString(), // ✅ اضافه شد
                participants: conversation.participants.map((p: any) => ({
                    ...p,
                    user: mapUser(p.user)
                })),
                lastMessage: conversation.lastMessage
                    ? {
                        ...conversation.lastMessage,
                        createdAt: new Date(conversation.lastMessage.createdAt).toISOString(), // ✅
                        sender: mapUser(conversation.lastMessage.sender)
                    }
                    : null,
                unreadCount: 0,
            }
        };
    },

    sendMessage: async (_: any, { conversationId, content, mediaUrl, type, replyToId }: any, context: any) => {
        const userId = requireAuth(context);
        const message = await chatService.sendMessage(
            conversationId, userId, content, mediaUrl, type, replyToId
        );

        const formattedMessage = {
            ...message,
            __typename: 'Message',
            createdAt: new Date(message.createdAt).toISOString(),
            editedAt: message.editedAt ? new Date(message.editedAt).toISOString() : null,
            sender: { ...mapUser(message.sender), __typename: 'User' },
            replyTo: message.replyTo ? {
                ...message.replyTo,
                __typename: 'Message',
                createdAt: new Date(message.replyTo.createdAt).toISOString(),
                sender: { ...mapUser(message.replyTo.sender), __typename: 'User' },
            } : null,
        };

        // ✅ ارسال پیام به room شخصی همه اعضا (همه تب‌ها و دستگاه‌ها)
        try {
            const participants = await prisma.conversationParticipant.findMany({
                where: { conversationId },
                select: { userId: true },
            });

            const io = getIO();
            const payload = { conversationId, message: formattedMessage };

            for (const p of participants) {
                io.to(`user:${p.userId}`).emit('chat:newMessage', payload);
            }
        } catch (err) {
            console.error('Socket error:', err);
        }

        return {
            success: true,
            message: 'پیام ارسال شد.',
            messageData: formattedMessage,
        };
    },

    editMessage: async (_: any, { messageId, content }: any, context: any) => {
        const userId = requireAuth(context);
        const message = await chatService.editMessage(messageId, userId, content);
        const formatted = {
            ...message,
            createdAt: new Date(message.createdAt).toISOString(),
            editedAt: message.editedAt ? new Date(message.editedAt).toISOString() : null,
            sender: mapUser(message.sender)
        };

        // ✅ اطلاع‌رسانی به اتاق چت
        try {
            const io = getIO();
            io.to(`conversation:${message.conversationId}`).emit('chat:messageEdited', formatted);
        } catch (err) { console.error(err); }

        return { success: true, message: 'پیام ویرایش شد.', messageData: formatted };
    },

    deleteMessage: async (_: any, { messageId }: any, context: any) => {
        const userId = requireAuth(context);
        const message = await chatService.deleteMessage(messageId, userId);

        // ✅ اطلاع‌رسانی به اتاق چت
        try {
            const io = getIO();
            io.to(`conversation:${message.conversationId}`).emit('chat:messageDeleted', message.id);
        } catch (err) { console.error(err); }

        return { success: true, message: 'پیام حذف شد.', messageData: { ...message, sender: mapUser(message.sender) } };
    },

    blockUser: async (_: any, { userId }: any, context: any) => {
        const currentUserId = requireAuth(context);
        await chatService.blockUser(currentUserId, userId);
        try {
            const io = getIO();
            // به همه socket های کاربر هدف بفرست
            io.to(`user:${userId}`).emit('user:blockedBy', { blockedBy: currentUserId });
        } catch (err) {
            console.error('Socket error:', err);
        }
        return { success: true, message: 'کاربر بلاک شد.' };
    },
    unblockUser: async (_: any, { userId }: any, context: any) => {
        const currentUserId = requireAuth(context);
        await chatService.unblockUser(currentUserId, userId);
        try {
            const io = getIO();
            io.to(`user:${userId}`).emit('user:unblockedBy', { unblockedBy: currentUserId });
        } catch (err) {
            console.error('Socket error:', err);
        }
        return { success: true, message: 'کاربر آنبلاک شد.' };
    },
    createGroup: async (_: any, { name, description, avatar, memberIds }: any, context: any) => {
        const userId = requireAuth(context);
        const conversation = await chatService.createGroup(userId, name, description, avatar, memberIds);

        return {
            success: true,
            message: 'گروه با موفقیت ساخته شد.',
            conversation: {
                ...conversation,
                createdAt: new Date(conversation.createdAt).toISOString(),
                updatedAt: new Date(conversation.updatedAt).toISOString(),
                participants: conversation.participants.map((p: any) => ({
                    ...p,
                    user: mapUser(p.user)
                })),
                lastMessage: null,
                unreadCount: 0,
            }
        };
    },
    updateGroupInfo: async (_: any, { conversationId, name, avatar, description }: any, context: any) => {
        const userId = requireAuth(context);
        await chatService.updateGroupInfo(conversationId, userId, { name, avatar, description });
        return { success: true, message: 'اطلاعات گروه به‌روزرسانی شد.' };
    },

    addMember: async (_: any, { conversationId, userId }: any, context: any) => {
        const requesterId = requireAuth(context);
        await chatService.addMember(conversationId, requesterId, userId);
        return { success: true, message: 'عضو به گروه اضافه شد.' };
    },
    leaveGroup: async (_: any, { conversationId }: any, context: any) => {
        const userId = requireAuth(context);
        await chatService.leaveGroup(conversationId, userId);
        return { success: true, message: 'از گروه خارج شدید.' };
    },
    removeMember: async (_: any, { conversationId, userId }: any, context: any) => {
        const requesterId = requireAuth(context);
        await chatService.removeMember(conversationId, requesterId, userId);
        return { success: true, message: 'عضو با موفقیت حذف شد.' };
    },

    promoteToAdmin: async (_: any, { conversationId, userId }: any, context: any) => {
        const requesterId = requireAuth(context);
        await chatService.promoteToAdmin(conversationId, requesterId, userId);
        return { success: true, message: 'کاربر به ادمین ارتقا یافت.' };
    },

    demoteToMember: async (_: any, { conversationId, userId }: any, context: any) => {
        const requesterId = requireAuth(context);
        await chatService.demoteToMember(conversationId, requesterId, userId);
        return { success: true, message: 'کاربر به عضو عادی تنزل یافت.' };
    },
    toggleCanAddMembers: async (_: any, { conversationId, userId, canAddMembers }: any, context: any) => {
        const requesterId = requireAuth(context);
        await chatService.toggleCanAddMembers(conversationId, requesterId, userId, canAddMembers);
        return { success: true, message: 'تنظیمات به‌روزرسانی شد.' };
    },
    transferOwnership: async (_: any, { conversationId, newOwnerId }: any, context: any) => {
        const requesterId = requireAuth(context);
        await chatService.transferOwnership(conversationId, requesterId, newOwnerId);
        return { success: true, message: 'مالکیت گروه منتقل شد.' };
    },
    markConversationAsRead: async (_: any, { conversationId }: any, context: any) => {
        const userId = requireAuth(context);
        await chatService.markConversationAsRead(conversationId, userId);
        return { success: true, message: 'چت خوانده شد.' };
    },
    forwardMessage: async (_: any, { messageId, targetConversationId }: any, context: any) => {
        const userId = requireAuth(context);
        const message = await chatService.forwardMessage(messageId, userId, targetConversationId);

        const formattedMessage = {
            ...message,
            __typename: 'Message', // ✅
            createdAt: new Date(message.createdAt).toISOString(),
            editedAt: message.editedAt ? new Date(message.editedAt).toISOString() : null,
            sender: { ...mapUser(message.sender), __typename: 'User' },
            forwardedFrom: message.forwardedFrom ? { ...mapUser(message.forwardedFrom), __typename: 'User' } : null,
            replyTo: null, // ✅ (چون پیام فورواردشده ریپلای نداره)
        };

        // ✅ ارسال پیام به Socket (به همه اعضای چت مقصد)
        try {
            const participants = await prisma.conversationParticipant.findMany({
                where: { conversationId: targetConversationId },
                select: { userId: true },
            });
            const io = getIO();
            const payload = { conversationId: targetConversationId, message: formattedMessage };
            for (const p of participants) {
                io.to(`user:${p.userId}`).emit('chat:newMessage', payload);
            }
        } catch (err) {
            console.error('Socket error:', err);
        }

        return {
            success: true,
            message: 'پیام فوروارد شد.',
            messageData: formattedMessage,
        };
    },
    deleteConversation: async (_: any, { conversationId, hardDelete }: any, context: any) => {
        const userId = requireAuth(context);
        await chatService.deleteConversation(conversationId, userId, hardDelete);
        return {
            success: true,
            message: hardDelete ? 'چت برای همه حذف شد.' : 'چت از لیست شما حذف شد.',
        };
    },
};