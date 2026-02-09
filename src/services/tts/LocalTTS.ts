import { config } from '../../utils/config';
import { logger } from '../../utils/logger';
import type { VoiceConfig } from '../../types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Response from the TTS server health endpoint. */
interface HealthResponse {
  status: string;
  device: string;
  model: string;
  ready: boolean;
}

/** Device information from the TTS server. */
export interface DeviceInfo {
  device: string;
  ready: boolean;
}

// ---------------------------------------------------------------------------
// LocalTTS
// ---------------------------------------------------------------------------

/**
 * TypeScript wrapper for the local Coqui XTTS v2 Python TTS server.
 *
 * Communicates with a Flask sidecar server over HTTP to synthesize speech.
 * Gracefully handles the server being unavailable (returns null / logs warnings
 * instead of throwing).
 */
export class LocalTTS {
  private readonly serverUrl: string;

  /** Timeout for health-check requests in milliseconds. */
  private readonly healthTimeout = 3_000;

  /** Timeout for synthesis requests in milliseconds. */
  private readonly synthesizeTimeout = 30_000;

  constructor(serverUrl?: string) {
    this.serverUrl = serverUrl ?? config.TTS_SERVER_URL ?? 'http://localhost:5002';
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /**
   * Verify the TTS server is running and the model is loaded.
   *
   * @returns `true` if the server is ready, `false` otherwise.
   */
  async initialize(): Promise<boolean> {
    try {
      const health = await this.fetchHealth();
      if (!health) {
        logger.warn('TTS server is not reachable. Audio features will be unavailable.');
        return false;
      }
      if (!health.ready) {
        logger.warn('TTS server is running but model is not ready yet.');
        return false;
      }
      logger.success(`TTS server ready (device=${health.device}, model=${health.model})`);
      return true;
    } catch {
      logger.warn('Failed to connect to TTS server. Audio features will be unavailable.');
      return false;
    }
  }

  /**
   * Synthesize text to speech using the XTTS v2 model.
   *
   * @param text        - Text to synthesize.
   * @param voiceConfig - Voice configuration for the character.
   * @returns A Buffer containing WAV audio data, or `null` if synthesis fails.
   */
  async synthesize(text: string, voiceConfig: VoiceConfig): Promise<Buffer | null> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.synthesizeTimeout);

      const response = await fetch(`${this.serverUrl}/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          speaker_wav: voiceConfig.speaker_wav,
          language: voiceConfig.language,
          speed: voiceConfig.speed,
          temperature: voiceConfig.temperature,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorBody = await response.text().catch(() => 'unknown error');
        logger.error(`TTS synthesis failed (HTTP ${response.status}): ${errorBody}`);
        return null;
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        logger.error('TTS synthesis timed out after 30 seconds');
      } else {
        logger.warn('TTS server not available for synthesis');
        logger.debug('TTS synthesis error:', error);
      }
      return null;
    }
  }

  /**
   * Check whether the TTS server is currently reachable and healthy.
   */
  async isAvailable(): Promise<boolean> {
    try {
      const health = await this.fetchHealth();
      return health !== null && health.ready;
    } catch {
      return false;
    }
  }

  /**
   * Retrieve device and readiness information from the TTS server.
   *
   * @returns Device info or `null` if the server is unreachable.
   */
  async getDeviceInfo(): Promise<DeviceInfo | null> {
    try {
      const health = await this.fetchHealth();
      if (!health) return null;
      return { device: health.device, ready: health.ready };
    } catch {
      return null;
    }
  }

  // -----------------------------------------------------------------------
  // Private helpers
  // -----------------------------------------------------------------------

  /**
   * Fetch the /health endpoint from the TTS server.
   */
  private async fetchHealth(): Promise<HealthResponse | null> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.healthTimeout);

      const response = await fetch(`${this.serverUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as HealthResponse;
      return data;
    } catch {
      return null;
    }
  }
}
