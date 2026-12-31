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
    async sendMessage(
        conversationId: string,
        senderId: string,
        content?: string,
        mediaUrl?: string,
        type: 'TEXT' | 'IMAGE' | 'VIDEO' | 'VOICE' | 'AUDIO' | 'FILE' = 'TEXT',
        replyToId?: string
    ) {
        const participant = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: senderId } }
        });
        if (!participant || participant.isDeleted) throw new Error('شما عضو این چت نیستید.');

        // ✅ چک کردن بلاک (دوطرفه) - این بخش باید اضافه بشه
        const conversation = await prisma.conversation.findUnique({
            where: { id: conversationId },
            include: { participants: true }
        });

        if (conversation?.type === 'PRIVATE') {
            const otherParticipant = conversation.participants.find(p => p.userId !== senderId);
            if (otherParticipant) {
                const isBlocked = await prisma.block.findFirst({
                    where: {
                        OR: [
                            { blockerId: senderId, blockedId: otherParticipant.userId },
                            { blockerId: otherParticipant.userId, blockedId: senderId }
                        ]
                    }
                });
                if (isBlocked) throw new Error('امکان ارسال پیام به این کاربر وجود ندارد.');
            }
        }

        const message = await prisma.message.create({
            data: { conversationId, senderId, content, mediaUrl, type, replyToId: replyToId || null, },
            include: { sender: true, replyTo: { include: { sender: true } }, }
        });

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
    async createGroup(ownerId: string, name: string, description?: string, avatar?: string | null, memberIds: string[] = []) {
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
    async updateGroupInfo(conversationId: string, userId: string, data: { name?: string; avatar?: string; description?: string }) {
        const participant = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId } }
        });

        // فقط مالک یا ادمین می‌تونه اطلاعات رو عوض کنه
        if (!participant || (participant.role !== 'OWNER' && participant.role !== 'ADMIN')) {
            throw new Error('شما اجازه ویرایش این گروه را ندارید.');
        }

        const updated = await prisma.groupInfo.update({
            where: { conversationId },
            data,
        });
        return updated;
    }

    // ✅ اضافه کردن عضو به گروه
    async addMember(conversationId: string, requesterId: string, targetUserId: string) {
        const requester = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: requesterId } }
        });

        // چک کردن اجازه (مالک همیشه، ادمین فقط اگه canAddMembers داشته باشه)
        const canAdd = requester?.role === 'OWNER' || (requester?.role === 'ADMIN' && requester?.canAddMembers);
        if (!canAdd) {
            throw new Error('شما اجازه افزودن عضو را ندارید.');
        }

        const existing = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: targetUserId } }
        });
        if (existing) throw new Error('این کاربر از قبل عضو گروه است.');

        return prisma.conversationParticipant.create({
            data: { conversationId, userId: targetUserId, role: 'MEMBER' }
        });
    }
    async toggleCanAddMembers(
        conversationId: string,
        requesterId: string,
        targetUserId: string,
        canAddMembers: boolean
    ) {
        const requester = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: requesterId } }
        });

        // فقط مالک می‌تونه این تنظیم رو تغییر بده
        if (requester?.role !== 'OWNER') {
            throw new Error('فقط مالک گروه می‌تواند این تنظیم را تغییر دهد.');
        }

        // چک کن که کاربر هدف ادمین باشه
        const target = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: targetUserId } }
        });
        if (!target || target.role !== 'ADMIN') {
            throw new Error('این کاربر ادمین نیست.');
        }

        return prisma.conversationParticipant.update({
            where: { conversationId_userId: { conversationId, userId: targetUserId } },
            data: { canAddMembers }
        });
    }

    async leaveGroup(conversationId: string, userId: string) {
        const participant = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId } }
        });
        if (!participant) throw new Error('شما عضو این گروه نیستید.');
        if (participant.role === 'OWNER') {
            throw new Error('مالک گروه نمی‌تواند خارج شود. ابتدا مالکیت را منتقل کنید.');
        }

        await prisma.conversationParticipant.delete({
            where: { id: participant.id }
        });
    }
    async removeMember(conversationId: string, requesterId: string, targetUserId: string) {
        const requester = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: requesterId } }
        });
        if (!requester) throw new Error('شما عضو این گروه نیستید.');

        const target = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: targetUserId } }
        });
        if (!target) throw new Error('کاربر مورد نظر عضو این گروه نیست.');
        if (target.role === 'OWNER') throw new Error('نمی‌توانید مالک گروه را حذف کنید.');

        const isOwner = requester.role === 'OWNER';
        const isAdmin = requester.role === 'ADMIN';

        if (!isOwner && !isAdmin) throw new Error('شما اجازه حذف عضو را ندارید.');
        if (isAdmin && target.role === 'ADMIN') throw new Error('ادمین نمی‌تواند ادمین دیگر را حذف کند.');

        await prisma.conversationParticipant.delete({
            where: { id: target.id }
        });
    }

    // ✅ ارتقا به ادمین
    async promoteToAdmin(conversationId: string, requesterId: string, targetUserId: string) {
        const requester = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: requesterId } }
        });
        if (requester?.role !== 'OWNER') throw new Error('فقط مالک گروه می‌تواند ادمین تعیین کند.');

        return prisma.conversationParticipant.update({
            where: { conversationId_userId: { conversationId, userId: targetUserId } },
            data: { role: 'ADMIN' }
        });
    }

    // ✅ تنزل به عضو عادی
    async demoteToMember(conversationId: string, requesterId: string, targetUserId: string) {
        const requester = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: requesterId } }
        });
        if (requester?.role !== 'OWNER') throw new Error('فقط مالک گروه می‌تواند ادمین را تنزل دهد.');

        return prisma.conversationParticipant.update({
            where: { conversationId_userId: { conversationId, userId: targetUserId } },
            data: { role: 'MEMBER' }
        });
    }
    async unblockUser(blockerId: string, blockedId: string) {
        await prisma.block.deleteMany({
            where: { blockerId, blockedId }
        });
    }
    async transferOwnership(conversationId: string, requesterId: string, newOwnerId: string) {
        const requester = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId: requesterId } }
        });
        if (requester?.role !== 'OWNER') throw new Error('فقط مالک می‌تواند مالکیت را منتقل کند.');

        // تنزل مالک قبلی به ادمین
        await prisma.conversationParticipant.update({
            where: { id: requester.id },
            data: { role: 'ADMIN' }
        });

        // ارتقا عضو جدید به مالک
        return prisma.conversationParticipant.update({
            where: { conversationId_userId: { conversationId, userId: newOwnerId } },
            data: { role: 'OWNER' }
        });
    }
    async markConversationAsRead(conversationId: string, userId: string) {
        await prisma.conversationParticipant.update({
            where: { conversationId_userId: { conversationId, userId } },
            data: { lastReadAt: new Date() },
        });
    }
    async forwardMessage(messageId: string, senderId: string, targetConversationId: string) {
        // ۱. پیام اصلی رو بگیر
        const originalMessage = await prisma.message.findUnique({
            where: { id: messageId },
            include: { sender: true },
        });
        if (!originalMessage) throw new Error('پیام یافت نشد.');

        // ۲. چک کن که کاربر عضو چت مقصد هست
        const participant = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId: targetConversationId, userId: senderId } },
        });
        if (!participant || participant.isDeleted) {
            throw new Error('شما عضو چت مقصد نیستید.');
        }

        // ۳. پیام جدید تو چت مقصد بساز
        const forwardedMessage = await prisma.message.create({
            data: {
                conversationId: targetConversationId,
                senderId,
                content: originalMessage.content,
                mediaUrl: originalMessage.mediaUrl,
                type: originalMessage.type,
                forwardedFromId: originalMessage.senderId,
            },
             include: { sender: true, forwardedFrom: true },
        });

        // ۴. آپدیت lastMessage تو چت مقصد
        await prisma.conversation.update({
            where: { id: targetConversationId },
            data: { lastMessageId: forwardedMessage.id },
        });

        return forwardedMessage;
    }
        async deleteConversation(conversationId: string, userId: string, hardDelete: boolean) {
        const participant = await prisma.conversationParticipant.findUnique({
            where: { conversationId_userId: { conversationId, userId } },
        });
        if (!participant) throw new Error('شما عضو این چت نیستید.');

        if (hardDelete) {
            // ✅ Hard Delete: کل چت و پیام‌ها پاک می‌شن (برای همه)
            // فقط اگه چت خصوصی باشه یا کاربر مالک گروه باشه
            const conversation = await prisma.conversation.findUnique({
                where: { id: conversationId },
            });

            if (conversation?.type === 'PRIVATE') {
                // چت خصوصی: کل چت پاک می‌شه
                await prisma.conversation.delete({ where: { id: conversationId } });
            } else if (conversation?.type === 'GROUP') {
                // گروه: فقط مالک می‌تونه کل گروه رو پاک کنه
                if (participant.role !== 'OWNER') {
                    throw new Error('فقط مالک گروه می‌تواند گروه را حذف کند.');
                }
                await prisma.conversation.delete({ where: { id: conversationId } });
            }
        } else {
            // ✅ Soft Delete: فقط از لیست کاربر حذف می‌شه (isDeleted = true)
            await prisma.conversationParticipant.update({
                where: { id: participant.id },
                data: { isDeleted: true },
            });
        }
    }
}