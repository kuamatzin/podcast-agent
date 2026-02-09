import { LocalTTS } from '../../src/services/tts/LocalTTS';
import { AudioConverter } from '../../src/services/tts/AudioConverter';
import type { VoiceConfig } from '../../src/types';

// ---------------------------------------------------------------------------
// Mock global fetch
// ---------------------------------------------------------------------------

const mockFetch = jest.fn() as jest.MockedFunction<typeof global.fetch>;
global.fetch = mockFetch;

// ---------------------------------------------------------------------------
// Mock child_process for AudioConverter tests
// ---------------------------------------------------------------------------

jest.mock('child_process', () => {
  const original = jest.requireActual('child_process');
  return {
    ...original,
    execFile: jest.fn(),
  };
});

// eslint-disable-next-line @typescript-eslint/no-var-requires
const childProcess = require('child_process');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal VoiceConfig for tests. */
function makeVoiceConfig(overrides?: Partial<VoiceConfig>): VoiceConfig {
  return {
    tts_model: 'xtts_v2',
    speaker_wav: 'voice-samples/test-speaker.wav',
    language: 'en',
    speed: 1.0,
    temperature: 0.65,
    emotion_strength: 0.5,
    ...overrides,
  };
}

/** Create a mock Response for fetch. */
function mockResponse(body: unknown, init?: { status?: number; ok?: boolean }): Response {
  const status = init?.status ?? 200;
  const ok = init?.ok ?? (status >= 200 && status < 300);
  const bodyStr = typeof body === 'string' ? body : JSON.stringify(body);

  return {
    ok,
    status,
    statusText: ok ? 'OK' : 'Error',
    headers: new Headers({ 'content-type': 'application/json' }),
    json: () => Promise.resolve(typeof body === 'string' ? JSON.parse(body) : body),
    text: () => Promise.resolve(bodyStr),
    arrayBuffer: () => Promise.resolve(Buffer.from(bodyStr).buffer),
    blob: () => Promise.resolve(new Blob([bodyStr])),
    clone: () => mockResponse(body, init),
    body: null,
    bodyUsed: false,
    formData: () => Promise.reject(new Error('Not implemented')),
    redirected: false,
    type: 'basic' as const,
    url: '',
    bytes: () => Promise.resolve(new Uint8Array(Buffer.from(bodyStr))),
  } as Response;
}

// ---------------------------------------------------------------------------
// LocalTTS Tests
// ---------------------------------------------------------------------------

describe('LocalTTS', () => {
  let tts: LocalTTS;

  beforeEach(() => {
    jest.clearAllMocks();
    tts = new LocalTTS('http://localhost:5002');
  });

  // -----------------------------------------------------------------------
  // Health check
  // -----------------------------------------------------------------------

  describe('isAvailable()', () => {
    it('should return true when server is healthy and ready', async () => {
      mockFetch.mockResolvedValueOnce(
        mockResponse({ status: 'ok', device: 'cuda', model: 'xtts_v2', ready: true })
      );

      const available = await tts.isAvailable();
      expect(available).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:5002/health',
        expect.objectContaining({ method: 'GET' })
      );
    });

    it('should return false when server is healthy but not ready', async () => {
      mockFetch.mockResolvedValueOnce(
        mockResponse({ status: 'ok', device: 'cpu', model: 'xtts_v2', ready: false })
      );

      const available = await tts.isAvailable();
      expect(available).toBe(false);
    });

    it('should return false when server is unreachable', async () => {
      mockFetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

      const available = await tts.isAvailable();
      expect(available).toBe(false);
    });

    it('should return false when server returns non-200', async () => {
      mockFetch.mockResolvedValueOnce(
        mockResponse({ error: 'Internal Server Error' }, { status: 500, ok: false })
      );

      const available = await tts.isAvailable();
      expect(available).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // initialize()
  // -----------------------------------------------------------------------

  describe('initialize()', () => {
    it('should return true when server is ready', async () => {
      mockFetch.mockResolvedValueOnce(
        mockResponse({ status: 'ok', device: 'cuda', model: 'xtts_v2', ready: true })
      );

      const result = await tts.initialize();
      expect(result).toBe(true);
    });

    it('should return false when server is not reachable', async () => {
      mockFetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

      const result = await tts.initialize();
      expect(result).toBe(false);
    });

    it('should return false when model is not ready', async () => {
      mockFetch.mockResolvedValueOnce(
        mockResponse({ status: 'ok', device: 'cpu', model: 'xtts_v2', ready: false })
      );

      const result = await tts.initialize();
      expect(result).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // getDeviceInfo()
  // -----------------------------------------------------------------------

  describe('getDeviceInfo()', () => {
    it('should return device info when server is available', async () => {
      mockFetch.mockResolvedValueOnce(
        mockResponse({ status: 'ok', device: 'cuda', model: 'xtts_v2', ready: true })
      );

      const info = await tts.getDeviceInfo();
      expect(info).toEqual({ device: 'cuda', ready: true });
    });

    it('should return null when server is unavailable', async () => {
      mockFetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

      const info = await tts.getDeviceInfo();
      expect(info).toBeNull();
    });
  });

  // -----------------------------------------------------------------------
  // synthesize()
  // -----------------------------------------------------------------------

  describe('synthesize()', () => {
    it('should POST correct JSON body to /synthesize', async () => {
      const fakeWav = Buffer.from('RIFF-fake-wav-data');
      mockFetch.mockResolvedValueOnce({
        ...mockResponse(''),
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.resolve(fakeWav.buffer.slice(fakeWav.byteOffset, fakeWav.byteOffset + fakeWav.byteLength)),
      } as Response);

      const voiceConfig = makeVoiceConfig({
        speaker_wav: 'voice-samples/test.wav',
        language: 'es',
        speed: 1.1,
        temperature: 0.7,
      });

      await tts.synthesize('Hola mundo', voiceConfig);

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:5002/synthesize',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: 'Hola mundo',
            speaker_wav: 'voice-samples/test.wav',
            language: 'es',
            speed: 1.1,
            temperature: 0.7,
          }),
        })
      );
    });

    it('should return a Buffer on successful synthesis', async () => {
      const fakeWav = Buffer.from('RIFF-fake-wav-audio-data');
      mockFetch.mockResolvedValueOnce({
        ...mockResponse(''),
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.resolve(fakeWav.buffer.slice(fakeWav.byteOffset, fakeWav.byteOffset + fakeWav.byteLength)),
      } as Response);

      const result = await tts.synthesize('Hello world', makeVoiceConfig());
      expect(result).toBeInstanceOf(Buffer);
      expect(result!.toString()).toBe('RIFF-fake-wav-audio-data');
    });

    it('should return null when server returns an error', async () => {
      mockFetch.mockResolvedValueOnce(
        mockResponse({ error: 'Model not ready' }, { status: 503, ok: false })
      );

      const result = await tts.synthesize('Hello', makeVoiceConfig());
      expect(result).toBeNull();
    });

    it('should return null when server is unreachable', async () => {
      mockFetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

      const result = await tts.synthesize('Hello', makeVoiceConfig());
      expect(result).toBeNull();
    });

    it('should handle abort/timeout gracefully', async () => {
      const abortError = new DOMException('The operation was aborted', 'AbortError');
      Object.defineProperty(abortError, 'name', { value: 'AbortError' });
      mockFetch.mockRejectedValueOnce(abortError);

      const result = await tts.synthesize('Hello', makeVoiceConfig());
      expect(result).toBeNull();
    });
  });

  // -----------------------------------------------------------------------
  // Constructor defaults
  // -----------------------------------------------------------------------

  describe('constructor', () => {
    it('should use provided server URL', () => {
      const custom = new LocalTTS('http://custom-host:9999');
      // We verify indirectly that the custom URL is used by checking fetch calls
      mockFetch.mockRejectedValueOnce(new Error('fail'));

      return custom.isAvailable().then(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          'http://custom-host:9999/health',
          expect.anything()
        );
      });
    });
  });
});

// ---------------------------------------------------------------------------
// AudioConverter Tests
// ---------------------------------------------------------------------------

describe('AudioConverter', () => {
  describe('isFfmpegAvailable()', () => {
    it('should return true when ffmpeg is found', async () => {
      childProcess.execFile.mockImplementation(
        (
          _cmd: string,
          _args: string[],
          callback: (err: Error | null, stdout: string, stderr: string) => void
        ) => {
          callback(null, 'ffmpeg version 6.0', '');
        }
      );

      const available = await AudioConverter.isFfmpegAvailable();
      expect(available).toBe(true);
    });

    it('should return false when ffmpeg is not found', async () => {
      childProcess.execFile.mockImplementation(
        (
          _cmd: string,
          _args: string[],
          callback: (err: Error | null, stdout: string, stderr: string) => void
        ) => {
          callback(new Error('ENOENT: ffmpeg not found'), '', '');
        }
      );

      const available = await AudioConverter.isFfmpegAvailable();
      expect(available).toBe(false);
    });
  });

  describe('convertWavToMp3()', () => {
    const wavBuffer = Buffer.from('RIFF-fake-wav-data');

    it('should save as .wav when ffmpeg is not available', async () => {
      // Make isFfmpegAvailable return false
      childProcess.execFile.mockImplementation(
        (
          _cmd: string,
          _args: string[],
          callback: (err: Error | null, stdout: string, stderr: string) => void
        ) => {
          callback(new Error('ENOENT'), '', '');
        }
      );

      const fs = require('fs');
      const writeSpy = jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
      const existsSpy = jest.spyOn(fs, 'existsSync').mockReturnValue(true);

      const result = await AudioConverter.convertWavToMp3(wavBuffer, '/tmp/test-output.mp3');

      expect(result).toBe('/tmp/test-output.wav');
      expect(writeSpy).toHaveBeenCalledWith('/tmp/test-output.wav', wavBuffer);

      writeSpy.mockRestore();
      existsSpy.mockRestore();
    });
  });
});
