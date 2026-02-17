import { LocalTTS } from '@/services/tts/LocalTTS';
import { AudioConverter } from '@/services/tts/AudioConverter';

interface TTSState {
  tts: LocalTTS;
  available: boolean;
  checkedAt: number;
  hasFfmpeg: boolean;
  ffmpegCheckedAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// Use globalThis to persist across hot reloads in dev
const globalStore = globalThis as typeof globalThis & {
  __ttsState?: TTSState;
};

function getState(): TTSState {
  if (!globalStore.__ttsState) {
    globalStore.__ttsState = {
      tts: new LocalTTS(),
      available: false,
      checkedAt: 0,
      hasFfmpeg: false,
      ffmpegCheckedAt: 0,
    };
  }
  return globalStore.__ttsState;
}

export function getTTS(): LocalTTS {
  return getState().tts;
}

export async function isTTSAvailable(): Promise<boolean> {
  const state = getState();
  const now = Date.now();

  if (now - state.checkedAt < CACHE_TTL_MS) {
    return state.available;
  }

  state.available = await state.tts.isAvailable();
  state.checkedAt = now;
  return state.available;
}

export async function hasFfmpeg(): Promise<boolean> {
  const state = getState();
  const now = Date.now();

  if (now - state.ffmpegCheckedAt < CACHE_TTL_MS) {
    return state.hasFfmpeg;
  }

  state.hasFfmpeg = await AudioConverter.isFfmpegAvailable();
  state.ffmpegCheckedAt = now;
  return state.hasFfmpeg;
}
