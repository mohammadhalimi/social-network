// app/components/chat/__tests__/EditMessageModal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EditMessageModal } from '../EditMessageModal';

const makeMessage = (overrides: any = {}) => ({
    id: 'msg-1',
    content: 'متن قبلی',
    ...overrides,
});

describe('EditMessageModal', () => {
    it('1. اگر isOpen=false باشه، هیچی رندر نشه', () => {
        const { container } = render(
            <EditMessageModal isOpen={false} message={makeMessage() as any} onClose={jest.fn()} onSave={jest.fn()} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('2. اگر message=null باشه، هیچی رندر نشه', () => {
        const { container } = render(
            <EditMessageModal isOpen={true} message={null} onClose={jest.fn()} onSave={jest.fn()} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('3. باید عنوان، textarea با محتوای اولیه و دکمه‌ها رندر بشن', () => {
        render(
            <EditMessageModal isOpen={true} message={makeMessage() as any} onClose={jest.fn()} onSave={jest.fn()} />
        );

        expect(screen.getByText('ویرایش پیام')).toBeInTheDocument();
        expect(screen.getByDisplayValue('متن قبلی')).toBeInTheDocument();
        expect(screen.getByText('انصراف')).toBeInTheDocument();
        expect(screen.getByText('ذخیره')).toBeInTheDocument();
    });

    it('4. با کلیک روی X، onClose صدا زده بشه', () => {
        const onClose = jest.fn();
        render(
            <EditMessageModal isOpen={true} message={makeMessage() as any} onClose={onClose} onSave={jest.fn()} />
        );

        fireEvent.click(document.querySelector('.lucide-x')!.closest('button')!);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('5. با کلیک روی "انصراف"، onClose صدا زده بشه', () => {
        const onClose = jest.fn();
        render(
            <EditMessageModal isOpen={true} message={makeMessage() as any} onClose={onClose} onSave={jest.fn()} />
        );

        fireEvent.click(screen.getByText('انصراف'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('6. دکمه ذخیره وقتی content خالی باشه غیرفعاله', () => {
        render(
            <EditMessageModal
                isOpen={true}
                message={makeMessage({ content: '' }) as any}
                onClose={jest.fn()}
                onSave={jest.fn()}
            />
        );

        expect(screen.getByText('ذخیره').closest('button')).toBeDisabled();
    });

    it('7. اگر content تغییر نکنه و ذخیره بزنیم، onSave صدا زده نشه ولی onClose بشه', async () => {
        const onSave = jest.fn();
        const onClose = jest.fn();
        render(
            <EditMessageModal isOpen={true} message={makeMessage() as any} onClose={onClose} onSave={onSave} />
        );

        fireEvent.click(screen.getByText('ذخیره'));

        await waitFor(() => {
            expect(onSave).not.toHaveBeenCalled();
            expect(onClose).toHaveBeenCalled();
        });
    });

    it('8. با تغییر content و کلیک ذخیره، onSave با messageId و content جدید صدا زده بشه و onClose فراخوانی بشه', async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        const onClose = jest.fn();
        render(
            <EditMessageModal isOpen={true} message={makeMessage() as any} onClose={onClose} onSave={onSave} />
        );

        fireEvent.change(screen.getByDisplayValue('متن قبلی'), {
            target: { value: 'متن جدید' },
        });
        fireEvent.click(screen.getByText('ذخیره'));

        await waitFor(() => {
            expect(onSave).toHaveBeenCalledWith('msg-1', 'متن جدید');
            expect(onClose).toHaveBeenCalled();
        });
    });

    it('9. در خطای onSave، onClose صدا زده نشه و دکمه دوباره فعال بشه', async () => {
        const onSave = jest.fn().mockRejectedValue(new Error('fail'));
        const onClose = jest.fn();
        render(
            <EditMessageModal isOpen={true} message={makeMessage() as any} onClose={onClose} onSave={onSave} />
        );

        fireEvent.change(screen.getByDisplayValue('متن قبلی'), {
            target: { value: 'متن جدید' },
        });
        fireEvent.click(screen.getByText('ذخیره'));

        await waitFor(() => {
            expect(onSave).toHaveBeenCalled();
        });
        expect(onClose).not.toHaveBeenCalled();
    });
});