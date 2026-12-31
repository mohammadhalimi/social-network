// src/modules/chat/__tests__/chat.service.test.ts

import { ChatService } from '../chat.service';
import prisma from '../../../lib/prisma';

// ✅ mock کردن Prisma
jest.mock('../../../lib/prisma', () => ({
    __esModule: true,
    default: {
        conversation: {
            findFirst: jest.fn(),
            create: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
        conversationParticipant: {
            findUnique: jest.fn(),
            updateMany: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
        message: {
            create: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            count: jest.fn(),
        },
        block: {
            findFirst: jest.fn(),
            upsert: jest.fn(),
            deleteMany: jest.fn(),
        },
        groupInfo: {
            update: jest.fn(),
        },
    },
}));

const mockedPrisma = prisma as any;

describe('ChatService', () => {
    let service: ChatService;

    beforeEach(() => {
        jest.resetAllMocks(); // به‌جای jest.clearAllMocks()
        service = new ChatService();
    });

    // ==========================================
    // startPrivateChat
    // ==========================================
    describe('startPrivateChat', () => {
        it('باید چت جدید بین دو کاربر (بدون بلاک) بسازد', async () => {
            mockedPrisma.block.findFirst.mockResolvedValue(null);
            mockedPrisma.conversation.findFirst.mockResolvedValue(null);
            mockedPrisma.conversation.create.mockResolvedValue({
                id: 'conv-1',
                type: 'PRIVATE',
                participants: [],
            });

            const result = await service.startPrivateChat('user-1', 'user-2');

            expect(mockedPrisma.block.findFirst).toHaveBeenCalled();
            expect(mockedPrisma.conversation.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        type: 'PRIVATE',
                        participants: {
                            create: [{ userId: 'user-1' }, { userId: 'user-2' }],
                        },
                    },
                })
            );
            expect(result.id).toBe('conv-1');
        });

        it('اگر چت قبلی وجود داشت، همان را برگرداند', async () => {
            mockedPrisma.block.findFirst.mockResolvedValue(null);
            mockedPrisma.conversation.findFirst.mockResolvedValue({
                id: 'conv-existing',
                type: 'PRIVATE',
                participants: [],
            });

            const result = await service.startPrivateChat('user-1', 'user-2');

            expect(mockedPrisma.conversation.create).not.toHaveBeenCalled();
            expect(result.id).toBe('conv-existing');
        });

        it('اگر کاربر قبلاً soft-delete کرده بود، دوباره فعالش کند', async () => {
            mockedPrisma.block.findFirst.mockResolvedValue(null);
            mockedPrisma.conversation.findFirst.mockResolvedValue({
                id: 'conv-1',
                type: 'PRIVATE',
                participants: [],
            });

            await service.startPrivateChat('user-1', 'user-2');

            expect(mockedPrisma.conversationParticipant.updateMany).toHaveBeenCalledWith({
                where: { conversationId: 'conv-1', userId: 'user-1' },
                data: { isDeleted: false },
            });
        });

        it('اگر بلاک دوطرفه باشد، خطا بدهد', async () => {
            mockedPrisma.block.findFirst.mockResolvedValue({ id: 'block-1' });

            await expect(service.startPrivateChat('user-1', 'user-2')).rejects.toThrow(
                'امکان ارسال پیام به این کاربر وجود ندارد.'
            );
        });
    });

    // ==========================================
    // sendMessage
    // ==========================================
    describe('sendMessage', () => {
        it('باید پیام جدید بسازد و lastMessageId را آپدیت کند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                isDeleted: false,
            });
            mockedPrisma.conversation.findUnique.mockResolvedValue({
                id: 'conv-1',
                type: 'PRIVATE',
                participants: [{ userId: 'user-1' }, { userId: 'user-2' }],
            });
            mockedPrisma.block.findFirst.mockResolvedValue(null);
            mockedPrisma.message.create.mockResolvedValue({
                id: 'msg-1',
                content: 'سلام',
                sender: { id: 'user-1' },
            });

            const result = await service.sendMessage('conv-1', 'user-1', 'سلام');

            expect(mockedPrisma.message.create).toHaveBeenCalled();
            expect(mockedPrisma.conversation.update).toHaveBeenCalledWith({
                where: { id: 'conv-1' },
                data: { lastMessageId: 'msg-1' },
            });
            expect(result.id).toBe('msg-1');
        });

        it('اگر کاربر عضو چت نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

            await expect(service.sendMessage('conv-1', 'user-1', 'سلام')).rejects.toThrow(
                'شما عضو این چت نیستید.'
            );
        });

        it('اگر کاربر soft-delete کرده باشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                isDeleted: true,
            });

            await expect(service.sendMessage('conv-1', 'user-1', 'سلام')).rejects.toThrow(
                'شما عضو این چت نیستید.'
            );
        });

        it('در چت خصوصی، اگر بلاک دوطرفه باشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                isDeleted: false,
            });
            mockedPrisma.conversation.findUnique.mockResolvedValue({
                id: 'conv-1',
                type: 'PRIVATE',
                participants: [{ userId: 'user-1' }, { userId: 'user-2' }],
            });
            mockedPrisma.block.findFirst.mockResolvedValue({ id: 'block-1' });

            await expect(service.sendMessage('conv-1', 'user-1', 'سلام')).rejects.toThrow(
                'امکان ارسال پیام به این کاربر وجود ندارد.'
            );
        });

        it('در گروه، بلاک چک نشود', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                isDeleted: false,
            });
            mockedPrisma.conversation.findUnique.mockResolvedValue({
                id: 'conv-1',
                type: 'GROUP',
                participants: [{ userId: 'user-1' }, { userId: 'user-2' }],
            });
            mockedPrisma.message.create.mockResolvedValue({
                id: 'msg-1',
                content: 'سلام',
                sender: { id: 'user-1' },
            });

            await service.sendMessage('conv-1', 'user-1', 'سلام');

            expect(mockedPrisma.block.findFirst).not.toHaveBeenCalled();
        });
    });

    // ==========================================
    // editMessage
    // ==========================================
    describe('editMessage', () => {
        it('باید پیام را ویرایش کند و isEdited/editedAt را ست کند', async () => {
            mockedPrisma.message.findUnique.mockResolvedValue({
                id: 'msg-1',
                senderId: 'user-1',
                isDeleted: false,
            });
            mockedPrisma.message.update.mockResolvedValue({
                id: 'msg-1',
                content: 'متن جدید',
                isEdited: true,
            });

            const result = await service.editMessage('msg-1', 'user-1', 'متن جدید');

            expect(mockedPrisma.message.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: 'msg-1' },
                    data: {
                        content: 'متن جدید',
                        isEdited: true,
                        editedAt: expect.any(Date),
                    },
                })
            );
            expect(result.isEdited).toBe(true);
        });

        it('اگر کاربر فرستنده نباشد، خطا بدهد', async () => {
            mockedPrisma.message.findUnique.mockResolvedValue({
                id: 'msg-1',
                senderId: 'user-2',
                isDeleted: false,
            });

            await expect(service.editMessage('msg-1', 'user-1', 'متن')).rejects.toThrow(
                'شما اجازه ویرایش این پیام را ندارید.'
            );
        });

        it('اگر پیام حذف شده باشد، خطا بدهد', async () => {
            mockedPrisma.message.findUnique.mockResolvedValue({
                id: 'msg-1',
                senderId: 'user-1',
                isDeleted: true,
            });

            await expect(service.editMessage('msg-1', 'user-1', 'متن')).rejects.toThrow(
                'پیام حذف شده قابل ویرایش نیست.'
            );
        });
    });

    // ==========================================
    // deleteMessage
    // ==========================================
    describe('deleteMessage', () => {
        it('باید پیام را حذف کند (isDeleted = true)', async () => {
            mockedPrisma.message.findUnique.mockResolvedValue({
                id: 'msg-1',
                senderId: 'user-1',
            });
            mockedPrisma.message.update.mockResolvedValue({
                id: 'msg-1',
                isDeleted: true,
            });

            await service.deleteMessage('msg-1', 'user-1');

            expect(mockedPrisma.message.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: 'msg-1' },
                    data: { isDeleted: true, content: null, mediaUrl: null },
                })
            );
        });

        it('اگر کاربر فرستنده نباشد، خطا بدهد', async () => {
            mockedPrisma.message.findUnique.mockResolvedValue({
                id: 'msg-1',
                senderId: 'user-2',
            });

            await expect(service.deleteMessage('msg-1', 'user-1')).rejects.toThrow(
                'شما اجازه حذف این پیام را ندارید.'
            );
        });
    });

    // ==========================================
    // blockUser / unblockUser
    // ==========================================
    describe('blockUser', () => {
        it('باید کاربر را بلاک کند', async () => {
            await service.blockUser('user-1', 'user-2');

            expect(mockedPrisma.block.upsert).toHaveBeenCalledWith({
                where: { blockerId_blockedId: { blockerId: 'user-1', blockedId: 'user-2' } },
                update: {},
                create: { blockerId: 'user-1', blockedId: 'user-2' },
            });
        });

        it('اگر کاربر خودش را بلاک کند، خطا بدهد', async () => {
            await expect(service.blockUser('user-1', 'user-1')).rejects.toThrow(
                'نمی‌توانید خودتان را بلاک کنید.'
            );
        });
    });

    describe('unblockUser', () => {
        it('باید کاربر را آنبلاک کند', async () => {
            await service.unblockUser('user-1', 'user-2');

            expect(mockedPrisma.block.deleteMany).toHaveBeenCalledWith({
                where: { blockerId: 'user-1', blockedId: 'user-2' },
            });
        });
    });

    // ==========================================
    // createGroup
    // ==========================================
    describe('createGroup', () => {
        it('باید گروه جدید با مالک و اعضا بسازد', async () => {
            mockedPrisma.conversation.create.mockResolvedValue({
                id: 'conv-1',
                type: 'GROUP',
                participants: [],
                groupInfo: { name: 'تست' },
            });

            const result = await service.createGroup('owner-1', 'تست', 'توضیحات', null, ['user-2', 'user-3']);

            expect(mockedPrisma.conversation.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        type: 'GROUP',
                        groupInfo: { create: { name: 'تست', description: 'توضیحات', avatar: null } },
                        participants: {
                            create: [
                                { userId: 'owner-1', role: 'OWNER', canAddMembers: true },
                                { userId: 'user-2', role: 'MEMBER' },
                                { userId: 'user-3', role: 'MEMBER' },
                            ],
                        },
                    },
                })
            );
            expect(result.type).toBe('GROUP');
        });
    });

    // ==========================================
    // updateGroupInfo
    // ==========================================
    describe('updateGroupInfo', () => {
        it('باید مالک یا ادمین بتواند اطلاعات گروه را ویرایش کند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                role: 'OWNER',
            });
            mockedPrisma.groupInfo.update.mockResolvedValue({ name: 'جدید' });

            const result = await service.updateGroupInfo('conv-1', 'user-1', { name: 'جدید' });

            expect(mockedPrisma.groupInfo.update).toHaveBeenCalledWith({
                where: { conversationId: 'conv-1' },
                data: { name: 'جدید' },
            });
            expect(result.name).toBe('جدید');
        });

        it('اگر کاربر عضو عادی باشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                role: 'MEMBER',
            });

            await expect(
                service.updateGroupInfo('conv-1', 'user-1', { name: 'جدید' })
            ).rejects.toThrow('شما اجازه ویرایش این گروه را ندارید.');
        });

        it('اگر کاربر عضو نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

            await expect(
                service.updateGroupInfo('conv-1', 'user-1', { name: 'جدید' })
            ).rejects.toThrow('شما اجازه ویرایش این گروه را ندارید.');
        });
    });

    // ==========================================
    // addMember
    // ==========================================
    describe('addMember', () => {
        // نقش درخواست‌دهنده و عضویت کاربر هدف بر اساس userId
        const mockParticipants = (participants: Record<string, object>) => {
            mockedPrisma.conversationParticipant.findUnique.mockImplementation(({ where }: any) =>
                Promise.resolve(participants[where.conversationId_userId.userId] ?? null)
            );
        };

        it('مالک همیشه بتواند عضو اضافه کند', async () => {
            mockParticipants({ 'owner-1': { role: 'OWNER' } });

            await service.addMember('conv-1', 'owner-1', 'user-2');

            expect(mockedPrisma.conversationParticipant.create).toHaveBeenCalledWith({
                data: { conversationId: 'conv-1', userId: 'user-2', role: 'MEMBER' },
            });
        });

        it('ادمین با canAddMembers=false نتواند', async () => {
            mockParticipants({ 'admin-1': { role: 'ADMIN', canAddMembers: false } });

            await expect(service.addMember('conv-1', 'admin-1', 'user-2')).rejects.toThrow(
                'شما اجازه افزودن عضو را ندارید.'
            );
            expect(mockedPrisma.conversationParticipant.create).not.toHaveBeenCalled();
        });

        it('ادمین با canAddMembers=true بتواند', async () => {
            mockParticipants({ 'admin-1': { role: 'ADMIN', canAddMembers: true } });

            await service.addMember('conv-1', 'admin-1', 'user-2');

            expect(mockedPrisma.conversationParticipant.create).toHaveBeenCalled();
        });

        it('اگر کاربر از قبل عضو باشد، خطا بدهد', async () => {
            mockParticipants({
                'owner-1': { role: 'OWNER' },
                'user-2': { id: 'existing' },
            });

            await expect(service.addMember('conv-1', 'owner-1', 'user-2')).rejects.toThrow(
                'این کاربر از قبل عضو گروه است.'
            );
        });
    });

    // ==========================================
    // toggleCanAddMembers
    // ==========================================
    describe('toggleCanAddMembers', () => {
        it('مالک بتواند canAddMembers را تغییر دهد', async () => {
            mockedPrisma.conversationParticipant.findUnique
                .mockImplementation(({ where }: any) => {
                    if (where.conversationId_userId.userId === 'owner-1') {
                        return Promise.resolve({ role: 'OWNER' });
                    }
                    if (where.conversationId_userId.userId === 'admin-1') {
                        return Promise.resolve({ role: 'ADMIN' });
                    }
                    return Promise.resolve(null);
                });
            mockedPrisma.conversationParticipant.update.mockResolvedValue({ canAddMembers: true });

            await service.toggleCanAddMembers('conv-1', 'owner-1', 'admin-1', true);

            expect(mockedPrisma.conversationParticipant.update).toHaveBeenCalledWith({
                where: { conversationId_userId: { conversationId: 'conv-1', userId: 'admin-1' } },
                data: { canAddMembers: true },
            });
        });

        it('اگر کاربر مالک نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique
                .mockResolvedValueOnce({ role: 'ADMIN' }); // requester

            await expect(
                service.toggleCanAddMembers('conv-1', 'admin-1', 'admin-2', true)
            ).rejects.toThrow('فقط مالک گروه می‌تواند این تنظیم را تغییر دهد.');
        });

        it('اگر کاربر هدف ادمین نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique
                .mockResolvedValueOnce({ role: 'OWNER' })
                .mockResolvedValueOnce({ role: 'MEMBER' });

            await expect(
                service.toggleCanAddMembers('conv-1', 'owner-1', 'member-1', true)
            ).rejects.toThrow('این کاربر ادمین نیست.');
        });
    });

    // ==========================================
    // leaveGroup
    // ==========================================
    describe('leaveGroup', () => {
        it('عضو عادی بتواند خارج شود', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                role: 'MEMBER',
            });

            await service.leaveGroup('conv-1', 'user-1');

            expect(mockedPrisma.conversationParticipant.delete).toHaveBeenCalledWith({
                where: { id: 'part-1' },
            });
        });

        it('مالک نتواند خارج شود', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                role: 'OWNER',
            });

            await expect(service.leaveGroup('conv-1', 'owner-1')).rejects.toThrow(
                'مالک گروه نمی‌تواند خارج شود. ابتدا مالکیت را منتقل کنید.'
            );
        });

        it('کاربر غیرعضو خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

            await expect(service.leaveGroup('conv-1', 'user-1')).rejects.toThrow(
                'شما عضو این گروه نیستید.'
            );
        });
    });

    // ==========================================
    // removeMember
    // ==========================================
    describe('removeMember', () => {
        it('مالک بتواند عضو عادی را حذف کند', async () => {
            mockedPrisma.conversationParticipant.findUnique
                .mockResolvedValueOnce({ role: 'OWNER' })
                .mockResolvedValueOnce({ id: 'target-1', role: 'MEMBER' });

            await service.removeMember('conv-1', 'owner-1', 'user-2');

            expect(mockedPrisma.conversationParticipant.delete).toHaveBeenCalledWith({
                where: { id: 'target-1' },
            });
        });

        it('مالک نتواند مالک را حذف کند', async () => {
            mockedPrisma.conversationParticipant.findUnique
                .mockResolvedValueOnce({ role: 'OWNER' })
                .mockResolvedValueOnce({ id: 'target-1', role: 'OWNER' });

            await expect(service.removeMember('conv-1', 'owner-1', 'owner-2')).rejects.toThrow(
                'نمی‌توانید مالک گروه را حذف کنید.'
            );
        });

        it('ادمین نتواند ادمین دیگر را حذف کند', async () => {
            mockedPrisma.conversationParticipant.findUnique
                .mockResolvedValueOnce({ role: 'ADMIN' })
                .mockResolvedValueOnce({ id: 'target-1', role: 'ADMIN' });

            await expect(service.removeMember('conv-1', 'admin-1', 'admin-2')).rejects.toThrow(
                'ادمین نمی‌تواند ادمین دیگر را حذف کند.'
            );
        });

        it('عضو عادی نتواند حذف کند', async () => {
            mockedPrisma.conversationParticipant.findUnique
                .mockResolvedValueOnce({ role: 'MEMBER' })
                .mockResolvedValueOnce({ id: 'target-1', role: 'MEMBER' });

            await expect(service.removeMember('conv-1', 'member-1', 'member-2')).rejects.toThrow(
                'شما اجازه حذف عضو را ندارید.'
            );
        });
    });

    // ==========================================
    // promoteToAdmin / demoteToMember
    // ==========================================
    describe('promoteToAdmin', () => {
        it('مالک بتواند عضو را ادمین کند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ role: 'OWNER' });
            mockedPrisma.conversationParticipant.update.mockResolvedValue({ role: 'ADMIN' });

            await service.promoteToAdmin('conv-1', 'owner-1', 'user-2');

            expect(mockedPrisma.conversationParticipant.update).toHaveBeenCalledWith({
                where: { conversationId_userId: { conversationId: 'conv-1', userId: 'user-2' } },
                data: { role: 'ADMIN' },
            });
        });

        it('اگر کاربر مالک نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ role: 'ADMIN' });

            await expect(service.promoteToAdmin('conv-1', 'admin-1', 'user-2')).rejects.toThrow(
                'فقط مالک گروه می‌تواند ادمین تعیین کند.'
            );
        });
    });

    describe('demoteToMember', () => {
        it('مالک بتواند ادمین را تنزل دهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ role: 'OWNER' });
            mockedPrisma.conversationParticipant.update.mockResolvedValue({ role: 'MEMBER' });

            await service.demoteToMember('conv-1', 'owner-1', 'admin-1');

            expect(mockedPrisma.conversationParticipant.update).toHaveBeenCalledWith({
                where: { conversationId_userId: { conversationId: 'conv-1', userId: 'admin-1' } },
                data: { role: 'MEMBER' },
            });
        });

        it('اگر کاربر مالک نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ role: 'ADMIN' });

            await expect(service.demoteToMember('conv-1', 'admin-1', 'admin-2')).rejects.toThrow(
                'فقط مالک گروه می‌تواند ادمین را تنزل دهد.'
            );
        });
    });

    // ==========================================
    // transferOwnership
    // ==========================================
    describe('transferOwnership', () => {
        it('مالک بتواند مالکیت را منتقل کند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'owner-part',
                role: 'OWNER',
            });
            mockedPrisma.conversationParticipant.update.mockResolvedValue({ role: 'ADMIN' });

            await service.transferOwnership('conv-1', 'owner-1', 'new-owner');

            expect(mockedPrisma.conversationParticipant.update).toHaveBeenCalledTimes(2);
            expect(mockedPrisma.conversationParticipant.update).toHaveBeenNthCalledWith(1, {
                where: { id: 'owner-part' },
                data: { role: 'ADMIN' },
            });
            expect(mockedPrisma.conversationParticipant.update).toHaveBeenNthCalledWith(2, {
                where: { conversationId_userId: { conversationId: 'conv-1', userId: 'new-owner' } },
                data: { role: 'OWNER' },
            });
        });

        it('اگر کاربر مالک نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ role: 'ADMIN' });

            await expect(
                service.transferOwnership('conv-1', 'admin-1', 'new-owner')
            ).rejects.toThrow('فقط مالک می‌تواند مالکیت را منتقل کند.');
        });
    });

    // ==========================================
    // markConversationAsRead
    // ==========================================
    describe('markConversationAsRead', () => {
        it('باید lastReadAt را آپدیت کند', async () => {
            await service.markConversationAsRead('conv-1', 'user-1');

            expect(mockedPrisma.conversationParticipant.update).toHaveBeenCalledWith({
                where: { conversationId_userId: { conversationId: 'conv-1', userId: 'user-1' } },
                data: { lastReadAt: expect.any(Date) },
            });
        });
    });

    // ==========================================
    // forwardMessage
    // ==========================================
    describe('forwardMessage', () => {
        it('باید پیام را کپی کند با forwardedFromId', async () => {
            mockedPrisma.message.findUnique.mockResolvedValue({
                id: 'msg-1',
                senderId: 'original-sender',
                content: 'سلام',
                mediaUrl: null,
                type: 'TEXT',
            });
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                isDeleted: false,
            });
            mockedPrisma.message.create.mockResolvedValue({
                id: 'msg-2',
                forwardedFromId: 'original-sender',
            });

            await service.forwardMessage('msg-1', 'user-2', 'conv-2');

            expect(mockedPrisma.message.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        conversationId: 'conv-2',
                        senderId: 'user-2',
                        content: 'سلام',
                        mediaUrl: null,
                        type: 'TEXT',
                        forwardedFromId: 'original-sender',
                    },
                })
            );
        });

        it('اگر کاربر عضو چت مقصد نباشد، خطا بدهد', async () => {
            mockedPrisma.message.findUnique.mockResolvedValue({
                id: 'msg-1',
                senderId: 'original-sender',
            });
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

            await expect(service.forwardMessage('msg-1', 'user-2', 'conv-2')).rejects.toThrow(
                'شما عضو چت مقصد نیستید.'
            );
        });
    });

    // ==========================================
    // deleteConversation
    // ==========================================
    describe('deleteConversation', () => {
        it('Soft Delete: فقط isDeleted = true کند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
            });

            await service.deleteConversation('conv-1', 'user-1', false);

            expect(mockedPrisma.conversationParticipant.update).toHaveBeenCalledWith({
                where: { id: 'part-1' },
                data: { isDeleted: true },
            });
            expect(mockedPrisma.conversation.delete).not.toHaveBeenCalled();
        });

        it('Hard Delete (PRIVATE): کل چت پاک شود', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
            });
            mockedPrisma.conversation.findUnique.mockResolvedValue({
                id: 'conv-1',
                type: 'PRIVATE',
            });

            await service.deleteConversation('conv-1', 'user-1', true);

            expect(mockedPrisma.conversation.delete).toHaveBeenCalledWith({
                where: { id: 'conv-1' },
            });
        });

        it('Hard Delete (GROUP): فقط مالک بتواند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                role: 'OWNER',
            });
            mockedPrisma.conversation.findUnique.mockResolvedValue({
                id: 'conv-1',
                type: 'GROUP',
            });

            await service.deleteConversation('conv-1', 'owner-1', true);

            expect(mockedPrisma.conversation.delete).toHaveBeenCalled();
        });

        it('Hard Delete (GROUP): اگر کاربر مالک نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
                role: 'MEMBER',
            });
            mockedPrisma.conversation.findUnique.mockResolvedValue({
                id: 'conv-1',
                type: 'GROUP',
            });

            await expect(service.deleteConversation('conv-1', 'user-1', true)).rejects.toThrow(
                'فقط مالک گروه می‌تواند گروه را حذف کند.'
            );
        });

        it('اگر کاربر عضو چت نباشد، خطا بدهد', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

            await expect(service.deleteConversation('conv-1', 'user-1', false)).rejects.toThrow(
                'شما عضو این چت نیستید.'
            );
        });
    });
});