// app/components/chat/MessageBubble.tsx
'use client';

import Image from 'next/image';
import { useState } from 'react';
import { format } from 'date-fns';
import { IMessage } from '@/app/graphql/chat.queries';
import { MoreVertical, Edit2, Trash2 } from 'lucide-react';

interface MessageBubbleProps {
    message: IMessage;
    isMine: boolean;
    onEdit?: (message: IMessage) => void;
    onDelete?: (message: IMessage) => void;
}

export const MessageBubble = ({ message, isMine, onEdit, onDelete }: MessageBubbleProps) => {
    const [showMenu, setShowMenu] = useState(false);

    if (message.isDeleted) {
        return (
            <div
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                <div
                    className="
                    px-4
                    py-2
                    rounded-2xl
                    bg-border
                    text-secondary
                    text-sm
                    italic
                ">
                    این پیام حذف شده است
                </div>
            </div>
        );
    }

    return (
        <div
            className={`flex ${isMine ? 'justify-end' : 'justify-start'} group`}>
            {/* منوی عملیات (فقط برای پیام‌های خودم) */}
            {isMine && (
                <div
                    className="
                relative
                flex
                items-center
                mr-1
                ">
                    <button
                        onClick={() => setShowMenu(!showMenu)}
                        className="
                        p-1
                        text-secondary
                        hover:text-primary
                        transition-opacity
                        lg:opacity-0
                        lg:group-hover:opacity-100
                        ">
                        <MoreVertical size={16} />
                    </button>
                    {showMenu && (
                        <div
                            className="
                        absolute
                        top-full
                        right-0
                        mb-1
                        bg-card
                        border
                        border-border
                        shadow-lg
                        rounded-lg
                        py-1
                        z-50
                        min-w-30
                        ">
                            {message.type === 'TEXT' && (
                                <button
                                    onClick={() => { onEdit?.(message); setShowMenu(false); }}
                                    className="
                                    flex
                                    items-center
                                    gap-2
                                    px-4
                                    py-2
                                    text-sm
                                    text-primary
                                    hover:bg-border/50
                                    w-full
                                    text-right
                                    ">
                                    <Edit2 size={14} /> ویرایش
                                </button>
                            )}
                            <button
                                onClick={() => { onDelete?.(message); setShowMenu(false); }}
                                className="
                                flex
                                items-center
                                gap-2
                                px-4
                                py-2
                                text-sm
                                text-red-500
                                hover:bg-red-500/10
                                w-full
                                text-right
                                ">
                                <Trash2 size={14} /> حذف
                            </button>
                        </div>
                    )}
                </div>
            )}

            <div
                className={`
                max-w-[80%]
                sm:max-w-[60%]
                px-4
                py-2
                rounded-2xl
                text-sm
                ${isMine
                        ?
                        'bg-primary text-white rounded-br-none' :
                        'bg-card border border-border text-primary rounded-bl-none'
                    }
                `}
            >
                {/* محتوا */}
                {message.type === 'TEXT' && <p>{message.content}</p>}
                {message.type === 'IMAGE' && message.mediaUrl && (
                    <Image src={message.mediaUrl} alt="عکس" width={200} height={200} className="rounded-lg" unoptimized />
                )}

                <div
                    className={`flex items-center gap-2 mt-1 text-[10px] ${isMine ? 'text-white/70' : 'text-secondary'}`}>
                    <span>{format(new Date(message.createdAt), 'HH:mm')}</span>
                    {message.isEdited && <span>(ویرایش شده)</span>}
                </div>
            </div>
        </div>
    );
};