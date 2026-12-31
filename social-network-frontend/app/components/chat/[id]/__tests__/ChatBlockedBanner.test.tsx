// app/components/chat/[id]/__tests__/ChatBlockedBanner.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { ChatBlockedBanner } from '../ChatBlockedBanner';

describe('ChatBlockedBanner', () => {
    // ==========================================================
    //  isBlockedByMe = true
    // ==========================================================
    it('1. اگر isBlockedByMe=true باشه، پیام "شما این کاربر را بلاک کرده‌اید" نشون داده بشه', () => {
        render(<ChatBlockedBanner isBlockedByMe={true} />);
        expect(screen.getByText('شما این کاربر را بلاک کرده‌اید.')).toBeInTheDocument();
    });

    it('2. اگر isBlockedByMe=true باشه، دکمه "آنبلاک کردن" رندر بشه', () => {
        render(<ChatBlockedBanner isBlockedByMe={true} />);
        expect(screen.getByRole('button', { name: 'آنبلاک کردن' })).toBeInTheDocument();
    });

    it('3. با کلیک روی "آنبلاک کردن"، onUnblock صدا زده بشه', () => {
        const onUnblock = jest.fn();
        render(<ChatBlockedBanner isBlockedByMe={true} onUnblock={onUnblock} />);

        fireEvent.click(screen.getByRole('button', { name: 'آنبلاک کردن' }));

        expect(onUnblock).toHaveBeenCalledTimes(1);
    });

    it('4. اگر isBlockedByMe=true باشه، پیام "این کاربر شما را بلاک کرده" نمایش داده نشه', () => {
        render(<ChatBlockedBanner isBlockedByMe={true} />);
        expect(screen.queryByText(/این کاربر شما را بلاک کرده است/)).not.toBeInTheDocument();
    });

    // ==========================================================
    //  isBlockedByMe = false
    // ==========================================================
    it('5. اگر isBlockedByMe=false باشه، پیام "این کاربر شما را بلاک کرده است" نشون داده بشه', () => {
        render(<ChatBlockedBanner isBlockedByMe={false} />);
        expect(screen.getByText(/این کاربر شما را بلاک کرده است/)).toBeInTheDocument();
    });

    it('6. اگر isBlockedByMe=false باشه، دکمه "آنبلاک کردن" رندر نشه', () => {
        render(<ChatBlockedBanner isBlockedByMe={false} />);
        expect(screen.queryByRole('button', { name: 'آنبلاک کردن' })).not.toBeInTheDocument();
    });

    it('7. اگر isBlockedByMe=false باشه، پیام "شما این کاربر را بلاک کرده‌اید" نمایش داده نشه', () => {
        render(<ChatBlockedBanner isBlockedByMe={false} />);
        expect(screen.queryByText('شما این کاربر را بلاک کرده‌اید.')).not.toBeInTheDocument();
    });
});