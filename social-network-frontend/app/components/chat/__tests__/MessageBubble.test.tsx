// app/components/chat/__tests__/MessageBubble.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MessageBubble } from '../MessageBubble';

jest.mock('next/image', () => ({
    __esModule: true,
    default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

jest.mock('../AudioPlayer', () => ({
    AudioPlayer: ({ src, isMine }: { src: string; isMine: boolean }) => (
        <div data-testid="audio-player" data-src={src} data-ismine={String(isMine)} />
    ),
}));

jest.mock('@/app/lib/utils/avatar', () => ({
    getAvatarUrl: (avatar: string | null) => avatar || 'https://test.local/avatar.png',
}));

jest.mock('date-fns', () => ({
    format: () => '14:30',
}));

const makeMessage = (overrides: any = {}) => ({
    id: 'msg-1',
    content: 'سلام',
    mediaUrl: null,
    type: 'TEXT',
    createdAt: '2024-06-01T08:15:00.000Z',
    isDeleted: false,
    isEdited: false,
    editedAt: null,
    sender: { id: 'user-2', username: 'sara', fullName: 'سارا', avatar: null },
    replyTo: null,
    forwardedFrom: null,
    ...overrides,
});

const clickMenuToggle = () => {
    fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
};

describe('MessageBubble', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    // ==========================================================
    //  Deleted message
    // ==========================================================
    it('1. اگر isDeleted=true باشه، متن "این پیام حذف شده است" نشون داده بشه', () => {
        render(<MessageBubble message={makeMessage({ isDeleted: true })} isMine={false} />);
        expect(screen.getByText('این پیام حذف شده است')).toBeInTheDocument();
    });

    it('2. پیام حذف‌شده وقتی isMine=true باشه، justify-end داشته باشه', () => {
        render(<MessageBubble message={makeMessage({ isDeleted: true })} isMine />);
        expect(screen.getByText('این پیام حذف شده است').parentElement).toHaveClass('justify-end');
    });

    it('3. پیام حذف‌شده وقتی isMine=false باشه، justify-start داشته باشه', () => {
        render(<MessageBubble message={makeMessage({ isDeleted: true })} isMine={false} />);
        expect(screen.getByText('این پیام حذف شده است').parentElement).toHaveClass('justify-start');
    });

    it('4. پیام حذف‌شده منو و محتوای اصلی رو نشون نده', () => {
        render(
            <MessageBubble
                message={makeMessage({ isDeleted: true, content: 'متن اصلی' })}
                isMine
                senderName="سارا"
            />
        );
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.queryByText('متن اصلی')).not.toBeInTheDocument();
        expect(screen.queryByText('سارا')).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Alignment
    // ==========================================================
    it('5. وقتی isMine=true باشه، ظرف پیام justify-end و حباب bg-primary داشته باشه', () => {
        render(<MessageBubble message={makeMessage()} isMine />);
        const root = document.getElementById('message-msg-1');
        expect(root).toHaveClass('justify-end');
        expect(screen.getByText('سلام').parentElement).toHaveClass('bg-primary', 'rounded-be-none');
    });

    it('6. وقتی isMine=false باشه، ظرف پیام justify-start و حباب bg-card داشته باشه', () => {
        render(<MessageBubble message={makeMessage()} isMine={false} />);
        const root = document.getElementById('message-msg-1');
        expect(root).toHaveClass('justify-start');
        expect(screen.getByText('سلام').parentElement).toHaveClass('bg-card', 'rounded-bs-none');
    });

    // ==========================================================
    //  Sender avatar & name
    // ==========================================================
    it('7. وقتی !isMine و senderAvatar باشه، آواتار با src همان مسیر نشون داده بشه', () => {
        render(
            <MessageBubble
                message={makeMessage()}
                isMine={false}
                senderName="سارا"
                senderAvatar="sara.jpg"
            />
        );
        const avatar = screen.getByAltText('سارا');
        expect(avatar).toBeInTheDocument();
        expect(avatar).toHaveAttribute('src', 'sara.jpg');
    });

    it('8. وقتی !isMine و senderAvatar نباشه، حرف اول senderName نشون داده بشه', () => {
        render(
            <MessageBubble
                message={makeMessage()}
                isMine={false}
                senderName="سارا"
                senderAvatar={null}
            />
        );
        expect(screen.getByText('س')).toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('9. وقتی !isMine و اسم و آواتار نباشه، ایموجی پیش‌فرض نشون داده بشه', () => {
        render(<MessageBubble message={makeMessage()} isMine={false} />);
        expect(screen.getByText('👤')).toBeInTheDocument();
    });

    it('10. وقتی isMine=true باشه، آواتار فرستنده رندر نشه', () => {
        render(
            <MessageBubble
                message={makeMessage()}
                isMine
                senderName="من"
                senderAvatar="me.jpg"
            />
        );
        expect(screen.queryByAltText('من')).not.toBeInTheDocument();
        expect(screen.queryByText('م')).not.toBeInTheDocument();
    });

    it('11. وقتی !isMine و senderName باشه، اسم فرستنده نشون داده بشه', () => {
        render(<MessageBubble message={makeMessage()} isMine={false} senderName="سارا" />);
        expect(screen.getByText('سارا')).toBeInTheDocument();
    });

    it('12. وقتی isMine=true باشه، senderName نشون داده نشه', () => {
        render(<MessageBubble message={makeMessage()} isMine senderName="سارا" />);
        expect(screen.queryByText('سارا')).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Menu open / close
    // ==========================================================
    it('13. با کلیک روی MoreVertical منو باز بشه', () => {
        render(<MessageBubble message={makeMessage()} isMine />);
        expect(screen.queryByText('ریپلای')).not.toBeInTheDocument();

        clickMenuToggle();

        expect(screen.getByText('ریپلای')).toBeInTheDocument();
        expect(screen.getByText('فوروارد')).toBeInTheDocument();
    });

    it('14. با کلیک دوباره روی MoreVertical منو بسته بشه', () => {
        render(<MessageBubble message={makeMessage()} isMine />);
        clickMenuToggle();
        expect(screen.getByText('ریپلای')).toBeInTheDocument();

        clickMenuToggle();

        expect(screen.queryByText('ریپلای')).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Menu permissions
    // ==========================================================
    it('15. ویرایش فقط وقتی isMine و type=TEXT باشه نمایش داده بشه', () => {
        render(<MessageBubble message={makeMessage({ type: 'TEXT' })} isMine />);
        clickMenuToggle();
        expect(screen.getByText('ویرایش')).toBeInTheDocument();
    });

    it('16. اگر isMine باشه ولی type متنی نباشه، ویرایش نمایش داده نشه', () => {
        render(<MessageBubble message={makeMessage({ type: 'IMAGE', mediaUrl: '/img.jpg' })} isMine />);
        clickMenuToggle();
        expect(screen.queryByText('ویرایش')).not.toBeInTheDocument();
        expect(screen.getByText('حذف')).toBeInTheDocument();
    });

    it('17. اگر !isMine باشه، ویرایش و حذف نمایش داده نشن', () => {
        render(<MessageBubble message={makeMessage({ type: 'TEXT' })} isMine={false} />);
        clickMenuToggle();
        expect(screen.queryByText('ویرایش')).not.toBeInTheDocument();
        expect(screen.queryByText('حذف')).not.toBeInTheDocument();
    });

    it('18. حذف فقط وقتی isMine باشه نمایش داده بشه', () => {
        render(<MessageBubble message={makeMessage()} isMine />);
        clickMenuToggle();
        expect(screen.getByText('حذف')).toBeInTheDocument();
    });

    it('19. ریپلای و فوروارد برای پیام خودم نمایش داده بشن', () => {
        render(<MessageBubble message={makeMessage()} isMine />);
        clickMenuToggle();
        expect(screen.getByText('ریپلای')).toBeInTheDocument();
        expect(screen.getByText('فوروارد')).toBeInTheDocument();
    });

    it('20. ریپلای و فوروارد برای پیام دیگران هم نمایش داده بشن', () => {
        render(<MessageBubble message={makeMessage()} isMine={false} />);
        clickMenuToggle();
        expect(screen.getByText('ریپلای')).toBeInTheDocument();
        expect(screen.getByText('فوروارد')).toBeInTheDocument();
    });

    // ==========================================================
    //  Callbacks
    // ==========================================================
    it('21. با کلیک روی ویرایش، onEdit با خود پیام صدا زده بشه و منو بسته بشه', () => {
        const message = makeMessage();
        const onEdit = jest.fn();
        render(<MessageBubble message={message} isMine onEdit={onEdit} />);

        clickMenuToggle();
        fireEvent.click(screen.getByText('ویرایش'));

        expect(onEdit).toHaveBeenCalledTimes(1);
        expect(onEdit).toHaveBeenCalledWith(message);
        expect(screen.queryByText('ویرایش')).not.toBeInTheDocument();
    });

    it('22. با کلیک روی حذف، onDelete با خود پیام صدا زده بشه', () => {
        const message = makeMessage();
        const onDelete = jest.fn();
        render(<MessageBubble message={message} isMine onDelete={onDelete} />);

        clickMenuToggle();
        fireEvent.click(screen.getByText('حذف'));

        expect(onDelete).toHaveBeenCalledWith(message);
    });

    it('23. با کلیک روی ریپلای، onReply با خود پیام صدا زده بشه', () => {
        const message = makeMessage();
        const onReply = jest.fn();
        render(<MessageBubble message={message} isMine={false} onReply={onReply} />);

        clickMenuToggle();
        fireEvent.click(screen.getByText('ریپلای'));

        expect(onReply).toHaveBeenCalledWith(message);
    });

    it('24. با کلیک روی فوروارد، onForward با خود پیام صدا زده بشه', () => {
        const message = makeMessage();
        const onForward = jest.fn();
        render(<MessageBubble message={message} isMine={false} onForward={onForward} />);

        clickMenuToggle();
        fireEvent.click(screen.getByText('فوروارد'));

        expect(onForward).toHaveBeenCalledWith(message);
    });

    // ==========================================================
    //  Forwarded / reply
    // ==========================================================
    it('25. اگر forwardedFrom باشه، برچسب "فوروارد شده از" با اسم نمایش داده بشه', () => {
        render(
            <MessageBubble
                message={makeMessage({
                    forwardedFrom: { id: 'u9', username: 'ali', fullName: 'علی رضایی', avatar: null },
                })}
                isMine={false}
            />
        );
        expect(screen.getByText('فوروارد شده از علی رضایی')).toBeInTheDocument();
    });

    it('26. بلوک replyTo اسم و متن پیام اصلی رو نشون بده', () => {
        render(
            <MessageBubble
                message={makeMessage({
                    replyTo: {
                        id: 'reply-9',
                        content: 'پیام قبلی',
                        sender: { id: 'u3', username: 'reza', fullName: 'رضا', avatar: null },
                    },
                })}
                isMine={false}
            />
        );
        expect(screen.getByText('رضا')).toBeInTheDocument();
        expect(screen.getByText('پیام قبلی')).toBeInTheDocument();
    });

    it('27. اگر replyTo.content خالی باشه، "📎 فایل" نشون داده بشه', () => {
        render(
            <MessageBubble
                message={makeMessage({
                    replyTo: {
                        id: 'reply-9',
                        content: null,
                        sender: { id: 'u3', username: 'reza', fullName: 'رضا', avatar: null },
                    },
                })}
                isMine
            />
        );
        expect(screen.getByText('📎 فایل')).toBeInTheDocument();
    });

    it('28. با کلیک روی بلوک reply، onJumpToReply با replyTo.id صدا زده بشه', () => {
        const onJumpToReply = jest.fn();
        render(
            <MessageBubble
                message={makeMessage({
                    replyTo: {
                        id: 'reply-9',
                        content: 'پیام قبلی',
                        sender: { id: 'u3', username: 'reza', fullName: 'رضا', avatar: null },
                    },
                })}
                isMine={false}
                onJumpToReply={onJumpToReply}
            />
        );

        fireEvent.click(screen.getByText('پیام قبلی'));

        expect(onJumpToReply).toHaveBeenCalledTimes(1);
        expect(onJumpToReply).toHaveBeenCalledWith('reply-9');
    });

    // ==========================================================
    //  Content by type
    // ==========================================================
    it('29. پیام TEXT محتوای متنی رو نشون بده', () => {
        render(<MessageBubble message={makeMessage({ type: 'TEXT', content: 'متن پیام' })} isMine />);
        expect(screen.getByText('متن پیام').tagName).toBe('P');
    });

    it('30. پیام IMAGE باید img با src رسانه رو نشون بده', () => {
        render(
            <MessageBubble
                message={makeMessage({ type: 'IMAGE', content: null, mediaUrl: '/uploads/photo.jpg' })}
                isMine
            />
        );
        const img = screen.getByAltText('عکس');
        expect(img.tagName).toBe('IMG');
        expect(img).toHaveAttribute('src', '/uploads/photo.jpg');
    });

    it('31. پیام VIDEO باید تگ video با src رسانه رو نشون بده', () => {
        const { container } = render(
            <MessageBubble
                message={makeMessage({ type: 'VIDEO', content: null, mediaUrl: '/uploads/clip.mp4' })}
                isMine={false}
            />
        );
        const video = container.querySelector('video');
        expect(video).toBeInTheDocument();
        expect(video).toHaveAttribute('src', '/uploads/clip.mp4');
    });

    it('32. پیام AUDIO عنوان و AudioPlayer رو نشون بده', () => {
        render(
            <MessageBubble
                message={makeMessage({ type: 'AUDIO', content: 'آهنگ مورد علاقه', mediaUrl: '/uploads/song.mp3' })}
                isMine
            />
        );
        expect(screen.getByText('آهنگ مورد علاقه')).toBeInTheDocument();
        const player = screen.getByTestId('audio-player');
        expect(player).toHaveAttribute('data-src', '/uploads/song.mp3');
        expect(player).toHaveAttribute('data-ismine', 'true');
    });

    it('33. اگر پیام AUDIO محتوا نداشته باشه، متن "آهنگ" نشون داده بشه', () => {
        render(
            <MessageBubble
                message={makeMessage({ type: 'AUDIO', content: null, mediaUrl: '/uploads/song.mp3' })}
                isMine={false}
            />
        );
        expect(screen.getByText('آهنگ')).toBeInTheDocument();
        expect(screen.getByTestId('audio-player')).toHaveAttribute('data-ismine', 'false');
    });

    it('34. پیام FILE لینک با href رسانه و نام فایل رو نشون بده', () => {
        render(
            <MessageBubble
                message={makeMessage({ type: 'FILE', content: 'گزارش.pdf', mediaUrl: '/uploads/report.pdf' })}
                isMine={false}
            />
        );
        const link = screen.getByRole('link', { name: /گزارش\.pdf/ });
        expect(link).toHaveAttribute('href', '/uploads/report.pdf');
        expect(link).toHaveAttribute('target', '_blank');
    });

    it('35. اگر پیام FILE محتوا نداشته باشه، متن "دانلود فایل" نشون داده بشه', () => {
        render(
            <MessageBubble
                message={makeMessage({ type: 'FILE', content: null, mediaUrl: '/uploads/file.bin' })}
                isMine
            />
        );
        expect(screen.getByRole('link', { name: /دانلود فایل/ })).toHaveAttribute('href', '/uploads/file.bin');
    });

    it('36. پیام VOICE فقط AudioPlayer رو نشون بده', () => {
        render(
            <MessageBubble
                message={makeMessage({ type: 'VOICE', content: null, mediaUrl: '/uploads/voice.webm' })}
                isMine
            />
        );
        const player = screen.getByTestId('audio-player');
        expect(player).toHaveAttribute('data-src', '/uploads/voice.webm');
        expect(player).toHaveAttribute('data-ismine', 'true');
    });

    // ==========================================================
    //  Timestamp / edited
    // ==========================================================
    it('37. زمان پیام با فرمت ساعت نشون داده بشه', () => {
        render(<MessageBubble message={makeMessage()} isMine />);
        expect(screen.getByText('14:30')).toBeInTheDocument();
    });

    it('38. اگر isEdited=true باشه، "(ویرایش شده)" نشون داده بشه', () => {
        render(<MessageBubble message={makeMessage({ isEdited: true })} isMine />);
        expect(screen.getByText('(ویرایش شده)')).toBeInTheDocument();
    });

    it('39. اگر isEdited=false باشه، "(ویرایش شده)" نشون داده نشه', () => {
        render(<MessageBubble message={makeMessage({ isEdited: false })} isMine={false} />);
        expect(screen.queryByText('(ویرایش شده)')).not.toBeInTheDocument();
    });
});
