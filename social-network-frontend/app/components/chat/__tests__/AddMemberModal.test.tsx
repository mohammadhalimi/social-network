// app/components/chat/__tests__/AddMemberModal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AddMemberModal } from '../AddMemberModal';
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
    getAvatarUrl: jest.fn((url: string) => url),
}));

jest.mock('@/app/graphql/user.queries', () => ({
    GET_FOLLOWERS: { kind: 'GET_FOLLOWERS' },
}));

jest.mock('@/app/graphql/chat.queries', () => ({
    ADD_MEMBER: { kind: 'ADD_MEMBER' },
}));

const mockedUseQuery = useQuery as unknown as jest.Mock;
const mockedUseMutation = useMutation as unknown as jest.Mock;
const mockedUseAppSelector = useAppSelector as unknown as jest.Mock;

const makeUser = (id: string, fullName = `User ${id}`, username = `u${id}`, avatar: string | null = null) => ({
    id,
    fullName,
    username,
    avatar,
});

const makeConversation = (participants: any[] = []) => ({
    id: 'conv-1',
    participants,
});

describe('AddMemberModal', () => {
    let addMemberMock: jest.Mock;

    beforeEach(() => {
        jest.clearAllMocks();
        addMemberMock = jest.fn().mockResolvedValue({});
        mockedUseMutation.mockReturnValue([addMemberMock, { loading: false }]);
        mockedUseAppSelector.mockReturnValue({ id: 'user-1' });
        mockedUseQuery.mockReturnValue({
            data: { getFollowers: { users: [] } },
            loading: false,
        });
    });

    it('1. اگر isOpen=false باشه، هیچی رندر نشه', () => {
        const { container } = render(
            <AddMemberModal isOpen={false} onClose={jest.fn()} conversation={makeConversation() as any} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('2. اگر isOpen=true باشه، عنوان و input جستجو رندر بشن', () => {
        render(
            <AddMemberModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );
        expect(screen.getByText('افزودن عضو')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('جستجوی فالوور...')).toBeInTheDocument();
    });

    it('3. با کلیک روی X، onClose صدا زده بشه', () => {
        const onClose = jest.fn();
        render(
            <AddMemberModal isOpen={true} onClose={onClose} conversation={makeConversation() as any} />
        );
        fireEvent.click(document.querySelector('.lucide-x')!.closest('button')!);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('4. در حالت loading، اسپینر نمایش داده بشه', () => {
        mockedUseQuery.mockReturnValue({ data: null, loading: true });
        render(
            <AddMemberModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );
        expect(document.querySelector('.animate-spin')).toBeInTheDocument();
    });

    it('5. اگر لیست فالوور خالی باشه، پیام "هیچ فالووری..." نشون داده بشه', () => {
        render(
            <AddMemberModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );
        expect(screen.getByText('هیچ فالووری برای افزودن پیدا نشد.')).toBeInTheDocument();
    });

    it('6. اعضای موجود در گروه از لیست فالوورها فیلتر بشن', () => {
        mockedUseQuery.mockReturnValue({
            data: {
                getFollowers: {
                    users: [
                        makeUser('user-2', 'سارا'),
                        makeUser('user-3', 'علی'),
                    ],
                },
            },
            loading: false,
        });
        const conv = makeConversation([
            { id: 'p1', userId: 'user-2', user: makeUser('user-2', 'سارا') },
        ]);

        render(<AddMemberModal isOpen={true} onClose={jest.fn()} conversation={conv as any} />);

        expect(screen.queryByText('سارا')).not.toBeInTheDocument();
        expect(screen.getByText('علی')).toBeInTheDocument();
    });

    it('7. فیلتر با searchTerm روی fullName/username کار کنه', () => {
        mockedUseQuery.mockReturnValue({
            data: {
                getFollowers: {
                    users: [
                        makeUser('user-2', 'سارا محمدی', 'sara'),
                        makeUser('user-3', 'علی رضایی', 'ali'),
                    ],
                },
            },
            loading: false,
        });
        render(
            <AddMemberModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        fireEvent.change(screen.getByPlaceholderText('جستجوی فالوور...'), {
            target: { value: 'sara' },
        });

        expect(screen.getByText('سارا محمدی')).toBeInTheDocument();
        expect(screen.queryByText('علی رضایی')).not.toBeInTheDocument();
    });

    it('8. دکمه "افزودن به گروه" در ابتدا غیرفعال باشه', () => {
        render(
            <AddMemberModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );
        expect(screen.getByRole('button', { name: 'افزودن به گروه' })).toBeDisabled();
    });

    it('9. با انتخاب checkbox، دکمه فعال بشه', () => {
        mockedUseQuery.mockReturnValue({
            data: { getFollowers: { users: [makeUser('user-2', 'سارا')] } },
            loading: false,
        });
        render(
            <AddMemberModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByRole('checkbox'));
        expect(screen.getByRole('button', { name: 'افزودن به گروه' })).not.toBeDisabled();
    });

    it('10. با کلیک "افزودن به گروه"، addMember برای هر کاربر انتخاب‌شده صدا زده بشه', async () => {
        mockedUseQuery.mockReturnValue({
            data: {
                getFollowers: {
                    users: [makeUser('user-2', 'سارا'), makeUser('user-3', 'علی')],
                },
            },
            loading: false,
        });
        render(
            <AddMemberModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        const checkboxes = screen.getAllByRole('checkbox');
        fireEvent.click(checkboxes[0]);
        fireEvent.click(checkboxes[1]);
        fireEvent.click(screen.getByRole('button', { name: 'افزودن به گروه' }));

        await waitFor(() => {
            expect(addMemberMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1', userId: 'user-2' },
            });
            expect(addMemberMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1', userId: 'user-3' },
            });
            expect(toast.success).toHaveBeenCalledWith('اعضا با موفقیت اضافه شدند');
        });
    });

    it('11. در خطای addMember، toast.error نشون داده بشه و onClose صدا زده نشه', async () => {
        addMemberMock.mockRejectedValue(new Error('boom'));
        mockedUseQuery.mockReturnValue({
            data: { getFollowers: { users: [makeUser('user-2', 'سارا')] } },
            loading: false,
        });
        const onClose = jest.fn();
        render(
            <AddMemberModal isOpen={true} onClose={onClose} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: 'افزودن به گروه' }));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('boom');
        });
        expect(onClose).not.toHaveBeenCalled();
    });
});