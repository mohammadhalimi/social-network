// app/components/chat/ForwardModal.tsx
'use client';

import { useState } from 'react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import { X, Loader2 } from 'lucide-react';
import { useAppSelector } from '@/app/redux/hooks';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import { useQuery, useMutation } from '@apollo/client/react';
import { GET_CONVERSATIONS, FORWARD_MESSAGE, IMessage } from '@/app/graphql/chat.queries';

interface ForwardModalProps {
    isOpen: boolean;
    onClose: () => void;
    message: IMessage | null;
}

export const ForwardModal = ({ isOpen, onClose, message }: ForwardModalProps) => {
    const currentUser = useAppSelector((state) => state.auth.user);
    const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

    const { data, loading } = useQuery(GET_CONVERSATIONS, {
        variables: { limit: 100, offset: 0 },
        skip: !isOpen,
    });

    const [forwardMessage, { loading: forwarding }] = useMutation(FORWARD_MESSAGE);

    if (!isOpen || !message) return null;

    const conversations = data?.getConversations || [];

    const handleForward = async () => {
        if (!selectedConversationId) return toast.error('یه چت رو انتخاب کن');

        try {
            await forwardMessage({
                variables: {
                    messageId: message.id,
                    targetConversationId: selectedConversationId,
                },
            });
            toast.success('پیام فوروارد شد');
            onClose();
            setSelectedConversationId(null);
        } catch (err: any) {
            toast.error(err.message || 'خطا در فوروارد');
        }
    };

    return (
        <div
            className="
            fixed
            inset-0
            bg-black/60
            z-110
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
                h-[70vh]
                flex
                flex-col
                overflow-hidden
                shadow-xl
                ">
                {/* هدر */}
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
                        فوروارد به...
                    </h2>
                    <button
                        onClick={onClose}
                        className="
                        p-1
                        text-secondary
                        hover:text-primary
                        rounded-lg
                        ">
                        <X size={20} />
                    </button>
                </div>

                {/* لیست چت‌ها */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {loading ? (
                        <div className="flex justify-center py-4">
                            <Loader2 size={24} className="animate-spin text-primary" />
                        </div>
                    ) : conversations.length === 0 ? (
                        <p className="text-center text-sm text-secondary">
                            هیچ چتی ندارید.
                        </p>
                    ) : (
                        conversations.map((conv: any) => {
                            const otherParticipant = conv.participants.find(
                                (p: any) => p.user.id !== currentUser?.id
                            );
                            const displayName = conv.type === 'GROUP'
                                ? conv.groupInfo?.name || 'گروه بدون نام'
                                : otherParticipant?.user.fullName || 'کاربر ناشناس';

                            const avatarUrl = conv.type === 'GROUP'
                                ? getAvatarUrl(conv.groupInfo?.avatar || null)
                                : getAvatarUrl(otherParticipant?.user.avatar || null);

                            const isSelected = selectedConversationId === conv.id;

                            return (
                                <label
                                    key={conv.id}
                                    className={`
                                    flex
                                    items-center
                                    gap-3
                                    p-2
                                    rounded-xl
                                    cursor-pointer
                                    transition-colors
                                    ${isSelected ? 'bg-primary/10' : 'hover:bg-border/30'}
                                    `}
                                >
                                    <input
                                        type="radio"
                                        name="conversation"
                                        checked={isSelected}
                                        onChange={() => setSelectedConversationId(conv.id)}
                                        className="w-4 h-4 accent-primary"
                                    />
                                    <div
                                        className="
                                        w-10
                                        h-10
                                        rounded-full
                                        bg-gradient-primary
                                        flex
                                        items-center
                                        justify-center
                                        overflow-hidden
                                        shrink-0
                                        ">
                                        {avatarUrl ? (
                                            <Image
                                                src={avatarUrl}
                                                alt={displayName}
                                                className="w-full h-full object-cover"
                                                width={40}
                                                height={40}
                                                unoptimized
                                            />
                                        ) : (
                                            <span className="text-white font-bold text-sm">
                                                {displayName[0]}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm text-primary truncate">
                                            {displayName}
                                        </p>
                                    </div>
                                </label>
                            );
                        })
                    )}
                </div>

                {/* فوتر */}
                <div
                    className="
                    p-4
                    border-t
                    border-border
                    bg-background/50
                    ">
                    <button
                        onClick={handleForward}
                        disabled={forwarding || !selectedConversationId}
                        className="
                        w-full
                        flex
                        items-center
                        justify-center
                        gap-2
                        py-3
                        bg-primary
                        text-white
                        rounded-xl
                        font-medium
                        hover:bg-secondary
                        transition-colors
                        disabled:opacity-50
                        ">
                        {forwarding && <Loader2 size={16} className="animate-spin" />}
                        فوروارد
                    </button>
                </div>
            </div>
        </div>
    );
};