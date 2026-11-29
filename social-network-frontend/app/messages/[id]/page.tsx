// app/messages/[id]/page.tsx
'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@apollo/client/react';
import { GET_MESSAGES, GET_CONVERSATIONS } from '@/app/graphql/chat.queries';
import { Loader2, ArrowRight } from 'lucide-react';
import { useSocket } from '@/app/providers/SocketProvider';
import { useEffect } from 'react';
import { MessageList } from '@/app/components/chat/MessageList';
import { MessageInput } from '@/app/components/chat/MessageInput';
import { useAppSelector } from '@/app/redux/hooks';

export default function ChatRoomPage() {
    const params = useParams();
    const router = useRouter();
    const conversationId = params.id as string;
    const currentUser = useAppSelector((state) => state.auth.user);

    const { socket } = useSocket();

    // ✅ دریافت پیام‌های این چت
    const { data, loading, error, refetch } = useQuery(GET_MESSAGES, {
        variables: { conversationId, limit: 50, offset: 0 },
        skip: !conversationId,
    });

    // ✅ دریافت اطلاعات چت (برای نمایش اسم و آواتار تو هدر)
    const { data: convData } = useQuery(GET_CONVERSATIONS, {
        variables: { limit: 100, offset: 0 },
    });
    const conversation = convData?.getConversations.find((c: any) => c.id === conversationId);

    // ✅ اتصال به Socket (Real-time)
    useEffect(() => {
        if (!socket || !conversationId) return;

        socket.emit('chat:join', conversationId);

        socket.on('chat:newMessage', (payload: any) => {
            if (payload.conversationId === conversationId) {
                refetch(); // ✅ در حال حاضر با refetch ساده آپدیت می‌کنیم (بعداً بهینه می‌کنیم)
            }
        });

        return () => {
            socket.off('chat:newMessage');
            socket.emit('chat:leave', conversationId);
        };
    }, [socket, conversationId, refetch]);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
        );
    }

    if (error) {
        return <div className="text-center py-20 text-red-500">خطا در دریافت پیام‌ها</div>;
    }

    const messages = data?.getMessages ? [...data.getMessages].reverse() : []; // ✅ قدیمی‌ترین بالا، جدیدترین پایین

    // پیدا کردن اسم نمایشی چت
    const otherParticipant = conversation?.participants.find((p: any) => p.user.id !== currentUser?.id);
    const displayName = conversation?.type === 'GROUP'
        ? conversation?.groupInfo?.name || 'گروه'
        : otherParticipant?.user.fullName || 'کاربر';

    return (
        <div className="flex flex-col h-[calc(100vh-64px)] lg:h-screen bg-background">
            {/* هدر چت */}
            <div className="flex items-center gap-3 p-4 bg-card border-b border-border sticky top-0 z-10">
                <button onClick={() => router.push('/messages')} className="p-2 hover:bg-border rounded-full lg:hidden">
                    <ArrowRight size={20} className="text-primary" />
                </button>
                <div>
                    <h2 className="font-bold text-primary">{displayName}</h2>
                    <p className="text-xs text-secondary">آنلاین</p>
                </div>
            </div>

            {/* لیست پیام‌ها */}
            <div className="flex-1 overflow-y-auto p-4 bg-background">
                <MessageList messages={messages} currentUserId={currentUser?.id} />
            </div>

            {/* فرم ارسال پیام */}
            <div className="p-4 bg-card border-t border-border">
                <MessageInput conversationId={conversationId} />
            </div>
        </div>
    );
}