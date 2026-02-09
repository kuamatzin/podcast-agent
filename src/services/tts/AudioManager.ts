import path from 'path';
import { logger } from '../../utils/logger';
import type { VoiceConfig } from '../../types';
import { LocalTTS } from './LocalTTS';
import { AudioPlayer } from './AudioPlayer';
import { StreamingPipeline } from './StreamingPipeline';

// ---------------------------------------------------------------------------
// AudioManager
// ---------------------------------------------------------------------------

/**
 * High-level facade for the audio streaming pipeline.
 *
 * Manages the lifecycle of the TTS server connection, the audio player, and
 * the streaming pipeline. If the TTS server is unavailable or an
 * unrecoverable error occurs, audio is silently disabled for the rest of the
 * session so that text-only conversation can continue without interruption.
 */
export class AudioManager {
  private readonly tts: LocalTTS;
  private readonly player: AudioPlayer;
  private pipeline: StreamingPipeline | null = null;

  /** Whether audio features are enabled at the user level (--no-audio flag). */
  private enabled: boolean;

  /** Whether `initialize()` has been called and succeeded. */
  private ready = false;

  constructor(noAudio: boolean) {
    this.enabled = !noAudio;
    this.tts = new LocalTTS();
    this.player = new AudioPlayer();
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /**
   * Check that all audio infrastructure (TTS server, audio player) is
   * available and create the streaming pipeline.
   *
   * @returns `true` if audio is fully operational, `false` otherwise.
   */
  async initialize(): Promise<boolean> {
    if (!this.enabled) {
      logger.debug('AudioManager: audio disabled via flag.');
      return false;
    }

    try {
      // 1. Check TTS server
      const ttsReady = await this.tts.initialize();
      if (!ttsReady) {
        logger.warn('AudioManager: TTS server not available. Audio disabled.');
        this.enabled = false;
        return false;
      }

      // 2. Check audio player
      const playerReady = await this.player.initialize();
      if (!playerReady) {
        logger.warn('AudioManager: No audio player available. Audio disabled.');
        this.enabled = false;
        return false;
      }

      // 3. Build pipeline
      this.pipeline = new StreamingPipeline(this.tts, this.player);
      this.ready = true;

      logger.debug('AudioManager: initialized successfully.');
      return true;
    } catch (error) {
      logger.warn(
        `AudioManager: initialization failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      this.enabled = false;
      return false;
    }
  }

  /**
   * Whether audio is currently enabled and operational.
   */
  isEnabled(): boolean {
    return this.enabled && this.ready;
  }

  /**
   * Disable audio for the remainder of the session.
   */
  disable(): void {
    this.enabled = false;
    this.player.stop();
  }

  /**
   * Re-enable audio. Will only work if the pipeline was previously
   * initialised successfully.
   */
  enable(): void {
    if (this.ready) {
      this.enabled = true;
    } else {
      logger.warn('AudioManager: cannot enable audio, pipeline was never initialised.');
    }
  }

  /**
   * Process a single sentence through the TTS pipeline.
   *
   * @returns The path to the generated audio file, or `null` if audio is
   *          disabled or an error occurred.
   */
  async processSentence(
    text: string,
    voiceConfig: VoiceConfig,
    sessionPath: string,
    turnNumber: number,
    sentenceIndex: number,
  ): Promise<string | null> {
    if (!this.enabled || !this.pipeline) {
      return null;
    }

    try {
      const audioDir = path.join(sessionPath, 'audio');
      return await this.pipeline.processSentence(
        text,
        voiceConfig,
        audioDir,
        turnNumber,
        sentenceIndex,
      );
    } catch (error) {
      logger.error(
        `AudioManager: sentence processing failed, disabling audio: ${error instanceof Error ? error.message : String(error)}`,
      );
      this.enabled = false;
      return null;
    }
  }

  /**
   * Stop any playing audio and clean up resources.
   */
  cleanup(): void {
    this.player.stop();
  }
}
