// app/messages/page.tsx
'use client';

import { MessageSquare } from 'lucide-react';

export default function MessagesPage() {
    return (
        <div
            className="
            flex
            flex-col
            items-center
            justify-center
            h-full
            text-secondary
            ">
            <MessageSquare
                size={64}
                className="
                mb-4
                opacity-30
                "/>
            <p className="text-lg">یک چت را انتخاب کنید تا شروع کنید</p>
        </div>
    );
}