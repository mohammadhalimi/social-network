// app/messages/[id]/components/ChatBlockedBanner.tsx
'use client';

interface ChatBlockedBannerProps {
    isBlockedByMe: boolean;
    onUnblock?: () => void;
}

export const ChatBlockedBanner = ({ isBlockedByMe, onUnblock }: ChatBlockedBannerProps) => (
    <div className="p-4 bg-card border-t border-border text-center">
        {isBlockedByMe ? (
            <div className="flex flex-col items-center gap-2">
                <p className="text-sm text-secondary">شما این کاربر را بلاک کرده‌اید.</p>
                <button onClick={onUnblock} className="text-xs text-primary hover:underline">
                    آنبلاک کردن
                </button>
            </div>
        ) : (
            <p className="text-sm text-red-500 font-medium">
                ⛔ این کاربر شما را بلاک کرده است.
            </p>
        )}
    </div>
);