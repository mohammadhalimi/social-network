// app/components/chat/GroupInfoModal.tsx
'use client';

import Image from 'next/image';
import toast from 'react-hot-toast';
import { MemberItem } from './MemberItem';
import { useState, useEffect, useRef } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { AddMemberModal } from './AddMemberModal';
import { useMutation } from '@apollo/client/react';
import { useAppSelector } from '@/app/redux/hooks';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import { X, UserPlus, LogOut } from 'lucide-react';
import { uploadChatMedia } from '@/app/lib/upload';
import { ConfirmModal } from '@/app/components/profile/posts/ConfirmModal';
import { ImagePreviewModal } from '@/app/components/UserName/ImagePreviewModal';
import { IConversation, UPDATE_GROUP_INFO, LEAVE_GROUP } from '@/app/graphql/chat.queries';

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
    const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
    const [leaveGroup] = useMutation(LEAVE_GROUP, { refetchQueries: ['GetConversations'] });
    const [updateGroupInfo, { loading: updating }] = useMutation(UPDATE_GROUP_INFO, {
        refetchQueries: ['GetConversations'], // ✅ اضافه شد
    });
    useEffect(() => {
        if (conversation?.groupInfo) {
            setName(conversation.groupInfo.name);
            setDescription(conversation.groupInfo.description || '');
        }
    }, [conversation]);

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

    const handleLeaveGroup = async () => {
        setIsLeaveConfirmOpen(false);
        try {
            await leaveGroup({ variables: { conversationId: conversation.id } });
            toast.success('از گروه خارج شدید');
            onClose();
        } catch (err: any) {
            toast.error(err.message || 'خطا در خروج از گروه');
        }
    };

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploadingAvatar(true);
        try {
            // ۱. آپلود عکس
            const uploadResult = await uploadChatMedia(file);
            if (!uploadResult.success || !uploadResult.url) {
                throw new Error(uploadResult.error);
            }

            // ۲. آپدیت اطلاعات گروه
            await updateGroupInfo({
                variables: {
                    conversationId: conversation.id,
                    avatar: uploadResult.url,
                },
            });
            toast.success('عکس گروه تغییر کرد');
        } catch (err: any) {
            toast.error(err.message || 'خطا در آپلود عکس');
        } finally {
            setIsUploadingAvatar(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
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
                    <div className="flex flex-col items-center gap-3">
                        {/* ✅ اضافه کردن relative */}
                        <div className="relative">
                            <div
                                onClick={() => {
                                    if (conversation.groupInfo?.avatar) {
                                        setIsAvatarModalOpen(true);
                                    }
                                }}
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
                                        className="w-full h-full object-cover cursor-pointer"
                                        width={96}
                                        height={96}
                                        unoptimized
                                    />
                                ) : (
                                    <span className="text-white font-bold text-3xl">{name[0] || 'G'}</span>
                                )}
                            </div>
                            {canEdit && (
                                <>
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        onChange={handleAvatarChange}
                                        className="hidden"
                                        accept="image/*"
                                    />
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploadingAvatar}
                                        className="
                                        absolute
                                        bottom-0
                                        left-0
                                        p-1.5
                                        bg-primary
                                        text-white
                                        rounded-full
                                        hover:bg-secondary
                                        transition-colors
                                        disabled:opacity-50
                                        "
                                        title="تغییر عکس گروه"
                                    >
                                        {isUploadingAvatar ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
                                    </button>
                                </>
                            )}
                        </div>

                        {/* ✅ فرم ویرایش اسم و توضیحات (بیرون از شرط canEdit، همیشه نشون داده بشه) */}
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
                                    outline-none"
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
                                    outline-none"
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
                                    disabled:opacity-50"
                                >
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
                            <h1
                                className="
                                text-sm
                                font-bold
                                text-primary
                                ">
                                اعضا ({conversation.participants.length})
                            </h1>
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
                            {/* ✅ استفاده از MemberItem */}
                            {conversation.participants.map((p) => (
                                <MemberItem
                                    key={p.id}
                                    participant={p}
                                    conversationId={conversation.id}
                                    currentUserRole={currentParticipant?.role || 'MEMBER'}
                                    currentUserId={currentUser?.id || ''}
                                />
                            ))}
                        </div>
                    </div>
                </div>

                {/* دکمه خروج از گروه (فقط برای غیر مالک) */}
                {!isOwner && (
                    <div
                        className="
                        p-4
                        border-t
                        border-border
                        ">
                        <button
                            onClick={() => setIsLeaveConfirmOpen(true)}
                            className="
                            w-full
                            flex
                            items-center
                            justify-center
                            gap-2
                            py-3
                            bg-red-500/10
                            text-red-500
                            rounded-xl
                            font-medium
                            hover:bg-red-500/20
                            transition-colors
                            ">
                            <LogOut size={16} />
                            خروج از گروه
                        </button>
                    </div>
                )}
            </div>

            {/* مودال‌ها */}
            <AddMemberModal
                isOpen={isAddMemberOpen}
                onClose={() => setIsAddMemberOpen(false)}
                conversation={conversation}
            />

            <ConfirmModal
                isOpen={isLeaveConfirmOpen}
                title="خروج از گروه"
                message="آیا مطمئن هستید که می‌خواهید از این گروه خارج شوید؟"
                confirmText="خروج"
                cancelText="انصراف"
                onConfirm={handleLeaveGroup}
                onCancel={() => setIsLeaveConfirmOpen(false)}
            />
            {conversation.groupInfo?.avatar && (
                <ImagePreviewModal
                    isOpen={isAvatarModalOpen}
                    onClose={() => setIsAvatarModalOpen(false)}
                    imageUrl={getAvatarUrl(conversation.groupInfo.avatar)!}
                    altText={name}
                />
            )}
        </div>
    );
};