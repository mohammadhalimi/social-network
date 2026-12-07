// app/components/chat/GroupInfoModal.tsx
'use client';

import Image from 'next/image';
import toast from 'react-hot-toast';
import { useState, useEffect } from 'react';
import { AddMemberModal } from './AddMemberModal';
import { useMutation } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import { X, Loader2, UserPlus, Crown, Shield, User } from 'lucide-react';
import { IConversation, UPDATE_GROUP_INFO, ADD_MEMBER } from '@/app/graphql/chat.queries';

interface GroupInfoModalProps {
    isOpen: boolean;
    onClose: () => void;
    conversation: IConversation;
}

export const GroupInfoModal = ({ isOpen, onClose, conversation }: GroupInfoModalProps) => {
    const currentUser = useAppSelector((state) => state.auth.user);
    const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');

    useEffect(() => {
        if (conversation?.groupInfo) {
            setName(conversation.groupInfo.name);
            setDescription(conversation.groupInfo.description || '');
        }
    }, [conversation]);

    const [updateGroupInfo, { loading: updating }] = useMutation(UPDATE_GROUP_INFO);

    if (!isOpen || !conversation) return null;

    const currentParticipant = conversation.participants.find(
        (p) => p.user.id === currentUser?.id
    );
    const isOwner = currentParticipant?.role === 'OWNER';
    const isAdmin = currentParticipant?.role === 'ADMIN';
    const canEdit = isOwner || isAdmin;

    const handleSaveInfo = async () => {
        if (!name.trim()) return toast.error('نام گروه نمی‌تواند خالی باشد');
        try {
            await updateGroupInfo({
                variables: { conversationId: conversation.id, name, description },
            });
            toast.success('اطلاعات گروه به‌روزرسانی شد');
        } catch (err: any) {
            toast.error(err.message || 'خطا در ویرایش');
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
                h-[85vh]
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
                        اطلاعات گروه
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

                {/* محتوا */}
                <div
                    className="
                    flex-1
                    overflow-y-auto
                    p-4
                    space-y-6
                    ">
                    {/* عکس و اسم */}
                    <div
                        className="
                        flex
                        flex-col
                        items-center
                        gap-3
                        ">
                        <div
                            className="
                            w-24
                            h-24
                            rounded-full
                            bg-gradient-primary
                            flex
                            items-center
                            justify-center
                            overflow-hidden
                            ">
                            {conversation.groupInfo?.avatar ? (
                                <Image
                                    src={getAvatarUrl(conversation.groupInfo.avatar)!}
                                    alt={name}
                                    className="w-full h-full object-cover"
                                    width={96}
                                    height={96}
                                    unoptimized
                                />
                            ) : (
                                <span
                                    className="
                                    text-white
                                    font-bold
                                    text-3xl
                                    ">
                                    {name[0] || 'G'}
                                </span>
                            )}
                        </div>
                        {canEdit && (
                            <div className="w-full space-y-2">
                                <input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="
                                    w-full
                                    text-center
                                    bg-background
                                    border
                                    border-border
                                    rounded-xl
                                    p-2
                                    text-primary
                                    font-bold
                                    outline-none
                                    "
                                />
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="توضیحات گروه..."
                                    className="
                                    w-full
                                    bg-background
                                    border
                                    border-border
                                    rounded-xl
                                    p-2
                                    text-sm
                                    text-primary
                                    resize-none
                                    outline-none
                                    "
                                    rows={2}
                                />
                                <button
                                    onClick={handleSaveInfo}
                                    disabled={updating}
                                    className="
                                    w-full
                                    py-2
                                    bg-primary
                                    text-white
                                    rounded-xl
                                    text-sm
                                    hover:bg-secondary
                                    disabled:opacity-50
                                    ">
                                    {updating ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
                                </button>
                            </div>
                        )}
                        {!canEdit && (
                            <div className="text-center">
                                <h3 className="font-bold text-primary text-lg">{name}</h3>
                                <p className="text-sm text-secondary">{description || 'بدون توضیحات'}</p>
                            </div>
                        )}
                    </div>

                    {/* لیست اعضا */}
                    <div>
                        <div
                            className="
                            flex
                            items-center
                            justify-between
                            mb-3
                            ">
                            <h3
                                className="
                                text-sm
                                font-bold
                                text-primary
                                ">
                                اعضا ({conversation.participants.length})
                            </h3>
                            {canEdit && (
                                <button
                                    onClick={() => setIsAddMemberOpen(true)}
                                    className="
                                    flex
                                    items-center
                                    gap-1
                                    text-xs
                                    text-primary
                                    hover:underline
                                    ">
                                    <UserPlus size={14} />
                                    افزودن عضو
                                </button>
                            )}
                        </div>

                        <div className="space-y-2">
                            {conversation.participants.map((p) => (
                                <div
                                    key={p.id}
                                    className="
                                    flex
                                    items-center
                                    gap-3
                                    p-2
                                    rounded-xl
                                    bg-background/50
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
                                        ">
                                        {p.user.avatar ? (
                                            <Image
                                                src={getAvatarUrl(p.user.avatar)!}
                                                alt={p.user.fullName}
                                                className="w-full h-full object-cover"
                                                width={36}
                                                height={36}
                                                unoptimized
                                            />
                                        ) : (
                                            <span className="text-white font-bold text-sm">
                                                {p.user.fullName[0]}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm text-primary">{p.user.fullName}</p>
                                        <p className="text-xs text-secondary">@{p.user.username}</p>
                                    </div>
                                    {/* نشانگر نقش */}
                                    {/* نشانگر نقش */}
                                    {p.role === 'OWNER' && (
                                        <span title="مالک">
                                            <Crown size={16} className="text-yellow-500" />
                                        </span>
                                    )}
                                    {p.role === 'ADMIN' && (
                                        <span title="ادمین">
                                            <Shield size={16} className="text-blue-500" />
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            <AddMemberModal
                isOpen={isAddMemberOpen}
                onClose={() => setIsAddMemberOpen(false)}
                conversation={conversation}
            />
        </div>
    );
};