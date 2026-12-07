// app/messages/[id]/page.tsx
'use client';

import toast from 'react-hot-toast';
import { useState, useEffect } from 'react';
import { Loader2, ArrowRight } from 'lucide-react';
import { useAppSelector } from '@/app/redux/hooks';
import { useParams, useRouter } from 'next/navigation';
import { useSocket } from '@/app/providers/SocketProvider';
import { useMutation, useQuery } from '@apollo/client/react';
import { MessageList } from '@/app/components/chat/MessageList';
import { MessageInput } from '@/app/components/chat/MessageInput';
import { GroupInfoModal } from '@/app/components/chat/GroupInfoModal';
import { ConfirmModal } from '@/app/components/profile/posts/ConfirmModal';
import {
    GET_MESSAGES,
    GET_CONVERSATIONS,
    EDIT_MESSAGE,
    DELETE_MESSAGE,
    IMessage
} from '@/app/graphql/chat.queries';
import { EditMessageModal } from '@/app/components/chat/EditMessageModal';

export default function ChatRoomPage() {
    const params = useParams();
    const router = useRouter();
    const conversationId = params.id as string;
    const currentUser = useAppSelector((state) => state.auth.user);
    const { socket } = useSocket();

    const [editingMessage, setEditingMessage] = useState<IMessage | null>(null);
    const [deletingMessage, setDeletingMessage] = useState<IMessage | null>(null);
    const [isOnline, setIsOnline] = useState(false);
    const [isGroupInfoOpen, setIsGroupInfoOpen] = useState(false);
    // ✅ گرفتن client برای cache.modify
    const { data, loading, error, client } = useQuery(GET_MESSAGES, {
        variables: { conversationId, limit: 50, offset: 0 },
        skip: !conversationId,
    });

    const { data: convData } = useQuery(GET_CONVERSATIONS, {
        variables: { limit: 100, offset: 0 },
    });

    const [editMessageMutation] = useMutation(EDIT_MESSAGE);
    const [deleteMessageMutation] = useMutation(DELETE_MESSAGE);

    const conversation = convData?.getConversations.find((c: any) => c.id === conversationId);
    const otherParticipant = conversation?.participants.find((p: any) => p.user.id !== currentUser?.id);

    // ✅ افکت برای وضعیت آنلاین
    useEffect(() => {
        if (!socket || !otherParticipant) return;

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
    }, [socket, otherParticipant]);

    // ✅ افکت برای Real-time چت
    useEffect(() => {
        if (!socket || !conversationId) return;

        socket.emit('chat:join', conversationId);

        const handleNewMessage = (payload: any) => {
            if (payload.conversationId !== conversationId) return;
            client.cache.modify({
                fields: {
                    getMessages(existingMessages = [], { toReference }) {
                        const newMessageRef = toReference(payload.message);
                        const isDuplicate = existingMessages.some((msgRef: any) =>
                            msgRef.__ref === newMessageRef?.__ref
                        );
                        if (isDuplicate) return existingMessages;
                        return [newMessageRef, ...existingMessages];
                    }
                }
            });
        };

        const handleMessageEdited = (editedMessage: any) => {
            client.cache.modify({
                id: client.cache.identify({ __typename: 'Message', id: editedMessage.id }),
                fields: {
                    content: () => editedMessage.content,
                    isEdited: () => true,
                    editedAt: () => editedMessage.editedAt,
                }
            });
        };

        const handleMessageDeleted = (deletedMessageId: string) => {
            client.cache.modify({
                id: client.cache.identify({ __typename: 'Message', id: deletedMessageId }),
                fields: {
                    isDeleted: () => true,
                    content: () => null,
                    mediaUrl: () => null,
                }
            });
        };

        socket.on('chat:newMessage', handleNewMessage);
        socket.on('chat:messageEdited', handleMessageEdited);
        socket.on('chat:messageDeleted', handleMessageDeleted);

        return () => {
            socket.off('chat:newMessage', handleNewMessage);
            socket.off('chat:messageEdited', handleMessageEdited);
            socket.off('chat:messageDeleted', handleMessageDeleted);
            socket.emit('chat:leave', conversationId);
        };
    }, [socket, conversationId, client]);

    // ✅ توابع مدیریت
    const handleSaveEdit = async (messageId: string, content: string) => {
        try {
            await editMessageMutation({ variables: { messageId, content } });
            toast.success('پیام ویرایش شد');
        } catch (err) {
            toast.error('خطا در ویرایش پیام');
            throw err;
        }
    };

    const handleConfirmDelete = async () => {
        if (!deletingMessage) return;
        try {
            await deleteMessageMutation({ variables: { messageId: deletingMessage.id } });
            toast.success('پیام حذف شد');
        } catch (err) {
            toast.error('خطا در حذف پیام');
        } finally {
            setDeletingMessage(null);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
        );
    }

    if (error) {
        return <div className="text-center py-20 text-red-500">خطا در دریافت پیام‌ها</div>;
    }

    const messages = data?.getMessages ? [...data.getMessages].reverse() : [];
    const displayName = conversation?.type === 'GROUP'
        ? conversation?.groupInfo?.name || 'گروه'
        : otherParticipant?.user.fullName || 'کاربر';

    return (
        <div className="flex flex-col h-full bg-background">
            {/* هدر چت */}
            <div className="flex items-center gap-3 p-4 bg-card border-b border-border sticky top-0 z-10">
                <button
                    onClick={() => router.push('/messages')}
                    className="p-2 rounded-full hover:bg-border lg:hidden"
                >
                    <ArrowRight size={20} className="text-primary" />
                </button>
                <div
                    className="cursor-pointer flex-1"
                    onClick={() => {
                        if (conversation?.type === 'GROUP') setIsGroupInfoOpen(true); // ✅ باز کردن مودال گروه
                    }}
                >
                    <h2 className="font-bold text-primary">{displayName}</h2>
                    <p className="text-xs text-secondary">
                        {isOnline ? 'آنلاین' : 'آخرین بازدید اخیراً'}
                    </p>
                </div>
            </div>

            {/* لیست پیام‌ها */}
            <div className="flex-1 overflow-y-auto p-4">
                <MessageList
                    messages={messages}
                    currentUserId={currentUser?.id}
                    onEdit={setEditingMessage}
                    onDelete={setDeletingMessage}
                />
            </div>

            {/* فرم ارسال پیام */}
            <div className="p-4 bg-card border-t border-border">
                <MessageInput conversationId={conversationId} />
            </div>

            {/* مودال‌ها */}
            <EditMessageModal
                isOpen={!!editingMessage}
                message={editingMessage}
                onClose={() => setEditingMessage(null)}
                onSave={handleSaveEdit}
            />

            <ConfirmModal
                isOpen={!!deletingMessage}
                title="حذف پیام"
                message="آیا مطمئن هستید که می‌خواهید این پیام را حذف کنید؟"
                confirmText="حذف"
                cancelText="انصراف"
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeletingMessage(null)}
            />
            {conversation?.type === 'GROUP' && (
                <GroupInfoModal
                    isOpen={isGroupInfoOpen}
                    onClose={() => setIsGroupInfoOpen(false)}
                    conversation={conversation}
                />
            )}
        </div>
    );
}