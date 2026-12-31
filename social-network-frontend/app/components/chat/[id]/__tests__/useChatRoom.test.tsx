// app/messages/[id]/__tests__/useChatRoom.test.tsx
import { renderHook, act, waitFor } from '@testing-library/react';
import { useChatRoom } from '../useChatRoom';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import { useSocket } from '@/app/providers/SocketProvider';
import toast from 'react-hot-toast';

jest.mock('next/navigation', () => ({
    useParams: jest.fn(),
    useRouter: jest.fn(),
}));

jest.mock('@apollo/client/react', () => ({
    useQuery: jest.fn(),
    useMutation: jest.fn(),
}));

jest.mock('@/app/redux/hooks', () => ({
    useAppSelector: jest.fn(),
}));

jest.mock('@/app/providers/SocketProvider', () => ({
    useSocket: jest.fn(),
}));

jest.mock('react-hot-toast', () => ({
    __esModule: true,
    default: { success: jest.fn(), error: jest.fn() },
}));

const mockedUseParams = useParams as unknown as jest.Mock;
const mockedUseRouter = useRouter as unknown as jest.Mock;
const mockedUseQuery = useQuery as unknown as jest.Mock;
const mockedUseMutation = useMutation as unknown as jest.Mock;
const mockedUseAppSelector = useAppSelector as unknown as jest.Mock;
const mockedUseSocket = useSocket as unknown as jest.Mock;

const makeUser = (id: string, fullName = `User ${id}`) => ({
    id,
    username: `u-${id}`,
    fullName,
    avatar: null,
});

const makeMessage = (overrides: any = {}) => ({
    id: 'msg-1',
    conversationId: 'conv-1',
    senderId: 'user-1',
    content: 'hello',
    mediaUrl: null,
    type: 'TEXT',
    createdAt: '2026-01-01T10:00:00Z',
    editedAt: null,
    isDeleted: false,
    isEdited: false,
    sender: makeUser('user-1'),
    replyTo: null,
    ...overrides,
});

const makeConversation = (overrides: any = {}) => ({
    id: 'conv-1',
    type: 'PRIVATE',
    participants: [
        { id: 'p1', userId: 'user-1', user: makeUser('user-1') },
        { id: 'p2', userId: 'user-2', user: makeUser('user-2', 'Other User') },
    ],
    lastMessage: null,
    groupInfo: null,
    unreadCount: 0,
    blockedByMe: false,
    ...overrides,
});

describe('useChatRoom', () => {
    let mockSocket: any;
    let mockRouter: any;
    let mockClient: any;
    let editMutation: jest.Mock;
    let deleteMutation: jest.Mock;
    let blockMutation: jest.Mock;
    let unblockMutation: jest.Mock;
    let markAsReadMutation: jest.Mock;
    let conversationFixture: any;

    beforeEach(() => {
        jest.clearAllMocks();

        mockSocket = {
            on: jest.fn(),
            off: jest.fn(),
            emit: jest.fn(),
        };
        mockRouter = { push: jest.fn() };
        mockClient = {
            cache: {
                modify: jest.fn(),
                identify: jest.fn((obj: any) => `${obj.__typename}:${obj.id}`),
            },
        };

        editMutation = jest.fn().mockResolvedValue({});
        deleteMutation = jest.fn().mockResolvedValue({});
        blockMutation = jest.fn().mockResolvedValue({});
        unblockMutation = jest.fn().mockResolvedValue({});
        markAsReadMutation = jest.fn().mockResolvedValue({});

        mockedUseParams.mockReturnValue({ id: 'conv-1' });
        mockedUseRouter.mockReturnValue(mockRouter);
        mockedUseAppSelector.mockReturnValue({ id: 'user-1' });
        mockedUseSocket.mockReturnValue({ socket: mockSocket, isConnected: true });

        // useMutation: هر بار mutation مختلفی داده می‌شه؛ از ترتیب useEffect/Mutationها استفاده می‌کنیم
        mockedUseMutation.mockImplementation((mutation: any) => {
            // بر اساس نام mutation تشخیص می‌دیم
            const name = mutation?.definitions?.[0]?.name?.value || mutation?.name || '';
            if (name.includes('Edit')) return [editMutation];
            if (name.includes('Delete')) return [deleteMutation];
            if (name.includes('Block')) return [blockMutation];
            if (name.includes('Unblock')) return [unblockMutation];
            if (name.includes('Mark')) return [markAsReadMutation];
            return [jest.fn()];
        });
        conversationFixture = makeConversation();

        mockedUseQuery.mockImplementation((query: any) => {
            const name = query?.definitions?.[0]?.name?.value || query?.name || '';
            if (name.includes('Messages')) {
                return { data: { getMessages: [] }, loading: false, error: null, client: mockClient };
            }
            if (name.includes('Conversations')) {
                return { data: { getConversations: [conversationFixture] }, loading: false, error: null };
            }
            return { data: null, loading: false, error: null };
        });
    });

    // ==========================================================
    //  Data & basic state
    // ==========================================================
    it('1. باید conversationId رو از params برگردونه', () => {
        const { result } = renderHook(() => useChatRoom());
        expect(result.current.conversationId).toBe('conv-1');
    });

    it('2. باید currentUser رو از Redux برگردونه', () => {
        const { result } = renderHook(() => useChatRoom());
        expect(result.current.currentUser).toEqual({ id: 'user-1' });
    });

    it('3. باید conversation و otherParticipant رو برگردونه', () => {
        const { result } = renderHook(() => useChatRoom());
        expect(result.current.conversation).toBeDefined();
        expect(result.current.otherParticipant!.user.id).toBe('user-2');
    });

    it('4. باید messages رو reverse شده برگردونه (جدیدترین آخر)', () => {
        const msgs = [makeMessage({ id: 'm3' }), makeMessage({ id: 'm2' }), makeMessage({ id: 'm1' })];
        mockedUseQuery.mockImplementation((query: any) => {
            const name = query?.definitions?.[0]?.name?.value || '';
            if (name.includes('Messages')) {
                return { data: { getMessages: msgs }, loading: false, error: null, client: mockClient };
            }
            return { data: { getConversations: [makeConversation()] }, loading: false, error: null };
        });

        const { result } = renderHook(() => useChatRoom());
        expect(result.current.messages.map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
    });

    it('5. اگر data.getMessages نباشه، messages=[] برگرده', () => {
        mockedUseQuery.mockImplementation((query: any) => {
            const name = query?.definitions?.[0]?.name?.value || '';
            if (name.includes('Messages')) {
                return { data: null, loading: true, error: null, client: mockClient };
            }
            return { data: { getConversations: [makeConversation()] }, loading: false, error: null };
        });

        const { result } = renderHook(() => useChatRoom());
        expect(result.current.messages).toEqual([]);
    });

    // ==========================================================
    //  Effects: chat:join / chat:leave
    // ==========================================================
    it('6. باید chat:join رو emit کنه و موقع unmount chat:leave کنه', () => {
        const { unmount } = renderHook(() => useChatRoom());

        expect(mockSocket.emit).toHaveBeenCalledWith('chat:join', 'conv-1');

        unmount();
        expect(mockSocket.emit).toHaveBeenCalledWith('chat:leave', 'conv-1');
    });

    // ==========================================================
    //  Effects: markAsRead
    // ==========================================================
    it('7. باید markConversationAsRead رو موقع mount صدا بزنه', () => {
        renderHook(() => useChatRoom());
        expect(markAsReadMutation).toHaveBeenCalledWith({ variables: { conversationId: 'conv-1' } });
    });

    // ==========================================================
    //  Effects: Online status
    // ==========================================================
    it('8. باید user:getOnlineStatus رو emit کنه و user:onlineStatus رو گوش بده', () => {
        renderHook(() => useChatRoom());

        expect(mockSocket.emit).toHaveBeenCalledWith('user:getOnlineStatus', 'user-2');
        expect(mockSocket.on).toHaveBeenCalledWith('user:onlineStatus', expect.any(Function));
    });

    it('9. باید با دریافت user:onlineStatus برای otherParticipant، isOnline رو true کنه', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:onlineStatus'
        )?.[1];
        act(() => {
            handler({ userId: 'user-2', isOnline: true });
        });

        expect(result.current.isOnline).toBe(true);
    });

    it('10. باید با user:online (برای other) isOnline رو true کنه', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:online'
        )?.[1];
        act(() => {
            handler({ userId: 'user-2' });
        });

        expect(result.current.isOnline).toBe(true);
    });

    it('11. باید با user:offline (برای other) isOnline رو false کنه', () => {
        const { result } = renderHook(() => useChatRoom());

        // اول آنلاین کن
        const onlineHandler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:online'
        )?.[1];
        act(() => {
            onlineHandler({ userId: 'user-2' });
        });
        expect(result.current.isOnline).toBe(true);

        const offlineHandler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:offline'
        )?.[1];
        act(() => {
            offlineHandler({ userId: 'user-2' });
        });

        expect(result.current.isOnline).toBe(false);
    });

    it('12. باید user:online/offline برای کاربر دیگه رو نادیده بگیره', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:online'
        )?.[1];
        act(() => {
            handler({ userId: 'someone-else' });
        });

        expect(result.current.isOnline).toBe(false);
    });

    // ==========================================================
    //  Effect: blockedByMe from conversation
    // ==========================================================
    it('13. باید blockedByMe رو از conversation (PRIVATE) بخونه', () => {
        mockedUseQuery.mockImplementation((query: any) => {
            const name = query?.definitions?.[0]?.name?.value || '';
            if (name.includes('Messages')) {
                return { data: { getMessages: [] }, loading: false, error: null, client: mockClient };
            }
            return {
                data: { getConversations: [makeConversation({ blockedByMe: true })] },
                loading: false,
                error: null,
            };
        });

        const { result } = renderHook(() => useChatRoom());
        expect(result.current.isBlockedByMe).toBe(true);
    });

    // ==========================================================
    //  Socket: message edited/deleted
    // ==========================================================
    it('14. باید chat:messageEdited رو توی Apollo cache اعمال کنه', () => {
        renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'chat:messageEdited'
        )?.[1];
        act(() => {
            handler({
                id: 'msg-1',
                content: 'edited',
                editedAt: '2026-01-01T11:00:00Z',
            });
        });

        expect(mockClient.cache.modify).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 'Message:msg-1',
                fields: expect.objectContaining({
                    content: expect.any(Function),
                    isEdited: expect.any(Function),
                    editedAt: expect.any(Function),
                }),
            })
        );

        // ✅ مقادیر برگشتی fields رو چک کنیم
        const call = mockClient.cache.modify.mock.calls[0][0];
        expect(call.fields.content()).toBe('edited');
        expect(call.fields.isEdited()).toBe(true);
        expect(call.fields.editedAt()).toBe('2026-01-01T11:00:00Z');
    });

    it('15. باید chat:messageDeleted رو توی Apollo cache اعمال کنه', () => {
        renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'chat:messageDeleted'
        )?.[1];
        act(() => {
            handler('msg-1');
        });

        const call = mockClient.cache.modify.mock.calls[0][0];
        expect(call.id).toBe('Message:msg-1');
        expect(call.fields.isDeleted()).toBe(true);
        expect(call.fields.content()).toBeNull();
        expect(call.fields.mediaUrl()).toBeNull();
    });

    // ==========================================================
    //  Socket: blockedBy / unblockedBy
    // ==========================================================
    it('16. باید user:blockedBy (از طرف other) isBlocked رو true و isBlockedByMe رو false کنه', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:blockedBy'
        )?.[1];
        act(() => {
            handler({ blockedBy: 'user-2' });
        });

        expect(result.current.isBlocked).toBe(true);
        expect(result.current.isBlockedByMe).toBe(false);
    });

    it('17. باید user:unblockedBy (از طرف other) isBlocked و isBlockedByMe رو false کنه', () => {
        const { result } = renderHook(() => useChatRoom());

        // اول blocked
        const blockHandler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:blockedBy'
        )?.[1];
        act(() => blockHandler({ blockedBy: 'user-2' }));
        expect(result.current.isBlocked).toBe(true);

        const unblockHandler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:unblockedBy'
        )?.[1];
        act(() => unblockHandler({ unblockedBy: 'user-2' }));

        expect(result.current.isBlocked).toBe(false);
        expect(result.current.isBlockedByMe).toBe(false);
    });

    it('18. باید user:blockedBy از کاربر دیگه رو نادیده بگیره', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'user:blockedBy'
        )?.[1];
        act(() => {
            handler({ blockedBy: 'someone-else' });
        });

        expect(result.current.isBlocked).toBe(false);
    });

    // ==========================================================
    //  Socket: chat:typing
    // ==========================================================
    it('19. باید typingUsers رو با پیام‌های typing از other اضافه کنه', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'chat:typing'
        )?.[1];
        act(() => {
            handler({ conversationId: 'conv-1', userId: 'user-2', isTyping: true });
        });

        expect(result.current.typingUsers).toEqual([
            { id: 'user-2', fullName: 'Other User' },
        ]);
    });

    it('20. باید typingUsers رو با isTyping=false حذف کنه', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'chat:typing'
        )?.[1];

        act(() => handler({ conversationId: 'conv-1', userId: 'user-2', isTyping: true }));
        expect(result.current.typingUsers).toHaveLength(1);

        act(() => handler({ conversationId: 'conv-1', userId: 'user-2', isTyping: false }));
        expect(result.current.typingUsers).toHaveLength(0);
    });

    it('21. باید typing تکراری از یک کاربر رو اضافه نکنه', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'chat:typing'
        )?.[1];

        act(() => handler({ conversationId: 'conv-1', userId: 'user-2', isTyping: true }));
        act(() => handler({ conversationId: 'conv-1', userId: 'user-2', isTyping: true }));

        expect(result.current.typingUsers).toHaveLength(1);
    });

    it('22. باید typing از conversationId دیگه رو نادیده بگیره', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'chat:typing'
        )?.[1];
        act(() => handler({ conversationId: 'other-conv', userId: 'user-2', isTyping: true }));

        expect(result.current.typingUsers).toHaveLength(0);
    });

    it('23. باید typing از خود کاربر رو نادیده بگیره', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'chat:typing'
        )?.[1];
        act(() => handler({ conversationId: 'conv-1', userId: 'user-1', isTyping: true }));

        expect(result.current.typingUsers).toHaveLength(0);
    });

    it('24. اگر کاربر توی participants نباشه، fullName پیش‌فرض "کاربر" باشه', () => {
        const { result } = renderHook(() => useChatRoom());

        const handler = mockSocket.on.mock.calls.find(
            ([e]: any[]) => e === 'chat:typing'
        )?.[1];
        act(() => handler({ conversationId: 'conv-1', userId: 'unknown-user', isTyping: true }));

        expect(result.current.typingUsers).toEqual([
            { id: 'unknown-user', fullName: 'کاربر' },
        ]);
    });

    // ==========================================================
    //  Handlers
    // ==========================================================
    it('25. handleBlock باید blockUserMutation رو صدا بزنه و state رو آپدیت کنه', async () => {
        const { result } = renderHook(() => useChatRoom());

        await act(async () => {
            await result.current.handleBlock();
        });

        expect(blockMutation).toHaveBeenCalledWith({ variables: { userId: 'user-2' } });
        expect(toast.success).toHaveBeenCalledWith('کاربر بلاک شد');
        expect(result.current.isBlocked).toBe(true);
        expect(result.current.isBlockedByMe).toBe(true);
        expect(result.current.showHeaderMenu).toBe(false);
    });

    it('26. handleBlock در خطا toast.error نشون بده', async () => {
        blockMutation.mockRejectedValue(new Error('boom'));
        const { result } = renderHook(() => useChatRoom());

        await act(async () => {
            await result.current.handleBlock();
        });

        expect(toast.error).toHaveBeenCalledWith('boom');
    });

    it('27. handleSaveEdit باید editMessageMutation رو صدا بزنه و success بده', async () => {
        const { result } = renderHook(() => useChatRoom());

        await act(async () => {
            await result.current.handleSaveEdit('msg-1', 'new content');
        });

        expect(editMutation).toHaveBeenCalledWith({
            variables: { messageId: 'msg-1', content: 'new content' },
        });
        expect(toast.success).toHaveBeenCalledWith('پیام ویرایش شد');
    });

    it('28. handleSaveEdit در خطا toast.error بده و throw کنه', async () => {
        editMutation.mockRejectedValue(new Error('fail'));
        const { result } = renderHook(() => useChatRoom());

        await expect(
            act(async () => {
                await result.current.handleSaveEdit('msg-1', 'x');
            })
        ).rejects.toThrow('fail');

        expect(toast.error).toHaveBeenCalledWith('خطا در ویرایش پیام');
    });

    it('29. handleConfirmDelete باید deleteMessageMutation رو صدا بزنه و deletingMessage رو null کنه', async () => {
        const { result } = renderHook(() => useChatRoom());

        act(() => {
            result.current.setDeletingMessage(makeMessage({ id: 'msg-1' }));
        });

        await act(async () => {
            await result.current.handleConfirmDelete();
        });

        expect(deleteMutation).toHaveBeenCalledWith({ variables: { messageId: 'msg-1' } });
        expect(toast.success).toHaveBeenCalledWith('پیام حذف شد');
        expect(result.current.deletingMessage).toBeNull();
    });

    it('30. handleConfirmDelete در خطا toast.error بده ولی deletingMessage رو null کنه', async () => {
        deleteMutation.mockRejectedValue(new Error('x'));
        const { result } = renderHook(() => useChatRoom());

        act(() => {
            result.current.setDeletingMessage(makeMessage({ id: 'msg-1' }));
        });

        await act(async () => {
            await result.current.handleConfirmDelete();
        });

        expect(toast.error).toHaveBeenCalledWith('خطا در حذف پیام');
        expect(result.current.deletingMessage).toBeNull();
    });

    it('31. handleUnblock باید unblockUserMutation رو صدا بزنه و state رو آپدیت کنه', async () => {
        const { result } = renderHook(() => useChatRoom());

        await act(async () => {
            await result.current.handleUnblock();
        });

        expect(unblockMutation).toHaveBeenCalledWith({ variables: { userId: 'user-2' } });
        expect(toast.success).toHaveBeenCalledWith('کاربر آنبلاک شد');
        expect(result.current.isBlockedByMe).toBe(false);
        expect(result.current.isBlocked).toBe(false);
    });

    it('32. handleUnblock در خطا toast.error بده', async () => {
        unblockMutation.mockRejectedValue(new Error('nope'));
        const { result } = renderHook(() => useChatRoom());

        await act(async () => {
            await result.current.handleUnblock();
        });

        expect(toast.error).toHaveBeenCalledWith('nope');
    });

    // ==========================================================
    //  Cleanup
    // ==========================================================
    it('33. باید همه‌ی listenerها رو موقع unmount پاک کنه', () => {
        const { unmount } = renderHook(() => useChatRoom());
        unmount();

        expect(mockSocket.off).toHaveBeenCalledWith('user:online', expect.any(Function));
        expect(mockSocket.off).toHaveBeenCalledWith('user:offline', expect.any(Function));
        expect(mockSocket.off).toHaveBeenCalledWith('user:onlineStatus', expect.any(Function));
        expect(mockSocket.off).toHaveBeenCalledWith('chat:messageEdited', expect.any(Function));
        expect(mockSocket.off).toHaveBeenCalledWith('chat:messageDeleted', expect.any(Function));
        expect(mockSocket.off).toHaveBeenCalledWith('user:blockedBy', expect.any(Function));
        expect(mockSocket.off).toHaveBeenCalledWith('user:unblockedBy', expect.any(Function));
        expect(mockSocket.off).toHaveBeenCalledWith('chat:typing', expect.any(Function));
    });
});