// app/components/chat/CreateGroupModal.tsx
'use client';

import Image from 'next/image';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { X, Loader2, Search } from 'lucide-react';
import { useAppSelector } from '@/app/redux/hooks';
import { getAvatarUrl } from '@/app/lib/utils/avatar';
import { GET_FOLLOWERS } from '@/app/graphql/user.queries';
import { useQuery, useMutation } from '@apollo/client/react';
import { CREATE_GROUP, GET_CONVERSATIONS } from '@/app/graphql/chat.queries';

interface CreateGroupModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const CreateGroupModal = ({ isOpen, onClose }: CreateGroupModalProps) => {
    const router = useRouter();
    const currentUser = useAppSelector((state) => state.auth.user);

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

    // ✅ دریافت لیست فالوورها
    const { data, loading } = useQuery(GET_FOLLOWERS, {
        variables: { userId: currentUser?.id, limit: 50, offset: 0 },
        skip: !isOpen,
    });

    const [createGroup, { loading: creating }] = useMutation(CREATE_GROUP, {
        refetchQueries: [{ query: GET_CONVERSATIONS, variables: { limit: 20, offset: 0 } }], // ✅ این خط اضافه شد
    });

    if (!isOpen) return null;

    const followers = data?.getFollowers?.users || [];
    const filteredFollowers = followers.filter((u: any) =>
        u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.username.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const toggleUser = (userId: string) => {
        setSelectedUserIds((prev) =>
            prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
        );
    };

    const handleCreate = async () => {
        if (!name.trim()) {
            toast.error('نام گروه را وارد کنید');
            return;
        }
        if (selectedUserIds.length === 0) {
            toast.error('حداقل یک عضو انتخاب کنید');
            return;
        }

        try {
            const { data: res } = await createGroup({
                variables: { name, description, memberIds: selectedUserIds },
            });

            // ✅ چک کردن اینکه conversation وجود داره
            if (res?.createGroup?.success && res.createGroup.conversation) {
                toast.success('گروه ساخته شد');
                onClose();
                router.push(`/messages/${res.createGroup.conversation.id}`);
            } else {
                toast.error(res?.createGroup?.message || 'خطا در ساخت گروه');
            }
        } catch (err: any) {
            toast.error(err.message || 'خطا در ساخت گروه');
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
                h-[80vh]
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
                        ساخت گروه جدید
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

                {/* فرم */}
                <div
                    className="
                    p-4
                    flex-1
                    overflow-y-auto
                    space-y-4
                    ">
                    <input
                        type="text"
                        placeholder="نام گروه"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="
                        w-full
                        bg-background
                        border
                        border-border
                        rounded-xl
                        p-3
                        text-sm
                        text-primary
                        outline-none
                        focus:ring-2
                        focus:ring-primary/40
                        "
                    />
                    <input
                        type="text"
                        placeholder="توضیحات (اختیاری)"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="
                        w-full
                        bg-background
                        border
                        border-border
                        rounded-xl
                        p-3
                        text-sm
                        text-primary
                        outline-none
                        focus:ring-2
                        focus:ring-primary/40
                        "
                    />

                    <div>
                        <h3
                            className="
                            text-sm
                            font-medium
                            text-primary
                            mb-2
                            ">
                            افزودن اعضا
                        </h3>
                        <div
                            className="
                            relative
                            mb-2
                            ">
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

                        {loading ? (
                            <div className="flex justify-center py-4">
                                <Loader2 size={24} className="animate-spin text-primary" />
                            </div>
                        ) : (
                            <div className="space-y-1">
                                {filteredFollowers.map((user: any) => (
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
                                ))}
                            </div>
                        )}
                    </div>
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
                        onClick={handleCreate}
                        disabled={creating || !name.trim() || selectedUserIds.length === 0}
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
                        {creating && <Loader2 size={16} className="animate-spin" />}
                        ساخت گروه
                    </button>
                </div>
            </div>
        </div>
    );
};