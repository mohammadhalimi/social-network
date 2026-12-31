// app/messages/__tests__/page.test.tsx
import { render, screen } from '@testing-library/react';
import MessagesPage from '../page';

describe('MessagesPage', () => {
    it('1. باید پیام راهنما "یک چت را انتخاب کنید تا شروع کنید" رندر بشه', () => {
        render(<MessagesPage />);
        expect(screen.getByText('یک چت را انتخاب کنید تا شروع کنید')).toBeInTheDocument();
    });

    it('2. باید آیکون MessageSquare رندر بشه', () => {
        const { container } = render(<MessagesPage />);
        expect(container.querySelector('.lucide-message-square')).toBeInTheDocument();
    });
});