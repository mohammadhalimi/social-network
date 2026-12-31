// app/components/chat/__tests__/GlobalListeners.test.tsx
import { render } from '@testing-library/react';
import GlobalListeners from '../GlobalListeners';
import { useGlobalChatListener } from '@/app/hooks/useGlobalChatListener';

jest.mock('@/app/hooks/useGlobalChatListener', () => ({
    useGlobalChatListener: jest.fn(),
}));

const mockedUseGlobalChatListener = useGlobalChatListener as unknown as jest.Mock;

describe('GlobalListeners', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('1. باید useGlobalChatListener رو صدا بزنه', () => {
        render(<GlobalListeners />);
        expect(mockedUseGlobalChatListener).toHaveBeenCalledTimes(1);
    });

    it('2. باید هیچ چیزی رندر نکنه (null)', () => {
        const { container } = render(<GlobalListeners />);
        expect(container.firstChild).toBeNull();
    });
});