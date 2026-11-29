// app/components/chat/MessageList.tsx
'use client';

import { useEffect, useRef } from 'react';
import { IMessage } from '@/app/graphql/chat.queries';
import { MessageBubble } from './MessageBubble';
import { Loader2 } from 'lucide-react';

interface MessageListProps {
    messages: IMessage[];
    currentUserId?: string;
}

export const MessageList = ({ messages, currentUserId }: MessageListProps) => {
    const bottomRef = useRef<HTMLDivElement>(null);

    // ✅ اسکرول خودکار به پایین وقتی پیام جدید میاد
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    if (messages.length === 0) {
        return <div className="text-center text-secondary py-10 text-sm">هنوز پیامی ارسال نشده. اولین پیام رو بفرست!</div>;
    }

    return (
        <div className="space-y-4 max-w-3xl mx-auto">
            {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} isMine={msg.sender.id === currentUserId} />
            ))}
            <div ref={bottomRef} />
        </div>
    );
};