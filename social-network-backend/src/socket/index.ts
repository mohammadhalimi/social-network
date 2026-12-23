// src/socket/index.ts
import jwt from 'jsonwebtoken';
import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import prisma from '../lib/prisma';

let io: SocketIOServer;

// هر کاربر می‌تواند چند socket داشته باشد (چند تب / چند دستگاه)
const userSocketMap = new Map<string, Set<string>>();

export function initializeSocket(httpServer: HTTPServer) {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        throw new Error('JWT_SECRET is not set');
    }

    io = new SocketIOServer(httpServer, {
        cors: {
            origin: process.env.CLIENT_URL || 'http://localhost:3000',
            credentials: true,
        },
    });

    io.on('connection', (socket) => {
        const token =
            socket.handshake.auth?.token ||
            socket.handshake.headers?.cookie?.match(/token=([^;]+)/)?.[1];

        let userId: string | null = null;

        if (token) {
            try {
                const decoded = jwt.verify(token, jwtSecret) as { userId: string };
                userId = decoded.userId;
            } catch {
                console.log('❌ توکن سوکت نامعتبر است');
            }
        }

        if (!userId) {
            socket.disconnect();
            return;
        }

        // برای اینکه TypeScript در callbackها بداند userId حتماً string است
        const currentUserId: string = userId;

        // اضافه کردن socket.id به Set کاربر
        if (!userSocketMap.has(currentUserId)) {
            userSocketMap.set(currentUserId, new Set());
        }
        userSocketMap.get(currentUserId)!.add(socket.id);
        socket.join(`user:${currentUserId}`);
        console.log(`🔌 کاربر ${currentUserId} به سوکت متصل شد (socket: ${socket.id})`);
        // ✅ اعلام آنلاین شدن به همه
        socket.broadcast.emit('user:online', { userId: currentUserId });
        // ✅ join فقط برای اعضای همان چت
        socket.on('chat:join', async (conversationId: string) => {
            try {
                if (typeof conversationId !== 'string') return;

                const participant = await prisma.conversationParticipant.findUnique({
                    where: {
                        conversationId_userId: { conversationId, userId: currentUserId },
                    },
                });

                if (!participant) return; // عضو نیست، join نمی‌شود

                socket.join(`conversation:${conversationId}`);
            } catch (err) {
                console.error('chat:join error:', err);
            }
        });

        socket.on('chat:leave', (conversationId: string) => {
            if (typeof conversationId !== 'string') return;
            socket.leave(`conversation:${conversationId}`);
        });

        socket.on('disconnect', () => {
            // فقط socket.id فعلی را حذف کن، نه کل کاربر
            const sockets = userSocketMap.get(currentUserId);
            if (sockets) {
                sockets.delete(socket.id);
                if (sockets.size === 0) {
                    userSocketMap.delete(currentUserId);
                    // ✅ فقط وقتی که آخرین socket کاربر قطع شد، اعلام آفلاین کن
                    socket.broadcast.emit('user:offline', { userId: currentUserId });
                }
            }
            console.log(`🔌 کاربر ${currentUserId} از سوکت قطع شد (socket: ${socket.id})`);
        });
        socket.on('user:getOnlineStatus', (targetUserId: string) => {
            const isOnline = userSocketMap.has(targetUserId);
            socket.emit('user:onlineStatus', { userId: targetUserId, isOnline });
        });
        
        socket.on('chat:typing', (payload: { conversationId: string; isTyping: boolean }) => {
            if (typeof payload?.conversationId !== 'string') return;
            // به همه اعضای اون اتاق (به جز خود کاربر) بفرست
            socket.to(`conversation:${payload.conversationId}`).emit('chat:typing', {
                conversationId: payload.conversationId,
                userId: currentUserId,
                isTyping: payload.isTyping,
            });
        });

    });

    return io;
}

/**
 * ارسال نوتیف لحظه‌ای به یک کاربر خاص (اگر آنلاین باشد)
 * به همه‌ی تب‌های باز کاربر ارسال می‌شود
 */
export function emitToUser(userId: string, event: string, payload: any) {
    const sockets = userSocketMap.get(userId);
    if (sockets && io) {
        sockets.forEach((socketId) => {
            io.to(socketId).emit(event, payload);
        });
    }
}

// دسترسی به io در Resolverها
export function getIO(): SocketIOServer {
    if (!io) throw new Error('Socket.IO not initialized');
    return io;
}