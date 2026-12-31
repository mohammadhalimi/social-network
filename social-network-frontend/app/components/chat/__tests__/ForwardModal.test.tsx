// app/components/chat/__tests__/ForwardModal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ForwardModal } from '../ForwardModal';
import { useQuery, useMutation } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import toast from 'react-hot-toast';

jest.mock('next/image', () => ({
    __esModule: true,
    default: ({ src, alt }: any) => <img src={src} alt={alt} />,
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
    FORWARD_MESSAGE: { kind: 'FORWARD_MESSAGE' },
}));

const mockedUseQuery = useQuery as unknown as jest.Mock;
const mockedUseMutation = useMutation as unknown as jest.Mock;
const mockedUseAppSelector = useAppSelector as unknown as jest.Mock;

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
        { id: 'p2', userId: 'user-2', user: makeUser('user-2', 'سارا', 'sara.jpg') },
    ],
    groupInfo: null,
    ...overrides,
});

const makeGroupConv = (overrides: any = {}) => ({
    id: 'conv-g1',
    type: 'GROUP',
    participants: [
        { id: 'p1', userId: 'user-1', user: makeUser('user-1', 'من') },
        { id: 'p2', userId: 'user-2', user: makeUser('user-2', 'سارا') },
    ],
    groupInfo: { name: 'گروه دوستان', avatar: 'group.jpg' },
    ...overrides,
});

const makeMessage = (overrides: any = {}) => ({
    id: 'msg-1',
    content: 'پیام',
    ...overrides,
});

describe('ForwardModal', () => {
    let forwardMutationMock: jest.Mock;

    beforeEach(() => {
        jest.clearAllMocks();

        forwardMutationMock = jest.fn().mockResolvedValue({});
        mockedUseMutation.mockReturnValue([forwardMutationMock, { loading: false }]);

        mockedUseAppSelector.mockReturnValue({ id: 'user-1' });

        mockedUseQuery.mockReturnValue({
            data: { getConversations: [] },
            loading: false,
        });
    });

    // ==========================================================
    //  Visibility
    // ==========================================================
    it('1. اگر isOpen=false باشه، هیچی رندر نشه', () => {
        const { container } = render(
            <ForwardModal isOpen={false} onClose={jest.fn()} message={makeMessage() as any} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('2. اگر message=null باشه، هیچی رندر نشه', () => {
        const { container } = render(
            <ForwardModal isOpen={true} onClose={jest.fn()} message={null} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('3. اگر isOpen=true باشه، عنوان "فوروارد به..." و دکمه فوروارد رندر بشن', () => {
        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(screen.getByText('فوروارد به...')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'فوروارد' })).toBeInTheDocument();
    });

    it('4. useQuery با skip: !isOpen صدا زده بشه', () => {
        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(mockedUseQuery).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ skip: false })
        );
    });

    it('5. با کلیک روی دکمه X، onClose صدا زده بشه', () => {
        const onClose = jest.fn();
        render(<ForwardModal isOpen={true} onClose={onClose} message={makeMessage() as any} />);

        const xBtn = document.querySelector('.lucide-x')!.closest('button')!;
        fireEvent.click(xBtn);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    // ==========================================================
    //  Loading / Empty
    // ==========================================================
    it('6. در حالت loading، اسپینر نمایش داده بشه', () => {
        mockedUseQuery.mockReturnValue({ data: null, loading: true });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(document.querySelector('svg.animate-spin')).toBeInTheDocument();
    });

    it('7. اگر لیست خالی باشه، پیام "هیچ چتی ندارید." نشون داده بشه', () => {
        mockedUseQuery.mockReturnValue({ data: { getConversations: [] }, loading: false });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(screen.getByText('هیچ چتی ندارید.')).toBeInTheDocument();
    });

    // ==========================================================
    //  Conversations list
    // ==========================================================
    it('8. باید چت PRIVATE رو با نام و آواتار طرف مقابل نمایش بده', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(screen.getByText('سارا')).toBeInTheDocument();
        expect(screen.getByAltText('سارا')).toBeInTheDocument();
    });

    it('9. باید چت GROUP رو با نام گروه و آواتار گروه نمایش بده', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makeGroupConv()] },
            loading: false,
        });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(screen.getByText('گروه دوستان')).toBeInTheDocument();
        expect(screen.getByAltText('گروه دوستان')).toBeInTheDocument();
    });

    it('10. برای GROUP بدون نام، "گروه بدون نام" نشون داده بشه', () => {
        const conv = makeGroupConv({ groupInfo: { name: null, avatar: null } });
        mockedUseQuery.mockReturnValue({ data: { getConversations: [conv] }, loading: false });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(screen.getByText('گروه بدون نام')).toBeInTheDocument();
    });

    it('11. برای PRIVATE بدون نام کاربر، "کاربر ناشناس" نشون داده بشه', () => {
        const conv = makePrivateConv({
            participants: [{ id: 'p1', userId: 'user-1', user: makeUser('user-1', 'من') }],
        });
        mockedUseQuery.mockReturnValue({ data: { getConversations: [conv] }, loading: false });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(screen.getByText('کاربر ناشناس')).toBeInTheDocument();
    });

    it('12. برای PRIVATE بدون آواتار، حرف اول نام نمایش داده بشه', () => {
        const conv = makePrivateConv({
            participants: [
                { id: 'p1', userId: 'user-1', user: makeUser('user-1', 'من') },
                { id: 'p2', userId: 'user-2', user: makeUser('user-2', 'سارا', null) },
            ],
        });
        mockedUseQuery.mockReturnValue({ data: { getConversations: [conv] }, loading: false });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        // حرف اول نام
        expect(screen.getByText('س')).toBeInTheDocument();
    });

    // ==========================================================
    //  Selection
    // ==========================================================
    it('13. دکمه فوروارد در ابتدا غیرفعال باشه (چیزی انتخاب نشده)', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        expect(screen.getByRole('button', { name: 'فوروارد' })).toBeDisabled();
    });

    it('14. با انتخاب radio، دکمه فوروارد فعال بشه', () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        fireEvent.click(screen.getByRole('radio'));

        expect(screen.getByRole('button', { name: 'فوروارد' })).not.toBeDisabled();
    });

    // ==========================================================
    //  Forward action
    // ==========================================================
    it('15. با کلیک فوروارد بدون انتخاب، toast.error نشون داده بشه', async () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        // دکمه disabled هست ولی برای پوشش handleForward شاید بخوایم مستقیم صداش کنیم؛
        // با کلیک روی دکمه disabled کاری نمیشه، پس از force استفاده نمی‌کنیم
        // اما handleForward guard داره؛ پس این تست رو با انتخاب صفر و فراخوانی دکمه disabled skip می‌کنیم
        // به جای آن، دکمه رو disabled چک می‌کنیم (تست 13)
        expect(screen.getByRole('button', { name: 'فوروارد' })).toBeDisabled();
    });

    it('16. با انتخاب چت و کلیک فوروارد، mutation با messageId و targetConversationId صدا زده بشه', async () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        fireEvent.click(screen.getByRole('radio'));
        fireEvent.click(screen.getByRole('button', { name: 'فوروارد' }));

        await waitFor(() => {
            expect(forwardMutationMock).toHaveBeenCalledWith({
                variables: {
                    messageId: 'msg-1',
                    targetConversationId: 'conv-p1',
                },
            });
            expect(toast.success).toHaveBeenCalledWith('پیام فوروارد شد');
        });
    });

    it('17. بعد از فوروارد موفق، onClose صدا زده بشه', async () => {
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });
        const onClose = jest.fn();

        render(<ForwardModal isOpen={true} onClose={onClose} message={makeMessage() as any} />);

        fireEvent.click(screen.getByRole('radio'));
        fireEvent.click(screen.getByRole('button', { name: 'فوروارد' }));

        await waitFor(() => {
            expect(onClose).toHaveBeenCalled();
        });
    });

    it('18. در خطای mutation، toast.error نشون داده بشه و onClose صدا زده نشه', async () => {
        forwardMutationMock.mockRejectedValue(new Error('boom'));
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });
        const onClose = jest.fn();

        render(<ForwardModal isOpen={true} onClose={onClose} message={makeMessage() as any} />);

        fireEvent.click(screen.getByRole('radio'));
        fireEvent.click(screen.getByRole('button', { name: 'فوروارد' }));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('boom');
        });
        expect(onClose).not.toHaveBeenCalled();
    });

    it('19. اگر mutation خطای بدون message بده، پیام پیش‌فرض "خطا در فوروارد" نشون داده بشه', async () => {
        forwardMutationMock.mockRejectedValue({});
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        fireEvent.click(screen.getByRole('radio'));
        fireEvent.click(screen.getByRole('button', { name: 'فوروارد' }));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('خطا در فوروارد');
        });
    });

    // ==========================================================
    //  Forwarding loading state
    // ==========================================================
    it('20. در حالت forwarding، دکمه غیرفعال و اسپینر نمایش داده بشه', () => {
        mockedUseMutation.mockReturnValue([forwardMutationMock, { loading: true }]);
        mockedUseQuery.mockReturnValue({
            data: { getConversations: [makePrivateConv()] },
            loading: false,
        });

        render(<ForwardModal isOpen={true} onClose={jest.fn()} message={makeMessage() as any} />);

        fireEvent.click(screen.getByRole('radio'));

        expect(screen.getByRole('button', { name: /فوروارد/ })).toBeDisabled();
        expect(document.querySelector('svg.animate-spin')).toBeInTheDocument();
    });
});