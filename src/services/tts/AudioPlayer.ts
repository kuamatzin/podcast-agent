import { spawn, execFile, type ChildProcess } from 'child_process';
import { promisify } from 'util';
import { logger } from '../../utils/logger';

const execFileAsync = promisify(execFile);

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Supported audio playback commands in order of preference. */
type PlayerCommand = 'ffplay' | 'mpv' | 'aplay';

// ---------------------------------------------------------------------------
// AudioPlayer
// ---------------------------------------------------------------------------

/**
 * Plays audio files using an available system audio player (ffplay, mpv, aplay).
 *
 * Includes a simple FIFO queue so that files are played sequentially without
 * overlapping. If no audio player is available the class degrades gracefully
 * by logging a warning and returning immediately.
 */
export class AudioPlayer {
  /** The system command that will be used for playback. `null` if none found. */
  private playerCommand: PlayerCommand | null = null;

  /** Whether the player has been initialised (availability check done). */
  private initialized = false;

  /** The currently running playback process, if any. */
  private currentProcess: ChildProcess | null = null;

  /** Whether audio is currently being played. */
  private playing = false;

  /** FIFO queue of file paths waiting to be played. */
  private queue: string[] = [];

  /** Whether the queue processor is currently draining. */
  private processing = false;

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /**
   * Check which audio player is available and store the result.
   *
   * Must be called before the first call to {@link play}. Safe to call
   * multiple times (subsequent calls are no-ops).
   */
  async initialize(): Promise<boolean> {
    if (this.initialized) {
      return this.playerCommand !== null;
    }

    const candidates: PlayerCommand[] = ['ffplay', 'mpv', 'aplay'];

    for (const cmd of candidates) {
      if (await this.isCommandAvailable(cmd)) {
        this.playerCommand = cmd;
        logger.debug(`Audio player detected: ${cmd}`);
        this.initialized = true;
        return true;
      }
    }

    logger.warn('No audio player found (tried ffplay, mpv, aplay). Audio playback disabled.');
    this.initialized = true;
    return false;
  }

  /**
   * Enqueue an audio file for playback.
   *
   * If nothing is currently playing the file is played immediately; otherwise
   * it is appended to the internal queue and will play after all preceding
   * files finish.
   */
  async play(filePath: string): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }

    if (this.playerCommand === null) {
      logger.debug('No audio player available, skipping playback.');
      return;
    }

    this.queue.push(filePath);
    await this.processQueue();
  }

  /**
   * Stop the currently playing audio and clear the queue.
   */
  stop(): void {
    this.queue = [];

    if (this.currentProcess && !this.currentProcess.killed) {
      try {
        this.currentProcess.kill('SIGTERM');
      } catch {
        // Process may have already exited
      }
    }

    this.playing = false;
    this.currentProcess = null;
  }

  /**
   * Returns `true` if audio is currently being played.
   */
  isPlaying(): boolean {
    return this.playing;
  }

  // -----------------------------------------------------------------------
  // Private helpers
  // -----------------------------------------------------------------------

  /**
   * Drain the queue one file at a time.
   */
  private async processQueue(): Promise<void> {
    if (this.processing) {
      return;
    }

    this.processing = true;

    try {
      while (this.queue.length > 0) {
        const filePath = this.queue.shift()!;
        await this.playFile(filePath);
      }
    } finally {
      this.processing = false;
    }
  }

  /**
   * Spawn a child process to play a single audio file.
   *
   * Resolves when playback finishes (process exits) or rejects on error.
   */
  private playFile(filePath: string): Promise<void> {
    return new Promise<void>((resolve) => {
      if (!this.playerCommand) {
        resolve();
        return;
      }

      const args = this.buildArgs(this.playerCommand, filePath);

      try {
        this.playing = true;
        this.currentProcess = spawn(this.playerCommand, args, {
          stdio: ['ignore', 'ignore', 'ignore'],
        });

        this.currentProcess.on('close', () => {
          this.playing = false;
          this.currentProcess = null;
          resolve();
        });

        this.currentProcess.on('error', (error) => {
          logger.debug(`Audio playback error: ${error.message}`);
          this.playing = false;
          this.currentProcess = null;
          resolve(); // Resolve (don't reject) to keep the queue moving
        });
      } catch (error) {
        logger.debug(`Failed to spawn audio player: ${error instanceof Error ? error.message : String(error)}`);
        this.playing = false;
        this.currentProcess = null;
        resolve();
      }
    });
  }

  /**
   * Build command-line arguments for the given player and file.
   */
  private buildArgs(command: PlayerCommand, filePath: string): string[] {
    switch (command) {
      case 'ffplay':
        return ['-nodisp', '-autoexit', '-loglevel', 'quiet', filePath];
      case 'mpv':
        return ['--no-video', '--really-quiet', filePath];
      case 'aplay':
        return [filePath];
    }
  }

  /**
   * Check whether a command is available on the system PATH using `which`.
   */
  private async isCommandAvailable(command: string): Promise<boolean> {
    try {
      await execFileAsync('which', [command]);
      return true;
    } catch {
      return false;
    }
  }
}
