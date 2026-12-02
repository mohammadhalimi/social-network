// app/messages/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@apollo/client/react';
import { Loader2, ArrowRight } from 'lucide-react';
import { useAppSelector } from '@/app/redux/hooks';
import { useParams, useRouter } from 'next/navigation';
import { useSocket } from '@/app/providers/SocketProvider';
import { MessageList } from '@/app/components/chat/MessageList';
import { MessageInput } from '@/app/components/chat/MessageInput';
import { GET_MESSAGES, GET_CONVERSATIONS } from '@/app/graphql/chat.queries';

export default function ChatRoomPage() {
    const params = useParams();
    const router = useRouter();
    const conversationId = params.id as string;
    const currentUser = useAppSelector((state) => state.auth.user);

    const { socket } = useSocket();
    const [isOnline, setIsOnline] = useState(false);

    const { data, loading, error, refetch } = useQuery(GET_MESSAGES, {
        variables: { conversationId, limit: 50, offset: 0 },
        skip: !conversationId,
    });

    const { data: convData } = useQuery(GET_CONVERSATIONS, {
        variables: { limit: 100, offset: 0 },
    });
    const conversation = convData?.getConversations.find((c: any) => c.id === conversationId);

    useEffect(() => {
        if (!socket || !conversation) return;

        const otherParticipant = conversation.participants.find(
            (p: any) => p.user.id !== currentUser?.id
        );
        if (!otherParticipant) return;

        // ✅ اول از همه، وضعیت اولیه رو بپرس (اختیاری - اگر API داشته باشیم)
        // فعلاً فقط به رویدادها گوش می‌دیم

        const handleOnline = (data: { userId: string }) => {
            if (data.userId === otherParticipant.user.id) setIsOnline(true);
        };
        const handleOffline = (data: { userId: string }) => {
            if (data.userId === otherParticipant.user.id) setIsOnline(false);
        };

        socket.on('user:online', handleOnline);
        socket.on('user:offline', handleOffline);

        return () => {
            socket.off('user:online', handleOnline);
            socket.off('user:offline', handleOffline);
        };
    }, [socket, conversation, currentUser]);

    useEffect(() => {
        if (!socket || !conversationId) return;

        socket.emit('chat:join', conversationId);

        socket.on('chat:newMessage', (payload: any) => {
            if (payload.conversationId === conversationId) {
                refetch();
            }
        });

        return () => {
            socket.off('chat:newMessage');
            socket.emit('chat:leave', conversationId);
        };
    }, [socket, conversationId, refetch]);

    if (loading) {
        return (
            <div
                className="
                flex
                items-center
                justify-center
                h-full
                ">
                <Loader2
                    className="
                    w-8
                    h-8
                    text-primary
                    animate-spin
                    "/>
            </div>
        );
    }

    if (error) {
        return (
            <div
                className="
                text-center
                py-20
                text-red-500
                ">
                خطا در دریافت پیام‌ها
            </div>
        );
    }

    const messages = data?.getMessages ? [...data.getMessages].reverse() : [];

    const otherParticipant = conversation?.participants.find(
        (p: any) => p.user.id !== currentUser?.id
    );
    const displayName = conversation?.type === 'GROUP'
        ? conversation?.groupInfo?.name || 'گروه'
        : otherParticipant?.user.fullName || 'کاربر';

    return (
        <div
            className="
            flex
            flex-col
            h-full
            bg-background
            ">
            {/* هدر چت */}
            <div
                className="
                flex
                items-center
                gap-3
                p-4
                bg-card
                border-b
                border-border
                sticky
                top-0
                z-10
                ">
                <button
                    onClick={() => router.push('/messages')}
                    className="
                    p-2
                    rounded-full
                    hover:bg-border
                    lg:hidden
                    ">
                    <ArrowRight
                        size={20}
                        className="
                        text-primary
                        "/>
                </button>
                <div>
                    <h2
                        className="
                        font-bold
                        text-primary
                        ">
                        {displayName}
                    </h2>
                    <p className={`text-xs ${isOnline ? 'text-green-500' : 'text-secondary'}`}>
                        {isOnline ? 'آنلاین' : 'آخرین بازدید اخیراً'}
                    </p>
                </div>
            </div>

            {/* لیست پیام‌ها */}
            <div
                className="
                flex-1
                overflow-y-auto
                p-4
                ">
                <MessageList
                    messages={messages}
                    currentUserId={currentUser?.id}
                />
            </div>

            {/* فرم ارسال پیام */}
            <div
                className="
                p-4
                bg-card
                border-t
                border-border
                ">
                <MessageInput conversationId={conversationId} />
            </div>
        </div>
    );
}