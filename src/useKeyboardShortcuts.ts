import { useEffect, useCallback, useRef } from 'react';

type TrackType = 'KICK' | 'BASS' | 'LEAD' | 'FX';

interface KeyboardShortcutHandlers {
  onTrackSelect: (track: TrackType) => void;
  onPedalTap: () => void;
  onStop: () => void;
  onMuteToggle: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onBpmChange: (delta: number) => void;
}

const TRACK_KEYS: Record<string, TrackType> = {
  '1': 'KICK',
  '2': 'BASS',
  '3': 'LEAD',
  '4': 'FX',
};

export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers, enabled: boolean = true) {
  const lastSpaceTime = useRef(0);
  const DOUBLE_TAP_MS = 300;

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!enabled) return;
    // Don't capture when typing in inputs
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    const key = e.key.toLowerCase();

    // 1-4: Track selection (RC-505 트랙 선택 버튼)
    if (TRACK_KEYS[key]) {
      e.preventDefault();
      handlers.onTrackSelect(TRACK_KEYS[key]);
      return;
    }

    switch (key) {
      case ' ': { // Space: Pedal tap / Double-tap stop (메인 풋스위치)
        e.preventDefault();
        const now = Date.now();
        if (now - lastSpaceTime.current < DOUBLE_TAP_MS) {
          handlers.onStop();
          lastSpaceTime.current = 0;
        } else {
          handlers.onPedalTap();
          lastSpaceTime.current = now;
        }
        break;
      }
      case 'r': // R: Direct record start (REC 전용 스위치)
        e.preventDefault();
        handlers.onPedalTap();
        break;
      case 'm': // M: Mute toggle (FX/MUTE 스위치)
        e.preventDefault();
        handlers.onMuteToggle();
        break;
      case 'u': // U: Undo, Shift+U: Redo (롱프레스 Undo/Redo)
        e.preventDefault();
        if (e.shiftKey) {
          handlers.onRedo();
        } else {
          handlers.onUndo();
        }
        break;
      case 'delete':
      case 'backspace': // Delete/Backspace: Clear track
        e.preventDefault();
        handlers.onClear();
        break;
      case 'arrowup': // ↑: BPM +1
        e.preventDefault();
        handlers.onBpmChange(e.shiftKey ? 10 : 1);
        break;
      case 'arrowdown': // ↓: BPM -1
        e.preventDefault();
        handlers.onBpmChange(e.shiftKey ? -10 : -1);
        break;
    }
  }, [enabled, handlers]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
}
