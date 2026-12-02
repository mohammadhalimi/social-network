// app/messages/layout.tsx
'use client';

import { usePathname } from 'next/navigation';
import { ConversationList } from '@/app/components/chat/ConversationList';

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isChatOpen = pathname !== '/messages';

    return (
        <div
            className="
            flex
            h-[calc(100vh-64px)]
            lg:h-screen
            bg-background
            overflow-hidden
        ">
            <div
                className={`
                w-full
                lg:w-80
                lg:border-l
                lg:border-border
                shrink-0
                flex
                flex-col
                ${isChatOpen ? 'hidden lg:flex' : 'flex'}`}
            >
                <ConversationList />
            </div>

            {/* ستون سمت چپ: اتاق چت */}
            <div className={`
                flex-1
                flex
                flex-col
                ${!isChatOpen ? 'hidden lg:flex' : 'flex'}`}>
                {children}
            </div>
        </div>
    );
}