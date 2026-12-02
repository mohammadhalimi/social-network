// app/components/chat/MessageList.tsx
'use client';

import { useEffect, useRef } from 'react';
import { IMessage } from '@/app/graphql/chat.queries';
import { MessageBubble } from './MessageBubble';

interface MessageListProps {
    messages: IMessage[];
    currentUserId?: string;
    onEdit?: (message: IMessage) => void;
    onDelete?: (message: IMessage) => void;
}

export const MessageList = ({ messages, currentUserId, onEdit, onDelete }: MessageListProps) => {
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
                <MessageBubble
                    key={msg.id}
                    message={msg}
                    isMine={msg.sender.id === currentUserId}
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            ))}
            <div ref={bottomRef} />
        </div>
    );
};