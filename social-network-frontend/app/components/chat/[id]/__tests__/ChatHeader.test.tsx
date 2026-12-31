// app/components/chat/[id]/__tests__/ChatHeader.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { ChatHeader } from '../ChatHeader';

const defaultProps = {
    displayName: 'علی رضایی',
    isOnline: false,
    isGroup: false,
    isPrivate: true,
    showMenu: false,
    onMenuToggle: jest.fn(),
    onBack: jest.fn(),
    onGroupInfoClick: jest.fn(),
    onBlockClick: jest.fn(),
};

describe('ChatHeader', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    // ==========================================================
    //  Rendering basics
    // ==========================================================
    it('1. باید displayName رو نشون بده', () => {
        render(<ChatHeader {...defaultProps} />);
        expect(screen.getByText('علی رضایی')).toBeInTheDocument();
    });

    it('2. باید دکمه back رو رندر کنه و با کلیک onBack صدا زده بشه', () => {
        render(<ChatHeader {...defaultProps} />);
        const buttons = screen.getAllByRole('button');
        fireEvent.click(buttons[0]); // اولین دکمه back هست
        expect(defaultProps.onBack).toHaveBeenCalledTimes(1);
    });

    // ==========================================================
    //  Status text (private)
    // ==========================================================
    it('3. در چت پرایوت و آنلاین باید "آنلاین" نشون بده', () => {
        render(<ChatHeader {...defaultProps} isOnline={true} />);
        expect(screen.getByText('آنلاین')).toBeInTheDocument();
    });

    it('4. در چت پرایوت و آفلاین باید "آخرین بازدید اخیراً" نشون بده', () => {
        render(<ChatHeader {...defaultProps} isOnline={false} />);
        expect(screen.getByText('آخرین بازدید اخیراً')).toBeInTheDocument();
    });

    // ==========================================================
    //  Typing indicator
    // ==========================================================
    it('5. در چت پرایوت وقتی typingUsers وجود داره باید "در حال تایپ..." نشون بده', () => {
        render(
            <ChatHeader
                {...defaultProps}
                typingUsers={[{ id: 'u1', fullName: 'علی' }]}
            />
        );
        expect(screen.getByText('در حال تایپ...')).toBeInTheDocument();
    });

    it('6. در گروه وقتی typingUsers وجود داره باید اسم‌ها رو با "در حال تایپ..." نشون بده', () => {
        render(
            <ChatHeader
                {...defaultProps}
                isGroup={true}
                isPrivate={false}
                typingUsers={[
                    { id: 'u1', fullName: 'علی' },
                    { id: 'u2', fullName: 'سارا' },
                ]}
            />
        );
        expect(screen.getByText('علی، سارا در حال تایپ...')).toBeInTheDocument();
    });

    // ==========================================================
    //  Group status
    // ==========================================================
    it('7. در گروه بدون typing باید تعداد اعضا رو نشون بده', () => {
        render(
            <ChatHeader
                {...defaultProps}
                isGroup={true}
                isPrivate={false}
                participantsCount={5}
            />
        );
        expect(screen.getByText('5 عضو')).toBeInTheDocument();
    });

    it('8. در گروه بدون participantsCount باید "0 عضو" نشون بده', () => {
        render(
            <ChatHeader
                {...defaultProps}
                isGroup={true}
                isPrivate={false}
            />
        );
        expect(screen.getByText('0 عضو')).toBeInTheDocument();
    });

    // ==========================================================
    //  Group info click
    // ==========================================================
    it('9. در گروه با کلیک روی نام، onGroupInfoClick صدا زده بشه', () => {
        render(
            <ChatHeader
                {...defaultProps}
                isGroup={true}
                isPrivate={false}
            />
        );
        fireEvent.click(screen.getByText('علی رضایی'));
        expect(defaultProps.onGroupInfoClick).toHaveBeenCalledTimes(1);
    });

    it('10. در پرایوت با کلیک روی نام، onGroupInfoClick صدا زده نشه', () => {
        render(<ChatHeader {...defaultProps} />);
        fireEvent.click(screen.getByText('علی رضایی'));
        expect(defaultProps.onGroupInfoClick).not.toHaveBeenCalled();
    });

    // ==========================================================
    //  Private menu
    // ==========================================================
    it('11. در پرایوت دکمه منو رندر بشه و با کلیک onMenuToggle صدا زده بشه', () => {
        render(<ChatHeader {...defaultProps} />);
        // دکمه‌ها: back + menu
        const buttons = screen.getAllByRole('button');
        fireEvent.click(buttons[1]);
        expect(defaultProps.onMenuToggle).toHaveBeenCalledTimes(1);
    });

    it('12. در پرایوت وقتی showMenu=true باشه، گزینه بلاک کردن نمایش داده بشه', () => {
        render(<ChatHeader {...defaultProps} showMenu={true} />);
        expect(screen.getByText('بلاک کردن')).toBeInTheDocument();
    });

    it('13. با کلیک روی "بلاک کردن"، onBlockClick صدا زده بشه', () => {
        render(<ChatHeader {...defaultProps} showMenu={true} />);
        fireEvent.click(screen.getByText('بلاک کردن'));
        expect(defaultProps.onBlockClick).toHaveBeenCalledTimes(1);
    });

    it('14. در پرایوت وقتی showMenu=false باشه، گزینه بلاک کردن نمایش داده نشه', () => {
        render(<ChatHeader {...defaultProps} showMenu={false} />);
        expect(screen.queryByText('بلاک کردن')).not.toBeInTheDocument();
    });

    it('15. در گروه منو (سه‌نقطه) و بلاک کردن نمایش داده نشه', () => {
        render(
            <ChatHeader
                {...defaultProps}
                isGroup={true}
                isPrivate={false}
                showMenu={true}
            />
        );
        expect(screen.queryByText('بلاک کردن')).not.toBeInTheDocument();
        // فقط دکمه back باید باشه
        expect(screen.getAllByRole('button')).toHaveLength(1);
    });
});