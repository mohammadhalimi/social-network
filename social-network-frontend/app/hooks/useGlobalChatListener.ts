'use client';

import { useEffect } from 'react';
import { useApolloClient } from '@apollo/client/react';
import { useSocket } from '@/app/providers/SocketProvider';
import { GET_MESSAGES } from '@/app/graphql/chat.queries';

export const useGlobalChatListener = () => {
    const { socket } = useSocket();
    const client = useApolloClient();

    useEffect(() => {
        if (!socket) return;

        const handleNewMessage = (payload: any) => {
            const { conversationId, message } = payload;
            const newMessage = { __typename: 'Message', ...message };

            // اگر پیام‌های این چت در کش هست، پیام جدید را اضافه کن
            client.cache.updateQuery(
                { query: GET_MESSAGES, variables: { conversationId, limit: 50, offset: 0 } },
                (existing: any) => {
                    if (!existing?.getMessages) return existing;
                    if (existing.getMessages.some((m: any) => m?.id === newMessage.id)) return existing;
                    return { getMessages: [newMessage, ...existing.getMessages] };
                }
            );

            // لیست مکالمه‌ها را تازه کن (مکالمه جدید، آخرین پیام، unread)
            client.refetchQueries({ include: ['GetConversations'] });
        };

        socket.on('chat:newMessage', handleNewMessage);
        return () => {
            socket.off('chat:newMessage', handleNewMessage);
        };
    }, [socket, client]);
};