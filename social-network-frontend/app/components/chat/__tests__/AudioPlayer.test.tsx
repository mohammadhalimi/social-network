// app/components/chat/__tests__/AudioPlayer.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { AudioPlayer } from '../AudioPlayer';

describe('AudioPlayer', () => {
    let playMock: jest.Mock;
    let pauseMock: jest.Mock;

    beforeEach(() => {
        jest.clearAllMocks();
        playMock = jest.fn().mockResolvedValue(undefined);
        pauseMock = jest.fn();

        // mock HTMLMediaElement methods
        Object.defineProperty(HTMLMediaElement.prototype, 'play', {
            configurable: true,
            value: playMock,
        });
        Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
            configurable: true,
            value: pauseMock,
        });
    });

    it('1. باید دکمه پخش (Play) رو رندر کنه', () => {
        render(<AudioPlayer src="/a.mp3" isMine={false} />);
        expect(document.querySelector('.lucide-play')).toBeInTheDocument();
    });

    it('2. با کلیک روی دکمه پخش، play صدا زده بشه و آیکون به Pause تغییر کنه', () => {
        render(<AudioPlayer src="/a.mp3" isMine={false} />);
        const btn = document.querySelector('.lucide-play')!.closest('button')!;

        fireEvent.click(btn);

        expect(playMock).toHaveBeenCalled();
        expect(document.querySelector('.lucide-pause')).toBeInTheDocument();
    });

    it('3. با کلیک دوباره، pause صدا زده بشه و آیکون به Play برگرده', () => {
        render(<AudioPlayer src="/a.mp3" isMine={false} />);
        const btn = document.querySelector('.lucide-play')!.closest('button')!;

        fireEvent.click(btn); // play
        fireEvent.click(document.querySelector('.lucide-pause')!.closest('button')!); // pause

        expect(pauseMock).toHaveBeenCalled();
        expect(document.querySelector('.lucide-play')).toBeInTheDocument();
    });

    it('4. با تغییر src، وضعیت پخش ریست بشه', () => {
        const { rerender } = render(<AudioPlayer src="/a.mp3" isMine={false} />);
        fireEvent.click(document.querySelector('.lucide-play')!.closest('button')!);
        expect(document.querySelector('.lucide-pause')).toBeInTheDocument();

        rerender(<AudioPlayer src="/b.mp3" isMine={false} />);
        expect(document.querySelector('.lucide-play')).toBeInTheDocument();
    });

    it('5. باید ۳۰ نوار موج صوتی رندر کنه', () => {
        const { container } = render(<AudioPlayer src="/a.mp3" isMine={false} />);
        // نوارها divهای w-1 هستن
        const bars = container.querySelectorAll('div.w-1');
        expect(bars.length).toBe(30);
    });

    it('6. باید زمان 0:00 برای currentTime و duration نشون بده (وقتی duration=0)', () => {
        render(<AudioPlayer src="/a.mp3" isMine={false} />);
        const times = screen.getAllByText('0:00');
        expect(times.length).toBe(2);
    });

    it('7. با تریگر onLoadedMetadata، duration از audio گرفته بشه', () => {
        render(<AudioPlayer src="/a.mp3" isMine={false} />);
        const audio = document.querySelector('audio') as HTMLAudioElement;

        Object.defineProperty(audio, 'duration', { configurable: true, value: 125 });
        fireEvent.loadedMetadata(audio);

        expect(screen.getByText('2:05')).toBeInTheDocument();
    });

    it('8. با تریگر onTimeUpdate، currentTime و progress آپدیت بشن', () => {
        render(<AudioPlayer src="/a.mp3" isMine={false} />);
        const audio = document.querySelector('audio') as HTMLAudioElement;

        Object.defineProperty(audio, 'duration', { configurable: true, value: 100 });
        Object.defineProperty(audio, 'currentTime', { configurable: true, value: 30, writable: true });
        fireEvent.timeUpdate(audio);

        expect(screen.getByText('0:30')).toBeInTheDocument();
    });

    it('9. با تریگر onEnded، isPlaying=false بشه (آیکون Play برگرده)', () => {
        render(<AudioPlayer src="/a.mp3" isMine={false} />);
        const btn = document.querySelector('.lucide-play')!.closest('button')!;
        fireEvent.click(btn);
        expect(document.querySelector('.lucide-pause')).toBeInTheDocument();

        const audio = document.querySelector('audio') as HTMLAudioElement;
        fireEvent.ended(audio);

        expect(document.querySelector('.lucide-play')).toBeInTheDocument();
    });

    it('10. با کلیک روی ناحیه موج صوتی، currentTime آپدیت بشه (seek)', () => {
        render(<AudioPlayer src="/a.mp3" isMine={false} />);
        const audio = document.querySelector('audio') as HTMLAudioElement;

        let currentTimeValue = 0;
        Object.defineProperty(audio, 'currentTime', {
            configurable: true,
            get: () => currentTimeValue,
            set: (v: number) => { currentTimeValue = v; },
        });
        Object.defineProperty(audio, 'duration', { configurable: true, value: 100 });

        // ✅ اول loadedMetadata تا state duration=100 بشه
        fireEvent.loadedMetadata(audio);

        const seekArea = document.querySelector('div.flex-1.flex.flex-col') as HTMLElement;
        seekArea.getBoundingClientRect = () => ({
            left: 0, top: 0, right: 100, bottom: 30, width: 100, height: 30, x: 0, y: 0, toJSON: () => { },
        });

        fireEvent.click(seekArea, { clientX: 50 });

        expect(audio.currentTime).toBe(50);
    });
});