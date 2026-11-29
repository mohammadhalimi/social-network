// app/components/chat/MessageBubble.tsx
'use client';

import { IMessage } from '@/app/graphql/chat.queries';
import { format } from 'date-fns';
import Image from 'next/image';

interface MessageBubbleProps {
    message: IMessage;
    isMine: boolean;
}

export const MessageBubble = ({ message, isMine }: MessageBubbleProps) => {
    if (message.isDeleted) {
        return (
            <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                <div className="px-4 py-2 rounded-2xl bg-border text-secondary text-sm italic">این پیام حذف شده است</div>
            </div>
        );
    }

    return (
        <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
            <div
                className={`
                max-w-[80%] sm:max-w-[60%] px-4 py-2 rounded-2xl text-sm
                ${isMine ? 'bg-primary text-white rounded-br-none' : 'bg-card border border-border text-primary rounded-bl-none'}
                `}
            >
                {/* محتوا بر اساس نوع */}
                {message.type === 'TEXT' && <p>{message.content}</p>}
                {message.type === 'IMAGE' && message.mediaUrl && (
                    <Image src={message.mediaUrl} alt="عکس" width={200} height={200} className="rounded-lg" unoptimized />
                )}
                {/* ✅ بعداً ویدیو و ویس رو هم اضافه می‌کنیم */}

                <div className={`flex items-center gap-2 mt-1 text-[10px] ${isMine ? 'text-white/70' : 'text-secondary'}`}>
                    <span>{format(new Date(message.createdAt), 'HH:mm')}</span>
                    {message.isEdited && <span>(ویرایش شده)</span>}
                </div>
            </div>
        </div>
    );
};