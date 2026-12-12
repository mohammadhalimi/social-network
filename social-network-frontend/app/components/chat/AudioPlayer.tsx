// app/components/chat/AudioPlayer.tsx
'use client';

import { useState, useRef, useEffect } from 'react';
import { Play, Pause } from 'lucide-react';

interface AudioPlayerProps {
    src: string;
    isMine: boolean;
}

export const AudioPlayer = ({ src, isMine }: AudioPlayerProps) => {
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const audioRef = useRef<HTMLAudioElement>(null);

    // ✅ ساخت موج صوتی فیک (برای ظاهر تلگرامی)
    const fakeWaveform = Array.from({ length: 30 }, () => Math.random() * 20 + 4);

    useEffect(() => {
        // وقتی آهنگ عوض شد، ریست کن
        setIsPlaying(false);
        setProgress(0);
        setCurrentTime(0);
    }, [src]);

    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) {
            audioRef.current.pause();
        } else {
            audioRef.current.play();
        }
        setIsPlaying(!isPlaying);
    };

    const handleTimeUpdate = () => {
        if (!audioRef.current) return;
        const current = audioRef.current.currentTime;
        const total = audioRef.current.duration || 1;
        setCurrentTime(current);
        setProgress((current / total) * 100);
    };

    const handleLoadedMetadata = () => {
        if (audioRef.current) setDuration(audioRef.current.duration);
    };

    const formatTime = (time: number) => {
        if (isNaN(time)) return '0:00';
        const mins = Math.floor(time / 60);
        const secs = Math.floor(time % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!audioRef.current) return;
        const rect = e.currentTarget.getBoundingClientRect();
        // چون صفحه RTL هست، فرمول محاسبه معکوس می‌شه
        const x = e.clientX - rect.left;
        const percent = ((rect.width - x) / rect.width) * 100;
        const newTime = (percent / 100) * duration;
        audioRef.current.currentTime = newTime;
        setProgress(percent);
    };

    return (
        <div className="flex items-center gap-3 w-full min-w-55 max-w-70">
            <audio
                ref={audioRef}
                src={src}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={() => setIsPlaying(false)}
            />
            
            {/* ✅ دکمه پخش سمت چپ (در RTL، اولین المان سمت راست قرار می‌گیرد، پس از order استفاده می‌کنیم) */}
            <button
                onClick={togglePlay}
                className={`
                w-10
                h-10
                rounded-full
                flex
                items-center
                justify-center
                shrink-0
                order-last // ✅ این کلاس باعث می‌شه دکمه سمت چپ (آخر) قرار بگیره
                ${isMine ? 'bg-white/20 text-white' : 'bg-primary text-white'}
                `}
            >
                {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-1" />}
            </button>

            {/* ✅ موج صوتی و زمان */}
            <div className="flex-1 flex flex-col gap-1 cursor-pointer" onClick={handleSeek}>
                <div className="flex items-center justify-between h-6 gap-0.5" dir="ltr">
                    {/* نوارهای موج صوتی */}
                    {fakeWaveform.map((height, i) => {
                        const isPlayed = (i / fakeWaveform.length) * 100 <= progress;
                        return (
                            <div
                                key={i}
                                className={`
                                w-1
                                rounded-full
                                transition-colors
                                ${isPlayed 
                                    ? (isMine ? 'bg-white' : 'bg-primary') 
                                    : (isMine ? 'bg-white/30' : 'bg-primary/30')
                                }
                                `}
                                style={{ height: `${height}px` }}
                            />
                        );
                    })}
                </div>
                <div className="flex justify-between text-[10px] font-medium text-secondary">
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                </div>
            </div>
        </div>
    );
};