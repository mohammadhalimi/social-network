// app/components/chat/__tests__/MemberItem.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemberItem } from '../MemberItem';
import { useMutation } from '@apollo/client/react';
import toast from 'react-hot-toast';

// در بالای فایل تست، chat.queries رو mock کن
jest.mock('@/app/graphql/chat.queries', () => ({
    PROMOTE_TO_ADMIN: { kind: 'PROMOTE' },
    DEMOTE_TO_MEMBER: { kind: 'DEMOTE' },
    REMOVE_MEMBER: { kind: 'REMOVE' },
    TOGGLE_CAN_ADD_MEMBERS: { kind: 'TOGGLE' },
    TRANSFER_OWNERSHIP: { kind: 'TRANSFER' },
}));

jest.mock('next/image', () => ({
    __esModule: true,
    default: (props: any) => <img {...props} />,
}));

jest.mock('react-hot-toast', () => ({
    __esModule: true,
    default: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('@apollo/client/react', () => ({
    useMutation: jest.fn(),
}));

jest.mock('@/app/lib/utils/avatar', () => ({
    getAvatarUrl: jest.fn((url: string) => url),
}));

jest.mock('@/app/components/profile/posts/ConfirmModal', () => ({
    ConfirmModal: ({ isOpen, title, message, onConfirm, onCancel }: any) =>
        isOpen ? (
            <div data-testid={`confirm-${title}`}>
                <p>{message}</p>
                <button onClick={onConfirm}>تایید</button>
                <button onClick={onCancel}>انصراف</button>
            </div>
        ) : null,
}));

const mockedUseMutation = useMutation as unknown as jest.Mock;

const makeParticipant = (overrides: any = {}) => ({
    id: 'part-1',
    userId: 'user-2',
    role: 'MEMBER',
    canAddMembers: false,
    user: {
        id: 'user-2',
        fullName: 'سارا محمدی',
        username: 'sara',
        avatar: null,
    },
    ...overrides,
});

describe('MemberItem', () => {
    let promoteMock: jest.Mock;
    let demoteMock: jest.Mock;
    let removeMock: jest.Mock;
    let toggleCanAddMock: jest.Mock;
    let transferMock: jest.Mock;

    beforeEach(() => {
        jest.clearAllMocks();

        promoteMock = jest.fn().mockResolvedValue({});
        demoteMock = jest.fn().mockResolvedValue({});
        removeMock = jest.fn().mockResolvedValue({});
        toggleCanAddMock = jest.fn().mockResolvedValue({});
        transferMock = jest.fn().mockResolvedValue({});

        mockedUseMutation.mockImplementation((mutation: any) => {
            switch (mutation?.kind) {
                case 'PROMOTE': return [promoteMock];
                case 'DEMOTE': return [demoteMock];
                case 'REMOVE': return [removeMock];
                case 'TOGGLE': return [toggleCanAddMock];
                case 'TRANSFER': return [transferMock];
                default: return [jest.fn()];
            }
        });
    });

    // ==========================================================
    //  Rendering
    // ==========================================================
    it('1. باید نام و username کاربر رو نشون بده', () => {
        render(
            <MemberItem
                participant={makeParticipant() as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        expect(screen.getByText('سارا محمدی')).toBeInTheDocument();
        expect(screen.getByText('@sara')).toBeInTheDocument();
    });

    it('2. اگر avatar داشته باشه، Image رندر بشه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ user: { ...makeParticipant().user, avatar: 'a.jpg' } }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        expect(screen.getByAltText('سارا محمدی')).toBeInTheDocument();
    });

    it('3. اگر avatar نداشته باشه، حرف اول نام نمایش داده بشه', () => {
        render(
            <MemberItem
                participant={makeParticipant() as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        expect(screen.getByText('س')).toBeInTheDocument();
    });

    // ==========================================================
    //  Role badges
    // ==========================================================
    it('4. برای OWNER باید نشان Crown نمایش داده بشه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'OWNER' }) as any}
                conversationId="conv-1"
                currentUserRole="ADMIN"
                currentUserId="user-1"
            />
        );

        expect(screen.getByTitle('مالک')).toBeInTheDocument();
    });

    it('5. برای ADMIN باید نشان Shield نمایش داده بشه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'ADMIN' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        expect(screen.getByTitle('ادمین')).toBeInTheDocument();
    });

    it('6. برای ADMIN وقتی currentUserRole=OWNER باشه، checkbox اجازه افزودن نمایش داده بشه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'ADMIN', canAddMembers: true }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        const checkbox = screen.getByRole('checkbox');
        expect(checkbox).toBeChecked();
    });

    it('7. برای ADMIN وقتی currentUserRole=ADMIN باشه، checkbox اجازه افزودن نمایش داده نشه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'ADMIN' }) as any}
                conversationId="conv-1"
                currentUserRole="ADMIN"
                currentUserId="user-1"
            />
        );

        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    });

    it('8. با تغییر checkbox، toggleCanAdd با مقدار معکوس صدا زده بشه', async () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'ADMIN', canAddMembers: false }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(screen.getByRole('checkbox'));

        await waitFor(() => {
            expect(toggleCanAddMock).toHaveBeenCalledWith({
                variables: {
                    conversationId: 'conv-1',
                    userId: 'user-2',
                    canAddMembers: true,
                },
            });
            expect(toast.success).toHaveBeenCalledWith('اجازه افزودن عضو داده شد');
        });
    });

    it('9. اگر canAddMembers=true باشه، متن success متفاوت باشه', async () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'ADMIN', canAddMembers: true }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(screen.getByRole('checkbox'));

        await waitFor(() => {
            expect(toast.success).toHaveBeenCalledWith('اجازه افزودن عضو لغو شد');
        });
    });

    // ==========================================================
    //  Menu visibility (hasActions)
    // ==========================================================
    it('10. اگه کاربر هیچ اختیاری نداشته باشه، منو نمایش داده نشه', () => {
        // currentUserRole=MEMBER و participant=MEMBER → canRemove=false (چون MEMBER نمی‌تونه حذف کنه)
        render(
            <MemberItem
                participant={makeParticipant({ role: 'MEMBER' }) as any}
                conversationId="conv-1"
                currentUserRole="MEMBER"
                currentUserId="user-1"
            />
        );

        // دکمه MoreVertical نباید باشه
        expect(document.querySelector('.lucide-ellipsis-vertical')).not.toBeInTheDocument();
    });

    it('11. برای خود کاربر (isMe)، منو نمایش داده نشه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ userId: 'user-1', user: { ...makeParticipant().user, id: 'user-1' } }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        expect(document.querySelector('.lucide-ellipsis-vertical')).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Promote / Demote
    // ==========================================================
    it('12. OWNER روی MEMBER → گزینه "ارتقا به ادمین" نمایش داده بشه و کار کنه', async () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'MEMBER' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('ارتقا به ادمین'));

        await waitFor(() => {
            expect(promoteMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1', userId: 'user-2' },
            });
            expect(toast.success).toHaveBeenCalledWith('کاربر به ادمین ارتقا یافت');
        });
    });

    it('13. OWNER روی ADMIN → گزینه "تنزل به عضو" نمایش داده بشه و کار کنه', async () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'ADMIN' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('تنزل به عضو'));

        await waitFor(() => {
            expect(demoteMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1', userId: 'user-2' },
            });
            expect(toast.success).toHaveBeenCalledWith('کاربر به عضو عادی تنزل یافت');
        });
    });

    it('14. در خطای promote، toast.error نشون داده بشه', async () => {
        promoteMock.mockRejectedValue(new Error('fail'));
        render(
            <MemberItem
                participant={makeParticipant({ role: 'MEMBER' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('ارتقا به ادمین'));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('fail');
        });
    });

    // ==========================================================
    //  Remove member
    // ==========================================================
    it('15. OWNER روی MEMBER → گزینه "حذف از گروه" نمایش داده بشه و بعد از تایید حذف انجام بشه', async () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'MEMBER' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('حذف از گروه'));

        // ConfirmModal باز شده
        expect(screen.getByTestId('confirm-حذف عضو')).toBeInTheDocument();

        fireEvent.click(screen.getByText('تایید'));

        await waitFor(() => {
            expect(removeMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1', userId: 'user-2' },
            });
            expect(toast.success).toHaveBeenCalledWith('عضو از گروه حذف شد');
        });
    });

    it('16. ADMIN روی MEMBER → می‌تونه حذف کنه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'MEMBER' }) as any}
                conversationId="conv-1"
                currentUserRole="ADMIN"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        expect(screen.getByText('حذف از گروه')).toBeInTheDocument();
    });

    it('17. ADMIN روی ADMIN دیگه → نمی‌تونه حذف کنه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'ADMIN' }) as any}
                conversationId="conv-1"
                currentUserRole="ADMIN"
                currentUserId="user-1"
            />
        );

        // hasActions باید false باشه → منو نباشه
        expect(document.querySelector('.lucide-ellipsis-vertical')).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Transfer ownership
    // ==========================================================
    it('18. OWNER روی ADMIN → گزینه "انتقال مالکیت" نمایش داده بشه و با تایید انجام بشه', async () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'ADMIN' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('انتقال مالکیت'));

        expect(screen.getByTestId('confirm-انتقال مالکیت گروه')).toBeInTheDocument();
        fireEvent.click(screen.getByText('تایید'));

        await waitFor(() => {
            expect(transferMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1', newOwnerId: 'user-2' },
            });
            expect(toast.success).toHaveBeenCalledWith('مالکیت گروه منتقل شد');
        });
    });

    it('19. OWNER روی MEMBER → گزینه "انتقال مالکیت" نمایش داده نشه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'MEMBER' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        expect(screen.queryByText('انتقال مالکیت')).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Menu close / backdrop
    // ==========================================================
    it('20. با کلیک روی backdrop، منو بسته بشه', () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'MEMBER' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        expect(screen.getByText('حذف از گروه')).toBeInTheDocument();

        // backdrop = div.fixed.inset-0.z-40
        const backdrop = document.querySelector('.fixed.inset-0');
        fireEvent.click(backdrop!);

        expect(screen.queryByText('حذف از گروه')).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Remove confirm cancel
    // ==========================================================
    it('21. با کلیک "انصراف" در ConfirmModal حذف، remove صدا زده نشه', async () => {
        render(
            <MemberItem
                participant={makeParticipant({ role: 'MEMBER' }) as any}
                conversationId="conv-1"
                currentUserRole="OWNER"
                currentUserId="user-1"
            />
        );

        fireEvent.click(document.querySelector('.lucide-ellipsis-vertical')!.closest('button')!);
        fireEvent.click(screen.getByText('حذف از گروه'));

        const cancelBtns = screen.getAllByText('انصراف');
        fireEvent.click(cancelBtns[cancelBtns.length - 1]);

        expect(removeMock).not.toHaveBeenCalled();
    });
});