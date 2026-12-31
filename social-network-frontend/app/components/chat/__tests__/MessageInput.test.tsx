// app/components/chat/__tests__/MessageInput.test.tsx
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MessageInput } from '../MessageInput';
import { useMutation } from '@apollo/client/react';
import { useSocket } from '@/app/providers/SocketProvider';
import { useVoiceRecorder } from '@/app/hooks/useVoiceRecorder';
import { uploadChatMedia } from '@/app/lib/upload';
import toast from 'react-hot-toast';

jest.mock('@apollo/client/react', () => ({
    useMutation: jest.fn(),
}));

jest.mock('@/app/providers/SocketProvider', () => ({
    useSocket: jest.fn(),
}));

jest.mock('@/app/hooks/useVoiceRecorder', () => ({
    useVoiceRecorder: jest.fn(),
}));

jest.mock('@/app/lib/upload', () => ({
    uploadChatMedia: jest.fn(),
}));

jest.mock('react-hot-toast', () => ({
    __esModule: true,
    default: { success: jest.fn(), error: jest.fn() },
}));

const mockedUseMutation = useMutation as unknown as jest.Mock;
const mockedUseSocket = useSocket as unknown as jest.Mock;
const mockedUseVoiceRecorder = useVoiceRecorder as unknown as jest.Mock;
const mockedUploadChatMedia = uploadChatMedia as unknown as jest.Mock;

const makeReplyMessage = (overrides: any = {}) => ({
    id: 'msg-orig',
    content: 'پیام اصلی',
    sender: { id: 'user-2', fullName: 'سارا', avatar: null },
    ...overrides,
});

describe('MessageInput', () => {
    let sendMessageMock: jest.Mock;
    let mockSocket: any;
    let voiceRecorder: any;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();

        sendMessageMock = jest.fn().mockResolvedValue({});
        mockedUseMutation.mockReturnValue([sendMessageMock, { loading: false }]);

        mockSocket = { emit: jest.fn() };
        mockedUseSocket.mockReturnValue({ socket: mockSocket, isConnected: true });

        voiceRecorder = {
            isRecording: false,
            recordingTime: 0,
            getAudioBlob: jest.fn(),
            startRecording: jest.fn(),
            stopRecording: jest.fn().mockResolvedValue(undefined),
            cancelRecording: jest.fn(),
        };
        mockedUseVoiceRecorder.mockReturnValue(voiceRecorder);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    // ==========================================================
    //  Rendering
    // ==========================================================
    it('1. باید textarea با placeholder درست رندر بشه', () => {
        render(<MessageInput conversationId="conv-1" />);
        expect(screen.getByPlaceholderText('پیام خود را بنویسید...')).toBeInTheDocument();
    });

    it('2. وقتی text خالیه، دکمه میکروفون نمایش داده بشه', () => {
        render(<MessageInput conversationId="conv-1" />);
        const buttons = screen.getAllByRole('button');
        // آخرین دکمه = میکروفون
        expect(buttons[buttons.length - 1].querySelector('.lucide-mic')).toBeInTheDocument();
    });

    it('3. وقتی text پر باشه، دکمه ارسال نمایش داده بشه', () => {
        render(<MessageInput conversationId="conv-1" />);
        fireEvent.change(screen.getByPlaceholderText('پیام خود را بنویسید...'), {
            target: { value: 'سلام' },
        });

        // دکمه Send (svg با کلاس lucide-send)
        const sendBtn = document.querySelector('.lucide-send');
        expect(sendBtn).toBeInTheDocument();
    });

    // ==========================================================
    //  Reply preview
    // ==========================================================
    it('4. اگر replyingTo باشه، پیش‌نمایش ریپلای نمایش داده بشه', () => {
        render(
            <MessageInput
                conversationId="conv-1"
                replyingTo={makeReplyMessage() as any}
                onCancelReply={jest.fn()}
            />
        );

        expect(screen.getByText(/ریپلای به سارا/)).toBeInTheDocument();
        expect(screen.getByText('پیام اصلی')).toBeInTheDocument();
    });

    it('5. اگر replyingTo.content خالی باشه، "📎 فایل" نشون داده بشه', () => {
        render(
            <MessageInput
                conversationId="conv-1"
                replyingTo={makeReplyMessage({ content: null }) as any}
                onCancelReply={jest.fn()}
            />
        );

        expect(screen.getByText('📎 فایل')).toBeInTheDocument();
    });

    it('6. با کلیک روی دکمه X در reply، onCancelReply صدا زده بشه', () => {
        const onCancelReply = jest.fn();
        render(
            <MessageInput
                conversationId="conv-1"
                replyingTo={makeReplyMessage() as any}
                onCancelReply={onCancelReply}
            />
        );

        // دکمه X توی reply box
        const xBtn = screen.getByText(/ریپلای به/).closest('div')?.parentElement?.querySelector('button');
        fireEvent.click(xBtn!);

        expect(onCancelReply).toHaveBeenCalledTimes(1);
    });

    // ==========================================================
    //  Send text
    // ==========================================================
    it('7. با کلیک روی دکمه ارسال، sendMessage با content و type=TEXT صدا زده بشه', async () => {
        render(<MessageInput conversationId="conv-1" />);
        const textarea = screen.getByPlaceholderText('پیام خود را بنویسید...');

        fireEvent.change(textarea, { target: { value: 'سلام' } });
        fireEvent.click(document.querySelector('.lucide-send')!.closest('button')!);

        await waitFor(() => {
            expect(sendMessageMock).toHaveBeenCalledWith({
                variables: {
                    conversationId: 'conv-1',
                    content: 'سلام',
                    type: 'TEXT',
                    replyToId: null,
                },
            });
        });
    });

    it('8. اگر replyingTo باشه، replyToId هم پاس داده بشه', async () => {
        render(
            <MessageInput
                conversationId="conv-1"
                replyingTo={makeReplyMessage({ id: 'msg-orig' }) as any}
                onCancelReply={jest.fn()}
            />
        );

        fireEvent.change(screen.getByPlaceholderText('پیام خود را بنویسید...'), {
            target: { value: 'پاسخ' },
        });
        fireEvent.click(document.querySelector('.lucide-send')!.closest('button')!);

        await waitFor(() => {
            expect(sendMessageMock).toHaveBeenCalledWith({
                variables: {
                    conversationId: 'conv-1',
                    content: 'پاسخ',
                    type: 'TEXT',
                    replyToId: 'msg-orig',
                },
            });
        });
    });

    it('9. با Enter (بدون Shift) پیام ارسال بشه', async () => {
        render(<MessageInput conversationId="conv-1" />);
        const textarea = screen.getByPlaceholderText('پیام خود را بنویسید...');

        fireEvent.change(textarea, { target: { value: 'سلام' } });
        fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

        await waitFor(() => {
            expect(sendMessageMock).toHaveBeenCalled();
        });
    });

    it('10. با Shift+Enter پیام ارسال نشه', async () => {
        render(<MessageInput conversationId="conv-1" />);
        const textarea = screen.getByPlaceholderText('پیام خود را بنویسید...');

        fireEvent.change(textarea, { target: { value: 'سلام' } });
        fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });

        expect(sendMessageMock).not.toHaveBeenCalled();
    });

    it('11. اگر متن خالی (فقط فاصله) باشه، ارسال انجام نشه', async () => {
        render(<MessageInput conversationId="conv-1" />);
        const textarea = screen.getByPlaceholderText('پیام خود را بنویسید...');

        fireEvent.change(textarea, { target: { value: '   ' } });
        fireEvent.keyDown(textarea, { key: 'Enter' });

        expect(sendMessageMock).not.toHaveBeenCalled();
    });

    it('12. بعد از ارسال موفق، text خالی بشه و onCancelReply صدا زده بشه', async () => {
        const onCancelReply = jest.fn();
        render(
            <MessageInput
                conversationId="conv-1"
                replyingTo={makeReplyMessage() as any}
                onCancelReply={onCancelReply}
            />
        );

        const textarea = screen.getByPlaceholderText('پیام خود را بنویسید...');
        fireEvent.change(textarea, { target: { value: 'سلام' } });
        fireEvent.keyDown(textarea, { key: 'Enter' });

        await waitFor(() => {
            expect(textarea).toHaveValue('');
            expect(onCancelReply).toHaveBeenCalled();
        });
    });

    it('13. در خطای sendMessage، toast.error نشون داده بشه', async () => {
        sendMessageMock.mockRejectedValue(new Error('boom'));
        render(<MessageInput conversationId="conv-1" />);

        fireEvent.change(screen.getByPlaceholderText('پیام خود را بنویسید...'), {
            target: { value: 'سلام' },
        });
        fireEvent.keyDown(screen.getByPlaceholderText('پیام خود را بنویسید...'), { key: 'Enter' });

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('خطا در ارسال پیام');
        });
    });

    it('14. اگر خطای sendMessage شامل "امکان ارسال پیام" باشه، onBlocked صدا زده بشه و toast نشون داده نشه', async () => {
        const onBlocked = jest.fn();
        sendMessageMock.mockRejectedValue(new Error('امکان ارسال پیام وجود ندارد'));
        render(<MessageInput conversationId="conv-1" onBlocked={onBlocked} />);

        fireEvent.change(screen.getByPlaceholderText('پیام خود را بنویسید...'), {
            target: { value: 'سلام' },
        });
        fireEvent.keyDown(screen.getByPlaceholderText('پیام خود را بنویسید...'), { key: 'Enter' });

        await waitFor(() => {
            expect(onBlocked).toHaveBeenCalled();
        });
        expect(toast.error).not.toHaveBeenCalled();
    });

    // ==========================================================
    //  Typing indicator
    // ==========================================================
    it('15. با تایپ کردن، chat:typing (isTyping=true) emit بشه', () => {
        render(<MessageInput conversationId="conv-1" />);

        fireEvent.change(screen.getByPlaceholderText('پیام خود را بنویسید...'), {
            target: { value: 'س' },
        });

        expect(mockSocket.emit).toHaveBeenCalledWith('chat:typing', {
            conversationId: 'conv-1',
            isTyping: true,
        });
    });

    it('16. بعد از ۲ ثانیه سکوت، chat:typing (isTyping=false) emit بشه', () => {
        render(<MessageInput conversationId="conv-1" />);

        fireEvent.change(screen.getByPlaceholderText('پیام خود را بنویسید...'), {
            target: { value: 'س' },
        });
        expect(mockSocket.emit).toHaveBeenCalledTimes(1);

        act(() => {
            jest.advanceTimersByTime(2000);
        });

        expect(mockSocket.emit).toHaveBeenCalledWith('chat:typing', {
            conversationId: 'conv-1',
            isTyping: false,
        });
        expect(mockSocket.emit).toHaveBeenCalledTimes(2);
    });

    it('17. تایپ‌های پیاپی باعث emit تکراری isTyping=true نشه', () => {
        render(<MessageInput conversationId="conv-1" />);
        const textarea = screen.getByPlaceholderText('پیام خود را بنویسید...');

        fireEvent.change(textarea, { target: { value: 'س' } });
        fireEvent.change(textarea, { target: { value: 'سل' } });
        fireEvent.change(textarea, { target: { value: 'سلام' } });

        // فقط یک‌بار isTyping=true
        const typingTrueCalls = mockSocket.emit.mock.calls.filter(
            ([, payload]: any[]) => payload?.isTyping === true
        );
        expect(typingTrueCalls).toHaveLength(1);
    });

    it('18. با ارسال پیام، chat:typing (isTyping=false) emit بشه', async () => {
        render(<MessageInput conversationId="conv-1" />);
        const textarea = screen.getByPlaceholderText('پیام خود را بنویسید...');

        fireEvent.change(textarea, { target: { value: 'سلام' } });
        fireEvent.keyDown(textarea, { key: 'Enter' });

        await waitFor(() => {
            expect(mockSocket.emit).toHaveBeenCalledWith('chat:typing', {
                conversationId: 'conv-1',
                isTyping: false,
            });
        });
    });

    // ==========================================================
    //  File upload
    // ==========================================================
    it('19. با انتخاب فایل تصویر، uploadChatMedia و sendMessage با type=IMAGE صدا زده بشن', async () => {
        mockedUploadChatMedia.mockResolvedValue({ success: true, url: '/uploads/img.jpg' });
        render(<MessageInput conversationId="conv-1" />);

        const file = new File(['x'], 'photo.jpg', { type: 'image/jpeg' });
        const input = document.querySelector('input[type="file"]') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        await waitFor(() => {
            expect(mockedUploadChatMedia).toHaveBeenCalledWith(file);
            expect(sendMessageMock).toHaveBeenCalledWith({
                variables: {
                    conversationId: 'conv-1',
                    mediaUrl: '/uploads/img.jpg',
                    content: 'photo.jpg',
                    type: 'IMAGE',
                },
            });
            expect(toast.success).toHaveBeenCalledWith('فایل ارسال شد');
        });
    });

    it('20. با انتخاب فایل ویدیو، type=VIDEO پاس داده بشه', async () => {
        mockedUploadChatMedia.mockResolvedValue({ success: true, url: '/uploads/v.mp4' });
        render(<MessageInput conversationId="conv-1" />);

        const file = new File(['x'], 'video.mp4', { type: 'video/mp4' });
        fireEvent.change(document.querySelector('input[type="file"]')!, {
            target: { files: [file] },
        });

        await waitFor(() => {
            expect(sendMessageMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    variables: expect.objectContaining({ type: 'VIDEO' }),
                })
            );
        });
    });

    it('21. با انتخاب فایل صوتی، type=AUDIO پاس داده بشه', async () => {
        mockedUploadChatMedia.mockResolvedValue({ success: true, url: '/uploads/a.mp3' });
        render(<MessageInput conversationId="conv-1" />);

        const file = new File(['x'], 'sound.mp3', { type: 'audio/mpeg' });
        fireEvent.change(document.querySelector('input[type="file"]')!, {
            target: { files: [file] },
        });

        await waitFor(() => {
            expect(sendMessageMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    variables: expect.objectContaining({ type: 'AUDIO' }),
                })
            );
        });
    });

    it('22. با انتخاب فایل متفرقه (pdf)، type=FILE پاس داده بشه', async () => {
        mockedUploadChatMedia.mockResolvedValue({ success: true, url: '/uploads/d.pdf' });
        render(<MessageInput conversationId="conv-1" />);

        const file = new File(['x'], 'doc.pdf', { type: 'application/pdf' });
        fireEvent.change(document.querySelector('input[type="file"]')!, {
            target: { files: [file] },
        });

        await waitFor(() => {
            expect(sendMessageMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    variables: expect.objectContaining({ type: 'FILE' }),
                })
            );
        });
    });

    it('23. اگر uploadChatMedia fail بشه، toast.error نشون داده بشه', async () => {
        mockedUploadChatMedia.mockResolvedValue({ success: false, error: 'upload failed' });
        render(<MessageInput conversationId="conv-1" />);

        const file = new File(['x'], 'photo.jpg', { type: 'image/jpeg' });
        fireEvent.change(document.querySelector('input[type="file"]')!, {
            target: { files: [file] },
        });

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('upload failed');
        });
    });

    // ==========================================================
    //  Voice recording
    // ==========================================================
    it('24. با کلیک روی میکروفون، startRecording صدا زده بشه', () => {
        render(<MessageInput conversationId="conv-1" />);

        const micBtn = document.querySelector('.lucide-mic')!.closest('button')!;
        fireEvent.click(micBtn);

        expect(voiceRecorder.startRecording).toHaveBeenCalled();
    });

    it('25. در حالت ضبط، زمان و متن "در حال ضبط..." نشون داده بشن', () => {
        voiceRecorder.isRecording = true;
        voiceRecorder.recordingTime = 65;
        render(<MessageInput conversationId="conv-1" />);

        expect(screen.getByText('1:05')).toBeInTheDocument();
        expect(screen.getByText('در حال ضبط...')).toBeInTheDocument();
    });

    it('26. در حالت ضبط، دکمه لغو (Trash2) با کلیک cancelRecording رو صدا بزنه', () => {
        voiceRecorder.isRecording = true;
        render(<MessageInput conversationId="conv-1" />);

        const trashBtn = document.querySelector('.lucide-trash2')!.closest('button')!;
        fireEvent.click(trashBtn);

        expect(voiceRecorder.cancelRecording).toHaveBeenCalled();
    });

    it('27. با کلیک روی دکمه ارسال ویس، stopRecording صدا زده بشه و سپس پیام صوتی ارسال بشه', async () => {
        voiceRecorder.isRecording = true;
        const fakeBlob = new Blob(['audio'], { type: 'audio/webm' });
        voiceRecorder.getAudioBlob.mockReturnValue(fakeBlob);
        mockedUploadChatMedia.mockResolvedValue({ success: true, url: '/uploads/voice.webm' });

        render(<MessageInput conversationId="conv-1" />);

        const sendVoiceBtn = document.querySelector('.lucide-send')!.closest('button')!;
        fireEvent.click(sendVoiceBtn);

        await waitFor(() => {
            expect(voiceRecorder.stopRecording).toHaveBeenCalled();
            expect(mockedUploadChatMedia).toHaveBeenCalled();
            expect(sendMessageMock).toHaveBeenCalledWith({
                variables: {
                    conversationId: 'conv-1',
                    mediaUrl: '/uploads/voice.webm',
                    type: 'VOICE',
                },
            });
            expect(toast.success).toHaveBeenCalledWith('پیام صوتی ارسال شد');
            expect(voiceRecorder.cancelRecording).toHaveBeenCalled();
        });
    });

    it('28. اگر getAudioBlob خالی برگردونه، ارسال انجام نشه', async () => {
        voiceRecorder.isRecording = true;
        voiceRecorder.getAudioBlob.mockReturnValue(null);

        render(<MessageInput conversationId="conv-1" />);
        fireEvent.click(document.querySelector('.lucide-send')!.closest('button')!);

        await waitFor(() => {
            expect(voiceRecorder.stopRecording).toHaveBeenCalled();
        });
        expect(sendMessageMock).not.toHaveBeenCalled();
    });

    it('29. در خطای upload ویس، toast.error نشون داده بشه', async () => {
        voiceRecorder.isRecording = true;
        voiceRecorder.getAudioBlob.mockReturnValue(new Blob(['a']));
        mockedUploadChatMedia.mockResolvedValue({ success: false, error: 'voice upload failed' });

        render(<MessageInput conversationId="conv-1" />);
        fireEvent.click(document.querySelector('.lucide-send')!.closest('button')!);

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith('voice upload failed');
        });
    });
});