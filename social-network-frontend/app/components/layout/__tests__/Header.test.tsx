// app/components/layout/__tests__/Header.test.tsx
'use client';

import { render, screen, fireEvent } from '@testing-library/react';
import { Header } from '../Header';
import { useQuery } from '@apollo/client/react';
const mockPush = jest.fn();

jest.mock('next/navigation', () => ({
    useRouter: () => ({ push: mockPush }),
}));
const mockUsePathname = jest.fn();
jest.mock('next/navigation', () => ({
    usePathname: () => mockUsePathname(),
}));

jest.mock('@apollo/client/react', () => ({
    useQuery: jest.fn(),
}));

const mockDispatch = jest.fn();
let mockAuthState: any = { user: null };
let mockUiState: any = { isMobileMenuOpen: false };

jest.mock('@/app/redux/hooks', () => ({
    useAppDispatch: () => mockDispatch,
    useAppSelector: (selector: any) => selector({ auth: mockAuthState, ui: mockUiState }),
}));

jest.mock('@/app/redux/uiSlice', () => ({
    toggleMobileMenu: () => ({ type: 'TOGGLE_MOBILE_MENU' }),
}));

jest.mock('@/app/lib/utils/avatar', () => ({
    getAvatarUrl: (avatar: string | null) => avatar,
}));

jest.mock('next/image', () => ({
    __esModule: true,
    default: ({ src, alt }: any) => <img src={src} alt={alt} />,
}));

jest.mock('next/link', () => ({
    __esModule: true,
    default: ({ children, href, ...props }: any) => (
        <a href={href} {...props}>
            {children}
        </a>
    ),
}));

jest.mock('../../notification/NotificationBell', () => ({
    NotificationBell: () => <div data-testid="notification-bell">Bell</div>,
}));

const mockedUseQuery = useQuery as unknown as jest.Mock;

describe('Header', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUsePathname.mockReturnValue('/');
        mockAuthState = { user: null };
        mockUiState = { isMobileMenuOpen: false };
        mockedUseQuery.mockReturnValue({ data: { getConversations: [] } });
    });

    // ================================================================
    // Auth pages
    // ================================================================
    describe('when on auth pages', () => {
        it('does NOT render header on /auth/login', () => {
            mockUsePathname.mockReturnValue('/auth/login');
            const { container } = render(<Header />);
            expect(container.firstChild).toBeNull();
        });

        it('does NOT render header on /auth/register', () => {
            mockUsePathname.mockReturnValue('/auth/register');
            const { container } = render(<Header />);
            expect(container.firstChild).toBeNull();
        });
    });

    // ================================================================
    // Guest (no user)
    // ================================================================
    describe('when user is not logged in', () => {
        it('renders login/register button', () => {
            render(<Header />);
            const loginLink = screen.getByRole('link', { name: /ورود \/ ثبت‌نام/ });
            expect(loginLink).toHaveAttribute('href', '/auth/login');
        });

        it('does NOT render NotificationBell', () => {
            render(<Header />);
            expect(screen.queryByTestId('notification-bell')).not.toBeInTheDocument();
        });

        it('does NOT render profile link', () => {
            render(<Header />);
            expect(screen.queryByRole('link', { name: /profile/i })).not.toBeInTheDocument();
        });

        it('does NOT render mobile menu button', () => {
            render(<Header />);
            expect(screen.queryByLabelText(/منوی موبایل/i)).not.toBeInTheDocument();
        });

        it('does NOT render navigation icons (Home/Search/Messages)', () => {
            render(<Header />);
            expect(screen.queryByLabelText('خانه')).not.toBeInTheDocument();
            expect(screen.queryByLabelText('جستجو')).not.toBeInTheDocument();
            expect(screen.queryByLabelText('پیام‌ها')).not.toBeInTheDocument();
        });
    });

    // ================================================================
    // Logged in user
    // ================================================================
    describe('when user is logged in', () => {
        beforeEach(() => {
            mockAuthState = {
                user: { id: 'user-1', fullName: 'علی رضایی', avatar: null },
            };
        });

        it('renders NotificationBell', () => {
            render(<Header />);
            expect(screen.getByTestId('notification-bell')).toBeInTheDocument();
        });

        it('renders profile link with first letter when no avatar', () => {
            render(<Header />);
            const profileLink = screen.getByRole('link', { name: 'ع' });
            expect(profileLink).toHaveAttribute('href', '/profile');
            expect(profileLink).toHaveTextContent('ع');
        });

        it('renders avatar image when avatar exists', () => {
            mockAuthState = {
                user: { id: 'user-1', fullName: 'علی رضایی', avatar: '/uploads/avatar.jpg' },
            };
            render(<Header />);
            expect(screen.getByAltText('علی رضایی')).toHaveAttribute('src', '/uploads/avatar.jpg');
        });

        it('renders Home, Search and Messages navigation links', () => {
            render(<Header />);
            expect(screen.getByRole('link', { name: 'خانه' })).toHaveAttribute('href', '/');
            expect(screen.getByRole('link', { name: 'جستجو' })).toHaveAttribute('href', '/search');
            expect(screen.getByRole('link', { name: 'پیام‌ها' })).toHaveAttribute('href', '/messages');
        });

        it('highlights active Home link', () => {
            mockUsePathname.mockReturnValue('/');
            render(<Header />);
            expect(screen.getByRole('link', { name: 'خانه' }).className).toContain('text-primary');
        });

        it('highlights active Search link', () => {
            mockUsePathname.mockReturnValue('/search');
            render(<Header />);
            expect(screen.getByRole('link', { name: 'جستجو' }).className).toContain('text-primary');
        });

        it('highlights active Messages link', () => {
            mockUsePathname.mockReturnValue('/messages');
            render(<Header />);
            expect(screen.getByRole('link', { name: 'پیام‌ها' }).className).toContain('text-primary');
        });
    });

    // ================================================================
    // Messages unread badge (total from conversations)
    // ================================================================
    describe('messages unread badge', () => {
        beforeEach(() => {
            mockAuthState = {
                user: { id: 'user-1', fullName: 'علی رضایی', avatar: null },
            };
        });

        it('does NOT show badge when totalUnreadCount = 0', () => {
            mockedUseQuery.mockReturnValue({
                data: { getConversations: [{ unreadCount: 0 }, { unreadCount: 0 }] },
            });
            render(<Header />);
            const msgLink = screen.getByRole('link', { name: 'پیام‌ها' });
            expect(msgLink.querySelector('span')).toBeNull();
        });

        it('sums unreadCount across conversations and shows exact number (<=9)', () => {
            mockedUseQuery.mockReturnValue({
                data: { getConversations: [{ unreadCount: 2 }, { unreadCount: 3 }] },
            });
            render(<Header />);
            expect(screen.getByText('5')).toBeInTheDocument();
        });

        it('shows 9+ when totalUnreadCount > 9', () => {
            mockedUseQuery.mockReturnValue({
                data: { getConversations: [{ unreadCount: 7 }, { unreadCount: 5 }] },
            });
            render(<Header />);
            expect(screen.getByText('9+')).toBeInTheDocument();
        });

        it('handles null/undefined conversations gracefully', () => {
            mockedUseQuery.mockReturnValue({ data: undefined });
            render(<Header />);
            expect(screen.queryByText('9+')).not.toBeInTheDocument();
            expect(screen.getByRole('link', { name: 'پیام‌ها' })).toBeInTheDocument();
        });

        it('calls useQuery with limit 100, offset 0', () => {
            render(<Header />);
            expect(mockedUseQuery).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({ variables: { limit: 100, offset: 0 } })
            );
        });
    });

    // ================================================================
    // Mobile menu button
    // ================================================================
    describe('mobile menu button', () => {
        beforeEach(() => {
            mockAuthState = {
                user: { id: 'user-1', fullName: 'علی رضایی', avatar: null },
            };
        });

        it('renders mobile menu button when on /profile', () => {
            mockUsePathname.mockReturnValue('/profile');
            render(<Header />);
            expect(screen.getByLabelText(/منوی موبایل/i)).toBeInTheDocument();
        });

        it('does NOT render mobile menu button when NOT on /profile', () => {
            mockUsePathname.mockReturnValue('/');
            render(<Header />);
            expect(screen.queryByLabelText(/منوی موبایل/i)).not.toBeInTheDocument();
        });

        it('does NOT render mobile menu button when user is null', () => {
            mockAuthState = { user: null };
            mockUsePathname.mockReturnValue('/profile');
            render(<Header />);
            expect(screen.queryByLabelText(/منوی موبایل/i)).not.toBeInTheDocument();
        });

        it('shows Menu icon when mobile menu is closed', () => {
            mockUsePathname.mockReturnValue('/profile');
            mockUiState = { isMobileMenuOpen: false };
            render(<Header />);
            const svg = screen.getByLabelText(/منوی موبایل/i).querySelector('svg');
            expect(svg).toHaveClass('lucide-menu');
        });

        it('shows X icon when mobile menu is open', () => {
            mockUsePathname.mockReturnValue('/profile');
            mockUiState = { isMobileMenuOpen: true };
            render(<Header />);
            const svg = screen.getByLabelText(/منوی موبایل/i).querySelector('svg');
            expect(svg).toHaveClass('lucide-x');
        });

        it('dispatches toggleMobileMenu on click', () => {
            mockUsePathname.mockReturnValue('/profile');
            render(<Header />);
            fireEvent.click(screen.getByLabelText(/منوی موبایل/i));
            expect(mockDispatch).toHaveBeenCalledWith({ type: 'TOGGLE_MOBILE_MENU' });
        });
    });

    // ================================================================
    // Home link (logo)
    // ================================================================
    describe('home link (logo)', () => {
        it('links to /', () => {
            render(<Header />);
            const homeLink = screen.getByRole('link', { name: /پنل کاربری/i });
            expect(homeLink).toHaveAttribute('href', '/');
        });
    });
});