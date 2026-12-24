// app/components/chat/MessageInput.tsx
'use client';

import toast from 'react-hot-toast';
import { useState, useRef } from 'react';
import { useMutation } from '@apollo/client/react';
import { uploadChatMedia } from '@/app/lib/upload';
import { IMessage, SEND_MESSAGE } from '@/app/graphql/chat.queries';
import { useSocket } from '@/app/providers/SocketProvider';
import { useVoiceRecorder } from '@/app/hooks/useVoiceRecorder';
import { Send, Paperclip, Loader2, Mic, Trash2, X } from 'lucide-react';

interface MessageInputProps {
    conversationId: string;
    onBlocked?: () => void; // ✅ کال‌بک برای وقتی کاربر بلاک شده
    replyingTo?: IMessage | null; // ✅
    onCancelReply?: () => void;
}

export const MessageInput = ({ conversationId, onBlocked, replyingTo, onCancelReply }: MessageInputProps) => {
    const [text, setText] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [sendMessage, { loading }] = useMutation(SEND_MESSAGE);
    const { socket } = useSocket();
    const typingTimerRef = useRef<NodeJS.Timeout | null>(null); // ✅ تایمر
    const isTypingRef = useRef(false); // ✅ وضعیت تایپ
    const {
        isRecording,
        recordingTime,
        getAudioBlob,
        startRecording,
        stopRecording,
        cancelRecording,
    } = useVoiceRecorder();

    const handleTyping = () => {
        if (!socket) return;

        // اگه تایپ شروع شده، به سرور بگو
        if (!isTypingRef.current) {
            isTypingRef.current = true;
            socket.emit('chat:typing', { conversationId, isTyping: true });
        }

        // ریست تایمر
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);

        // بعد از ۲ ثانیه سکوت، بگو تایپ تموم شد
        typingTimerRef.current = setTimeout(() => {
            isTypingRef.current = false;
            socket.emit('chat:typing', { conversationId, isTyping: false });
        }, 2000);
    };

    const handleSend = async () => {
        if (!text.trim()) return;
        try {
            await sendMessage({
                variables: {
                    conversationId,
                    content: text,
                    type: 'TEXT',
                    replyToId: replyingTo?.id || null, // ✅
                },
            });
            setText('');
            onCancelReply?.();
            if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
            isTypingRef.current = false;
            socket?.emit('chat:typing', { conversationId, isTyping: false });
        } catch (err: any) {
            // ✅ چک کردن خطای بلاک
            if (err.message?.includes('امکان ارسال پیام')) {
                onBlocked?.(); // ✅ به والد خبر بده
                return;
            }
            toast.error('خطا در ارسال پیام');
        }
    };

    // ✅ تابع ارسال فایل
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        try {
            const uploadResult = await uploadChatMedia(file);
            if (!uploadResult.success || !uploadResult.url) {
                throw new Error(uploadResult.error);
            }

            let type: 'IMAGE' | 'VIDEO' | 'AUDIO' | 'FILE' = 'FILE';
            if (file.type.startsWith('image/')) type = 'IMAGE';
            else if (file.type.startsWith('video/')) type = 'VIDEO';
            else if (file.type.startsWith('audio/')) type = 'AUDIO';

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
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleSendVoice = async () => {
        // ✅ منتظر می‌مونیم تا ضبط متوقف بشه و Blob آماده بشه
        await stopRecording();

        const blob = getAudioBlob(); // ✅ Blob رو از Ref می‌گیریم
        if (!blob) return;

        setIsUploading(true);
        try {
            const file = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
            const uploadResult = await uploadChatMedia(file);
            if (!uploadResult.success || !uploadResult.url) {
                throw new Error(uploadResult.error);
            }

            await sendMessage({
                variables: {
                    conversationId,
                    mediaUrl: uploadResult.url,
                    type: 'VOICE',

                },
            });
            toast.success('پیام صوتی ارسال شد');
        } catch (err: any) {
            toast.error(err.message || 'خطا در ارسال ویس');
        } finally {
            setIsUploading(false);
            cancelRecording(); // پاک کردن State
            onCancelReply?.();
        }
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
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
            {replyingTo && (
                <div className="flex items-center justify-between bg-primary/10 border-r-2 border-primary p-2 rounded-lg mb-2">
                    <div className="flex-1 min-w-0">
                        <span className="text-xs font-semibold text-primary block">
                            ریپلای به {replyingTo.sender.fullName}
                        </span>
                        <span className="text-xs text-secondary line-clamp-1">
                            {replyingTo.content || '📎 فایل'}
                        </span>
                    </div>
                    <button onClick={onCancelReply} className="p-1 text-secondary hover:text-primary">
                        <X size={16} />
                    </button>
                </div>
            )}
            {/* ✅ حالت ضبط صدا */}
            {isRecording ? (
                <div
                    className="
                    flex-1
                    flex
                    items-center
                    justify-between
                    bg-red-500/10
                    border
                    border-red-500/30
                    rounded-2xl
                    px-4
                    py-3
                    ">
                    <div
                        className="
                        flex
                        items-center
                        gap-3
                        ">
                        <div
                            className="
                            w-2
                            h-2
                            bg-red-500
                            rounded-full
                            animate-pulse
                            "/>
                        <span
                            className="
                            text-red-500
                            font-medium
                            ">
                            {formatTime(recordingTime)}
                        </span>
                        <span
                            className="
                            text-xs
                            text-red-500/70
                            ">
                            در حال ضبط...
                        </span>
                    </div>
                    <button
                        onClick={cancelRecording}
                        className="
                        p-2
                        text-red-500
                        hover:bg-red-500/20
                        rounded-full
                        transition-colors
                        "
                        title="لغو"
                    >
                        <Trash2 size={18} />
                    </button>
                </div>
            ) : (
                /* ✅ حالت عادی */
                <>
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
                        onChange={(e) => {
                            setText(e.target.value);
                            handleTyping(); // ✅ اضافه شد
                        }}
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
                </>
            )}
            {/* ✅ دکمه‌های ارسال و ضبط */}
            {text.trim() ? (
                <button
                    onClick={handleSend}
                    disabled={loading}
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
            ) : isRecording ? (
                <button
                    onClick={handleSendVoice}
                    disabled={isUploading}
                    className="
                    p-3
                    bg-green-500
                    text-white
                    rounded-full
                    hover:bg-green-600
                    disabled:opacity-50
                    transition-colors
                    ">
                    {isUploading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                </button>
            ) : (
                <button
                    onClick={startRecording}
                    className="
                    p-3
                    bg-primary
                    text-white
                    rounded-full
                    hover:bg-secondary
                    transition-colors
                    ">
                    <Mic size={20} />
                </button>
            )}
        </div>
    );
};