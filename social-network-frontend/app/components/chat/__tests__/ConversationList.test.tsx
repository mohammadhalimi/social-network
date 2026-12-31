// app/components/chat/__tests__/ConversationList.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ConversationList } from '../ConversationList';
import { useQuery, useMutation } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import { usePathname } from 'next/navigation';
import toast from 'react-hot-toast';

jest.mock('next/image', () => ({
    __esModule: true,
    default: ({ src, alt }: any) => <img src={src} alt={alt} />,
}));

jest.mock('next/link', () => ({
    __esModule: true,
    default: ({ href, children, ...rest }: any) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

jest.mock('next/navigation', () => ({
    usePathname: jest.fn(),
}));

jest.mock('react-hot-toast', () => ({
    __esModule: true,
    default: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('@apollo/client/react', () => ({
    useQuery: jest.fn(),
    useMutation: jest.fn(),
}));

jest.mock('@/app/redux/hooks', () => ({
    useAppSelector: jest.fn(),
}));

jest.mock('@/app/lib/utils/avatar', () => ({
    getAvatarUrl: jest.fn((url: string | null) => url),
}));

jest.mock('@/app/graphql/chat.queries', () => ({
    GET_CONVERSATIONS: { kind: 'GET_CONVERSATIONS' },
    DELETE_CONVERSATION: { kind: 'DELETE_CONVERSATION' },
}));

jest.mock('../CreateGroupModal', () => ({
    CreateGroupModal: ({ isOpen }: any) =>
        isOpen ? <div data-testid="create-group-modal" /> : null,
}));

jest.mock('@/app/components/profile/posts/ConfirmModal', () => ({
    ConfirmModal: ({ isOpen, title, onConfirm, onCancel, message }: any) =>
        isOpen ? (
            <div data-testid={`confirm-${title}`}>
                <div data-testid="confirm-message">{message}</div>
                <button onClick={onConfirm}>تایید</button>
                <button onClick={onCancel}>انصراف</button>
            </div>
        ) : null,
}));

const mockedUseQuery = useQuery as unknown as jest.Mock;
const mockedUseMutation = useMutation as unknown as jest.Mock;
const mockedUseAppSelector = useAppSelector as unknown as jest.Mock;
const mockedUsePathname = usePathname as unknown as jest.Mock;

const makeUser = (id: string, fullName = `User ${id}`, avatar: string | null = null) => ({
    id,
    fullName,
    username: `u-${id}`,
    avatar,
});

const makePrivateConv = (overrides: any = {}) => ({
    id: 'conv-p1',
    type: 'PRIVATE',
    participants: [
        { id: 'p1', userId: 'user-1', user: makeUser('user-1', 'من') },
        { id: 'p2', userId: 'user-2', user: makeUser('user-2', 'سارا', 's.jpg') },
    ],
    groupInfo: null,
    lastMessage: { content: 'سلام', createdAt: new Date().toISOString(), type: 'TEXT' },
    unreadCount: 0,
    ...overrides,
});

const makeGroupConv = (overrides: any = {}) => ({
    id: 'conv-g1',
    type: 'GROUP',
    participants: [
        { id: 'p1', userId: 'user-1', user: makeUser('user-1', 'من') },
        { id: 'p2', userId: 'user-2', user: makeUser('user-2', 'سارا') },
    ],
    groupInfo: { name: 'گروه دوستان', avatar: 'g.jpg' },
    lastMessage: null,
    unreadCount: 0,
    ...overrides,
});

describe('ConversationList', () => {
    let deleteMock: jest.Mock;

    beforeEach(() => {
        jest.clearAllMocks();
        deleteMock = jest.fn().mockResolvedValue({});
        mockedUseMutation.mockReturnValue([deleteMock]);
        mockedUseAppSelector.mockReturnValue({ id: 'user-1' });
        mockedUsePathname.mockReturnValue('/messages');
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [] },
            loading: false,
            error: null,
        });
    });

    it('1. باید عنوان "پیام‌ها" و دکمه ساخت گروه رندر بشن', () => {
        render(<ConversationList />);
        expect(screen.getByText('پیام‌ها')).toBeInTheDocument();
        expect(screen.getByTitle('ساخت گروه')).toBeInTheDocument();
    });

    it('2. با کلیک روی دکمه ساخت گروه، CreateGroupModal باز بشه', () => {
        render(<ConversationList />);
        fireEvent.click(screen.getByTitle('ساخت گروه'));
        expect(screen.getByTestId('create-group-modal')).toBeInTheDocument();
    });

    it('3. در حالت loading، اسپینر نمایش داده بشه', () => {
        mockedUseQuery.mockReturnValue({ data: null, loading: true, error: null });
        render(<ConversationList />);
        expect(document.querySelector('.animate-spin')).toBeInTheDocument();
    });

    it('4. در حالت error، پیام خطا نشون داده بشه', () => {
        mockedUseQuery.mockReturnValue({ data: null, loading: false, error: { message: 'err' } });
        render(<ConversationList />);
        expect(screen.getByText('خطا در دریافت چت‌ها')).toBeInTheDocument();
    });

    it('5. اگر لیست خالی باشه، پیام "هنوز هیچ چتی ندارید" نشون داده بشه', () => {
        render(<ConversationList />);
        expect(screen.getByText('هنوز هیچ چتی ندارید.')).toBeInTheDocument();
    });

    it('6. باید چت PRIVATE رو با نام طرف مقابل نمایش بده', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        expect(screen.getByText('سارا')).toBeInTheDocument();
    });

    it('7. باید چت GROUP رو با نام گروه نمایش بده', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makeGroupConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        expect(screen.getByText('گروه دوستان')).toBeInTheDocument();
    });

    it('8. برای GROUP بدون نام، "گروه بدون نام" نشون داده بشه', () => {
        const conv = makeGroupConv({ groupInfo: { name: null, avatar: null } });
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [conv] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        expect(screen.getByText('گروه بدون نام')).toBeInTheDocument();
    });

    it('9. برای PRIVATE بدون کاربر دیگر، "کاربر ناشناس" نشون داده بشه', () => {
        const conv = makePrivateConv({
            participants: [{ id: 'p1', userId: 'user-1', user: makeUser('user-1', 'من') }],
        });
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [conv] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        expect(screen.getByText('کاربر ناشناس')).toBeInTheDocument();
    });

    it('10. باید لینک چت به /messages/{id} باشه', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('href', '/messages/conv-p1');
    });

    it('11. اگر چت فعال باشه (pathname مطابق)، کلاس active اعمال بشه', () => {
        mockedUsePathname.mockReturnValue('/messages/conv-p1');
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        const link = screen.getByRole('link');
        expect(link.className).toContain('bg-primary/10');
    });

    it('12. باید unreadCount رو نشون بده (تا ۹)', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv({ unreadCount: 5 })] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        expect(screen.getByText('5')).toBeInTheDocument();
    });

    it('13. اگر unreadCount > 9 باشه، "9+" نشون داده بشه', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv({ unreadCount: 15 })] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        expect(screen.getByText('9+')).toBeInTheDocument();
    });

    it('14. اگر lastMessage نداشته باشه، "پیام جدید" نشون داده بشه', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv({ lastMessage: null })] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        expect(screen.getByText('پیام جدید')).toBeInTheDocument();
    });

    it('15. اگر lastMessage.type=IMAGE و content نداشته باشه، "🖼️ عکس" نشون داده بشه', () => {
        mockedUseQuery.mockReturnValue({
            data: {
                getConversations: [
                    makePrivateConv({ lastMessage: { content: null, type: 'IMAGE', createdAt: new Date().toISOString() } }),
                ],
            },
            loading: false,
            error: null,
        });
        render(<ConversationList />);
        expect(screen.getByText('🖼️ عکس')).toBeInTheDocument();
    });

    it('16. با کلیک روی دکمه سه‌نقطه، منوی حذف باز بشه', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        expect(screen.getByText('حذف چت')).toBeInTheDocument();
    });

    it('17. با کلیک روی "حذف چت"، ConfirmModal باز بشه', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('حذف چت'));

        expect(screen.getByTestId('confirm-حذف چت')).toBeInTheDocument();
    });

    it('18. با تایید حذف (soft delete)، deleteConversation با hardDelete=false صدا زده بشه', async () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('حذف چت'));
        fireEvent.click(screen.getByText('تایید'));

        await waitFor(() => {
            expect(deleteMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-p1', hardDelete: false },
            });
            expect(toast.success).toHaveBeenCalledWith('چت از لیست شما حذف شد');
        });
    });

    it('19. اگر hardDelete تیک خورده باشه، با hardDelete=true صدا زده بشه و متن موفقیت متفاوت باشه', async () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('حذف چت'));
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByText('تایید'));

        await waitFor(() => {
            expect(deleteMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-p1', hardDelete: true },
            });
            expect(toast.success).toHaveBeenCalledWith('چت برای همه حذف شد');
        });
    });

    it('20. در خطای deleteConversation، toast.error نشون داده بشه', async () => {
        deleteMock.mockRejectedValue(new Error('boom'));
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
            error: null,
        });
        render(<ConversationList />);

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('حذف چت'));
        fireEvent.click(screen.getByText('تایید'));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('boom');
        });
    });
});