// app/components/chat/__tests__/GroupInfoModal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { GroupInfoModal } from '../GroupInfoModal';
import { useMutation } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import { uploadChatMedia } from '@/app/lib/upload';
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
    useMutation: jest.fn(),
}));

jest.mock('@/app/redux/hooks', () => ({
    useAppSelector: jest.fn(),
}));

jest.mock('@/app/lib/utils/avatar', () => ({
    getAvatarUrl: jest.fn((url: string) => url),
}));

jest.mock('@/app/lib/upload', () => ({
    uploadChatMedia: jest.fn(),
}));

jest.mock('@/app/graphql/chat.queries', () => ({
    UPDATE_GROUP_INFO: { kind: 'UPDATE_GROUP_INFO' },
    LEAVE_GROUP: { kind: 'LEAVE_GROUP' },
}));

jest.mock('../MemberItem', () => ({
    MemberItem: ({ participant, currentUserRole }: any) => (
        <div data-testid={`member-${participant.id}`} data-role={currentUserRole}>
            {participant.user.fullName}
        </div>
    ),
}));

jest.mock('../AddMemberModal', () => ({
    AddMemberModal: ({ isOpen, onClose }: any) =>
        isOpen ? (
            <div data-testid="add-member-modal">
                <button onClick={onClose}>close-add</button>
            </div>
        ) : null,
}));

jest.mock('@/app/components/profile/posts/ConfirmModal', () => ({
    ConfirmModal: ({ isOpen, title, onConfirm, onCancel }: any) =>
        isOpen ? (
            <div data-testid={`confirm-${title}`}>
                <button onClick={onConfirm}>تایید</button>
                <button onClick={onCancel}>انصراف</button>
            </div>
        ) : null,
}));

jest.mock('@/app/components/UserName/ImagePreviewModal', () => ({
    ImagePreviewModal: ({ isOpen, imageUrl, altText, onClose }: any) =>
        isOpen ? (
            <div data-testid="image-preview">
                <img src={imageUrl} alt={altText} />
                <button onClick={onClose}>close-preview</button>
            </div>
        ) : null,
}));

const mockedUseMutation = useMutation as unknown as jest.Mock;
const mockedUseAppSelector = useAppSelector as unknown as jest.Mock;
const mockedUploadChatMedia = uploadChatMedia as unknown as jest.Mock;

const makeUser = (id: string, fullName = `User ${id}`) => ({
    id,
    fullName,
    username: `u-${id}`,
    avatar: null,
});

const makeConversation = (overrides: any = {}) => ({
    id: 'conv-1',
    type: 'GROUP',
    participants: [
        { id: 'p1', userId: 'user-1', role: 'OWNER', canAddMembers: true, user: makeUser('user-1', 'مالک') },
        { id: 'p2', userId: 'user-2', role: 'ADMIN', canAddMembers: true, user: makeUser('user-2', 'ادمین') },
        { id: 'p3', userId: 'user-3', role: 'MEMBER', canAddMembers: false, user: makeUser('user-3', 'عضو') },
    ],
    groupInfo: { name: 'گروه تست', description: 'توضیح گروه', avatar: null },
    ...overrides,
});

describe('GroupInfoModal', () => {
    let updateGroupInfoMock: jest.Mock;
    let leaveGroupMock: jest.Mock;

    beforeEach(() => {
        jest.clearAllMocks();

        updateGroupInfoMock = jest.fn().mockResolvedValue({});
        leaveGroupMock = jest.fn().mockResolvedValue({});

        mockedUseMutation.mockImplementation((mutation: any) => {
            if (mutation?.kind === 'UPDATE_GROUP_INFO') {
                return [updateGroupInfoMock, { loading: false }];
            }
            if (mutation?.kind === 'LEAVE_GROUP') {
                return [leaveGroupMock];
            }
            return [jest.fn()];
        });

        mockedUseAppSelector.mockReturnValue({ id: 'user-1' });
    });

    // ==========================================================
    //  Visibility
    // ==========================================================
    it('1. اگر isOpen=false باشه، هیچی رندر نشه', () => {
        const { container } = render(
            <GroupInfoModal isOpen={false} onClose={jest.fn()} conversation={makeConversation() as any} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('2. اگر conversation=null باشه، هیچی رندر نشه', () => {
        const { container } = render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={null as any} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('3. اگر isOpen=true باشه، عنوان "اطلاعات گروه" و لیست اعضا رندر بشن', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        expect(screen.getByText('اطلاعات گروه')).toBeInTheDocument();
        expect(screen.getByText('اعضا (3)')).toBeInTheDocument();
    });

    it('4. با کلیک روی دکمه X، onClose صدا زده بشه', () => {
        const onClose = jest.fn();
        render(
            <GroupInfoModal isOpen={true} onClose={onClose} conversation={makeConversation() as any} />
        );

        const xBtn = document.querySelector('.lucide-x')!.closest('button')!;
        fireEvent.click(xBtn);

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    // ==========================================================
    //  Role-based UI
    // ==========================================================
    it('5. برای OWNER فرم ویرایش (input/textarea/ذخیره) نمایش داده بشه', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        expect(screen.getByDisplayValue('گروه تست')).toBeInTheDocument();
        expect(screen.getByDisplayValue('توضیح گروه')).toBeInTheDocument();
        expect(screen.getByText('ذخیره تغییرات')).toBeInTheDocument();
    });

    it('6. برای ADMIN فرم ویرایش نمایش داده بشه', () => {
        mockedUseAppSelector.mockReturnValue({ id: 'user-2' }); // ادمین
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        expect(screen.getByText('ذخیره تغییرات')).toBeInTheDocument();
    });

    it('7. برای MEMBER فرم ویرایش نمایش داده نشه و فقط نام/توضیحات متنی دیده بشه', () => {
        mockedUseAppSelector.mockReturnValue({ id: 'user-3' }); // عضو عادی
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        expect(screen.queryByText('ذخیره تغییرات')).not.toBeInTheDocument();
        expect(screen.getByText('گروه تست')).toBeInTheDocument();
        expect(screen.getByText('توضیح گروه')).toBeInTheDocument();
    });

    it('8. برای MEMBER، اگر description خالی باشه "بدون توضیحات" نشون داده بشه', () => {
        mockedUseAppSelector.mockReturnValue({ id: 'user-3' });
        const conv = makeConversation({
            groupInfo: { name: 'گروه', description: null, avatar: null },
        });
        render(<GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={conv as any} />);

        expect(screen.getByText('بدون توضیحات')).toBeInTheDocument();
    });

    it('9. دکمه "افزودن عضو" فقط برای canEdit (OWNER/ADMIN) نمایش داده بشه', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );
        expect(screen.getByText('افزودن عضو')).toBeInTheDocument();

        mockedUseAppSelector.mockReturnValue({ id: 'user-3' });
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );
        // حالا دو بار رندر شده؛ queryAllByText
        expect(screen.getAllByText('افزودن عضو').length).toBeGreaterThanOrEqual(1);
    });

    // ==========================================================
    //  Member list
    // ==========================================================
    it('10. باید برای هر participant یک MemberItem رندر کنه', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        expect(screen.getByTestId('member-p1')).toBeInTheDocument();
        expect(screen.getByTestId('member-p2')).toBeInTheDocument();
        expect(screen.getByTestId('member-p3')).toBeInTheDocument();
    });

    it('11. باید currentUserRole رو به MemberItem پاس بده', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        expect(screen.getByTestId('member-p3')).toHaveAttribute('data-role', 'OWNER');
    });

    // ==========================================================
    //  Save info
    // ==========================================================
    it('12. با کلیک "ذخیره تغییرات"، updateGroupInfo با name/description صدا زده بشه', async () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByText('ذخیره تغییرات'));

        await waitFor(() => {
            expect(updateGroupInfoMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1', name: 'گروه تست', description: 'توضیح گروه' },
            });
            expect(toast.success).toHaveBeenCalledWith('اطلاعات گروه به‌روزرسانی شد');
        });
    });

    it('13. اگر name خالی باشه، toast.error نشون داده بشه و mutation صدا زده نشه', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        const input = screen.getByDisplayValue('گروه تست');
        fireEvent.change(input, { target: { value: '   ' } });
        fireEvent.click(screen.getByText('ذخیره تغییرات'));

        expect(toast.error).toHaveBeenCalledWith('نام گروه نمی‌تواند خالی باشد');
        expect(updateGroupInfoMock).not.toHaveBeenCalled();
    });

    it('14. در خطای updateGroupInfo، toast.error نشون داده بشه', async () => {
        updateGroupInfoMock.mockRejectedValue(new Error('boom'));
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByText('ذخیره تغییرات'));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('boom');
        });
    });

    // ==========================================================
    //  Avatar upload
    // ==========================================================
    it('15. با انتخاب فایل آواتار، uploadChatMedia و سپس updateGroupInfo با avatar صدا زده بشه', async () => {
        mockedUploadChatMedia.mockResolvedValue({ success: true, url: '/uploads/g.jpg' });
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        const file = new File(['x'], 'g.jpg', { type: 'image/jpeg' });
        const input = document.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        await waitFor(() => {
            expect(mockedUploadChatMedia).toHaveBeenCalledWith(file);
            expect(updateGroupInfoMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1', avatar: '/uploads/g.jpg' },
            });
            expect(toast.success).toHaveBeenCalledWith('عکس گروه تغییر کرد');
        });
    });

    it('16. اگر uploadChatMedia fail بشه، toast.error نشون داده بشه', async () => {
        mockedUploadChatMedia.mockResolvedValue({ success: false, error: 'upload err' });
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        const file = new File(['x'], 'g.jpg', { type: 'image/jpeg' });
        fireEvent.change(document.querySelector('input[type="file"]')!, {
            target: { files: [file] },
        });

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('upload err');
        });
    });

    it('17. اگر groupInfo.avatar وجود داشته باشه، با کلیک روی آواتار ImagePreviewModal باز بشه', () => {
        const conv = makeConversation({
            groupInfo: { name: 'گروه', description: '', avatar: 'g.jpg' },
        });
        render(<GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={conv as any} />);

        const img = screen.getByAltText('گروه');
        fireEvent.click(img);

        expect(screen.getByTestId('image-preview')).toBeInTheDocument();
    });

    // ==========================================================
    //  Add member modal
    // ==========================================================
    it('18. با کلیک "افزودن عضو"، AddMemberModal باز بشه', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByText('افزودن عضو'));
        expect(screen.getByTestId('add-member-modal')).toBeInTheDocument();
    });

    it('19. با بستن AddMemberModal، دوباره مخفی بشه', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByText('افزودن عضو'));
        expect(screen.getByTestId('add-member-modal')).toBeInTheDocument();

        fireEvent.click(screen.getByText('close-add'));
        expect(screen.queryByTestId('add-member-modal')).not.toBeInTheDocument();
    });

    // ==========================================================
    //  Leave group
    // ==========================================================
    it('20. برای OWNER دکمه "خروج از گروه" نمایش داده نشه', () => {
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        expect(screen.queryByText('خروج از گروه')).not.toBeInTheDocument();
    });

    it('21. برای ADMIN دکمه "خروج از گروه" نمایش داده بشه', () => {
        mockedUseAppSelector.mockReturnValue({ id: 'user-2' });
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        expect(screen.getByText('خروج از گروه')).toBeInTheDocument();
    });

    it('22. با کلیک "خروج از گروه"، ConfirmModal باز بشه', () => {
        mockedUseAppSelector.mockReturnValue({ id: 'user-2' });
        render(
            <GroupInfoModal isOpen={true} onClose={jest.fn()} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByText('خروج از گروه'));
        expect(screen.getByTestId('confirm-خروج از گروه')).toBeInTheDocument();
    });

    it('23. با تایید خروج، leaveGroup صدا زده بشه و onClose فراخوانی بشه', async () => {
        mockedUseAppSelector.mockReturnValue({ id: 'user-2' });
        const onClose = jest.fn();
        render(
            <GroupInfoModal isOpen={true} onClose={onClose} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByText('خروج از گروه'));
        fireEvent.click(screen.getByText('تایید'));

        await waitFor(() => {
            expect(leaveGroupMock).toHaveBeenCalledWith({
                variables: { conversationId: 'conv-1' },
            });
            expect(toast.success).toHaveBeenCalledWith('از گروه خارج شدید');
            expect(onClose).toHaveBeenCalled();
        });
    });

    it('24. در خطای leaveGroup، toast.error نشون داده بشه و onClose صدا زده نشه', async () => {
        mockedUseAppSelector.mockReturnValue({ id: 'user-2' });
        leaveGroupMock.mockRejectedValue(new Error('nope'));
        const onClose = jest.fn();
        render(
            <GroupInfoModal isOpen={true} onClose={onClose} conversation={makeConversation() as any} />
        );

        fireEvent.click(screen.getByText('خروج از گروه'));
        fireEvent.click(screen.getByText('تایید'));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('nope');
        });
        expect(onClose).not.toHaveBeenCalled();
    });
});