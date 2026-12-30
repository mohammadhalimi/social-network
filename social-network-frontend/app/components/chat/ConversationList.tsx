// app/components/chat/ConversationList.tsx
'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { faIR } from 'date-fns/locale';
import { usePathname } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { useQuery } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import { Loader2, MessageSquare } from 'lucide-react';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import { CreateGroupModal } from './CreateGroupModal';
import { GET_CONVERSATIONS } from '@/app/graphql/chat.queries';


export const ConversationList = () => {
    const currentUser = useAppSelector((state) => state.auth.user);
    const pathname = usePathname();

    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

    const { data, loading, error } = useQuery(GET_CONVERSATIONS, {
        variables: { limit: 20, offset: 0 },
    });

    const conversations = data?.getConversations || [];

    return (
        <div
            className="
            flex
            flex-col
            h-full
            ">
            {/* ✅ هدر لیست چت‌ها با دکمه ساخت گروه */}
            <div
                className="
                flex
                items-center
                justify-between
                p-4
                border-b
                border-border
                bg-card
                ">
                <h1
                    className="
                    text-lg
                    font-bold
                    text-primary
                    ">
                    پیام‌ها
                </h1>
                <button
                    onClick={() => setIsGroupModalOpen(true)}
                    className="
                    p-2
                    bg-primary/10
                    text-primary
                    rounded-xl
                    hover:bg-primary/20
                    transition-colors
                    cursor-pointer
                    "
                    title="ساخت گروه"
                >
                    <Plus size={20} />
                </button>
            </div>

            {/* ✅ لیست چت‌ها (با هندل کردن حالت‌های لودینگ و خالی) */}
            <div
                className="
                flex-1
                overflow-y-auto
                divide-y
                divide-border
                ">
                {loading ? (
                    <div
                        className="
                        flex
                        items-center
                        justify-center
                        py-10
                        ">
                        <Loader2
                            className="
                            w-6
                            h-6
                            text-primary
                            animate-spin
                            "/>
                    </div>
                ) : error ? (
                    <div
                        className="
                        text-center
                        py-10
                        text-red-500
                        text-sm
                        ">
                        خطا در دریافت چت‌ها
                    </div>
                ) : conversations.length === 0 ? (
                    <div
                        className="
                        flex
                        flex-col
                        items-center
                        justify-center
                        py-20
                        text-secondary
                        ">
                        <MessageSquare
                            size={48}
                            className="
                            mb-4
                            opacity-50
                            "/>
                        <p className="text-sm">هنوز هیچ چتی ندارید.</p>
                    </div>
                ) : (
                    conversations.map((conv: any) => {
                        const otherParticipant = conv.participants.find(
                            (p: any) => p.user.id !== currentUser?.id
                        );
                        const displayName = conv.type === 'GROUP'
                            ? conv.groupInfo?.name || 'گروه بدون نام'
                            : otherParticipant?.user.fullName || 'کاربر ناشناس';

                        const avatarUrl = conv.type === 'GROUP'
                            ? getAvatarUrl(conv.groupInfo?.avatar || null)
                            : getAvatarUrl(otherParticipant?.user.avatar || null);

                        const lastMessage = conv.lastMessage;
                        const isActive = pathname === `/messages/${conv.id}`;

                        return (
                            <Link
                                key={conv.id}
                                href={`/messages/${conv.id}`}
                                className={`
                                flex
                                items-center
                                gap-3
                                p-3
                                transition-colors
                                ${isActive ? 'bg-primary/10' : 'hover:bg-border/30'}
                                `}
                            >
                                <div
                                    className="
                                    flex
                                    items-center
                                    justify-center
                                    w-10
                                    h-10
                                    bg-gradient-primary
                                    rounded-full
                                    overflow-hidden
                                    shrink-0
                                    ">
                                    {avatarUrl ? (
                                        <Image
                                            src={avatarUrl}
                                            alt={displayName}
                                            className="
                                            w-full
                                            h-full
                                            object-cover
                                            "
                                            width={40}
                                            height={40}
                                            unoptimized
                                        />
                                    ) : (
                                        <span
                                            className="
                                            text-white
                                            font-bold
                                            text-sm
                                            ">
                                            {displayName[0]}
                                        </span>
                                    )}
                                </div>

                                <div
                                    className="
                                    flex-1
                                    min-w-0
                                    ">
                                    <h3
                                        className="
                                        text-primary
                                        font-semibold
                                        text-sm
                                        truncate
                                        ">
                                        {displayName}
                                    </h3>
                                    <p
                                        className="
                                        text-secondary
                                        text-xs
                                        truncate
                                        ">
                                        {lastMessage?.content || (lastMessage?.type === 'IMAGE' ? '🖼️ عکس' : 'پیام جدید')}
                                    </p>
                                </div>

                                {lastMessage && (
                                    <span
                                        className="
                                        text-[10px]
                                        text-secondary
                                        shrink-0
                                        ">
                                        {formatDistanceToNow(new Date(lastMessage.createdAt), {
                                            addSuffix: true,
                                            locale: faIR,
                                        })}
                                    </span>
                                )}
                                {conv.unreadCount > 0 && (
                                    <span
                                        className="
                                        flex
                                        items-center
                                        justify-center
                                        w-5
                                        h-5
                                        bg-primary
                                        text-white
                                        text-[10px]
                                        font-bold
                                        rounded-full
                                        shrink-0
                                        ">
                                        {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                                    </span>
                                )}
                            </Link>
                        );
                    })
                )}
            </div>

            {/* ✅ مودال ساخت گروه */}
            <CreateGroupModal
                isOpen={isGroupModalOpen}
                onClose={() => setIsGroupModalOpen(false)}
            />
        </div>
    );
};