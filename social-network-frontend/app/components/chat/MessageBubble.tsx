// app/components/chat/MessageBubble.tsx
'use client';

import Image from 'next/image';
import { useState } from 'react';
import { format } from 'date-fns';
import { AudioPlayer } from './AudioPlayer';
import { IMessage } from '@/app/graphql/chat.queries';
import { MoreVertical, Edit2, Trash2, Paperclip, Reply, Forward } from 'lucide-react';
import { getAvatarUrl } from '@/app/lib/utils/avatar';

interface MessageBubbleProps {
    message: IMessage;
    isMine: boolean;
    senderName?: string;
    senderAvatar?: string | null;
    onEdit?: (message: IMessage) => void;
    onDelete?: (message: IMessage) => void;
    onReply?: (message: IMessage) => void;
    onJumpToReply?: (messageId: string) => void;
    onForward?: (message: IMessage) => void;
}

export const MessageBubble = ({
    message,
    isMine,
    senderName,
    senderAvatar,
    onEdit, onDelete,
    onReply,
    onJumpToReply,
    onForward }: MessageBubbleProps) => {
    const [showMenu, setShowMenu] = useState(false);

    if (message.isDeleted) {
        return (
            <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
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
console.log('MessageBubble:', message.type, 'forwardedFrom:', message.forwardedFrom);

    return (
        <div id={`message-${message.id}`} className={`flex ${isMine ? 'justify-end' : 'justify-start'} group gap-2 transition-colors duration-300`}>
            {/* ✅ آواتار فرستنده (فقط برای پیام‌های دیگران) */}
            {!isMine && (
                <div
                    className="
                    w-8
                    h-8
                    rounded-full
                    bg-gradient-primary
                    flex
                    items-center
                    justify-center
                    overflow-hidden
                    shrink-0
                    mt-1
                    ">
                    {senderAvatar ? (
                        <Image
                            src={getAvatarUrl(senderAvatar)!}
                            alt={senderName || 'کاربر'}
                            width={32}
                            height={32}
                            className="w-full h-full object-cover"
                            unoptimized
                        />
                    ) : (
                        <span className="text-white font-bold text-xs">
                            {senderName?.[0] || '👤'}
                        </span>
                    )}
                </div>
            )}

            {/* ✅ منوی عملیات (برای همه پیام‌ها، ولی گزینه‌ها بر اساس isMine) */}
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
                        {/* ویرایش: فقط برای پیام‌های متنی خودم */}
                        {isMine && message.type === 'TEXT' && (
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

                        {/* ریپلای: برای همه پیام‌ها (چه خودم چه طرف مقابل) */}
                        <button
                            onClick={() => { onReply?.(message); setShowMenu(false); }}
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
                            <Reply size={14} /> ریپلای
                        </button>

                        {/* حذف: فقط برای پیام‌های خودم */}
                        {isMine && (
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
                        )}
                        <button
                            onClick={() => { onForward?.(message); setShowMenu(false); }}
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
                            <Forward size={14} /> فوروارد
                        </button>
                    </div>
                )}
            </div>

            <div
                className={`
                max-w-[80%]
                sm:max-w-[60%]
                px-4
                py-2
                rounded-2xl
                text-sm
                ${isMine
                        ? 'bg-primary text-white rounded-be-none'
                        : 'bg-card border border-border text-primary rounded-bs-none'
                    }
                `}
            >
                {/* ✅ اسم فرستنده (فقط تو گروه‌ها) */}
                {!isMine && senderName && (
                    <span className="text-xs font-semibold text-primary/80 mb-1 block">
                        {senderName}
                    </span>
                )}
                {message.forwardedFrom && (
                    <span className="text-xs text-secondary mb-1 block">
                        فوروارد شده از {message.forwardedFrom.fullName}
                    </span>
                )}
                {/* ✅ نمایش پیام ریپلای‌شده */}
                {message.replyTo && (
                    <div
                        onClick={() => onJumpToReply?.(message.replyTo!.id)}
                        className={`
                        mb-2
                        p-2
                        rounded-lg
                        border-r-2
                        text-xs
                        cursor-pointer
                        ${isMine
                                ? 'bg-black/20 border-white/40 text-white/80'
                                : 'bg-primary/10 border-primary text-primary/80'
                            }
                    `}
                    >
                        <span className="font-semibold block mb-0.5">
                            {message.replyTo.sender.fullName}
                        </span>
                        <span className="line-clamp-2">
                            {message.replyTo.content || '📎 فایل'}
                        </span>
                    </div>
                )}

                {/* محتوا */}
                {message.type === 'TEXT' && <p>{message.content}</p>}

                {/* ✅ عکس */}
                {message.type === 'IMAGE' && message.mediaUrl && (
                    <Image
                        src={message.mediaUrl}
                        alt="عکس"
                        width={200}
                        height={200}
                        className="rounded-lg"
                        unoptimized
                    />
                )}

                {/* ✅ ویدیو */}
                {message.type === 'VIDEO' && message.mediaUrl && (
                    <video
                        src={message.mediaUrl}
                        controls
                        className="rounded-lg max-w-full"
                    />
                )}

                {/* ✅ آهنگ */}
                {message.type === 'AUDIO' && message.mediaUrl && (
                    <div className="flex flex-col gap-1 w-full min-w-50">
                        <span className="text-sm font-medium truncate">{message.content || 'آهنگ'}</span>
                        <AudioPlayer src={message.mediaUrl} isMine={isMine} />
                    </div>
                )}

                {/* ✅ فایل */}
                {message.type === 'FILE' && message.mediaUrl && (
                    <a
                        href={message.mediaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`
                        flex
                        items-center
                        gap-2
                        p-2
                        rounded-lg
                        transition-colors
                        ${isMine
                                ? 'bg-black/20 text-white hover:bg-black/30'
                                : 'bg-primary/10 text-primary hover:bg-primary/20'}
                        `}
                    >
                        <Paperclip size={16} className="shrink-0" />
                        <span className="truncate text-sm">{message.content || 'دانلود فایل'}</span>
                    </a>
                )}

                {/* ✅ ویس */}
                {message.type === 'VOICE' && message.mediaUrl && (
                    <div className="w-full">
                        <AudioPlayer src={message.mediaUrl} isMine={isMine} />
                    </div>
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