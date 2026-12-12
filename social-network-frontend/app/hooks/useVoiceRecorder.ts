// app/hooks/useVoiceRecorder.ts
'use client';

import { useState, useRef, useCallback } from 'react';

export const useVoiceRecorder = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const audioBlobRef = useRef<Blob | null>(null); // ✅ استفاده از useRef

    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];
            audioBlobRef.current = null; // ✅ ریست کردن

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                audioBlobRef.current = blob; // ✅ ذخیره تو Ref
                stream.getTracks().forEach((track) => track.stop());
            };

            mediaRecorder.start();
            setIsRecording(true);
            setRecordingTime(0);

            timerRef.current = setInterval(() => {
                setRecordingTime((prev) => prev + 1);
            }, 1000);
        } catch (err) {
            alert('دسترسی به میکروفون امکان‌پذیر نیست.');
        }
    }, []);

    const stopRecording = useCallback(() => {
        return new Promise<void>((resolve) => {
            if (mediaRecorderRef.current && isRecording) {
                mediaRecorderRef.current.onstop = () => {
                    const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                    audioBlobRef.current = blob;
                    
                    // بستن میکروفون
                    mediaRecorderRef.current?.stream.getTracks().forEach((track) => track.stop());
                    
                    setIsRecording(false);
                    if (timerRef.current) clearInterval(timerRef.current);
                    resolve(); // ✅ بعد از آماده شدن Blob، Promise رو حل کن
                };
                mediaRecorderRef.current.stop();
            } else {
                resolve();
            }
        });
    }, [isRecording]);

    const cancelRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            audioBlobRef.current = null;
            setRecordingTime(0);
            if (timerRef.current) clearInterval(timerRef.current);
        }
    }, [isRecording]);

    return {
        isRecording,
        recordingTime,
        getAudioBlob: () => audioBlobRef.current, // ✅ تابع برای گرفتن Blob
        startRecording,
        stopRecording,
        cancelRecording,
    };
};