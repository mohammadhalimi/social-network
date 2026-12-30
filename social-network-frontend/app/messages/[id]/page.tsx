// app/messages/[id]/page.tsx
'use client';

import { Loader2 } from 'lucide-react';
import { MessageList } from '@/app/components/chat/MessageList';
import { MessageInput } from '@/app/components/chat/MessageInput';
import { GroupInfoModal } from '@/app/components/chat/GroupInfoModal';
import { ConfirmModal } from '@/app/components/profile/posts/ConfirmModal';
import { EditMessageModal } from '@/app/components/chat/EditMessageModal';
import { ChatHeader } from '@/app/components/chat/[id]/ChatHeader';
import { ChatBlockedBanner } from '@/app/components/chat/[id]/ChatBlockedBanner';
import { useChatRoom } from '@/app/components/chat/[id]/useChatRoom';
import { ForwardModal } from '@/app/components/chat/ForwardModal';

export default function ChatRoomPage() {
    const {
        conversation,
        otherParticipant,
        conversationId,
        currentUser,
        messages,
        loading,
        error,
        isOnline,
        isGroupInfoOpen,
        setIsGroupInfoOpen,
        showHeaderMenu,
        setShowHeaderMenu,
        isBlocked,
        setIsBlocked,
        isBlockedByMe,
        isBlockConfirmOpen,
        setIsBlockConfirmOpen,
        editingMessage,
        setEditingMessage,
        deletingMessage,
        setDeletingMessage,
        handleBlock,
        handleSaveEdit,
        handleConfirmDelete,
        router,
        handleUnblock,
        typingUsers,
        replyingTo,
        setReplyingTo,
        forwardingMessage,
        setForwardingMessage,
    } = useChatRoom();

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
        );
    }

    if (error) {
        return <div className="text-center py-20 text-red-500">خطا در دریافت پیام‌ها</div>;
    }

    const displayName = conversation?.type === 'GROUP'
        ? conversation?.groupInfo?.name || 'گروه'
        : otherParticipant?.user.fullName || 'کاربر';

    const handleJumpToReply = (messageId: string) => {
        const element = document.getElementById(`message-${messageId}`);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            // ✅ هایلایت موقت
            element.classList.add('bg-primary/20');
            setTimeout(() => {
                element.classList.remove('bg-primary/20');
            }, 1500);
        }
    };

    return (
        <div className="flex flex-col h-full bg-background">
            <ChatHeader
                displayName={displayName}
                isOnline={isOnline}
                isGroup={conversation?.type === 'GROUP'}
                isPrivate={conversation?.type === 'PRIVATE'}
                showMenu={showHeaderMenu}
                onMenuToggle={() => setShowHeaderMenu(!showHeaderMenu)}
                onBack={() => router.push('/messages')}
                onGroupInfoClick={() => setIsGroupInfoOpen(true)}
                onBlockClick={() => {
                    setShowHeaderMenu(false);
                    setIsBlockConfirmOpen(true);
                }}
                typingUsers={typingUsers}
                participantsCount={conversation?.participants.length}
            />

            <div className="flex-1 overflow-y-auto p-4">
                <MessageList
                    messages={messages}
                    currentUserId={currentUser?.id}
                    onEdit={setEditingMessage}
                    onDelete={setDeletingMessage}
                    onReply={setReplyingTo}
                    onJumpToReply={handleJumpToReply}
                    onForward={setForwardingMessage}
                />
            </div>

            {isBlocked || isBlockedByMe ? (
                <ChatBlockedBanner isBlockedByMe={isBlockedByMe} onUnblock={handleUnblock} />
            ) : (
                <div className="p-4 bg-card border-t border-border">
                    <MessageInput
                        conversationId={conversationId}
                        onBlocked={() => setIsBlocked(true)}
                        replyingTo={replyingTo} // ✅ باید باشه
                        onCancelReply={() => setReplyingTo(null)}
                    />
                </div>
            )}

            <EditMessageModal
                isOpen={!!editingMessage}
                message={editingMessage}
                onClose={() => setEditingMessage(null)}
                onSave={handleSaveEdit}
            />

            <ConfirmModal
                isOpen={!!deletingMessage}
                title="حذف پیام"
                message="آیا مطمئن هستید که می‌خواهید این پیام را حذف کنید؟"
                confirmText="حذف"
                cancelText="انصراف"
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeletingMessage(null)}
            />

            {conversation?.type === 'GROUP' && (
                <GroupInfoModal
                    isOpen={isGroupInfoOpen}
                    onClose={() => setIsGroupInfoOpen(false)}
                    conversation={conversation}
                />
            )}

            {otherParticipant && (
                <ConfirmModal
                    isOpen={isBlockConfirmOpen}
                    title="بلاک کردن کاربر"
                    message={`آیا از بلاک کردن ${otherParticipant.user.fullName} مطمئن هستید؟ پس از بلاک، امکان ارسال پیام بین شما وجود نخواهد داشت.`}
                    confirmText="بلاک"
                    cancelText="انصراف"
                    onConfirm={handleBlock}
                    onCancel={() => setIsBlockConfirmOpen(false)}
                />
            )}
            {forwardingMessage && (
                <ForwardModal
                    isOpen={!!forwardingMessage}
                    onClose={() => setForwardingMessage(null)}
                    message={forwardingMessage}
                />
            )}
        </div>
    );
}