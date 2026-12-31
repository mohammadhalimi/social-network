// app/components/chat/__tests__/MessageList.test.tsx
import { render, screen } from '@testing-library/react';
import { MessageList } from '../MessageList';

jest.mock('../MessageBubble', () => ({
    MessageBubble: ({ message, isMine, senderName, senderAvatar, onEdit, onDelete, onReply, onJumpToReply, onForward }: any) => (
        <div data-testid={`bubble-${message.id}`} data-ismine={String(isMine)} data-sendername={senderName} data-avatar={senderAvatar}>
            <span>{message.content}</span>
            <button onClick={() => onEdit?.(message)}>edit</button>
            <button onClick={() => onDelete?.(message)}>delete</button>
            <button onClick={() => onReply?.(message)}>reply</button>
            <button onClick={() => onJumpToReply?.(message.id)}>jump</button>
            <button onClick={() => onForward?.(message)}>forward</button>
        </div>
    ),
}));

const makeMessage = (overrides: any = {}) => ({
    id: 'msg-1',
    content: 'hello',
    sender: { id: 'user-1', fullName: 'علی', avatar: 'a.jpg' },
    ...overrides,
});

describe('MessageList', () => {
    let scrollIntoViewMock: jest.Mock;

    beforeEach(() => {
        scrollIntoViewMock = jest.fn();
        // jsdom پیاده‌سازی scrollIntoView نداره
        Element.prototype.scrollIntoView = scrollIntoViewMock;
    });

    // ==========================================================
    //  Empty state
    // ==========================================================
    it('1. اگر messages خالی باشه، پیام "هنوز پیامی ارسال نشده" نشون داده بشه', () => {
        render(<MessageList messages={[]} currentUserId="user-1" />);
        expect(
            screen.getByText('هنوز پیامی ارسال نشده. اولین پیام رو بفرست!')
        ).toBeInTheDocument();
    });

    it('2. اگر messages خالی باشه، هیچ MessageBubble رندر نشه', () => {
        render(<MessageList messages={[]} currentUserId="user-1" />);
        expect(screen.queryByTestId(/^bubble-/)).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Rendering messages
    // ==========================================================
    it('3. باید برای هر پیام یک MessageBubble رندر کنه', () => {
        const messages = [
            makeMessage({ id: 'm1', content: 'first' }),
            makeMessage({ id: 'm2', content: 'second' }),
        ];
        render(<MessageList messages={messages} currentUserId="user-1" />);

        expect(screen.getByTestId('bubble-m1')).toBeInTheDocument();
        expect(screen.getByTestId('bubble-m2')).toBeInTheDocument();
        expect(screen.getByText('first')).toBeInTheDocument();
        expect(screen.getByText('second')).toBeInTheDocument();
    });

    it('4. باید isMine رو بر اساس تطابق sender.id با currentUserId تنظیم کنه', () => {
        const messages = [
            makeMessage({ id: 'm1', sender: { id: 'user-1', fullName: 'من', avatar: null } }),
            makeMessage({ id: 'm2', sender: { id: 'user-2', fullName: 'دیگری', avatar: null } }),
        ];
        render(<MessageList messages={messages} currentUserId="user-1" />);

        expect(screen.getByTestId('bubble-m1')).toHaveAttribute('data-ismine', 'true');
        expect(screen.getByTestId('bubble-m2')).toHaveAttribute('data-ismine', 'false');
    });

    it('5. اگر currentUserId تعریف نشده باشه، isMine=false باشه', () => {
        const messages = [makeMessage({ id: 'm1', sender: { id: 'user-1', fullName: 'علی', avatar: null } })];
        render(<MessageList messages={messages} />);

        expect(screen.getByTestId('bubble-m1')).toHaveAttribute('data-ismine', 'false');
    });

    it('6. باید senderName و senderAvatar رو به MessageBubble پاس بده', () => {
        const messages = [
            makeMessage({
                id: 'm1',
                sender: { id: 'user-2', fullName: 'سارا', avatar: 'sara.jpg' },
            }),
        ];
        render(<MessageList messages={messages} currentUserId="user-1" />);

        const bubble = screen.getByTestId('bubble-m1');
        expect(bubble).toHaveAttribute('data-sendername', 'سارا');
        expect(bubble).toHaveAttribute('data-avatar', 'sara.jpg');
    });

    it('7. باید callbackهای onEdit/onDelete/onReply/onJumpToReply/onForward رو به MessageBubble پاس بده', () => {
        const onEdit = jest.fn();
        const onDelete = jest.fn();
        const onReply = jest.fn();
        const onJumpToReply = jest.fn();
        const onForward = jest.fn();
        const messages = [makeMessage({ id: 'm1' })];

        render(
            <MessageList
                messages={messages}
                currentUserId="user-1"
                onEdit={onEdit}
                onDelete={onDelete}
                onReply={onReply}
                onJumpToReply={onJumpToReply}
                onForward={onForward}
            />
        );

        // کلیک روی دکمه‌های داخل bubble mock
        screen.getByText('edit').click();
        screen.getByText('delete').click();
        screen.getByText('reply').click();
        screen.getByText('jump').click();
        screen.getByText('forward').click();

        expect(onEdit).toHaveBeenCalledWith(messages[0]);
        expect(onDelete).toHaveBeenCalledWith(messages[0]);
        expect(onReply).toHaveBeenCalledWith(messages[0]);
        expect(onJumpToReply).toHaveBeenCalledWith('m1');
        expect(onForward).toHaveBeenCalledWith(messages[0]);
    });

    // ==========================================================
    //  Auto scroll
    // ==========================================================
    it('8. باید روی mount، scrollIntoView رو صدا بزنه', () => {
        render(<MessageList messages={[makeMessage()]} currentUserId="user-1" />);
        expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: 'smooth' });
    });

    it('9. باید وقتی messages تغییر می‌کنه، دوباره scrollIntoView رو صدا بزنه', () => {
        const { rerender } = render(
            <MessageList messages={[makeMessage({ id: 'm1' })]} currentUserId="user-1" />
        );
        expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);

        rerender(
            <MessageList
                messages={[makeMessage({ id: 'm1' }), makeMessage({ id: 'm2' })]}
                currentUserId="user-1"
            />
        );

        expect(scrollIntoViewMock).toHaveBeenCalledTimes(2);
    });

    it('10. اگر messages خالی باشه، bottomRef وجود نداره (scrollIntoView صدا زده نمی‌شه)', () => {
        render(<MessageList messages={[]} currentUserId="user-1" />);
        // در حالت خالی، کامپوننت early return می‌کنه و bottomRef رندر نمی‌شه
        expect(scrollIntoViewMock).not.toHaveBeenCalled();
    });
});