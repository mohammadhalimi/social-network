// src/graphql/resolvers/chat/__tests__/chat.mutations.test.ts
import { chatMutations } from '../chat.mutations';
import prisma from '../../../../lib/prisma';
import { getIO } from '../../../../socket';
import { mapUser } from '../../helpers/mapUser';
import { requireAuth } from '../../try-catch/requireAuth';
import { ChatService } from '../../../../modules/chat/chat.service';

jest.mock('../../../../lib/prisma', () => ({
    __esModule: true,
    default: {
        conversationParticipant: { findMany: jest.fn() },
    },
}));

jest.mock('../../../../socket', () => ({
    getIO: jest.fn(),
}));

jest.mock('../../helpers/mapUser', () => ({
    mapUser: jest.fn((u: any) => ({ ...u, mapped: true })),
}));

jest.mock('../../try-catch/requireAuth', () => ({
    requireAuth: jest.fn(),
}));

jest.mock('../../../../modules/chat/chat.service', () => {
    // فقط یک بار ساخته می‌شود و همه‌ی new ها همین را برمی‌گردانند
    const instance = {
        startPrivateChat: jest.fn(),
        sendMessage: jest.fn(),
        editMessage: jest.fn(),
        deleteMessage: jest.fn(),
        blockUser: jest.fn(),
        unblockUser: jest.fn(),
        createGroup: jest.fn(),
        updateGroupInfo: jest.fn(),
        addMember: jest.fn(),
        leaveGroup: jest.fn(),
        removeMember: jest.fn(),
        promoteToAdmin: jest.fn(),
        demoteToMember: jest.fn(),
        toggleCanAddMembers: jest.fn(),
        transferOwnership: jest.fn(),
        markConversationAsRead: jest.fn(),
        forwardMessage: jest.fn(),
        deleteConversation: jest.fn(),
    };

    return { ChatService: jest.fn(() => instance) };
});

const mockedPrisma = prisma as any;
const mockedGetIO = getIO as jest.Mock;
const mockedMapUser = mapUser as jest.Mock;
const mockedRequireAuth = requireAuth as jest.Mock;

const chatService = new (ChatService as jest.Mock)();
const context = { user: { userId: 'user-1' } };

const makeUser = (id: string) => ({ id, username: `u-${id}` });

const makeParticipant = (userId: string) => ({
    id: `part-${userId}`,
    userId,
    user: makeUser(userId),
});

const makeMessage = (overrides: any = {}) => ({
    id: 'msg-1',
    conversationId: 'conv-1',
    senderId: 'user-1',
    content: 'hello',
    createdAt: new Date('2026-01-01T10:00:00Z'),
    editedAt: null,
    sender: makeUser('user-1'),
    ...overrides,
});

describe('chatMutations', () => {
    let mockEmit: jest.Mock;
    let mockTo: jest.Mock;
    let mockIo: any;

    beforeEach(() => {
        jest.clearAllMocks();
        mockedRequireAuth.mockReturnValue('user-1');

        mockEmit = jest.fn();
        mockTo = jest.fn(() => ({ emit: mockEmit }));
        mockIo = { to: mockTo };
        mockedGetIO.mockReturnValue(mockIo);

        jest.spyOn(console, 'error').mockImplementation(() => { });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    // ==========================================================
    //  startPrivateChat
    // ==========================================================
    describe('startPrivateChat', () => {
        const conv = {
            id: 'conv-1',
            createdAt: new Date('2026-01-01T08:00:00Z'),
            updatedAt: new Date('2026-01-01T10:00:00Z'),
            participants: [makeParticipant('user-1'), makeParticipant('user-2')],
            lastMessage: makeMessage(),
        };

        it('1. باید requireAuth رو صدا بزنه و chatService.startPrivateChat رو صدا بزنه', async () => {
            chatService.startPrivateChat.mockResolvedValue(conv);

            await chatMutations.startPrivateChat(null, { userId: 'user-2' }, context);

            expect(mockedRequireAuth).toHaveBeenCalledWith(context);
            expect(chatService.startPrivateChat).toHaveBeenCalledWith('user-1', 'user-2');
        });

        it('2. باید conversation رو format کنه (ISO dates, mapUser, unreadCount=0)', async () => {
            chatService.startPrivateChat.mockResolvedValue(conv);

            const result = await chatMutations.startPrivateChat(null, { userId: 'user-2' }, context);

            expect(result.success).toBe(true);
            expect(result.conversation.createdAt).toBe(conv.createdAt.toISOString());
            expect(result.conversation.updatedAt).toBe(conv.updatedAt.toISOString());
            expect(result.conversation.participants[0].user).toEqual(
                expect.objectContaining({ mapped: true })
            );
            expect(result.conversation.lastMessage!.createdAt).toBe(
                conv.lastMessage.createdAt.toISOString()
            );
            expect(result.conversation.lastMessage!.sender).toEqual(
                expect.objectContaining({ mapped: true })
            );
            expect(result.conversation.unreadCount).toBe(0);
        });

        it('3. اگر lastMessage نباشه، null برگردونه', async () => {
            chatService.startPrivateChat.mockResolvedValue({ ...conv, lastMessage: null });

            const result = await chatMutations.startPrivateChat(null, { userId: 'user-2' }, context);

            expect(result.conversation.lastMessage).toBeNull();
        });
    });

    // ==========================================================
    //  sendMessage
    // ==========================================================
    describe('sendMessage', () => {
        it('4. باید chatService.sendMessage رو با آرگومان‌های درست صدا بزنه', async () => {
            chatService.sendMessage.mockResolvedValue(makeMessage());
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: 'user-1' }]);

            await chatMutations.sendMessage(
                null,
                {
                    conversationId: 'conv-1',
                    content: 'hi',
                    mediaUrl: null,
                    type: 'TEXT',
                    replyToId: null,
                },
                context
            );

            expect(chatService.sendMessage).toHaveBeenCalledWith(
                'conv-1', 'user-1', 'hi', null, 'TEXT', null
            );
        });

        it('5. باید پیام رو با __typename و mapUser و ISO date format کنه', async () => {
            const msg = makeMessage({ editedAt: new Date('2026-01-01T11:00:00Z') });
            chatService.sendMessage.mockResolvedValue(msg);
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: 'user-1' }]);

            const result = await chatMutations.sendMessage(
                null,
                { conversationId: 'conv-1', content: 'hi', type: 'TEXT' },
                context
            );

            expect(result.messageData.__typename).toBe('Message');
            expect(result.messageData.createdAt).toBe(msg.createdAt.toISOString());
            expect(result.messageData.editedAt).toBe(msg.editedAt.toISOString());
            expect(result.messageData.sender).toEqual(
                expect.objectContaining({ __typename: 'User', mapped: true })
            );
            expect(result.success).toBe(true);
        });

        it('6. اگر replyTo باشه، اون رو هم format کنه', async () => {
            const replyTo = makeMessage({ id: 'msg-orig' });
            chatService.sendMessage.mockResolvedValue(makeMessage({ replyTo }));
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: 'user-1' }]);

            const result = await chatMutations.sendMessage(
                null,
                { conversationId: 'conv-1', content: 'reply', type: 'TEXT', replyToId: 'msg-orig' },
                context
            );

            expect(result.messageData.replyTo!.__typename).toBe('Message');
            expect(result.messageData.replyTo!.createdAt).toBe(replyTo.createdAt.toISOString());
            expect(result.messageData.replyTo!.sender).toEqual(
                expect.objectContaining({ __typename: 'User', mapped: true })
            );
        });

        it('7. باید chat:newMessage رو به room شخصی همه‌ی participants emit کنه', async () => {
            chatService.sendMessage.mockResolvedValue(makeMessage());
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([
                { userId: 'user-1' },
                { userId: 'user-2' },
            ]);

            await chatMutations.sendMessage(
                null,
                { conversationId: 'conv-1', content: 'hi', type: 'TEXT' },
                context
            );

            expect(mockTo).toHaveBeenCalledWith('user:user-1');
            expect(mockTo).toHaveBeenCalledWith('user:user-2');
            expect(mockEmit).toHaveBeenCalledWith(
                'chat:newMessage',
                expect.objectContaining({ conversationId: 'conv-1' })
            );
            expect(mockEmit).toHaveBeenCalledTimes(2);
        });

        it('8. اگر getIO خطا بده، نباید throw کنه (catch می‌شه)', async () => {
            chatService.sendMessage.mockResolvedValue(makeMessage());
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: 'user-1' }]);
            mockedGetIO.mockImplementation(() => {
                throw new Error('Socket not initialized');
            });

            const result = await chatMutations.sendMessage(
                null,
                { conversationId: 'conv-1', content: 'hi', type: 'TEXT' },
                context
            );

            expect(result.success).toBe(true);
            expect(console.error).toHaveBeenCalled();
        });
    });

    // ==========================================================
    //  editMessage
    // ==========================================================
    describe('editMessage', () => {
        it('9. باید chatService.editMessage رو صدا بزنه و به conversation room emit کنه', async () => {
            const msg = makeMessage({ editedAt: new Date('2026-01-01T11:00:00Z') });
            chatService.editMessage.mockResolvedValue(msg);

            const result = await chatMutations.editMessage(
                null,
                { messageId: 'msg-1', content: 'edited' },
                context
            );

            expect(chatService.editMessage).toHaveBeenCalledWith('msg-1', 'user-1', 'edited');
            expect(mockTo).toHaveBeenCalledWith('conversation:conv-1');
            expect(mockEmit).toHaveBeenCalledWith(
                'chat:messageEdited',
                expect.objectContaining({ id: 'msg-1' })
            );
            expect(result.success).toBe(true);
        });

        it('10. اگر getIO خطا بده، نباید throw کنه', async () => {
            chatService.editMessage.mockResolvedValue(makeMessage());
            mockedGetIO.mockImplementation(() => {
                throw new Error('Socket error');
            });

            const result = await chatMutations.editMessage(
                null,
                { messageId: 'msg-1', content: 'edited' },
                context
            );

            expect(result.success).toBe(true);
            expect(console.error).toHaveBeenCalled();
        });
    });

    // ==========================================================
    //  deleteMessage
    // ==========================================================
    describe('deleteMessage', () => {
        it('11. باید chatService.deleteMessage رو صدا بزنه و chat:messageDeleted رو emit کنه', async () => {
            const msg = makeMessage();
            chatService.deleteMessage.mockResolvedValue(msg);

            const result = await chatMutations.deleteMessage(
                null,
                { messageId: 'msg-1' },
                context
            );

            expect(chatService.deleteMessage).toHaveBeenCalledWith('msg-1', 'user-1');
            expect(mockTo).toHaveBeenCalledWith('conversation:conv-1');
            expect(mockEmit).toHaveBeenCalledWith('chat:messageDeleted', 'msg-1');
            expect(result.success).toBe(true);
            expect(result.messageData.sender).toEqual(expect.objectContaining({ mapped: true }));
        });

        it('12. اگر getIO خطا بده، نباید throw کنه', async () => {
            chatService.deleteMessage.mockResolvedValue(makeMessage());
            mockedGetIO.mockImplementation(() => {
                throw new Error('Socket error');
            });

            const result = await chatMutations.deleteMessage(
                null,
                { messageId: 'msg-1' },
                context
            );

            expect(result.success).toBe(true);
        });
    });

    // ==========================================================
    //  blockUser / unblockUser
    // ==========================================================
    describe('blockUser', () => {
        it('13. باید chatService.blockUser رو صدا بزنه و user:blockedBy رو به کاربر هدف emit کنه', async () => {
            chatService.blockUser.mockResolvedValue(undefined);

            const result = await chatMutations.blockUser(null, { userId: 'user-2' }, context);

            expect(chatService.blockUser).toHaveBeenCalledWith('user-1', 'user-2');
            expect(mockTo).toHaveBeenCalledWith('user:user-2');
            expect(mockEmit).toHaveBeenCalledWith('user:blockedBy', { blockedBy: 'user-1' });
            expect(result.success).toBe(true);
        });

        it('14. اگر getIO خطا بده، نباید throw کنه', async () => {
            chatService.blockUser.mockResolvedValue(undefined);
            mockedGetIO.mockImplementation(() => {
                throw new Error('Socket error');
            });

            const result = await chatMutations.blockUser(null, { userId: 'user-2' }, context);

            expect(result.success).toBe(true);
        });
    });

    describe('unblockUser', () => {
        it('15. باید chatService.unblockUser رو صدا بزنه و user:unblockedBy رو emit کنه', async () => {
            chatService.unblockUser.mockResolvedValue(undefined);

            const result = await chatMutations.unblockUser(null, { userId: 'user-2' }, context);

            expect(chatService.unblockUser).toHaveBeenCalledWith('user-1', 'user-2');
            expect(mockTo).toHaveBeenCalledWith('user:user-2');
            expect(mockEmit).toHaveBeenCalledWith('user:unblockedBy', { unblockedBy: 'user-1' });
            expect(result.success).toBe(true);
        });

        it('16. اگر getIO خطا بده، نباید throw کنه', async () => {
            chatService.unblockUser.mockResolvedValue(undefined);
            mockedGetIO.mockImplementation(() => {
                throw new Error('Socket error');
            });

            const result = await chatMutations.unblockUser(null, { userId: 'user-2' }, context);

            expect(result.success).toBe(true);
        });
    });

    // ==========================================================
    //  createGroup
    // ==========================================================
    describe('createGroup', () => {
        const conv = {
            id: 'conv-1',
            createdAt: new Date('2026-01-01T08:00:00Z'),
            updatedAt: new Date('2026-01-01T10:00:00Z'),
            participants: [makeParticipant('user-1'), makeParticipant('user-2')],
            lastMessage: null,
        };

        it('17. باید chatService.createGroup رو صدا بزنه و conversation رو format کنه', async () => {
            chatService.createGroup.mockResolvedValue(conv);

            const result = await chatMutations.createGroup(
                null,
                { name: 'Group', description: 'desc', avatar: null, memberIds: ['user-2'] },
                context
            );

            expect(chatService.createGroup).toHaveBeenCalledWith(
                'user-1', 'Group', 'desc', null, ['user-2']
            );
            expect(result.success).toBe(true);
            expect(result.conversation.createdAt).toBe(conv.createdAt.toISOString());
            expect(result.conversation.updatedAt).toBe(conv.updatedAt.toISOString());
            expect(result.conversation.participants[0].user).toEqual(
                expect.objectContaining({ mapped: true })
            );
            expect(result.conversation.lastMessage).toBeNull();
            expect(result.conversation.unreadCount).toBe(0);
        });
    });

    // ==========================================================
    //  Group management (simple pass-throughs)
    // ==========================================================
    describe('updateGroupInfo', () => {
        it('18. باید chatService.updateGroupInfo رو با info صدا بزنه', async () => {
            chatService.updateGroupInfo.mockResolvedValue(undefined);

            const result = await chatMutations.updateGroupInfo(
                null,
                { conversationId: 'conv-1', name: 'New', avatar: 'a.jpg', description: 'd' },
                context
            );

            expect(chatService.updateGroupInfo).toHaveBeenCalledWith('conv-1', 'user-1', {
                name: 'New',
                avatar: 'a.jpg',
                description: 'd',
            });
            expect(result.success).toBe(true);
        });
    });

    describe('addMember', () => {
        it('19. باید chatService.addMember رو صدا بزنه', async () => {
            chatService.addMember.mockResolvedValue(undefined);

            const result = await chatMutations.addMember(
                null,
                { conversationId: 'conv-1', userId: 'user-2' },
                context
            );

            expect(chatService.addMember).toHaveBeenCalledWith('conv-1', 'user-1', 'user-2');
            expect(result.success).toBe(true);
        });
    });

    describe('leaveGroup', () => {
        it('20. باید chatService.leaveGroup رو صدا بزنه', async () => {
            chatService.leaveGroup.mockResolvedValue(undefined);

            const result = await chatMutations.leaveGroup(
                null,
                { conversationId: 'conv-1' },
                context
            );

            expect(chatService.leaveGroup).toHaveBeenCalledWith('conv-1', 'user-1');
            expect(result.success).toBe(true);
        });
    });

    describe('removeMember', () => {
        it('21. باید chatService.removeMember رو صدا بزنه', async () => {
            chatService.removeMember.mockResolvedValue(undefined);

            const result = await chatMutations.removeMember(
                null,
                { conversationId: 'conv-1', userId: 'user-2' },
                context
            );

            expect(chatService.removeMember).toHaveBeenCalledWith('conv-1', 'user-1', 'user-2');
            expect(result.success).toBe(true);
        });
    });

    describe('promoteToAdmin', () => {
        it('22. باید chatService.promoteToAdmin رو صدا بزنه', async () => {
            chatService.promoteToAdmin.mockResolvedValue(undefined);

            const result = await chatMutations.promoteToAdmin(
                null,
                { conversationId: 'conv-1', userId: 'user-2' },
                context
            );

            expect(chatService.promoteToAdmin).toHaveBeenCalledWith('conv-1', 'user-1', 'user-2');
            expect(result.success).toBe(true);
        });
    });

    describe('demoteToMember', () => {
        it('23. باید chatService.demoteToMember رو صدا بزنه', async () => {
            chatService.demoteToMember.mockResolvedValue(undefined);

            const result = await chatMutations.demoteToMember(
                null,
                { conversationId: 'conv-1', userId: 'user-2' },
                context
            );

            expect(chatService.demoteToMember).toHaveBeenCalledWith('conv-1', 'user-1', 'user-2');
            expect(result.success).toBe(true);
        });
    });

    describe('toggleCanAddMembers', () => {
        it('24. باید chatService.toggleCanAddMembers رو صدا بزنه', async () => {
            chatService.toggleCanAddMembers.mockResolvedValue(undefined);

            const result = await chatMutations.toggleCanAddMembers(
                null,
                { conversationId: 'conv-1', userId: 'user-2', canAddMembers: true },
                context
            );

            expect(chatService.toggleCanAddMembers).toHaveBeenCalledWith(
                'conv-1', 'user-1', 'user-2', true
            );
            expect(result.success).toBe(true);
        });
    });

    describe('transferOwnership', () => {
        it('25. باید chatService.transferOwnership رو صدا بزنه', async () => {
            chatService.transferOwnership.mockResolvedValue(undefined);

            const result = await chatMutations.transferOwnership(
                null,
                { conversationId: 'conv-1', newOwnerId: 'user-2' },
                context
            );

            expect(chatService.transferOwnership).toHaveBeenCalledWith('conv-1', 'user-1', 'user-2');
            expect(result.success).toBe(true);
        });
    });

    describe('markConversationAsRead', () => {
        it('26. باید chatService.markConversationAsRead رو صدا بزنه', async () => {
            chatService.markConversationAsRead.mockResolvedValue(undefined);

            const result = await chatMutations.markConversationAsRead(
                null,
                { conversationId: 'conv-1' },
                context
            );

            expect(chatService.markConversationAsRead).toHaveBeenCalledWith('conv-1', 'user-1');
            expect(result.success).toBe(true);
        });
    });

    // ==========================================================
    //  forwardMessage
    // ==========================================================
    describe('forwardMessage', () => {
        it('27. باید chatService.forwardMessage رو صدا بزنه', async () => {
            chatService.forwardMessage.mockResolvedValue(makeMessage());
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: 'user-1' }]);

            await chatMutations.forwardMessage(
                null,
                { messageId: 'msg-1', targetConversationId: 'conv-2' },
                context
            );

            expect(chatService.forwardMessage).toHaveBeenCalledWith('msg-1', 'user-1', 'conv-2');
        });

        it('28. باید پیام فورواردشده رو format کنه (__typename, forwardedFrom, replyTo=null)', async () => {
            const forwardedFrom = makeUser('user-3');
            const msg = makeMessage({ forwardedFrom });
            chatService.forwardMessage.mockResolvedValue(msg);
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: 'user-1' }]);

            const result = await chatMutations.forwardMessage(
                null,
                { messageId: 'msg-1', targetConversationId: 'conv-2' },
                context
            );

            expect(result.messageData.__typename).toBe('Message');
            expect(result.messageData.forwardedFrom).toEqual(
                expect.objectContaining({ __typename: 'User', mapped: true })
            );
            expect(result.messageData.replyTo).toBeNull();
        });

        it('29. اگر forwardedFrom نباشه، null برگردونه', async () => {
            chatService.forwardMessage.mockResolvedValue(makeMessage());
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: 'user-1' }]);

            const result = await chatMutations.forwardMessage(
                null,
                { messageId: 'msg-1', targetConversationId: 'conv-2' },
                context
            );

            expect(result.messageData.forwardedFrom).toBeNull();
        });

        it('30. باید chat:newMessage رو به همه‌ی participants چت مقصد emit کنه', async () => {
            chatService.forwardMessage.mockResolvedValue(makeMessage());
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([
                { userId: 'user-1' },
                { userId: 'user-3' },
            ]);

            await chatMutations.forwardMessage(
                null,
                { messageId: 'msg-1', targetConversationId: 'conv-2' },
                context
            );

            expect(mockTo).toHaveBeenCalledWith('user:user-1');
            expect(mockTo).toHaveBeenCalledWith('user:user-3');
            expect(mockEmit).toHaveBeenCalledWith(
                'chat:newMessage',
                expect.objectContaining({ conversationId: 'conv-2' })
            );
            expect(mockEmit).toHaveBeenCalledTimes(2);
        });

        it('31. اگر getIO خطا بده، نباید throw کنه', async () => {
            chatService.forwardMessage.mockResolvedValue(makeMessage());
            mockedPrisma.conversationParticipant.findMany.mockResolvedValue([{ userId: 'user-1' }]);
            mockedGetIO.mockImplementation(() => {
                throw new Error('Socket error');
            });

            const result = await chatMutations.forwardMessage(
                null,
                { messageId: 'msg-1', targetConversationId: 'conv-2' },
                context
            );

            expect(result.success).toBe(true);
            expect(console.error).toHaveBeenCalled();
        });
    });

    // ==========================================================
    //  deleteConversation
    // ==========================================================
    describe('deleteConversation', () => {
        it('32. باید chatService.deleteConversation رو با hardDelete=false صدا بزنه', async () => {
            chatService.deleteConversation.mockResolvedValue(undefined);

            const result = await chatMutations.deleteConversation(
                null,
                { conversationId: 'conv-1', hardDelete: false },
                context
            );

            expect(chatService.deleteConversation).toHaveBeenCalledWith('conv-1', 'user-1', false);
            expect(result.success).toBe(true);
            expect(result.message).toContain('لیست شما');
        });

        it('33. باید chatService.deleteConversation رو با hardDelete=true صدا بزنه', async () => {
            chatService.deleteConversation.mockResolvedValue(undefined);

            const result = await chatMutations.deleteConversation(
                null,
                { conversationId: 'conv-1', hardDelete: true },
                context
            );

            expect(chatService.deleteConversation).toHaveBeenCalledWith('conv-1', 'user-1', true);
            expect(result.success).toBe(true);
            expect(result.message).toContain('برای همه');
        });
    });
});