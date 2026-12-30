// app/messages/[id]/useChatRoom.ts
'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import { useSocket } from '@/app/providers/SocketProvider';
import toast from 'react-hot-toast';
import {
    GET_MESSAGES,
    GET_CONVERSATIONS,
    EDIT_MESSAGE,
    DELETE_MESSAGE,
    BLOCK_USER,
    IMessage,
    UNBLOCK_USER,
    MARK_CONVERSATION_AS_READ
} from '@/app/graphql/chat.queries';

export const useChatRoom = () => {
    const params = useParams();
    const router = useRouter();
    const conversationId = params.id as string;
    const currentUser = useAppSelector((state) => state.auth.user);
    const { socket } = useSocket();

    // ✅ Stateها
    const [editingMessage, setEditingMessage] = useState<IMessage | null>(null);
    const [deletingMessage, setDeletingMessage] = useState<IMessage | null>(null);
    const [isOnline, setIsOnline] = useState(false);
    const [isGroupInfoOpen, setIsGroupInfoOpen] = useState(false);
    const [showHeaderMenu, setShowHeaderMenu] = useState(false);
    const [isBlocked, setIsBlocked] = useState(false);
    const [isBlockedByMe, setIsBlockedByMe] = useState(false);
    const [isBlockConfirmOpen, setIsBlockConfirmOpen] = useState(false);
    const [typingUsers, setTypingUsers] = useState<{ id: string; fullName: string }[]>([]);
    const [forwardingMessage, setForwardingMessage] = useState<IMessage | null>(null);
    const [replyingTo, setReplyingTo] = useState<IMessage | null>(null);
    // ✅ Queryها
    const { data, loading, error, client } = useQuery(GET_MESSAGES, {
        variables: { conversationId, limit: 50, offset: 0 },
        skip: !conversationId,
    });

    const [unblockUserMutation] = useMutation(UNBLOCK_USER, { refetchQueries: ['GetConversations'] });

    const { data: convData } = useQuery(GET_CONVERSATIONS, {
        variables: { limit: 100, offset: 0 },
    });

    const conversation = convData?.getConversations.find((c: any) => c.id === conversationId);
    const otherParticipant = conversation?.participants.find(
        (p: any) => p.user.id !== currentUser?.id
    );

    // ✅ Mutationها
    const [editMessageMutation] = useMutation(EDIT_MESSAGE);
    const [deleteMessageMutation] = useMutation(DELETE_MESSAGE);
    const [blockUserMutation] = useMutation(BLOCK_USER, { refetchQueries: ['GetConversations'] });
    const [markAsRead] = useMutation(MARK_CONVERSATION_AS_READ, {
        refetchQueries: ['GetConversations'],
    });

    // ✅ Effectها
    useEffect(() => {
        if (conversation?.type === 'PRIVATE') {
            setIsBlockedByMe(conversation.blockedByMe || false);
        }
    }, [conversation]);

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

    useEffect(() => {
        if (!socket || !otherParticipant) return;
        socket.emit('user:getOnlineStatus', otherParticipant.user.id);

        const handleStatus = (data: { userId: string; isOnline: boolean }) => {
            if (data.userId === otherParticipant.user.id) {
                setIsOnline(data.isOnline);
            }
        };
        socket.on('user:onlineStatus', handleStatus);

        return () => {
            socket.off('user:onlineStatus', handleStatus);
        };
    }, [socket, otherParticipant]);

    // ✅ effect جدا برای chat:join (فقط به conversationId نیاز داره)
    useEffect(() => {
        if (!socket || !conversationId) return;
        socket.emit('chat:join', conversationId);
        return () => {
            socket.emit('chat:leave', conversationId);
        };
    }, [socket, conversationId]);

    useEffect(() => {
        if (!socket || !otherParticipant) return;

        const handleMessageEdited = (editedMessage: any) => {
            client.cache.modify({
                id: client.cache.identify({ __typename: 'Message', id: editedMessage.id }),
                fields: {
                    content: () => editedMessage.content,
                    isEdited: () => true,
                    editedAt: () => editedMessage.editedAt,
                },
            });
        };

        const handleMessageDeleted = (deletedMessageId: string) => {
            client.cache.modify({
                id: client.cache.identify({ __typename: 'Message', id: deletedMessageId }),
                fields: {
                    isDeleted: () => true,
                    content: () => null,
                    mediaUrl: () => null,
                },
            });
        };
        // ✅ هندلرهای بلاک و آنبلاک
        const handleBlockedBy = (data: { blockedBy: string }) => {
            if (data.blockedBy === otherParticipant.user.id) {
                setIsBlocked(true);
                setIsBlockedByMe(false);
            }
        };

        const handleUnblockedBy = (data: { unblockedBy: string }) => {
            if (data.unblockedBy === otherParticipant.user.id) {
                setIsBlocked(false);
                setIsBlockedByMe(false);
            }
        };

        const handleTyping = (data: { conversationId: string; userId: string; isTyping: boolean }) => {
            if (data.conversationId !== conversationId) return;
            if (data.userId === currentUser?.id) return;

            // ✅ پیدا کردن اسم کاربر از participants
            const participant = conversation?.participants.find((p: any) => p.user.id === data.userId);
            const fullName = participant?.user.fullName || 'کاربر';

            setTypingUsers((prev) => {
                if (data.isTyping) {
                    return prev.some((u) => u.id === data.userId)
                        ? prev
                        : [...prev, { id: data.userId, fullName }];
                } else {
                    return prev.filter((u) => u.id !== data.userId);
                }
            });
        };

        socket.on('chat:typing', handleTyping);
        socket.on('chat:messageEdited', handleMessageEdited);
        socket.on('chat:messageDeleted', handleMessageDeleted);
        socket.on('user:blockedBy', handleBlockedBy);      // ✅
        socket.on('user:unblockedBy', handleUnblockedBy);

        return () => {
            socket.off('chat:messageEdited', handleMessageEdited);
            socket.off('chat:messageDeleted', handleMessageDeleted);
            socket.off('user:blockedBy', handleBlockedBy);      // ✅
            socket.off('user:unblockedBy', handleUnblockedBy);
            socket.off('chat:typing', handleTyping);
        };
    }, [socket, conversationId, client, otherParticipant]);
    // ✅ وقتی کاربر وارد چت شد، علامت‌گذاری کن
    useEffect(() => {
        if (!conversationId) return;
        markAsRead({ variables: { conversationId } });
    }, [conversationId, markAsRead]);

    // ✅ Handlerها
    const handleBlock = async () => {
        setIsBlockConfirmOpen(false);
        if (!otherParticipant) return;
        try {
            await blockUserMutation({ variables: { userId: otherParticipant.user.id } });
            toast.success('کاربر بلاک شد');
            setIsBlockedByMe(true);
            setIsBlocked(true);
        } catch (err: any) {
            toast.error(err.message || 'خطا در بلاک کردن');
        }
        setShowHeaderMenu(false);
    };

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

    const handleUnblock = async () => {
        if (!otherParticipant) return;
        try {
            await unblockUserMutation({ variables: { userId: otherParticipant.user.id } });
            toast.success('کاربر آنبلاک شد');
            setIsBlockedByMe(false);
            setIsBlocked(false);
        } catch (err: any) {
            toast.error(err.message || 'خطا در آنبلاک کردن');
        }
    };

    return {
        // data
        conversation,
        otherParticipant,
        conversationId,
        currentUser,
        messages: data?.getMessages ? [...data.getMessages].reverse() : [],
        loading,
        error,
        // ui state
        isOnline,
        isGroupInfoOpen,
        setIsGroupInfoOpen,
        showHeaderMenu,
        setShowHeaderMenu,
        isBlocked,
        setIsBlocked,
        isBlockedByMe,
        isBlockConfirmOpen,
        setIsBlockConfirmOpen,
        editingMessage,
        setEditingMessage,
        deletingMessage,
        setDeletingMessage,
        typingUsers,
        forwardingMessage,
        setForwardingMessage,
        // handlers
        handleBlock,
        handleSaveEdit,
        handleConfirmDelete,
        router,
        handleUnblock,
        replyingTo,
        setReplyingTo
    };
};