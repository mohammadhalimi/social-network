import prisma from '../../lib/prisma';

export class ChatService {
    // ✅ شروع چت خصوصی
    async startPrivateChat(userId: string, targetUserId: string) {
        // چک کردن بلاک بودن (دوطرفه)
        const isBlocked = await prisma.block.findFirst({
            where: {
                OR: [
                    { blockerId: userId, blockedId: targetUserId },
                    { blockerId: targetUserId, blockedId: userId }
                ]
            }
        });
        if (isBlocked) throw new Error('امکان ارسال پیام به این کاربر وجود ندارد.');

        // چک کردن وجود چت قبلی
        let conversation = await prisma.conversation.findFirst({
            where: {
                type: 'PRIVATE',
                AND: [
                    { participants: { some: { userId } } },
                    { participants: { some: { userId: targetUserId } } }
                ]
            },
            include: {
                participants: { include: { user: true } },
                lastMessage: { include: { sender: true } },
                groupInfo: true,
            }
        });

        if (conversation) {
            // اگر کاربر قبلاً سافت دیلیت کرده بود، دوباره فعالش کن
            await prisma.conversationParticipant.updateMany({
                where: { conversationId: conversation.id, userId },
                data: { isDeleted: false }
            });
            return conversation;
        }

        // ساخت چت جدید
        conversation = await prisma.conversation.create({
            data: {
                type: 'PRIVATE',
                participants: {
                    create: [
                        { userId },
                        { userId: targetUserId }
                    ]
                }
            },
            include: {
                participants: { include: { user: true } },
                lastMessage: { include: { sender: true } },
                groupInfo: true,
            }
        });

        return conversation;
    }

    // ✅ ارسال پیام
    async sendMessage(conversationId: string, senderId: string, content?: string, mediaUrl?: string, type: 'TEXT' | 'IMAGE' | 'VIDEO' | 'VOICE' = 'TEXT') {
        const participant = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: senderId } }
        });
        if (!participant || participant.isDeleted) throw new Error('شما عضو این چت نیستید.');

        const message = await prisma.message.create({
            data: { conversationId, senderId, content, mediaUrl, type },
            include: { sender: true }
        });

        // آپدیت lastMessage تو چت
        await prisma.conversation.update({
            where: { id: conversationId },
            data: { lastMessageId: message.id }
        });

        return message;
    }

    // ✅ ادیت پیام
    async editMessage(messageId: string, userId: string, content: string) {
        const message = await prisma.message.findUnique({ where: { id: messageId } });
        if (!message) throw new Error('پیام یافت نشد.');
        if (message.senderId !== userId) throw new Error('شما اجازه ویرایش این پیام را ندارید.');
        if (message.isDeleted) throw new Error('پیام حذف شده قابل ویرایش نیست.');

        return prisma.message.update({
            where: { id: messageId },
            data: { content, isEdited: true, editedAt: new Date() },
            include: { sender: true }
        });
    }

    // ✅ حذف پیام
    async deleteMessage(messageId: string, userId: string) {
        const message = await prisma.message.findUnique({ where: { id: messageId } });
        if (!message) throw new Error('پیام یافت نشد.');
        if (message.senderId !== userId) throw new Error('شما اجازه حذف این پیام را ندارید.');

        return prisma.message.update({
            where: { id: messageId },
            data: { isDeleted: true, content: null, mediaUrl: null },
            include: { sender: true }
        });
    }

    // ✅ بلاک کردن
    async blockUser(blockerId: string, blockedId: string) {
        if (blockerId === blockedId) throw new Error('نمی‌توانید خودتان را بلاک کنید.');

        await prisma.block.upsert({
            where: { blockerId_blockedId: { blockerId, blockedId } },
            update: {},
            create: { blockerId, blockedId },
        });
    }
    async createGroup(ownerId: string, name: string, description?: string, avatar?: string, memberIds: string[] = []) {
        const conversation = await prisma.conversation.create({
            data: {
                type: 'GROUP',
                groupInfo: {
                    create: { name, description, avatar },
                },
                participants: {
                    create: [
                        { userId: ownerId, role: 'OWNER', canAddMembers: true },
                        ...memberIds.map(id => ({ userId: id, role: 'MEMBER' as const })),
                    ],
                },
            },
            include: {
                participants: { include: { user: true } },
                groupInfo: true,
                lastMessage: { include: { sender: true } },
            },
        });
        return conversation;
    }
}