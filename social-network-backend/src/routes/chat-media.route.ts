// src/routes/chat-media.route.ts
import multer from 'multer';
import jwt from 'jsonwebtoken'; // ✅ حالا استفاده می‌شه
import { Router } from 'express';
import { uploadChatMedia } from '../services/chat-media.service';

const router = Router();

router.post('/upload-chat-media', (req: any, res, next) => {
    uploadChatMedia.single('file')(req, res, (err: any) => {
        if (err) {
            if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ error: 'حجم فایل بیش از حد مجاز است (حداکثر 50 مگابایت).' });
            }
            return res.status(500).json({ error: err.message || 'خطا در آپلود فایل.' });
        }
        next();
    });
}, async (req: any, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'هیچ فایلی آپلود نشده است.' });
        }

        // ✅ احراز هویت (چک کردن اعتبار توکن)
        const token = req.cookies?.token || req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ error: 'لطفاً وارد شوید.' });
        }

        let userId: string | null = null;
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as {
                userId: string;
            };
            userId = decoded.userId;
        } catch (err) {
            return res.status(401).json({ error: 'توکن نامعتبر است.' });
        }

        if (!userId) {
            return res.status(401).json({ error: 'کاربر یافت نشد.' });
        }

        const baseUrl = `${req.protocol}://${req.get('host')}`;
        const fileUrl = `${baseUrl}/uploads/chat/${req.file.filename}`;

        res.json({
            success: true,
            url: fileUrl,
            filename: req.file.filename,
        });
    } catch (error: any) {
        console.error('خطا در آپلود چت:', error);
        res.status(500).json({ error: error.message });
    }
});

export default router;