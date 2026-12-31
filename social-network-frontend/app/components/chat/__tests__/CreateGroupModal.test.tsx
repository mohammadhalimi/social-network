// app/components/chat/__tests__/CreateGroupModal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CreateGroupModal } from '../CreateGroupModal';
import { useQuery, useMutation } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

jest.mock('next/image', () => ({
    __esModule: true,
    default: ({ src, alt }: any) => <img src={src} alt={alt} />,
}));

jest.mock('next/navigation', () => ({
    useRouter: jest.fn(),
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
    CREATE_GROUP: { kind: 'CREATE_GROUP' },
    GET_CONVERSATIONS: { kind: 'GET_CONVERSATIONS' },
}));

const mockedUseQuery = useQuery as unknown as jest.Mock;
const mockedUseMutation = useMutation as unknown as jest.Mock;
const mockedUseAppSelector = useAppSelector as unknown as jest.Mock;
const mockedUseRouter = useRouter as unknown as jest.Mock;

const makeUser = (id: string, fullName = `User ${id}`, username = `u${id}`, avatar: string | null = null) => ({
    id,
    fullName,
    username,
    avatar,
});

describe('CreateGroupModal', () => {
    let createGroupMock: jest.Mock;
    let pushMock: jest.Mock;

    beforeEach(() => {
        jest.clearAllMocks();
        createGroupMock = jest.fn().mockResolvedValue({
            data: { createGroup: { success: true, conversation: { id: 'conv-new' } } },
        });
        mockedUseMutation.mockReturnValue([createGroupMock, { loading: false }]);
        mockedUseAppSelector.mockReturnValue({ id: 'user-1' });
        mockedUseRouter.mockReturnValue({ push: (pushMock = jest.fn()) });
        mockedUseQuery.mockReturnValue({
            data: { getFollowers: { users: [] } },
            loading: false,
        });
    });

    it('1. اگر isOpen=false باشه، هیچی رندر نشه', () => {
        const { container } = render(<CreateGroupModal isOpen={false} onClose={jest.fn()} />);
        expect(container.firstChild).toBeNull();
    });

    it('2. اگر isOpen=true باشه، عنوان و inputها و دکمه رندر بشن', () => {
        render(<CreateGroupModal isOpen={true} onClose={jest.fn()} />);
        expect(screen.getByText('ساخت گروه جدید')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('نام گروه')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('توضیحات (اختیاری)')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('جستجوی فالوور...')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'ساخت گروه' })).toBeInTheDocument();
    });

    it('3. با کلیک روی X، onClose صدا زده بشه', () => {
        const onClose = jest.fn();
        render(<CreateGroupModal isOpen={true} onClose={onClose} />);
        fireEvent.click(document.querySelector('.lucide-x')!.closest('button')!);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('4. دکمه "ساخت گروه" در ابتدا غیرفعال باشه', () => {
        render(<CreateGroupModal isOpen={true} onClose={jest.fn()} />);
        expect(screen.getByRole('button', { name: 'ساخت گروه' })).toBeDisabled();
    });

    it('5. با پر کردن نام ولی بدون انتخاب عضو، دکمه همچنان غیرفعال باشه', () => {
        render(<CreateGroupModal isOpen={true} onClose={jest.fn()} />);
        fireEvent.change(screen.getByPlaceholderText('نام گروه'), {
            target: { value: 'گروه من' },
        });
        expect(screen.getByRole('button', { name: 'ساخت گروه' })).toBeDisabled();
    });

    it('6. با نام و انتخاب عضو، دکمه فعال بشه', () => {
        mockedUseQuery.mockReturnValue({
            data: { getFollowers: { users: [makeUser('user-2', 'سارا')] } },
            loading: false,
        });
        render(<CreateGroupModal isOpen={true} onClose={jest.fn()} />);

        fireEvent.change(screen.getByPlaceholderText('نام گروه'), {
            target: { value: 'گروه من' },
        });
        fireEvent.click(screen.getByRole('checkbox'));

        expect(screen.getByRole('button', { name: 'ساخت گروه' })).not.toBeDisabled();
    });

    it('7. در حالت loading فالوورها، اسپینر نمایش داده بشه', () => {
        mockedUseQuery.mockReturnValue({ data: null, loading: true });
        render(<CreateGroupModal isOpen={true} onClose={jest.fn()} />);
        expect(document.querySelector('.animate-spin')).toBeInTheDocument();
    });

    it('8. فیلتر با searchTerm کار کنه', () => {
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
        render(<CreateGroupModal isOpen={true} onClose={jest.fn()} />);

        fireEvent.change(screen.getByPlaceholderText('جستجوی فالوور...'), {
            target: { value: 'sara' },
        });

        expect(screen.getByText('سارا محمدی')).toBeInTheDocument();
        expect(screen.queryByText('علی رضایی')).not.toBeInTheDocument();
    });

    it('9. ساخت گروه موفق: mutation صدا زده بشه، toast.success، onClose و router.push', async () => {
        mockedUseQuery.mockReturnValue({
            data: { getFollowers: { users: [makeUser('user-2', 'سارا')] } },
            loading: false,
        });
        const onClose = jest.fn();
        render(<CreateGroupModal isOpen={true} onClose={onClose} />);

        fireEvent.change(screen.getByPlaceholderText('نام گروه'), {
            target: { value: 'گروه من' },
        });
        fireEvent.change(screen.getByPlaceholderText('توضیحات (اختیاری)'), {
            target: { value: 'توضیح' },
        });
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: 'ساخت گروه' }));

        await waitFor(() => {
            expect(createGroupMock).toHaveBeenCalledWith({
                variables: {
                    name: 'گروه من',
                    description: 'توضیح',
                    memberIds: ['user-2'],
                },
            });
            expect(toast.success).toHaveBeenCalledWith('گروه ساخته شد');
            expect(onClose).toHaveBeenCalled();
            expect(pushMock).toHaveBeenCalledWith('/messages/conv-new');
        });
    });

    it('10. اگر پاسخ createGroup success نباشه، toast.error نشون داده بشه', async () => {
        createGroupMock.mockResolvedValue({
            data: { createGroup: { success: false, message: 'نام تکراری' } },
        });
        mockedUseQuery.mockReturnValue({
            data: { getFollowers: { users: [makeUser('user-2', 'سارا')] } },
            loading: false,
        });
        render(<CreateGroupModal isOpen={true} onClose={jest.fn()} />);

        fireEvent.change(screen.getByPlaceholderText('نام گروه'), {
            target: { value: 'گروه من' },
        });
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: 'ساخت گروه' }));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('نام تکراری');
        });
    });

    it('11. در خطای mutation، toast.error نشون داده بشه', async () => {
        createGroupMock.mockRejectedValue(new Error('boom'));
        mockedUseQuery.mockReturnValue({
            data: { getFollowers: { users: [makeUser('user-2', 'سارا')] } },
            loading: false,
        });
        render(<CreateGroupModal isOpen={true} onClose={jest.fn()} />);

        fireEvent.change(screen.getByPlaceholderText('نام گروه'), {
            target: { value: 'گروه من' },
        });
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: 'ساخت گروه' }));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('boom');
        });
    });
});