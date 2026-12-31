// app/messages/[id]/__tests__/page.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import ChatRoomPage from '../page';
import { useChatRoom } from '@/app/components/chat/[id]/useChatRoom';

jest.mock('@/app/components/chat/[id]/useChatRoom', () => ({
    useChatRoom: jest.fn(),
}));

jest.mock('@/app/components/chat/MessageList', () => ({
    MessageList: ({ messages, onEdit, onDelete, onReply, onJumpToReply, onForward }: any) => (
        <div data-testid="message-list">
            <span>messages:{messages.length}</span>
            <button onClick={() => onEdit({ id: 'm1' })}>edit</button>
            <button onClick={() => onDelete({ id: 'm1' })}>delete</button>
            <button onClick={() => onReply({ id: 'm1' })}>reply</button>
            <button onClick={() => onJumpToReply('m1')}>jump</button>
            <button onClick={() => onForward({ id: 'm1' })}>forward</button>
        </div>
    ),
}));

jest.mock('@/app/components/chat/MessageInput', () => ({
    MessageInput: ({ onBlocked, replyingTo, onCancelReply }: any) => (
        <div data-testid="message-input">
            <span>replying:{replyingTo?.id || 'none'}</span>
            <button onClick={onBlocked}>blocked</button>
            <button onClick={onCancelReply}>cancel-reply</button>
        </div>
    ),
}));

jest.mock('@/app/components/chat/GroupInfoModal', () => ({
    GroupInfoModal: ({ isOpen }: any) => (isOpen ? <div data-testid="group-info" /> : null),
}));

jest.mock('@/app/components/profile/posts/ConfirmModal', () => ({
    ConfirmModal: ({ isOpen, title, onConfirm, onCancel }: any) =>
        isOpen ? (
            <div data-testid={`confirm-${title}`}>
                <button onClick={onConfirm}>confirm</button>
                <button onClick={onCancel}>cancel</button>
            </div>
        ) : null,
}));

jest.mock('@/app/components/chat/EditMessageModal', () => ({
    EditMessageModal: ({ isOpen, onClose, onSave }: any) =>
        isOpen ? (
            <div data-testid="edit-modal">
                <button onClick={onClose}>close-edit</button>
                <button onClick={() => onSave('m1', 'new')}>save-edit</button>
            </div>
        ) : null,
}));

jest.mock('@/app/components/chat/[id]/ChatHeader', () => ({
    ChatHeader: ({ displayName, isGroup, isPrivate, onMenuToggle, onBack, onGroupInfoClick, onBlockClick, participantsCount }: any) => (
        <div data-testid="chat-header">
            <span>name:{displayName}</span>
            <span>group:{String(isGroup)}</span>
            <span>private:{String(isPrivate)}</span>
            <span>count:{participantsCount}</span>
            <button onClick={onMenuToggle}>menu</button>
            <button onClick={onBack}>back</button>
            <button onClick={onGroupInfoClick}>group-info</button>
            <button onClick={onBlockClick}>block</button>
        </div>
    ),
}));

jest.mock('@/app/components/chat/[id]/ChatBlockedBanner', () => ({
    ChatBlockedBanner: ({ isBlockedByMe, onUnblock }: any) => (
        <div data-testid="blocked-banner">
            <span>by-me:{String(isBlockedByMe)}</span>
            <button onClick={onUnblock}>unblock</button>
        </div>
    ),
}));

jest.mock('@/app/components/chat/ForwardModal', () => ({
    ForwardModal: ({ isOpen, message, onClose }: any) =>
        isOpen ? (
            <div data-testid="forward-modal">
                <span>msg:{message.id}</span>
                <button onClick={onClose}>close-forward</button>
            </div>
        ) : null,
}));

const mockedUseChatRoom = useChatRoom as unknown as jest.Mock;

const makeBaseState = (overrides: any = {}) => ({
    conversation: {
        id: 'conv-1',
        type: 'PRIVATE',
        participants: [
            { id: 'p1', user: { id: 'user-1', fullName: 'من' } },
            { id: 'p2', user: { id: 'user-2', fullName: 'سارا' } },
        ],
        groupInfo: null,
    },
    otherParticipant: { user: { id: 'user-2', fullName: 'سارا' } },
    conversationId: 'conv-1',
    currentUser: { id: 'user-1' },
    messages: [],
    loading: false,
    error: null,
    isOnline: false,
    isGroupInfoOpen: false,
    setIsGroupInfoOpen: jest.fn(),
    showHeaderMenu: false,
    setShowHeaderMenu: jest.fn(),
    isBlocked: false,
    setIsBlocked: jest.fn(),
    isBlockedByMe: false,
    isBlockConfirmOpen: false,
    setIsBlockConfirmOpen: jest.fn(),
    editingMessage: null,
    setEditingMessage: jest.fn(),
    deletingMessage: null,
    setDeletingMessage: jest.fn(),
    handleBlock: jest.fn(),
    handleSaveEdit: jest.fn(),
    handleConfirmDelete: jest.fn(),
    router: { push: jest.fn() },
    handleUnblock: jest.fn(),
    typingUsers: [],
    replyingTo: null,
    setReplyingTo: jest.fn(),
    forwardingMessage: null,
    setForwardingMessage: jest.fn(),
    ...overrides,
});

describe('ChatRoomPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedUseChatRoom.mockReturnValue(makeBaseState());
    });

    // ==========================================================
    //  Loading / Error
    // ==========================================================
    it('1. در حالت loading، اسپینر نمایش داده بشه', () => {
        mockedUseChatRoom.mockReturnValue(makeBaseState({ loading: true }));
        render(<ChatRoomPage />);
        expect(document.querySelector('.animate-spin')).toBeInTheDocument();
    });

    it('2. در حالت error، پیام خطا نمایش داده بشه', () => {
        mockedUseChatRoom.mockReturnValue(makeBaseState({ error: { message: 'err' } }));
        render(<ChatRoomPage />);
        expect(screen.getByText('خطا در دریافت پیام‌ها')).toBeInTheDocument();
    });

    // ==========================================================
    //  Header displayName
    // ==========================================================
    it('3. برای PRIVATE، displayName از otherParticipant.user.fullName بیاد', () => {
        render(<ChatRoomPage />);
        expect(screen.getByText('name:سارا')).toBeInTheDocument();
    });

    it('4. برای GROUP، displayName از groupInfo.name بیاد', () => {
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({
                conversation: {
                    id: 'conv-1',
                    type: 'GROUP',
                    participants: [],
                    groupInfo: { name: 'گروه دوستان' },
                },
            })
        );
        render(<ChatRoomPage />);
        expect(screen.getByText('name:گروه دوستان')).toBeInTheDocument();
    });

    it('5. برای GROUP بدون نام، displayName = "گروه"', () => {
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({
                conversation: { id: 'conv-1', type: 'GROUP', participants: [], groupInfo: null },
            })
        );
        render(<ChatRoomPage />);
        expect(screen.getByText('name:گروه')).toBeInTheDocument();
    });

    it('6. برای PRIVATE بدون otherParticipant، displayName = "کاربر"', () => {
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ otherParticipant: undefined })
        );
        render(<ChatRoomPage />);
        expect(screen.getByText('name:کاربر')).toBeInTheDocument();
    });

    // ==========================================================
    //  Header callbacks
    // ==========================================================
    it('7. با کلیک back، router.push("/messages") صدا زده بشه', () => {
        const router = { push: jest.fn() };
        mockedUseChatRoom.mockReturnValue(makeBaseState({ router }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('back'));
        expect(router.push).toHaveBeenCalledWith('/messages');
    });

    it('8. با کلیک menu، setShowHeaderMenu با مقدار معکوس صدا زده بشه', () => {
        const setShowHeaderMenu = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ showHeaderMenu: false, setShowHeaderMenu }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('menu'));
        expect(setShowHeaderMenu).toHaveBeenCalledWith(true);
    });

    it('9. با کلیک group-info، setIsGroupInfoOpen(true) صدا زده بشه', () => {
        const setIsGroupInfoOpen = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ setIsGroupInfoOpen }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('group-info'));
        expect(setIsGroupInfoOpen).toHaveBeenCalledWith(true);
    });

    it('10. با کلیک block، showHeaderMenu=false و isBlockConfirmOpen=true', () => {
        const setShowHeaderMenu = jest.fn();
        const setIsBlockConfirmOpen = jest.fn();
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ setShowHeaderMenu, setIsBlockConfirmOpen })
        );

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('block'));
        expect(setShowHeaderMenu).toHaveBeenCalledWith(false);
        expect(setIsBlockConfirmOpen).toHaveBeenCalledWith(true);
    });

    // ==========================================================
    //  MessageList & handlers
    // ==========================================================
    it('11. باید MessageList با messages و currentUserId رندر بشه', () => {
        const messages = [{ id: 'm1' }, { id: 'm2' }];
        mockedUseChatRoom.mockReturnValue(makeBaseState({ messages }));

        render(<ChatRoomPage />);
        expect(screen.getByText('messages:2')).toBeInTheDocument();
    });

    it('12. با edit، setEditingMessage با پیام صدا زده بشه', () => {
        const setEditingMessage = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ setEditingMessage }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('edit'));
        expect(setEditingMessage).toHaveBeenCalledWith({ id: 'm1' });
    });

    it('13. با delete، setDeletingMessage صدا زده بشه', () => {
        const setDeletingMessage = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ setDeletingMessage }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('delete'));
        expect(setDeletingMessage).toHaveBeenCalledWith({ id: 'm1' });
    });

    it('14. با reply، setReplyingTo صدا زده بشه', () => {
        const setReplyingTo = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ setReplyingTo }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('reply'));
        expect(setReplyingTo).toHaveBeenCalledWith({ id: 'm1' });
    });

    it('15. با forward، setForwardingMessage صدا زده بشه', () => {
        const setForwardingMessage = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ setForwardingMessage }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('forward'));
        expect(setForwardingMessage).toHaveBeenCalledWith({ id: 'm1' });
    });

    it('16. با jump به پیام، المان message-{id} پیدا و scrollIntoView صدا زده بشه', () => {
        const mockEl = document.createElement('div');
        mockEl.id = 'message-m1';
        mockEl.scrollIntoView = jest.fn();
        document.body.appendChild(mockEl);

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('jump'));

        expect(mockEl.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
        expect(mockEl.classList.contains('bg-primary/20')).toBe(true);

        document.body.removeChild(mockEl);
    });

    // ==========================================================
    //  Blocked vs MessageInput
    // ==========================================================
    it('17. اگر isBlocked=true، ChatBlockedBanner نمایش داده بشه و MessageInput نباشه', () => {
        mockedUseChatRoom.mockReturnValue(makeBaseState({ isBlocked: true }));

        render(<ChatRoomPage />);
        expect(screen.getByTestId('blocked-banner')).toBeInTheDocument();
        expect(screen.queryByTestId('message-input')).not.toBeInTheDocument();
    });

    it('18. اگر isBlockedByMe=true، ChatBlockedBanner نمایش داده بشه', () => {
        mockedUseChatRoom.mockReturnValue(makeBaseState({ isBlockedByMe: true }));

        render(<ChatRoomPage />);
        expect(screen.getByTestId('blocked-banner')).toBeInTheDocument();
        expect(screen.getByText('by-me:true')).toBeInTheDocument();
    });

    it('19. با کلیک unblock در banner، handleUnblock صدا زده بشه', () => {
        const handleUnblock = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ isBlocked: true, handleUnblock }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('unblock'));
        expect(handleUnblock).toHaveBeenCalled();
    });

    it('20. اگر بلاک نباشه، MessageInput نمایش داده بشه', () => {
        render(<ChatRoomPage />);
        expect(screen.getByTestId('message-input')).toBeInTheDocument();
    });

    it('21. با کلیک blocked در MessageInput، setIsBlocked(true) صدا زده بشه', () => {
        const setIsBlocked = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ setIsBlocked }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('blocked'));
        expect(setIsBlocked).toHaveBeenCalledWith(true);
    });

    it('22. با کلیک cancel-reply در MessageInput، setReplyingTo(null) صدا زده بشه', () => {
        const setReplyingTo = jest.fn();
        mockedUseChatRoom.mockReturnValue(makeBaseState({ setReplyingTo }));

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('cancel-reply'));
        expect(setReplyingTo).toHaveBeenCalledWith(null);
    });

    // ==========================================================
    //  Modals
    // ==========================================================
    it('23. اگر editingMessage ست باشه، EditMessageModal باز بشه', () => {
        mockedUseChatRoom.mockReturnValue(makeBaseState({ editingMessage: { id: 'm1', content: 'x' } }));

        render(<ChatRoomPage />);
        expect(screen.getByTestId('edit-modal')).toBeInTheDocument();
    });

    it('24. با close-edit، setEditingMessage(null) صدا زده بشه', () => {
        const setEditingMessage = jest.fn();
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ editingMessage: { id: 'm1' }, setEditingMessage })
        );

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('close-edit'));
        expect(setEditingMessage).toHaveBeenCalledWith(null);
    });

    it('25. با save-edit، handleSaveEdit با messageId و content جدید صدا زده بشه', () => {
        const handleSaveEdit = jest.fn();
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ editingMessage: { id: 'm1' }, handleSaveEdit })
        );

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('save-edit'));
        expect(handleSaveEdit).toHaveBeenCalledWith('m1', 'new');
    });

    it('26. اگر deletingMessage ست باشه، ConfirmModal حذف پیام باز بشه', () => {
        mockedUseChatRoom.mockReturnValue(makeBaseState({ deletingMessage: { id: 'm1' } }));

        render(<ChatRoomPage />);
        expect(screen.getByTestId('confirm-حذف پیام')).toBeInTheDocument();
    });

    it('27. با confirm در ConfirmModal حذف، handleConfirmDelete صدا زده بشه', () => {
        const handleConfirmDelete = jest.fn();
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ deletingMessage: { id: 'm1' }, handleConfirmDelete })
        );

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('confirm'));
        expect(handleConfirmDelete).toHaveBeenCalled();
    });

    it('28. با cancel در ConfirmModal حذف، setDeletingMessage(null) صدا زده بشه', () => {
        const setDeletingMessage = jest.fn();
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ deletingMessage: { id: 'm1' }, setDeletingMessage })
        );

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('cancel'));
        expect(setDeletingMessage).toHaveBeenCalledWith(null);
    });

    it('29. برای GROUP، اگر isGroupInfoOpen=true، GroupInfoModal باز بشه', () => {
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({
                conversation: {
                    id: 'conv-1',
                    type: 'GROUP',
                    participants: [],
                    groupInfo: { name: 'G' },
                },
                isGroupInfoOpen: true,
            })
        );

        render(<ChatRoomPage />);
        expect(screen.getByTestId('group-info')).toBeInTheDocument();
    });

    it('30. اگر isBlockConfirmOpen=true و otherParticipant وجود داشته باشه، ConfirmModal بلاک باز بشه', () => {
        mockedUseChatRoom.mockReturnValue(makeBaseState({ isBlockConfirmOpen: true }));

        render(<ChatRoomPage />);
        expect(screen.getByTestId('confirm-بلاک کردن کاربر')).toBeInTheDocument();
    });

    it('31. با confirm بلاک، handleBlock صدا زده بشه', () => {
        const handleBlock = jest.fn();
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ isBlockConfirmOpen: true, handleBlock })
        );

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('confirm'));
        expect(handleBlock).toHaveBeenCalled();
    });

    it('32. با cancel بلاک، setIsBlockConfirmOpen(false) صدا زده بشه', () => {
        const setIsBlockConfirmOpen = jest.fn();
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ isBlockConfirmOpen: true, setIsBlockConfirmOpen })
        );

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('cancel'));
        expect(setIsBlockConfirmOpen).toHaveBeenCalledWith(false);
    });

    it('33. اگر forwardingMessage ست باشه، ForwardModal باز بشه', () => {
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ forwardingMessage: { id: 'm1' } })
        );

        render(<ChatRoomPage />);
        expect(screen.getByTestId('forward-modal')).toBeInTheDocument();
        expect(screen.getByText('msg:m1')).toBeInTheDocument();
    });

    it('34. با close-forward، setForwardingMessage(null) صدا زده بشه', () => {
        const setForwardingMessage = jest.fn();
        mockedUseChatRoom.mockReturnValue(
            makeBaseState({ forwardingMessage: { id: 'm1' }, setForwardingMessage })
        );

        render(<ChatRoomPage />);
        fireEvent.click(screen.getByText('close-forward'));
        expect(setForwardingMessage).toHaveBeenCalledWith(null);
    });
});