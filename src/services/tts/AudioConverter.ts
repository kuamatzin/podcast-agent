import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';
import { logger } from '../../utils/logger';

const execFileAsync = promisify(execFile);

// ---------------------------------------------------------------------------
// AudioConverter
// ---------------------------------------------------------------------------

/**
 * Utility class for converting audio between formats.
 *
 * Uses ffmpeg for WAV -> MP3 conversion with a fallback to saving as raw WAV
 * if ffmpeg is not installed on the system.
 */
export class AudioConverter {
  /**
   * Check whether ffmpeg is available on the system PATH.
   */
  static async isFfmpegAvailable(): Promise<boolean> {
    try {
      await execFileAsync('ffmpeg', ['-version']);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Convert a WAV audio buffer to MP3 and write it to disk.
   *
   * If ffmpeg is not available, the buffer is saved as a WAV file instead
   * and a warning is logged.
   *
   * @param wavBuffer  - Buffer containing WAV audio data.
   * @param outputPath - Desired output file path (should end in .mp3).
   * @returns The actual output file path (may end in .wav if ffmpeg is missing).
   */
  static async convertWavToMp3(wavBuffer: Buffer, outputPath: string): Promise<string> {
    const ffmpegAvailable = await AudioConverter.isFfmpegAvailable();

    if (!ffmpegAvailable) {
      logger.warn(
        'ffmpeg is not installed. Saving audio as WAV instead of MP3. ' +
          'Install ffmpeg for MP3 support.'
      );

      // Replace the .mp3 extension with .wav
      const wavOutputPath = outputPath.replace(/\.mp3$/i, '.wav');
      const dir = path.dirname(wavOutputPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(wavOutputPath, wavBuffer);
      return wavOutputPath;
    }

    // Ensure output directory exists
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Write the WAV buffer to a temporary file
    const tempWavPath = outputPath.replace(/\.mp3$/i, '.tmp.wav');

    try {
      fs.writeFileSync(tempWavPath, wavBuffer);

      // Convert WAV to MP3 using ffmpeg
      await execFileAsync('ffmpeg', [
        '-y', // overwrite output
        '-i',
        tempWavPath,
        '-codec:a',
        'libmp3lame',
        '-qscale:a',
        '2', // high quality VBR
        outputPath,
      ]);

      logger.debug(`Converted WAV to MP3: ${outputPath}`);
      return outputPath;
    } finally {
      // Clean up temp file
      try {
        if (fs.existsSync(tempWavPath)) {
          fs.unlinkSync(tempWavPath);
        }
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
