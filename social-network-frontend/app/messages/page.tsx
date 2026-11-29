// app/messages/page.tsx
'use client';

import { useQuery } from '@apollo/client/react';
import { GET_CONVERSATIONS } from '@/app/graphql/chat.queries';
import { Loader2, MessageSquare } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { faIR } from 'date-fns/locale';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import Image from 'next/image';
import Link from 'next/link';
import { useAppSelector } from '@/app/redux/hooks';

export default function MessagesPage() {
    const currentUser = useAppSelector((state) => state.auth.user);
    const { data, loading, error } = useQuery(GET_CONVERSATIONS, {
        variables: { limit: 20, offset: 0 },
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-20 text-red-500">
                خطا در دریافت چت‌ها
            </div>
        );
    }

    const conversations = data?.getConversations || [];

    return (
        <div className="max-w-2xl mx-auto p-4">
            <h1 className="text-xl font-bold text-primary mb-6">پیام‌ها</h1>

            {conversations.length === 0 ? (
                <div className="text-center py-20 text-secondary">
                    <MessageSquare size={48} className="mx-auto mb-4 opacity-50" />
                    <p>هنوز هیچ چتی ندارید.</p>
                </div>
            ) : (
                <div className="bg-card border border-border rounded-2xl overflow-hidden divide-y divide-border">
                    {conversations.map((conv) => {
                        // نام نمایشی (اسم گروه یا اسم کاربر دیگر)
                        const otherParticipant = conv.participants.find(p => p.user.id !== currentUser?.id); // بعداً با user خودم پر می‌کنیم
                        const displayName = conv.type === 'GROUP'
                            ? conv.groupInfo?.name || 'گروه بدون نام'
                            : otherParticipant?.user.fullName || 'کاربر ناشناس';

                        const avatarUrl = conv.type === 'GROUP'
                            ? getAvatarUrl(conv.groupInfo?.avatar || null)
                            : getAvatarUrl(otherParticipant?.user.avatar || null);

                        const lastMessage = conv.lastMessage;

                        return (
                            <Link
                                key={conv.id}
                                href={`/messages/${conv.id}`}
                                className="flex items-center gap-3 p-4 hover:bg-border/30 transition-colors"
                            >
                                <div className="w-12 h-12 rounded-full bg-gradient-primary flex items-center justify-center overflow-hidden flex-shrink-0">
                                    {avatarUrl ? (
                                        <Image src={avatarUrl} alt={displayName} className="w-full h-full object-cover" width={48} height={48} unoptimized />
                                    ) : (
                                        <span className="text-white font-bold text-lg">{displayName[0]}</span>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-primary text-sm truncate">{displayName}</h3>
                                    <p className="text-xs text-secondary truncate">
                                        {lastMessage?.content || 'پیام جدید'}
                                    </p>
                                </div>
                                {lastMessage && (
                                    <span className="text-[10px] text-secondary flex-shrink-0">
                                        {formatDistanceToNow(new Date(lastMessage.createdAt), { addSuffix: true, locale: faIR })}
                                    </span>
                                )}
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}