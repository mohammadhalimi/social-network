// app/messages/[id]/components/ChatHeader.tsx
'use client';

import { ArrowRight, MoreVertical } from 'lucide-react';

interface ChatHeaderProps {
    displayName: string;
    isOnline: boolean;
    isGroup: boolean;
    isPrivate: boolean;
    showMenu: boolean;
    onMenuToggle: () => void;
    onBack: () => void;
    onGroupInfoClick: () => void;
    onBlockClick: () => void;
    typingUsers?: { id: string; fullName: string }[];
    participantsCount?: number;
}

export const ChatHeader = ({
    displayName,
    isOnline,
    isGroup,
    isPrivate,
    showMenu,
    onMenuToggle,
    onBack,
    onGroupInfoClick,
    onBlockClick,
    typingUsers,
    participantsCount,
}: ChatHeaderProps) => (
    <div className="flex items-center gap-3 p-4 bg-card border-b border-border sticky top-0 z-10">
        <button onClick={onBack} className="p-2 rounded-full hover:bg-border lg:hidden">
            <ArrowRight size={20} className="text-primary" />
        </button>
        <div
            className="cursor-pointer flex-1"
            onClick={() => isGroup && onGroupInfoClick()}
        >
            <h2 className="font-bold text-primary">{displayName}</h2>
            <p className={`text-xs ${typingUsers?.length ? 'text-primary' : isOnline ? 'text-green-500' : 'text-secondary'}`}>
                {typingUsers?.length
                    ? (isGroup
                        ? `${typingUsers.map(u => u.fullName).join('، ')} در حال تایپ...`
                        : 'در حال تایپ...'
                    )
                    : isGroup
                        ? `${participantsCount || 0} عضو` // ✅ تعداد اعضا
                        : isOnline
                            ? 'آنلاین'
                            : 'آخرین بازدید اخیراً'
                }
            </p>
        </div>
        {isPrivate && (
            <div className="relative">
                <button onClick={onMenuToggle} className="p-2 text-secondary hover:text-primary">
                    <MoreVertical size={20} />
                </button>
                {showMenu && (
                    <div className="absolute top-full left-0 mt-1 bg-card border border-border shadow-lg rounded-lg py-1 z-50 min-w-35">
                        <button
                            onClick={onBlockClick}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 w-full text-right"
                        >
                            بلاک کردن
                        </button>
                    </div>
                )}
            </div>
        )}
    </div>
);