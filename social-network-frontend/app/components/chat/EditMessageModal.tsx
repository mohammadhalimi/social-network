// app/components/chat/EditMessageModal.tsx
'use client';

import { X, Loader2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { IMessage } from '@/app/graphql/chat.queries';

interface EditMessageModalProps {
    isOpen: boolean;
    message: IMessage | null;
    onClose: () => void;
    onSave: (messageId: string, content: string) => Promise<void>;
}

export const EditMessageModal = ({ isOpen, message, onClose, onSave }: EditMessageModalProps) => {
    const [content, setContent] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (message) setContent(message.content || '');
    }, [message]);

    if (!isOpen || !message) return null;

    const handleSave = async () => {
        if (!content.trim() || content === message.content) {
            onClose();
            return;
        }
        setIsSaving(true);
        try {
            await onSave(message.id, content);
            onClose();
        } catch (err) {
            // خطا تو کامپوننت والد هندل میشه
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div
            className="
            fixed
            inset-0
            bg-black/60
            z-100
            flex
            items-center
            justify-center
            p-4
            ">
            <div
                className="
                bg-card
                border
                border-border
                rounded-2xl
                w-full
                max-w-md
                overflow-hidden
                shadow-xl
                ">
                <div
                    className="
                    flex
                    items-center
                    justify-between
                    p-4
                    border-b
                    border-border
                    ">
                    <h2
                        className="
                        font-bold
                        text-primary
                        ">
                        ویرایش پیام
                    </h2>
                    <button
                        onClick={onClose}
                        className="
                        p-1
                        text-secondary
                        hover:text-primary
                        rounded-lg
                        transition-colors
                        ">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-4">
                    <textarea
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        className="
                        w-full
                        bg-background
                        border
                        border-border
                        rounded-xl
                        p-3
                        text-sm
                        text-primary
                        resize-none
                        outline-none
                        focus:ring-2
                        focus:ring-primary/40
                        min-h-25
                        "
                        placeholder="متن جدید را وارد کنید..."
                    />
                </div>

                <div
                    className="
                    flex
                    items-center
                    justify-end
                    gap-2
                    p-4
                    border-t
                    border-border
                    bg-background/50
                    ">
                    <button
                        onClick={onClose}
                        className="
                        px-4
                        py-2
                        text-sm
                        text-secondary
                        hover:text-primary
                        transition-colors
                        ">
                        انصراف
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={isSaving || !content.trim()}
                        className="
                        flex
                        items-center
                        gap-2
                        px-4
                        py-2
                        bg-primary
                        text-white
                        text-sm
                        font-medium
                        rounded-xl
                        hover:bg-secondary
                        transition-colors
                        disabled:opacity-50
                        ">
                        {isSaving && <Loader2 size={14} className="animate-spin" />}
                        ذخیره
                    </button>
                </div>
            </div>
        </div>
    );
};