import path from 'path';
import { logger } from '../../utils/logger';
import type { VoiceConfig } from '../../types';
import type { LocalTTS } from './LocalTTS';
import { AudioConverter } from './AudioConverter';
import type { AudioPlayer } from './AudioPlayer';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Timing metrics collected during sentence processing. */
interface PipelineMetrics {
  /** Total number of sentences processed. */
  sentencesProcessed: number;
  /** Total synthesis time in milliseconds across all sentences. */
  totalSynthesisMs: number;
  /** Total conversion time in milliseconds across all sentences. */
  totalConversionMs: number;
}

// ---------------------------------------------------------------------------
// StreamingPipeline
// ---------------------------------------------------------------------------

/**
 * Orchestrates the TTS-to-playback pipeline for individual sentences.
 *
 * For each sentence it:
 * 1. Synthesizes speech via the local TTS server (WAV).
 * 2. Converts the WAV buffer to MP3 via ffmpeg.
 * 3. Queues the MP3 file for playback via the AudioPlayer.
 *
 * All operations are asynchronous so that text streaming can continue in
 * parallel with audio generation and playback.
 */
export class StreamingPipeline {
  private readonly tts: LocalTTS;
  private readonly player: AudioPlayer;
  private metrics: PipelineMetrics = {
    sentencesProcessed: 0,
    totalSynthesisMs: 0,
    totalConversionMs: 0,
  };

  constructor(tts: LocalTTS, player: AudioPlayer) {
    this.tts = tts;
    this.player = player;
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /**
   * Process a single sentence through the full TTS pipeline.
   *
   * @param text           - The sentence text to synthesize.
   * @param voiceConfig    - Voice configuration for the character.
   * @param outputDir      - Directory where audio files are written.
   * @param turnNumber     - Current conversation turn number.
   * @param sentenceIndex  - Index of this sentence within the turn.
   * @returns The path to the generated MP3 file, or `null` on failure.
   */
  async processSentence(
    text: string,
    voiceConfig: VoiceConfig,
    outputDir: string,
    turnNumber: number,
    sentenceIndex: number,
  ): Promise<string | null> {
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      return null;
    }

    try {
      // 1. Synthesize text to WAV buffer
      const synthStart = Date.now();
      const wavBuffer = await this.tts.synthesize(trimmed, voiceConfig);
      const synthMs = Date.now() - synthStart;

      if (!wavBuffer) {
        logger.debug(`TTS synthesis returned null for sentence ${sentenceIndex}`);
        return null;
      }

      // 2. Convert WAV buffer to MP3 file
      const fileName = `turn-${turnNumber}-${sentenceIndex}.mp3`;
      const outputPath = path.join(outputDir, fileName);

      const convStart = Date.now();
      const actualPath = await AudioConverter.convertWavToMp3(wavBuffer, outputPath);
      const convMs = Date.now() - convStart;

      // 3. Queue for playback (fire-and-forget -- playback should not block the caller)
      this.player.play(actualPath).catch((error) => {
        logger.debug(`Audio playback queue error: ${error instanceof Error ? error.message : String(error)}`);
      });

      // 4. Update metrics
      this.metrics.sentencesProcessed++;
      this.metrics.totalSynthesisMs += synthMs;
      this.metrics.totalConversionMs += convMs;

      logger.debug(
        `Sentence ${sentenceIndex} processed: synth=${synthMs}ms, conv=${convMs}ms, file=${actualPath}`,
      );

      return actualPath;
    } catch (error) {
      logger.error(
        `StreamingPipeline failed for sentence ${sentenceIndex}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  /**
   * Returns a snapshot of the timing metrics collected so far.
   */
  getMetrics(): Readonly<PipelineMetrics> {
    return { ...this.metrics };
  }

  /**
   * Reset all timing metrics to zero.
   */
  resetMetrics(): void {
    this.metrics = {
      sentencesProcessed: 0,
      totalSynthesisMs: 0,
      totalConversionMs: 0,
    };
  }
}
