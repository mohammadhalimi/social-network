// app/components/chat/AddMemberModal.tsx
'use client';

import Image from 'next/image';
import toast from 'react-hot-toast';
import { useState, useEffect } from 'react';
import { X, Loader2, Search } from 'lucide-react';
import { useAppSelector } from '@/app/redux/hooks';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import { GET_FOLLOWERS } from '@/app/graphql/user.queries';
import { useQuery, useMutation } from '@apollo/client/react';
import { ADD_MEMBER, IConversation } from '@/app/graphql/chat.queries';

interface AddMemberModalProps {
    isOpen: boolean;
    onClose: () => void;
    conversation: IConversation;
}

export const AddMemberModal = ({ isOpen, onClose, conversation }: AddMemberModalProps) => {
    const currentUser = useAppSelector((state) => state.auth.user);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

    // ✅ ریست کردن انتخاب‌ها هنگام باز شدن
    useEffect(() => {
        if (isOpen) {
            setSelectedUserIds([]);
            setSearchTerm('');
        }
    }, [isOpen]);

    const { data, loading } = useQuery(GET_FOLLOWERS, {
        variables: { userId: currentUser?.id, limit: 50, offset: 0 },
        skip: !isOpen,
    });

    const [addMember, { loading: adding }] = useMutation(ADD_MEMBER, {
        // ✅ در اینجا می‌تونیم refetch برای چت اصلی انجام بدیم، ولی چون props والد پاس داده می‌شه، بعد از بستن مودال، خود والد آپدیت می‌شه (یا باید بگیم).
        refetchQueries: ['GetConversations'],
    });

    if (!isOpen) return null;

    // ✅ اعضایی که از قبل تو گروه هستن رو فیلتر کن
    const existingMemberIds = conversation.participants.map((p) => p.user.id);
    const followers = data?.getFollowers?.users || [];
    const filteredFollowers = followers.filter(
        (u: any) =>
            !existingMemberIds.includes(u.id) &&
            (u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                u.username.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const toggleUser = (userId: string) => {
        setSelectedUserIds((prev) =>
            prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
        );
    };

    const handleAdd = async () => {
        if (selectedUserIds.length === 0) return toast.error('حداقل یک کاربر انتخاب کنید');

        try {
            // ✅ اضافه کردن تک تک کاربران
            await Promise.all(
                selectedUserIds.map((userId) =>
                    addMember({ variables: { conversationId: conversation.id, userId } })
                )
            );
            toast.success('اعضا با موفقیت اضافه شدند');
            onClose();
        } catch (err: any) {
            toast.error(err.message || 'خطا در افزودن اعضا');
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
                        افزودن عضو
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

                {/* جستجو */}
                <div className="p-4 border-b border-border">
                    <div className="relative">
                        <Search
                            size={16}
                            className="
                            absolute
                            right-3
                            top-1/2
                            -translate-y-1/2
                            text-secondary
                            "/>
                        <input
                            type="text"
                            placeholder="جستجوی فالوور..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="
                            w-full
                            bg-background
                            border
                            border-border
                            rounded-xl
                            py-2
                            pr-10
                            pl-3
                            text-sm
                            outline-none
                            "
                        />
                    </div>
                </div>

                {/* لیست کاربران */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {loading ? (
                        <div className="flex justify-center py-4">
                            <Loader2 size={24} className="animate-spin text-primary" />
                        </div>
                    ) : filteredFollowers.length === 0 ? (
                        <p className="text-center text-sm text-secondary">
                            هیچ فالووری برای افزودن پیدا نشد.
                        </p>
                    ) : (
                        filteredFollowers.map((user: any) => (
                            <label
                                key={user.id}
                                className="
                                flex
                                items-center
                                gap-3
                                p-2
                                hover:bg-border/30
                                rounded-lg
                                cursor-pointer
                                ">
                                <input
                                    type="checkbox"
                                    checked={selectedUserIds.includes(user.id)}
                                    onChange={() => toggleUser(user.id)}
                                    className="
                                    w-4
                                    h-4
                                    accent-primary
                                    "
                                />
                                <div
                                    className="
                                    w-8
                                    h-8
                                    rounded-full
                                    bg-gradient-primary
                                    flex
                                    items-center
                                    justify-center
                                    overflow-hidden
                                    ">
                                    {user.avatar ? (
                                        <Image
                                            src={getAvatarUrl(user.avatar)!}
                                            alt={user.fullName}
                                            className="w-full h-full object-cover"
                                            width={32}
                                            height={32}
                                            unoptimized
                                        />
                                    ) : (
                                        <span className="text-white text-xs font-bold">
                                            {user.fullName[0]}
                                        </span>
                                    )}
                                </div>
                                <div>
                                    <p className="text-sm text-primary">{user.fullName}</p>
                                    <p className="text-xs text-secondary">@{user.username}</p>
                                </div>
                            </label>
                        ))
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
                        onClick={handleAdd}
                        disabled={adding || selectedUserIds.length === 0}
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
                        {adding && <Loader2 size={16} className="animate-spin" />}
                        افزودن به گروه
                    </button>
                </div>
            </div>
        </div>
    );
};