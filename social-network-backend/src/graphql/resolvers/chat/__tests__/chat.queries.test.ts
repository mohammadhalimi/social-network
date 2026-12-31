// src/graphql/resolvers/chat/__tests__/chat.queries.test.ts
import { chatQueries } from '../chat.queries';
import prisma from '../../../../lib/prisma';
import { requireAuth } from '../../try-catch/requireAuth';
import { mapUser } from '../../helpers/mapUser';

jest.mock('../../../../lib/prisma', () => ({
    __esModule: true,
    default: {
        conversation: { findMany: jest.fn() },
        message: { count: jest.fn(), findMany: jest.fn() },
        block: { findFirst: jest.fn() },
        conversationParticipant: { findUnique: jest.fn() },
    },
}));

jest.mock('../../try-catch/requireAuth', () => ({
    requireAuth: jest.fn(),
}));

jest.mock('../../helpers/mapUser', () => ({
    mapUser: jest.fn((u: any) => ({ ...u, mapped: true })),
}));

const mockedPrisma = prisma as any;
const mockedRequireAuth = requireAuth as jest.Mock;
const mockedMapUser = mapUser as jest.Mock;

const context = { user: { userId: 'user-1' } };

const makeUser = (id: string) => ({ id, username: `u-${id}`, fullName: `User ${id}` });

const makeParticipant = (userId: string, lastReadAt: Date | null = null) => ({
    id: `part-${userId}`,
    userId,
    lastReadAt,
    user: makeUser(userId),
});

const makeMessage = (overrides: any = {}) => ({
    id: 'msg-1',
    conversationId: 'conv-1',
    senderId: 'user-2',
    content: 'hello',
    createdAt: new Date('2026-01-01T10:00:00Z'),
    editedAt: null,
    sender: makeUser('user-2'),
    ...overrides,
});

describe('chatQueries', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedRequireAuth.mockReturnValue('user-1');
    });

    // ==========================================================
    //  getConversations
    // ==========================================================
    describe('getConversations', () => {
        it('1. باید requireAuth رو صدا بزنه و userId رو بگیره', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([]);

            await chatQueries.getConversations(null, {}, context);

            expect(mockedRequireAuth).toHaveBeenCalledWith(context);
        });

        it('2. باید conversations رو با فیلتر isDeleted=false و orderBy updatedAt desc بگیره', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([]);

            await chatQueries.getConversations(null, { limit: 10, offset: 5 }, context);

            expect(mockedPrisma.conversation.findMany).toHaveBeenCalledWith({
                where: { participants: { some: { userId: 'user-1', isDeleted: false } } },
                include: {
                    participants: { include: { user: true } },
                    lastMessage: { include: { sender: true } },
                    groupInfo: true,
                },
                orderBy: { updatedAt: 'desc' },
                take: 10,
                skip: 5,
            });
        });

        it('3. باید مقادیر پیش‌فرض limit=20 و offset=0 رو استفاده کنه', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([]);

            await chatQueries.getConversations(null, {}, context);

            expect(mockedPrisma.conversation.findMany).toHaveBeenCalledWith(
                expect.objectContaining({ take: 20, skip: 0 })
            );
        });

        it('4. باید unreadCount رو بر اساس lastReadAt محاسبه کنه', async () => {
            const lastReadAt = new Date('2026-01-01T09:00:00Z');
            mockedPrisma.conversation.findMany.mockResolvedValue([
                {
                    id: 'conv-1',
                    type: 'PRIVATE',
                    createdAt: new Date('2026-01-01T08:00:00Z'),
                    updatedAt: new Date('2026-01-01T10:00:00Z'),
                    participants: [makeParticipant('user-1', lastReadAt), makeParticipant('user-2')],
                    lastMessage: null,
                    groupInfo: null,
                },
            ]);
            mockedPrisma.message.count.mockResolvedValue(3);
            mockedPrisma.block.findFirst.mockResolvedValue(null);

            const result = await chatQueries.getConversations(null, {}, context);

            expect(mockedPrisma.message.count).toHaveBeenCalledWith({
                where: {
                    conversationId: 'conv-1',
                    senderId: { not: 'user-1' },
                    createdAt: { gt: lastReadAt },
                },
            });
            expect(result[0].unreadCount).toBe(3);
        });

        it('5. اگر lastReadAt نباشه، unreadCount بدون فیلتر createdAt محاسبه بشه', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([
                {
                    id: 'conv-1',
                    type: 'PRIVATE',
                    createdAt: new Date('2026-01-01T08:00:00Z'),
                    updatedAt: new Date('2026-01-01T10:00:00Z'),
                    participants: [makeParticipant('user-1', null), makeParticipant('user-2')],
                    lastMessage: null,
                    groupInfo: null,
                },
            ]);
            mockedPrisma.message.count.mockResolvedValue(5);
            mockedPrisma.block.findFirst.mockResolvedValue(null);

            await chatQueries.getConversations(null, {}, context);

            expect(mockedPrisma.message.count).toHaveBeenCalledWith({
                where: { conversationId: 'conv-1', senderId: { not: 'user-1' } },
            });
        });

        it('6. برای PRIVATE باید blockedByMe رو چک کنه (block وجود داره → true)', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([
                {
                    id: 'conv-1',
                    type: 'PRIVATE',
                    createdAt: new Date('2026-01-01T08:00:00Z'),
                    updatedAt: new Date('2026-01-01T10:00:00Z'),
                    participants: [makeParticipant('user-1'), makeParticipant('user-2')],
                    lastMessage: null,
                    groupInfo: null,
                },
            ]);
            mockedPrisma.message.count.mockResolvedValue(0);
            mockedPrisma.block.findFirst.mockResolvedValue({ id: 'block-1' });

            const result = await chatQueries.getConversations(null, {}, context);

            expect(mockedPrisma.block.findFirst).toHaveBeenCalledWith({
                where: { blockerId: 'user-1', blockedId: 'user-2' },
            });
            expect(result[0].blockedByMe).toBe(true);
        });

        it('7. برای PRIVATE اگر block نباشه، blockedByMe=false', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([
                {
                    id: 'conv-1',
                    type: 'PRIVATE',
                    createdAt: new Date('2026-01-01T08:00:00Z'),
                    updatedAt: new Date('2026-01-01T10:00:00Z'),
                    participants: [makeParticipant('user-1'), makeParticipant('user-2')],
                    lastMessage: null,
                    groupInfo: null,
                },
            ]);
            mockedPrisma.message.count.mockResolvedValue(0);
            mockedPrisma.block.findFirst.mockResolvedValue(null);

            const result = await chatQueries.getConversations(null, {}, context);

            expect(result[0].blockedByMe).toBe(false);
        });

        it('8. برای GROUP نباید blockedByMe رو چک کنه', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([
                {
                    id: 'conv-1',
                    type: 'GROUP',
                    createdAt: new Date('2026-01-01T08:00:00Z'),
                    updatedAt: new Date('2026-01-01T10:00:00Z'),
                    participants: [makeParticipant('user-1'), makeParticipant('user-2')],
                    lastMessage: null,
                    groupInfo: { name: 'Group' },
                },
            ]);
            mockedPrisma.message.count.mockResolvedValue(0);

            const result = await chatQueries.getConversations(null, {}, context);

            expect(mockedPrisma.block.findFirst).not.toHaveBeenCalled();
            expect(result[0].blockedByMe).toBe(false);
        });

        it('9. باید تاریخ‌ها رو به ISO string تبدیل کنه و mapUser رو روی participants و lastMessage.sender اعمال کنه', async () => {
            const createdAt = new Date('2026-01-01T08:00:00Z');
            const updatedAt = new Date('2026-01-01T10:00:00Z');
            const lastMessage = makeMessage({
                id: 'msg-last',
                editedAt: new Date('2026-01-01T09:30:00Z'),
            });
            mockedPrisma.conversation.findMany.mockResolvedValue([
                {
                    id: 'conv-1',
                    type: 'GROUP',
                    createdAt,
                    updatedAt,
                    participants: [makeParticipant('user-1'), makeParticipant('user-2')],
                    lastMessage,
                    groupInfo: null,
                },
            ]);
            mockedPrisma.message.count.mockResolvedValue(0);

            const result = await chatQueries.getConversations(null, {}, context);

            expect(result[0].createdAt).toBe(createdAt.toISOString());
            expect(result[0].updatedAt).toBe(updatedAt.toISOString());
            expect(result[0].participants[0].user).toEqual(
                expect.objectContaining({ mapped: true })
            );
            expect(result[0].lastMessage.createdAt).toBe(lastMessage.createdAt.toISOString());
            expect(result[0].lastMessage.editedAt).toBe(lastMessage.editedAt.toISOString());
            expect(result[0].lastMessage.sender).toEqual(
                expect.objectContaining({ mapped: true })
            );
            expect(mockedMapUser).toHaveBeenCalled();
        });

        it('10. اگر lastMessage نباشه، null برگردونه', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([
                {
                    id: 'conv-1',
                    type: 'GROUP',
                    createdAt: new Date('2026-01-01T08:00:00Z'),
                    updatedAt: new Date('2026-01-01T10:00:00Z'),
                    participants: [makeParticipant('user-1')],
                    lastMessage: null,
                    groupInfo: null,
                },
            ]);
            mockedPrisma.message.count.mockResolvedValue(0);

            const result = await chatQueries.getConversations(null, {}, context);

            expect(result[0].lastMessage).toBeNull();
        });

        it('11. اگر editedAt در lastMessage نباشه، null برگردونه', async () => {
            mockedPrisma.conversation.findMany.mockResolvedValue([
                {
                    id: 'conv-1',
                    type: 'GROUP',
                    createdAt: new Date('2026-01-01T08:00:00Z'),
                    updatedAt: new Date('2026-01-01T10:00:00Z'),
                    participants: [makeParticipant('user-1')],
                    lastMessage: makeMessage({ editedAt: null }),
                    groupInfo: null,
                },
            ]);
            mockedPrisma.message.count.mockResolvedValue(0);

            const result = await chatQueries.getConversations(null, {}, context);

            expect(result[0].lastMessage.editedAt).toBeNull();
        });
    });

    // ==========================================================
    //  getMessages
    // ==========================================================
    describe('getMessages', () => {
        it('12. باید requireAuth رو صدا بزنه', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ id: 'part-1' });
            mockedPrisma.message.findMany.mockResolvedValue([]);

            await chatQueries.getMessages(null, { conversationId: 'conv-1' }, context);

            expect(mockedRequireAuth).toHaveBeenCalledWith(context);
        });

        it('13. اگر کاربر عضو چت نباشه، خطا بده', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

            await expect(
                chatQueries.getMessages(null, { conversationId: 'conv-1' }, context)
            ).rejects.toThrow('شما عضو این چت نیستید.');

            expect(mockedPrisma.message.findMany).not.toHaveBeenCalled();
        });

        it('14. باید پیام‌ها رو با orderBy desc و take/skip بگیره', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ id: 'part-1' });
            mockedPrisma.message.findMany.mockResolvedValue([]);

            await chatQueries.getMessages(
                null,
                { conversationId: 'conv-1', limit: 20, offset: 10 },
                context
            );

            expect(mockedPrisma.message.findMany).toHaveBeenCalledWith({
                where: { conversationId: 'conv-1' },
                include: {
                    sender: true,
                    replyTo: { include: { sender: true } },
                },
                orderBy: { createdAt: 'desc' },
                take: 20,
                skip: 10,
            });
        });

        it('15. باید مقادیر پیش‌فرض limit=50 و offset=0 رو استفاده کنه', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ id: 'part-1' });
            mockedPrisma.message.findMany.mockResolvedValue([]);

            await chatQueries.getMessages(null, { conversationId: 'conv-1' }, context);

            expect(mockedPrisma.message.findMany).toHaveBeenCalledWith(
                expect.objectContaining({ take: 50, skip: 0 })
            );
        });

        it('16. باید createdAt رو ISO کنه و editedAt رو null یا ISO کنه', async () => {
            const createdAt = new Date('2026-01-01T10:00:00Z');
            const editedAt = new Date('2026-01-01T11:00:00Z');
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ id: 'part-1' });
            mockedPrisma.message.findMany.mockResolvedValue([
                makeMessage({ createdAt, editedAt }),
                makeMessage({ id: 'msg-2', createdAt, editedAt: null }),
            ]);

            const result = await chatQueries.getMessages(null, { conversationId: 'conv-1' }, context);

            expect(result[0].createdAt).toBe(createdAt.toISOString());
            expect(result[0].editedAt).toBe(editedAt.toISOString());
            expect(result[1].editedAt).toBeNull();
        });

        it('17. باید mapUser رو روی sender اعمال کنه', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ id: 'part-1' });
            mockedPrisma.message.findMany.mockResolvedValue([makeMessage()]);

            const result = await chatQueries.getMessages(null, { conversationId: 'conv-1' }, context);

            expect(mockedMapUser).toHaveBeenCalledWith(makeMessage().sender);
            expect(result[0].sender).toEqual(expect.objectContaining({ mapped: true }));
        });

        it('18. باید پیام‌های replyTo رو هم برگردونه (بدون mapUser روی sender داخلی)', async () => {
            const replyTo = makeMessage({ id: 'msg-orig', content: 'original' });
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({ id: 'part-1' });
            mockedPrisma.message.findMany.mockResolvedValue([
                makeMessage({ id: 'msg-reply', replyTo }),
            ]);

            const result = await chatQueries.getMessages(null, { conversationId: 'conv-1' }, context);

            expect(result[0].replyTo).toBeDefined();
            expect(result[0].replyTo.id).toBe('msg-orig');
            // ✅ رفتار فعلی: sender داخل replyTo map نمی‌شه
            expect(result[0].replyTo.sender).toEqual(replyTo.sender);
        });
    });
});