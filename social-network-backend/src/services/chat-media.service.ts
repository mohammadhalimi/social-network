// src/services/chat-media.service.ts
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { randomUUID } from 'crypto';

// ✅ پوشه مجزا برای فایل‌های چت
const chatUploadDir = path.join(__dirname, '../../uploads/chat');

if (!fs.existsSync(chatUploadDir)) {
    fs.mkdirSync(chatUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, chatUploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${randomUUID()}${ext}`);
    },
});

// ✅ فیلتر کردن نوع فایل (عکس، ویدیو، صدا، و هر فایل دیگه)
const fileFilter = (req: any, file: any, cb: any) => {
    const allowedTypes = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'video/mp4', 'video/webm',
        'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4',
        'application/pdf',
    ];
    // ⚠️ برای تست، همه فایل‌ها رو مجاز می‌کنیم (بعداً محدود می‌کنیم)
    cb(null, true);
};

export const uploadChatMedia = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB
    },
});