// app/components/chat/MessageList.tsx
'use client';

import { useEffect, useRef } from 'react';
import { MessageBubble } from './MessageBubble';
import { IMessage } from '@/app/graphql/chat.queries';

interface MessageListProps {
    messages: IMessage[];
    currentUserId?: string;
    onEdit?: (message: IMessage) => void;
    onDelete?: (message: IMessage) => void;
    onReply?: (message: IMessage) => void;
    onJumpToReply?: (messageId: string) => void;
    onForward?: (message: IMessage) => void;
}

export const MessageList = ({ 
    messages,
    currentUserId,
    onEdit,
    onDelete,
    onReply,
    onJumpToReply,
    onForward }: MessageListProps) => {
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
                    senderName={msg.sender.fullName}
                    isMine={msg.sender.id === currentUserId}
                    onEdit={onEdit}
                    senderAvatar={msg.sender.avatar}
                    onDelete={onDelete}
                    onReply={onReply}
                    onJumpToReply={onJumpToReply}
                    onForward={onForward}
                />
            ))}
            <div ref={bottomRef} />
        </div>
    );
};