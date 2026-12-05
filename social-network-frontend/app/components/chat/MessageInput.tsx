// app/components/chat/MessageInput.tsx
'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Send, Paperclip } from 'lucide-react';
import { useMutation } from '@apollo/client/react';
import { SEND_MESSAGE } from '@/app/graphql/chat.queries';

export const MessageInput = ({ conversationId }: { conversationId: string }) => {
    const [text, setText] = useState('');
    const [sendMessage, { loading }] = useMutation(SEND_MESSAGE);

    const handleSend = async () => {
        if (!text.trim()) return;

        try {
            await sendMessage({
                variables: { conversationId, content: text, type: 'TEXT' },
            });
            setText('');
        } catch (err) {
            toast.error('خطا در ارسال پیام');
        }
    };

    return (
        <div
            className="
            flex
            items-end
            gap-2
            max-w-3xl
            mx-auto
        ">
            <button
                className="
                p-2
                text-secondary
                hover:text-primary
                transition-colors
            ">
                <Paperclip size={24} />
            </button>
            <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                    }
                }}
                placeholder="پیام خود را بنویسید..."
                rows={1}
                className="
                flex-1
                resize-none
                bg-border/50
                rounded-2xl
                px-4
                py-3
                text-sm
                outline-none
                focus:ring-2
                focus:ring-primary/40
                "/>
            <button
                onClick={handleSend}
                disabled={loading || !text.trim()}
                className="
                p-3
                bg-primary
                text-white
                rounded-full
                hover:bg-secondary
                disabled:opacity-50
                transition-colors
                ">
                <Send size={20} />
            </button>
        </div>
    );
};