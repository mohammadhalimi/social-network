// src/socket/__tests__/index.test.ts

// ✅ Mock کردن socket.io
const mockEmit = jest.fn();
const mockTo = jest.fn(() => ({ emit: mockEmit }));
const mockOn = jest.fn();
const mockDisconnect = jest.fn();
const mockUse = jest.fn();
const mockJoin = jest.fn();
const mockLeave = jest.fn();
const mockBroadcastEmit = jest.fn();

const mockSocketIOServer = jest.fn(() => ({
    on: mockOn,
    to: mockTo,
    use: mockUse,
}));

jest.mock('socket.io', () => ({
    Server: mockSocketIOServer,
}));

// ✅ Mock کردن jwt
jest.mock('jsonwebtoken', () => ({
    verify: jest.fn(),
}));

// ✅ Mock کردن prisma
jest.mock('../../lib/prisma', () => ({
    __esModule: true,
    default: {
        conversationParticipant: {
            findUnique: jest.fn(),
        },
    },
}));

import jwt from 'jsonwebtoken';
import prisma from '../../lib/prisma';
import { initializeSocket, emitToUser, getIO } from '../index';

const mockedJwtVerify = jwt.verify as jest.Mock;
const mockedPrisma = prisma as any;
const mockHttpServer = {} as any;

describe('Socket', () => {
    let connectionHandler: any;
    let mockSocket: any;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(console, 'log').mockImplementation(() => { });
        jest.spyOn(console, 'error').mockImplementation(() => { });
        process.env.JWT_SECRET = 'secret';
        // ✅ ذخیره‌ی connection handler برای صدا زدن دستی
        mockOn.mockImplementation((event: string, handler: any) => {
            if (event === 'connection') {
                connectionHandler = handler;
            }
        });

        // ✅ ساخت یک socket جعلی
        mockSocket = {
            id: 'socket-1',
            handshake: {
                auth: { token: 'valid-token' },
                headers: { cookie: '' },
            },
            disconnect: mockDisconnect,
            on: jest.fn(),
            to: mockTo,
            join: mockJoin,
            leave: mockLeave,
            broadcast: { emit: mockBroadcastEmit },
        };
    });

    afterEach(() => {
        // خالی کردن userSocketMap
        mockSocket.on.mock.calls
            .filter(([event]: any[]) => event === 'disconnect')
            .forEach(([, handler]: any[]) => handler());

        jest.restoreAllMocks();
    });

    // ==========================================================
    //  initializeSocket
    // ==========================================================
    describe('initializeSocket', () => {
        it('1. باید SocketIOServer با CORS درست بسازه', () => {
            initializeSocket(mockHttpServer);

            expect(mockSocketIOServer).toHaveBeenCalledWith(mockHttpServer, {
                cors: {
                    origin: 'http://localhost:3000',
                    credentials: true,
                },
            });
        });

        it('2. باید به event "connection" گوش بده', () => {
            initializeSocket(mockHttpServer);

            expect(mockOn).toHaveBeenCalledWith('connection', expect.any(Function));
        });

        it('2.1. اگر JWT_SECRET ست نباشه، خطا بده', () => {
            const originalSecret = process.env.JWT_SECRET;
            delete process.env.JWT_SECRET;

            expect(() => initializeSocket(mockHttpServer)).toThrow('JWT_SECRET is not set');

            process.env.JWT_SECRET = originalSecret;
        });
    });

    // ==========================================================
    //  Connection Handler
    // ==========================================================
    describe('connection handler', () => {
        beforeEach(() => {
            process.env.JWT_SECRET = 'secret';
            initializeSocket(mockHttpServer);
        });

        it('3. باید socket با توکن معتبر رو قبول کنه', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            expect(mockedJwtVerify).toHaveBeenCalledWith('valid-token', 'secret');
            expect(mockDisconnect).not.toHaveBeenCalled();
            expect(mockSocket.on).toHaveBeenCalledWith('disconnect', expect.any(Function));
        });

        it('4. باید socket با توکن نامعتبر رو قطع کنه', () => {
            mockedJwtVerify.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            connectionHandler(mockSocket);

            expect(mockDisconnect).toHaveBeenCalled();
            expect(mockSocket.on).not.toHaveBeenCalled();
        });

        it('5. باید socket بدون توکن رو قطع کنه', () => {
            mockSocket.handshake.auth.token = null;
            mockSocket.handshake.headers.cookie = '';

            connectionHandler(mockSocket);

            expect(mockDisconnect).toHaveBeenCalled();
        });

        it('6. باید توکن رو از cookie هم بگیره', () => {
            mockSocket.handshake.auth.token = null;
            mockSocket.handshake.headers.cookie = 'other=value; token=cookie-token; more=value';
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            expect(mockedJwtVerify).toHaveBeenCalledWith('cookie-token', 'secret');
            expect(mockDisconnect).not.toHaveBeenCalled();
        });

        it('7. باید socket.id رو به Map اضافه کنه', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            // ✅ چک کنیم که emitToUser با user-1 کار می‌کنه
            emitToUser('user-1', 'test', { data: 'test' });

            expect(mockTo).toHaveBeenCalledWith('socket-1');
            expect(mockEmit).toHaveBeenCalledWith('test', { data: 'test' });
        });

        it('8. باید چند socket برای یک کاربر رو پشتیبانی کنه', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            const socket2 = { ...mockSocket, id: 'socket-2' };

            connectionHandler(mockSocket);
            connectionHandler(socket2);

            // ✅ ارسال به هر دو socket
            emitToUser('user-1', 'test', { data: 'test' });

            expect(mockTo).toHaveBeenCalledWith('socket-1');
            expect(mockTo).toHaveBeenCalledWith('socket-2');
            expect(mockEmit).toHaveBeenCalledTimes(2);
        });

        // ==========================================================
        //  Online Status
        // ==========================================================
        it('8.1. باید به اتاق user:${userId} join کنه', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            expect(mockJoin).toHaveBeenCalledWith('user:user-1');
        });

        it('8.2. باید user:online رو broadcast کنه', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            expect(mockBroadcastEmit).toHaveBeenCalledWith('user:online', { userId: 'user-1' });
        });
    });

    // ==========================================================
    //  chat:join
    // ==========================================================
    describe('chat:join', () => {
        let joinHandler: any;

        beforeEach(() => {
            process.env.JWT_SECRET = 'secret';
            initializeSocket(mockHttpServer);
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);
            mockJoin.mockClear();
            // ✅ پیدا کردن handler مربوط به chat:join
            joinHandler = mockSocket.on.mock.calls.find(
                (call: any[]) => call[0] === 'chat:join'
            )?.[1];
        });

        it('13. اگر کاربر عضو چت باشد، به اتاق join کند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue({
                id: 'part-1',
            });

            await joinHandler('conv-1');

            expect(mockedPrisma.conversationParticipant.findUnique).toHaveBeenCalledWith({
                where: {
                    conversationId_userId: { conversationId: 'conv-1', userId: 'user-1' },
                },
            });
            expect(mockJoin).toHaveBeenCalledWith('conversation:conv-1');
        });

        it('14. اگر کاربر عضو چت نباشد، join نکند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockResolvedValue(null);

            await joinHandler('conv-1');

            expect(mockJoin).not.toHaveBeenCalledWith('conversation:conv-1');
        });

        it('15. اگر conversationId رشته نباشد، کاری نکند', async () => {
            await joinHandler(123 as any);

            expect(mockedPrisma.conversationParticipant.findUnique).not.toHaveBeenCalled();
            expect(mockJoin).not.toHaveBeenCalled();
        });

        it('16. اگر prisma خطا بده، خطا رو هندل کند', async () => {
            mockedPrisma.conversationParticipant.findUnique.mockRejectedValue(
                new Error('DB error')
            );

            await joinHandler('conv-1');

            expect(mockJoin).not.toHaveBeenCalled();
            // ✅ نباید throw کنه (catch شده)
        });
    });

    // ==========================================================
    //  chat:leave
    // ==========================================================
    describe('chat:leave', () => {
        let leaveHandler: any;

        beforeEach(() => {
            process.env.JWT_SECRET = 'secret';
            initializeSocket(mockHttpServer);
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            leaveHandler = mockSocket.on.mock.calls.find(
                (call: any[]) => call[0] === 'chat:leave'
            )?.[1];
        });

        it('17. باید از اتاق خارج شود', () => {
            leaveHandler('conv-1');

            expect(mockLeave).toHaveBeenCalledWith('conversation:conv-1');
        });

        it('18. اگر conversationId رشته نباشد، کاری نکند', () => {
            leaveHandler(123 as any);

            expect(mockLeave).not.toHaveBeenCalled();
        });
    });

    // ==========================================================
    //  chat:typing
    // ==========================================================
    describe('chat:typing', () => {
        let typingHandler: any;

        beforeEach(() => {
            process.env.JWT_SECRET = 'secret';
            initializeSocket(mockHttpServer);
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            typingHandler = mockSocket.on.mock.calls.find(
                (call: any[]) => call[0] === 'chat:typing'
            )?.[1];
        });

        it('19. باید typing رو به اتاق بفرسته (به جز خود کاربر)', () => {
            typingHandler({ conversationId: 'conv-1', isTyping: true });

            expect(mockTo).toHaveBeenCalledWith('conversation:conv-1');
            expect(mockEmit).toHaveBeenCalledWith('chat:typing', {
                conversationId: 'conv-1',
                userId: 'user-1',
                isTyping: true,
            });
        });

        it('20. باید isTyping=false رو هم بفرسته', () => {
            typingHandler({ conversationId: 'conv-1', isTyping: false });

            expect(mockEmit).toHaveBeenCalledWith('chat:typing', {
                conversationId: 'conv-1',
                userId: 'user-1',
                isTyping: false,
            });
        });

        it('21. اگر conversationId رشته نباشد، کاری نکند', () => {
            typingHandler({ conversationId: 123 as any, isTyping: true });

            expect(mockTo).not.toHaveBeenCalled();
        });
    });

    // ==========================================================
    //  user:getOnlineStatus
    // ==========================================================
    describe('user:getOnlineStatus', () => {
        let statusHandler: any;

        beforeEach(() => {
            process.env.JWT_SECRET = 'secret';
            initializeSocket(mockHttpServer);
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            statusHandler = mockSocket.on.mock.calls.find(
                (call: any[]) => call[0] === 'user:getOnlineStatus'
            )?.[1];
        });

        it('22. اگر کاربر آنلاین باشد، isOnline=true برگردونه', () => {
            // ✅ user-1 آنلاینه (چون تو beforeEach وصل شده)
            mockSocket.emit = jest.fn();
            statusHandler('user-1');

            expect(mockSocket.emit).toHaveBeenCalledWith('user:onlineStatus', {
                userId: 'user-1',
                isOnline: true,
            });
        });

        it('23. اگر کاربر آنلاین نباشد، isOnline=false برگردونه', () => {
            mockSocket.emit = jest.fn();
            statusHandler('unknown-user');

            expect(mockSocket.emit).toHaveBeenCalledWith('user:onlineStatus', {
                userId: 'unknown-user',
                isOnline: false,
            });
        });
    });

    // ==========================================================
    //  Disconnect Handler
    // ==========================================================
    describe('disconnect handler', () => {
        beforeEach(() => {
            process.env.JWT_SECRET = 'secret';
            initializeSocket(mockHttpServer);
        });

        it('9. باید socket.id رو از Map حذف کنه', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            // ✅ گرفتن disconnect handler
            const disconnectHandler = mockSocket.on.mock.calls.find(
                (call: any[]) => call[0] === 'disconnect'
            )?.[1];

            expect(disconnectHandler).toBeDefined();

            // ✅ صدا زدن disconnect
            disconnectHandler();

            // ✅ حالا emitToUser نباید socket-1 رو صدا بزنه
            emitToUser('user-1', 'test', {});
            expect(mockTo).not.toHaveBeenCalledWith('socket-1');
        });

        it('10. باید فقط socket.id فعلی رو حذف کنه، نه کل کاربر', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            const socket2 = { ...mockSocket, id: 'socket-2' };

            connectionHandler(mockSocket);
            connectionHandler(socket2);

            // ✅ disconnect socket-1
            const disconnectHandler1 = mockSocket.on.mock.calls.find(
                (call: any[]) => call[0] === 'disconnect'
            )?.[1];
            disconnectHandler1();

            // ✅ socket-2 باید هنوز کار کنه
            emitToUser('user-1', 'test', {});

            expect(mockTo).not.toHaveBeenCalledWith('socket-1');
            expect(mockTo).toHaveBeenCalledWith('socket-2');
        });

        it('24. باید user:offline رو broadcast کنه (اگه آخرین socket باشه)', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            connectionHandler(mockSocket);

            const disconnectHandler = mockSocket.on.mock.calls.find(
                (call: any[]) => call[0] === 'disconnect'
            )?.[1];
            disconnectHandler();

            expect(mockBroadcastEmit).toHaveBeenCalledWith('user:offline', {
                userId: 'user-1',
            });
        });

        it('25. اگر کاربر چند socket داشته باشد و یکی قطع شود، user:offline broadcast نشود', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            const socket2 = { ...mockSocket, id: 'socket-2' };

            connectionHandler(mockSocket);
            connectionHandler(socket2);

            // ✅ disconnect socket-1 (ولی socket-2 هنوز وصله)
            const disconnectHandler1 = mockSocket.on.mock.calls.find(
                (call: any[]) => call[0] === 'disconnect'
            )?.[1];
            disconnectHandler1();

            expect(mockBroadcastEmit).not.toHaveBeenCalledWith('user:offline', {
                userId: 'user-1',
            });
        });
    });

    // ==========================================================
    //  emitToUser
    // ==========================================================
    describe('emitToUser', () => {
        beforeEach(() => {
            process.env.JWT_SECRET = 'secret';
            initializeSocket(mockHttpServer);
        });

        it('11. اگر کاربر آنلاین نباشه، هیچی نمی‌فرسته', () => {
            emitToUser('unknown-user', 'test', {});

            expect(mockTo).not.toHaveBeenCalled();
            expect(mockEmit).not.toHaveBeenCalled();
        });

        it('12. اگر کاربر آنلاین باشه، به همه‌ی socket هاش می‌فرسته', () => {
            mockedJwtVerify.mockReturnValue({ userId: 'user-1' });

            const socket2 = { ...mockSocket, id: 'socket-2' };

            connectionHandler(mockSocket);
            connectionHandler(socket2);

            emitToUser('user-1', 'notification:new', { id: 'notif-1' });

            expect(mockTo).toHaveBeenCalledWith('socket-1');
            expect(mockTo).toHaveBeenCalledWith('socket-2');
            expect(mockEmit).toHaveBeenCalledWith('notification:new', { id: 'notif-1' });
        });
    });

    // ==========================================================
    //  getIO
    // ==========================================================
    describe('getIO', () => {
        it('26. باید io رو برگردونه (بعد از initialize)', () => {
            process.env.JWT_SECRET = 'secret';
            initializeSocket(mockHttpServer);

            const io = getIO();
            expect(io).toBeDefined();
        });

        it('27. اگر initialize نشده باشد، خطا بده', () => {
            jest.isolateModules(() => {
                const fresh = require('../index'); // نسخه‌ی تازه، با io خالی
                expect(() => fresh.getIO()).toThrow('Socket.IO not initialized');
            });
        });
    });
});