'use client';

import { useCallback, useRef, useState } from 'react';

export type AudioState = 'idle' | 'playing' | 'paused';

export function useAudio() {
  const [state, setState] = useState<AudioState>('idle');
  const [enabled, setEnabled] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<string[]>([]);
  const playingIndexRef = useRef(-1);

  const playNext = useCallback(() => {
    const queue = queueRef.current;
    const nextIndex = playingIndexRef.current + 1;

    if (nextIndex >= queue.length) {
      setState('idle');
      playingIndexRef.current = -1;
      return;
    }

    playingIndexRef.current = nextIndex;
    const url = queue[nextIndex];

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }

    const audio = audioRef.current;
    audio.src = url;
    audio.onended = () => playNext();
    audio.onerror = () => playNext(); // skip broken segments

    audio.play().then(() => {
      setState('playing');
    }).catch(() => {
      // Autoplay blocked — skip gracefully
      playNext();
    });
  }, []);

  const enqueue = useCallback((url: string) => {
    queueRef.current.push(url);

    // If nothing is playing, start playback
    if (enabled && playingIndexRef.current === -1) {
      playNext();
    }
  }, [enabled, playNext]);

  const play = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.paused && playingIndexRef.current >= 0) {
      audio.play().then(() => setState('playing')).catch(() => {});
    } else if (playingIndexRef.current === -1 && queueRef.current.length > 0) {
      playNext();
    }
  }, [playNext]);

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
      setState('paused');
    }
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    playingIndexRef.current = -1;
    setState('idle');
  }, []);

  const toggle = useCallback(() => {
    if (state === 'playing') {
      pause();
    } else {
      play();
    }
  }, [state, pause, play]);

  const reset = useCallback(() => {
    stop();
    queueRef.current = [];
  }, [stop]);

  const toggleEnabled = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stop();
        queueRef.current = [];
      }
      return next;
    });
  }, [stop]);

  return {
    state,
    enabled,
    enqueue,
    play,
    pause,
    stop,
    toggle,
    reset,
    toggleEnabled,
  };
}
