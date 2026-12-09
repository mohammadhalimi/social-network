// app/components/chat/MessageInput.tsx
'use client';

import toast from 'react-hot-toast';
import { useState, useRef } from 'react';
import { useMutation } from '@apollo/client/react';
import { uploadChatMedia } from '@/app/lib/upload'; 
import { Send, Paperclip, Loader2 } from 'lucide-react';
import { SEND_MESSAGE } from '@/app/graphql/chat.queries';
export const MessageInput = ({ conversationId }: { conversationId: string }) => {
    const [text, setText] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null); // ✅ برای دسترسی به input فایل
    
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

    // ✅ تابع ارسال فایل
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        try {
            // ۱. آپلود فایل
            const uploadResult = await uploadChatMedia(file);
            if (!uploadResult.success || !uploadResult.url) {
                throw new Error(uploadResult.error);
            }

            // ۲. تعیین نوع پیام بر اساس نوع فایل
            let type: 'IMAGE' | 'VIDEO' | 'AUDIO' | 'FILE' = 'FILE';
            if (file.type.startsWith('image/')) type = 'IMAGE';
            else if (file.type.startsWith('video/')) type = 'VIDEO';
            else if (file.type.startsWith('audio/')) type = 'AUDIO';

            // ۳. ارسال پیام با URL فایل
            await sendMessage({
                variables: {
                    conversationId,
                    mediaUrl: uploadResult.url,
                    content: file.name,
                    type,
                },
            });
            toast.success('فایل ارسال شد');
        } catch (err: any) {
            toast.error(err.message || 'خطا در آپلود فایل');
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = ''; // پاک کردن input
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
            {/* ✅ دکمه انتخاب فایل */}
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
            />
            <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="
                p-2
                text-secondary
                hover:text-primary
                transition-colors
                disabled:opacity-50
                ">
                {isUploading ? <Loader2 size={24} className="animate-spin" /> : <Paperclip size={24} />}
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
                "
            />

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