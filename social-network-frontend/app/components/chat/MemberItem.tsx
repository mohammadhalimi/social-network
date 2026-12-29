// app/components/chat/MemberItem.tsx
'use client';

import { useState } from 'react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import { useMutation } from '@apollo/client/react';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import { ConfirmModal } from '@/app/components/profile/posts/ConfirmModal';
import { PROMOTE_TO_ADMIN, DEMOTE_TO_MEMBER, REMOVE_MEMBER } from '@/app/graphql/chat.queries';
import { Crown, Shield, MoreVertical, UserMinus, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
    TRANSFER_OWNERSHIP,
    TOGGLE_CAN_ADD_MEMBERS,
    IConversationParticipant
} from '@/app/graphql/chat.queries';

interface MemberItemProps {
    participant: IConversationParticipant;
    conversationId: string;
    currentUserRole: string;
    currentUserId: string;
}

export const MemberItem = ({ participant, conversationId, currentUserRole, currentUserId }: MemberItemProps) => {
    const [showMenu, setShowMenu] = useState(false);
    const [isRemoveConfirmOpen, setIsRemoveConfirmOpen] = useState(false);
    const [isTransferConfirmOpen, setIsTransferConfirmOpen] = useState(false);
    const [promote] = useMutation(PROMOTE_TO_ADMIN, { refetchQueries: ['GetConversations'] });
    const [demote] = useMutation(DEMOTE_TO_MEMBER, { refetchQueries: ['GetConversations'] });
    const [remove] = useMutation(REMOVE_MEMBER, { refetchQueries: ['GetConversations'] });
    const [toggleCanAdd] = useMutation(TOGGLE_CAN_ADD_MEMBERS, {
        refetchQueries: ['GetConversations'],
    });
    const [transferOwnership] = useMutation(TRANSFER_OWNERSHIP, {
        refetchQueries: ['GetConversations'],
    });
    const isOwner = participant.role === 'OWNER';
    const isAdmin = participant.role === 'ADMIN';
    const isMe = participant.user.id === currentUserId;
    const canTransferOwnership = currentUserRole === 'OWNER' && participant.role === 'ADMIN';
    // ✅ مدیرت نقش‌ها فقط برای مالک (روی ادمین‌ها و اعضای دیگه)
    const canManageRoles = currentUserRole === 'OWNER' && !isOwner && !isMe;
    // ✅ حذف عضو: مالک روی همه (به جز خودش)، ادمین روی اعضای عادی (نه روی مالک/ادمین‌های دیگه)
    const canRemove = !isMe && (
        currentUserRole === 'OWNER' ||
        (currentUserRole === 'ADMIN' && participant.role === 'MEMBER')
    );

    // اگه هیچ اختیاری نداریم، منو رو نشون نده
    const hasActions = canManageRoles || canRemove || canTransferOwnership; // ✅

    const handleAction = async (action: 'promote' | 'demote') => {
        setShowMenu(false);
        try {
            if (action === 'promote') {
                await promote({ variables: { conversationId, userId: participant.user.id } });
                toast.success('کاربر به ادمین ارتقا یافت');
            } else if (action === 'demote') {
                await demote({ variables: { conversationId, userId: participant.user.id } });
                toast.success('کاربر به عضو عادی تنزل یافت');
            }
        } catch (err: any) {
            toast.error(err.message || 'خطا در انجام عملیات');
        }
    };

    const handleConfirmRemove = async () => {
        setIsRemoveConfirmOpen(false);
        try {
            await remove({ variables: { conversationId, userId: participant.user.id } });
            toast.success('عضو از گروه حذف شد');
        } catch (err: any) {
            toast.error(err.message || 'خطا در حذف عضو');
        }
    };

    const handleToggleCanAdd = async () => {
        try {
            await toggleCanAdd({
                variables: {
                    conversationId,
                    userId: participant.user.id,
                    canAddMembers: !participant.canAddMembers,
                },
            });
            toast.success(participant.canAddMembers ? 'اجازه افزودن عضو لغو شد' : 'اجازه افزودن عضو داده شد');
        } catch (err: any) {
            toast.error(err.message || 'خطا در تغییر تنظیمات');
        }
    };

    const handleTransferOwnership = async () => {
        setIsTransferConfirmOpen(false); // بستن مودال
        try {
            await transferOwnership({
                variables: {
                    conversationId,
                    newOwnerId: participant.user.id,
                },
            });
            toast.success('مالکیت گروه منتقل شد');
        } catch (err: any) {
            toast.error(err.message || 'خطا در انتقال مالکیت');
        }
        setShowMenu(false);
    };

    return (
        <>
            <div
                className="
                flex
                items-center
                gap-3
                p-2
                rounded-xl
                bg-background/50
                relative
                ">
                <div
                    className="
                    w-9
                    h-9
                    rounded-full
                    bg-gradient-primary
                    flex
                    items-center
                    justify-center
                    overflow-hidden
                    shrink-0
                    ">
                    {participant.user.avatar ? (
                        <Image
                            src={getAvatarUrl(participant.user.avatar)!}
                            alt={participant.user.fullName}
                            className="w-full h-full object-cover"
                            width={36}
                            height={36}
                            unoptimized
                        />
                    ) : (
                        <span className="text-white font-bold text-sm">
                            {participant.user.fullName[0]}
                        </span>
                    )}
                </div>

                <div className="flex-1 min-w-0">
                    <p className="text-sm text-primary truncate">{participant.user.fullName}</p>
                    <p className="text-xs text-secondary truncate">@{participant.user.username}</p>
                </div>

                {/* نشانگر نقش */}
                {/* نشانگر نقش */}
                {isOwner && (
                    <span title="مالک">
                        <Crown size={16} className="text-yellow-500" />
                    </span>
                )}
                {isAdmin && (
                    <>
                        <span title="ادمین">
                            <Shield size={16} className="text-blue-500" />
                        </span>
                        {/* ✅ Toggle اجازه افزودن عضو (فقط برای مالک) */}
                        {currentUserRole === 'OWNER' && (
                            <label className="flex items-center gap-2 cursor-pointer mr-2" title="اجازه افزودن عضو">
                                <input
                                    type="checkbox"
                                    checked={participant.canAddMembers}
                                    onChange={handleToggleCanAdd}
                                    className="w-4 h-4 accent-primary"
                                />
                                <span className="text-xs text-secondary">اجازه افزودن</span>
                            </label>
                        )}
                    </>
                )}

                {/* منوی عملیات */}
                {hasActions && (
                    <div className="relative">
                        <button
                            onClick={() => setShowMenu(!showMenu)}
                            className="
                            p-1
                            text-secondary
                            hover:text-primary
                            transition-colors
                            cursor-pointer
                            "
                        >
                            <MoreVertical size={18} />
                        </button>

                        {showMenu && (
                            <>
                                {/* Backdrop برای بستن منو با کلیک بیرون */}
                                <div
                                    className="fixed inset-0 z-40"
                                    onClick={() => setShowMenu(false)}
                                />

                                <div
                                    className="
                                    absolute
                                    top-full
                                    left-0
                                    mt-1
                                    bg-card
                                    border
                                    border-border
                                    shadow-lg
                                    rounded-lg
                                    py-1
                                    z-50
                                    min-w-40
                                    ">
                                    {canManageRoles && !isAdmin && (
                                        <button
                                            onClick={() => handleAction('promote')}
                                            className="flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-border/50 w-full text-right cursor-pointer"
                                        >
                                            <ShieldCheck size={14} /> ارتقا به ادمین
                                        </button>
                                    )}
                                    {canManageRoles && isAdmin && (
                                        <button
                                            onClick={() => handleAction('demote')}
                                            className="flex items-center gap-2 px-3 py-2 text-sm text-yellow-600 hover:bg-border/50 w-full text-right cursor-pointer"
                                        >
                                            <ShieldAlert size={14} /> تنزل به عضو
                                        </button>
                                    )}
                                    {canRemove && (
                                        <button
                                            onClick={() => { setShowMenu(false); setIsRemoveConfirmOpen(true); }}
                                            className="flex items-center gap-2 px-3 py-2 text-sm text-red-500 hover:bg-red-500/10 w-full text-right cursor-pointer"
                                        >
                                            <UserMinus size={14} /> حذف از گروه
                                        </button>
                                    )}
                                    {canTransferOwnership && (
                                        <button
                                            onClick={() => {
                                                setShowMenu(false);
                                                setIsTransferConfirmOpen(true); // ✅ باز کردن مودال
                                            }}
                                            className="
                                            flex
                                            items-center
                                            gap-2
                                            px-3
                                            py-2
                                            text-sm
                                            text-purple-500
                                            hover:bg-purple-500/10
                                            w-full
                                            text-right
                                            cursor-pointer
                                            "
                                        >
                                            <Crown size={14} /> انتقال مالکیت
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* مودال تایید حذف */}
            <ConfirmModal
                isOpen={isRemoveConfirmOpen}
                title="حذف عضو"
                message={`آیا از حذف ${participant.user.fullName} از گروه مطمئن هستید؟`}
                confirmText="حذف"
                cancelText="انصراف"
                onConfirm={handleConfirmRemove}
                onCancel={() => setIsRemoveConfirmOpen(false)}
            />
            <ConfirmModal
                isOpen={isTransferConfirmOpen}
                title="انتقال مالکیت گروه"
                message={`آیا از انتقال مالکیت گروه به ${participant.user.fullName} مطمئن هستید؟ پس از انتقال، شما به ادمین تنزل پیدا می‌کنید.`}
                confirmText="انتقال مالکیت"
                cancelText="انصراف"
                onConfirm={handleTransferOwnership}
                onCancel={() => setIsTransferConfirmOpen(false)}
            />
        </>
    );
};