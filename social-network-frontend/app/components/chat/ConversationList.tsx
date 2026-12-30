// app/components/chat/ConversationList.tsx
'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { faIR } from 'date-fns/locale';
import { usePathname } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { useAppSelector } from '@/app/redux/hooks';
import { Loader2, MessageSquare, Plus, MoreVertical, Trash2 } from 'lucide-react';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import { CreateGroupModal } from './CreateGroupModal';
import { useQuery, useMutation } from '@apollo/client/react';
import { ConfirmModal } from '@/app/components/profile/posts/ConfirmModal';
import { GET_CONVERSATIONS, DELETE_CONVERSATION } from '@/app/graphql/chat.queries';

export const ConversationList = () => {
    const [showMenuId, setShowMenuId] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
    const [hardDelete, setHardDelete] = useState(false);
    const [deleteConversation] = useMutation(DELETE_CONVERSATION, {
        refetchQueries: ['GetConversations'],
    });

    const currentUser = useAppSelector((state) => state.auth.user);
    const pathname = usePathname();
    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

    const { data, loading, error } = useQuery(GET_CONVERSATIONS, {
        variables: { limit: 20, offset: 0 },
    });

    const conversations = data?.getConversations || [];

    const handleDelete = async () => {
        if (!deleteTarget) return;
        try {
            await deleteConversation({
                variables: {
                    conversationId: deleteTarget.id,
                    hardDelete,
                },
            });
            toast.success(hardDelete ? 'چت برای همه حذف شد' : 'چت از لیست شما حذف شد');
        } catch (err: any) {
            toast.error(err.message || 'خطا در حذف چت');
        } finally {
            setDeleteTarget(null);
            setHardDelete(false);
        }
    };

    return (
        <div className="flex flex-col h-full">
            {/* هدر */}
            <div className="flex items-center justify-between p-4 border-b border-border bg-card">
                <h1 className="text-lg font-bold text-primary">پیام‌ها</h1>
                <button
                    onClick={() => setIsGroupModalOpen(true)}
                    className="p-2 bg-primary/10 text-primary rounded-xl hover:bg-primary/20 transition-colors cursor-pointer"
                    title="ساخت گروه"
                >
                    <Plus size={20} />
                </button>
            </div>

            {/* لیست */}
            <div className="flex-1 overflow-y-auto divide-y divide-border">
                {loading ? (
                    <div className="flex items-center justify-center py-10">
                        <Loader2 className="w-6 h-6 text-primary animate-spin" />
                    </div>
                ) : error ? (
                    <div className="text-center py-10 text-red-500 text-sm">
                        خطا در دریافت چت‌ها
                    </div>
                ) : conversations.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-secondary">
                        <MessageSquare size={48} className="mb-4 opacity-50" />
                        <p className="text-sm">هنوز هیچ چتی ندارید.</p>
                    </div>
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

                        const lastMessage = conv.lastMessage;
                        const isActive = pathname === `/messages/${conv.id}`;

                        return (
                            // ✅ هر چت داخل یه div با relative
                            <div key={conv.id} className="relative flex items-center">
                                <Link
                                    href={`/messages/${conv.id}`}
                                    className={`
                                    flex
                                    flex-1
                                    items-center
                                    gap-3
                                    p-3
                                    transition-colors
                                    ${isActive ? 'bg-primary/10' : 'hover:bg-border/30'}
                                    `}
                                >
                                    <div className="flex items-center justify-center w-10 h-10 bg-gradient-primary rounded-full overflow-hidden shrink-0">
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
                                        <h3 className="text-primary font-semibold text-sm truncate">
                                            {displayName}
                                        </h3>
                                        <p className="text-secondary text-xs truncate">
                                            {lastMessage?.content || (lastMessage?.type === 'IMAGE' ? '🖼️ عکس' : 'پیام جدید')}
                                        </p>
                                    </div>

                                    {lastMessage && (
                                        <span className="text-[10px] text-secondary shrink-0">
                                            {formatDistanceToNow(new Date(lastMessage.createdAt), {
                                                addSuffix: true,
                                                locale: faIR,
                                            })}
                                        </span>
                                    )}

                                    {conv.unreadCount > 0 && (
                                        <span className="flex items-center justify-center w-5 h-5 bg-primary text-white text-[10px] font-bold rounded-full shrink-0">
                                            {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                                        </span>
                                    )}
                                </Link>

                                {/* ✅ دکمه سه‌نقطه (کنار Link، داخل div با relative) */}
                                <button
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setShowMenuId(showMenuId === conv.id ? null : conv.id);
                                    }}
                                    className="p-2 text-secondary hover:text-primary transition-colors shrink-0"
                                >
                                    <MoreVertical size={16} />
                                </button>

                                {/* ✅ منوی سه‌نقطه */}
                                {showMenuId === conv.id && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-40"
                                            onClick={() => setShowMenuId(null)}
                                        />
                                        <div className="absolute top-full left-0 mt-1 bg-card border border-border shadow-lg rounded-lg py-1 z-50 min-w-32">
                                            <button
                                                onClick={() => {
                                                    setDeleteTarget(conv);
                                                    setShowMenuId(null);
                                                    setHardDelete(false);
                                                }}
                                                className="flex items-center gap-2 px-3 py-2 text-sm text-red-500 hover:bg-red-500/10 w-full text-right cursor-pointer"
                                            >
                                                <Trash2 size={14} /> حذف چت
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* مودال ساخت گروه */}
            <CreateGroupModal
                isOpen={isGroupModalOpen}
                onClose={() => setIsGroupModalOpen(false)}
            />

            {/* ✅ مودال تایید حذف چت */}
            {deleteTarget && (
                <ConfirmModal
                    isOpen={!!deleteTarget}
                    title="حذف چت"
                    message={
                        <div>
                            <p className="mb-2">آیا از حذف این چت مطمئن هستید؟</p>
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={hardDelete}
                                    onChange={(e) => setHardDelete(e.target.checked)}
                                    className="w-4 h-4 accent-primary"
                                />
                                حذف برای همه (غیرقابل بازگشت)
                            </label>
                        </div>
                    }
                    confirmText="حذف"
                    cancelText="انصراف"
                    onConfirm={handleDelete}
                    onCancel={() => {
                        setDeleteTarget(null);
                        setHardDelete(false);
                    }}
                />
            )}
        </div>
    );
};