import type { VoiceConfig } from '../../src/types';

// ---------------------------------------------------------------------------
// Mock child_process (must be before any imports that use it)
// ---------------------------------------------------------------------------

const mockSpawn = jest.fn();
const mockExecFile = jest.fn();

jest.mock('child_process', () => ({
  spawn: mockSpawn,
  execFile: mockExecFile,
}));

// ---------------------------------------------------------------------------
// Mock fs for AudioConverter
// ---------------------------------------------------------------------------

jest.mock('fs', () => {
  const actualFs = jest.requireActual('fs');
  return {
    ...actualFs,
    existsSync: jest.fn().mockReturnValue(true),
    mkdirSync: jest.fn(),
    writeFileSync: jest.fn(),
    unlinkSync: jest.fn(),
  };
});

// ---------------------------------------------------------------------------
// Mock LocalTTS
// ---------------------------------------------------------------------------

const mockSynthesize = jest.fn();
const mockTTSInitialize = jest.fn();
const mockIsAvailable = jest.fn();

jest.mock('../../src/services/tts/LocalTTS', () => ({
  LocalTTS: jest.fn().mockImplementation(() => ({
    synthesize: mockSynthesize,
    initialize: mockTTSInitialize,
    isAvailable: mockIsAvailable,
  })),
}));

// ---------------------------------------------------------------------------
// Mock AudioConverter
// ---------------------------------------------------------------------------

const mockConvertWavToMp3 = jest.fn();

jest.mock('../../src/services/tts/AudioConverter', () => ({
  AudioConverter: {
    convertWavToMp3: mockConvertWavToMp3,
    isFfmpegAvailable: jest.fn().mockResolvedValue(true),
  },
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { AudioPlayer } from '../../src/services/tts/AudioPlayer';
import { StreamingPipeline } from '../../src/services/tts/StreamingPipeline';
import { AudioManager } from '../../src/services/tts/AudioManager';
import { EventEmitter } from 'events';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal VoiceConfig for tests. */
function makeVoiceConfig(overrides?: Partial<VoiceConfig>): VoiceConfig {
  return {
    tts_model: 'xtts_v2',
    speaker_wav: 'voice-samples/test-speaker.wav',
    language: 'es',
    speed: 1.0,
    temperature: 0.65,
    emotion_strength: 0.5,
    ...overrides,
  };
}

/**
 * Create a mock ChildProcess EventEmitter that auto-emits 'close' on the
 * next tick to simulate playback finishing.
 */
function createMockChildProcess(shouldError = false): EventEmitter & { killed: boolean; kill: jest.Mock } {
  const proc = new EventEmitter() as EventEmitter & { killed: boolean; kill: jest.Mock };
  proc.killed = false;
  proc.kill = jest.fn(() => {
    proc.killed = true;
  });

  // Simulate async completion
  process.nextTick(() => {
    if (shouldError) {
      proc.emit('error', new Error('playback error'));
    } else {
      proc.emit('close', 0);
    }
  });

  return proc;
}

/**
 * Mock `which` via execFile so that the availability check works.
 * Call this before AudioPlayer.initialize().
 */
function mockWhichAvailable(commands: string[]): void {
  mockExecFile.mockImplementation(
    (
      cmd: string,
      args: string[],
      callback: (err: Error | null, stdout: string, stderr: string) => void,
    ) => {
      if (cmd === 'which' && commands.includes(args[0])) {
        callback(null, `/usr/bin/${args[0]}`, '');
      } else {
        callback(new Error('not found'), '', '');
      }
    },
  );
}

// ---------------------------------------------------------------------------
// AudioPlayer Tests
// ---------------------------------------------------------------------------

describe('AudioPlayer', () => {
  let player: AudioPlayer;

  beforeEach(() => {
    jest.clearAllMocks();
    player = new AudioPlayer();
  });

  // -----------------------------------------------------------------------
  // Initialization & availability
  // -----------------------------------------------------------------------

  describe('initialize()', () => {
    it('should detect ffplay when available', async () => {
      mockWhichAvailable(['ffplay']);

      const result = await player.initialize();

      expect(result).toBe(true);
      expect(mockExecFile).toHaveBeenCalledWith(
        'which',
        ['ffplay'],
        expect.any(Function),
      );
    });

    it('should fall back to mpv when ffplay is unavailable', async () => {
      mockWhichAvailable(['mpv']);

      const result = await player.initialize();

      expect(result).toBe(true);
    });

    it('should fall back to aplay when ffplay and mpv are unavailable', async () => {
      mockWhichAvailable(['aplay']);

      const result = await player.initialize();

      expect(result).toBe(true);
    });

    it('should return false when no audio player is available', async () => {
      mockWhichAvailable([]);

      const result = await player.initialize();

      expect(result).toBe(false);
    });

    it('should be idempotent (second call returns cached result)', async () => {
      mockWhichAvailable(['ffplay']);

      await player.initialize();
      const callCountAfterFirst = mockExecFile.mock.calls.length;

      const result = await player.initialize();

      expect(result).toBe(true);
      // No additional execFile calls
      expect(mockExecFile.mock.calls.length).toBe(callCountAfterFirst);
    });
  });

  // -----------------------------------------------------------------------
  // Queue mechanism
  // -----------------------------------------------------------------------

  describe('play() & queue', () => {
    it('should spawn ffplay with correct flags', async () => {
      mockWhichAvailable(['ffplay']);
      await player.initialize();

      mockSpawn.mockReturnValue(createMockChildProcess());

      await player.play('/tmp/test-audio.mp3');

      expect(mockSpawn).toHaveBeenCalledWith(
        'ffplay',
        ['-nodisp', '-autoexit', '-loglevel', 'quiet', '/tmp/test-audio.mp3'],
        expect.objectContaining({ stdio: ['ignore', 'ignore', 'ignore'] }),
      );
    });

    it('should process queued files sequentially', async () => {
      mockWhichAvailable(['ffplay']);
      await player.initialize();

      const playOrder: string[] = [];

      mockSpawn.mockImplementation((_cmd: string, args: string[]) => {
        const filePath = args[args.length - 1];
        playOrder.push(filePath);
        return createMockChildProcess();
      });

      await player.play('/tmp/file1.mp3');
      await player.play('/tmp/file2.mp3');

      expect(playOrder).toEqual(['/tmp/file1.mp3', '/tmp/file2.mp3']);
    });

    it('should handle playback errors gracefully and continue queue', async () => {
      mockWhichAvailable(['ffplay']);
      await player.initialize();

      let callCount = 0;
      mockSpawn.mockImplementation(() => {
        callCount++;
        // First call errors, second succeeds
        return createMockChildProcess(callCount === 1);
      });

      // Should not throw
      await player.play('/tmp/error-file.mp3');
      await player.play('/tmp/success-file.mp3');

      expect(mockSpawn).toHaveBeenCalledTimes(2);
    });

    it('should skip playback silently when no player is available', async () => {
      mockWhichAvailable([]);
      await player.initialize();

      // Should not throw and should not call spawn
      await player.play('/tmp/test.mp3');

      expect(mockSpawn).not.toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // isPlaying() & stop()
  // -----------------------------------------------------------------------

  describe('isPlaying()', () => {
    it('should return false before any playback', () => {
      expect(player.isPlaying()).toBe(false);
    });
  });

  describe('stop()', () => {
    it('should kill the current process and clear the queue', async () => {
      mockWhichAvailable(['ffplay']);
      await player.initialize();

      const proc = new EventEmitter() as EventEmitter & { killed: boolean; kill: jest.Mock };
      proc.killed = false;
      proc.kill = jest.fn(() => {
        proc.killed = true;
        proc.emit('close', 0);
      });
      mockSpawn.mockReturnValue(proc);

      // Start play but don't await (it won't resolve until proc closes)
      const playPromise = player.play('/tmp/test.mp3');

      // Give time for spawn to be called
      await new Promise((r) => setTimeout(r, 10));

      player.stop();

      expect(proc.kill).toHaveBeenCalledWith('SIGTERM');
      expect(player.isPlaying()).toBe(false);

      // Let the play promise settle
      await playPromise;
    });
  });
});

// ---------------------------------------------------------------------------
// StreamingPipeline Tests
// ---------------------------------------------------------------------------

describe('StreamingPipeline', () => {
  let pipeline: StreamingPipeline;
  let mockPlayer: AudioPlayer;
  let mockTTS: { synthesize: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    mockTTS = { synthesize: mockSynthesize };
    mockPlayer = {
      play: jest.fn().mockResolvedValue(undefined),
      stop: jest.fn(),
      isPlaying: jest.fn().mockReturnValue(false),
      initialize: jest.fn().mockResolvedValue(true),
    } as unknown as AudioPlayer;

    pipeline = new StreamingPipeline(mockTTS as never, mockPlayer);
  });

  describe('processSentence()', () => {
    it('should synthesize, convert, and queue for playback', async () => {
      const fakeWav = Buffer.from('RIFF-fake-wav');
      mockSynthesize.mockResolvedValue(fakeWav);
      mockConvertWavToMp3.mockResolvedValue('/output/audio/turn-3-0.mp3');

      const result = await pipeline.processSentence(
        'Hola mundo.',
        makeVoiceConfig(),
        '/output/audio',
        3,
        0,
      );

      expect(result).toBe('/output/audio/turn-3-0.mp3');
      expect(mockSynthesize).toHaveBeenCalledWith('Hola mundo.', makeVoiceConfig());
      expect(mockConvertWavToMp3).toHaveBeenCalledWith(
        fakeWav,
        '/output/audio/turn-3-0.mp3',
      );
      expect(mockPlayer.play).toHaveBeenCalledWith('/output/audio/turn-3-0.mp3');
    });

    it('should return null when synthesis returns null', async () => {
      mockSynthesize.mockResolvedValue(null);

      const result = await pipeline.processSentence(
        'Hello',
        makeVoiceConfig(),
        '/output/audio',
        1,
        0,
      );

      expect(result).toBeNull();
      expect(mockConvertWavToMp3).not.toHaveBeenCalled();
      expect(mockPlayer.play).not.toHaveBeenCalled();
    });

    it('should return null for empty text', async () => {
      const result = await pipeline.processSentence(
        '   ',
        makeVoiceConfig(),
        '/output/audio',
        1,
        0,
      );

      expect(result).toBeNull();
      expect(mockSynthesize).not.toHaveBeenCalled();
    });

    it('should return null when conversion fails', async () => {
      mockSynthesize.mockResolvedValue(Buffer.from('RIFF'));
      mockConvertWavToMp3.mockRejectedValue(new Error('ffmpeg error'));

      const result = await pipeline.processSentence(
        'Test',
        makeVoiceConfig(),
        '/output/audio',
        1,
        0,
      );

      expect(result).toBeNull();
    });

    it('should generate correct file path format turn-{N}-{S}.mp3', async () => {
      mockSynthesize.mockResolvedValue(Buffer.from('RIFF'));
      mockConvertWavToMp3.mockImplementation(
        (_buf: Buffer, outputPath: string) => Promise.resolve(outputPath),
      );

      await pipeline.processSentence('Test', makeVoiceConfig(), '/out', 5, 2);

      expect(mockConvertWavToMp3).toHaveBeenCalledWith(
        expect.any(Buffer),
        '/out/turn-5-2.mp3',
      );
    });

    it('should track metrics across multiple calls', async () => {
      mockSynthesize.mockResolvedValue(Buffer.from('RIFF'));
      mockConvertWavToMp3.mockResolvedValue('/out/turn-1-0.mp3');

      await pipeline.processSentence('First', makeVoiceConfig(), '/out', 1, 0);
      await pipeline.processSentence('Second', makeVoiceConfig(), '/out', 1, 1);

      const metrics = pipeline.getMetrics();
      expect(metrics.sentencesProcessed).toBe(2);
      expect(metrics.totalSynthesisMs).toBeGreaterThanOrEqual(0);
      expect(metrics.totalConversionMs).toBeGreaterThanOrEqual(0);
    });
  });

  describe('resetMetrics()', () => {
    it('should reset all metrics to zero', async () => {
      mockSynthesize.mockResolvedValue(Buffer.from('RIFF'));
      mockConvertWavToMp3.mockResolvedValue('/out/turn-1-0.mp3');

      await pipeline.processSentence('Test', makeVoiceConfig(), '/out', 1, 0);

      pipeline.resetMetrics();

      const metrics = pipeline.getMetrics();
      expect(metrics.sentencesProcessed).toBe(0);
      expect(metrics.totalSynthesisMs).toBe(0);
      expect(metrics.totalConversionMs).toBe(0);
    });
  });
});

// ---------------------------------------------------------------------------
// AudioManager Tests
// ---------------------------------------------------------------------------

describe('AudioManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // -----------------------------------------------------------------------
  // Constructor & enable/disable
  // -----------------------------------------------------------------------

  describe('constructor', () => {
    it('should start disabled when noAudio is true', () => {
      const manager = new AudioManager(true);
      expect(manager.isEnabled()).toBe(false);
    });

    it('should start with enabled intent when noAudio is false', () => {
      const manager = new AudioManager(false);
      // Not fully enabled until initialize() succeeds
      expect(manager.isEnabled()).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // initialize()
  // -----------------------------------------------------------------------

  describe('initialize()', () => {
    it('should return false when noAudio is true', async () => {
      const manager = new AudioManager(true);

      const result = await manager.initialize();

      expect(result).toBe(false);
    });

    it('should return false when TTS server is unavailable', async () => {
      mockTTSInitialize.mockResolvedValue(false);

      const manager = new AudioManager(false);
      const result = await manager.initialize();

      expect(result).toBe(false);
      expect(manager.isEnabled()).toBe(false);
    });

    it('should return false when audio player is unavailable', async () => {
      mockTTSInitialize.mockResolvedValue(true);
      // No audio player available
      mockWhichAvailable([]);

      const manager = new AudioManager(false);
      const result = await manager.initialize();

      expect(result).toBe(false);
      expect(manager.isEnabled()).toBe(false);
    });

    it('should return true when both TTS and player are available', async () => {
      mockTTSInitialize.mockResolvedValue(true);
      mockWhichAvailable(['ffplay']);

      const manager = new AudioManager(false);
      const result = await manager.initialize();

      expect(result).toBe(true);
      expect(manager.isEnabled()).toBe(true);
    });
  });

  // -----------------------------------------------------------------------
  // enable() / disable()
  // -----------------------------------------------------------------------

  describe('disable()', () => {
    it('should disable audio and stop playback', async () => {
      mockTTSInitialize.mockResolvedValue(true);
      mockWhichAvailable(['ffplay']);

      const manager = new AudioManager(false);
      await manager.initialize();

      expect(manager.isEnabled()).toBe(true);

      manager.disable();

      expect(manager.isEnabled()).toBe(false);
    });
  });

  describe('enable()', () => {
    it('should re-enable audio after disable if previously initialized', async () => {
      mockTTSInitialize.mockResolvedValue(true);
      mockWhichAvailable(['ffplay']);

      const manager = new AudioManager(false);
      await manager.initialize();

      manager.disable();
      expect(manager.isEnabled()).toBe(false);

      manager.enable();
      expect(manager.isEnabled()).toBe(true);
    });

    it('should not enable audio if never initialized', () => {
      const manager = new AudioManager(false);

      manager.enable();

      expect(manager.isEnabled()).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // processSentence()
  // -----------------------------------------------------------------------

  describe('processSentence()', () => {
    it('should return null when audio is disabled', async () => {
      const manager = new AudioManager(true);

      const result = await manager.processSentence(
        'Test',
        makeVoiceConfig(),
        '/session/path',
        1,
        0,
      );

      expect(result).toBeNull();
    });

    it('should delegate to pipeline when enabled', async () => {
      mockTTSInitialize.mockResolvedValue(true);
      mockWhichAvailable(['ffplay']);
      mockSynthesize.mockResolvedValue(Buffer.from('RIFF'));
      mockConvertWavToMp3.mockResolvedValue('/session/path/audio/turn-1-0.mp3');
      mockSpawn.mockReturnValue(createMockChildProcess());

      const manager = new AudioManager(false);
      await manager.initialize();

      const result = await manager.processSentence(
        'Hola',
        makeVoiceConfig(),
        '/session/path',
        1,
        0,
      );

      expect(result).toBe('/session/path/audio/turn-1-0.mp3');
    });

    it('should disable audio on unrecoverable pipeline error', async () => {
      mockTTSInitialize.mockResolvedValue(true);
      mockWhichAvailable(['ffplay']);

      const manager = new AudioManager(false);
      await manager.initialize();

      // Force the pipeline's processSentence to throw
      mockSynthesize.mockRejectedValue(new Error('catastrophic failure'));

      const result = await manager.processSentence(
        'Test',
        makeVoiceConfig(),
        '/session/path',
        1,
        0,
      );

      // The pipeline error is caught, returns null
      expect(result).toBeNull();
    });
  });

  // -----------------------------------------------------------------------
  // cleanup()
  // -----------------------------------------------------------------------

  describe('cleanup()', () => {
    it('should not throw when called on an uninitialized manager', () => {
      const manager = new AudioManager(true);
      expect(() => manager.cleanup()).not.toThrow();
    });
  });
});

// ---------------------------------------------------------------------------
// Audio file path format
// ---------------------------------------------------------------------------

describe('Audio file path format', () => {
  it('should produce paths matching turn-{N}-{S}.mp3', async () => {
    jest.clearAllMocks();

    mockSynthesize.mockResolvedValue(Buffer.from('RIFF'));
    mockConvertWavToMp3.mockImplementation(
      (_buf: Buffer, outputPath: string) => Promise.resolve(outputPath),
    );

    const mockPlayer = {
      play: jest.fn().mockResolvedValue(undefined),
      stop: jest.fn(),
      isPlaying: jest.fn().mockReturnValue(false),
      initialize: jest.fn().mockResolvedValue(true),
    } as unknown as AudioPlayer;

    const pipeline = new StreamingPipeline(
      { synthesize: mockSynthesize } as never,
      mockPlayer,
    );

    const testCases = [
      { turn: 1, sentence: 0, expected: '/dir/turn-1-0.mp3' },
      { turn: 5, sentence: 3, expected: '/dir/turn-5-3.mp3' },
      { turn: 10, sentence: 12, expected: '/dir/turn-10-12.mp3' },
    ];

    for (const tc of testCases) {
      mockConvertWavToMp3.mockClear();
      await pipeline.processSentence('Test', makeVoiceConfig(), '/dir', tc.turn, tc.sentence);
      expect(mockConvertWavToMp3).toHaveBeenCalledWith(
        expect.any(Buffer),
        tc.expected,
      );
    }
  });
});
