import Anthropic from '@anthropic-ai/sdk';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';
import type { Message } from '../../types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Parameters for a streaming message request. */
export interface StreamMessageParams {
  system: string;
  messages: Message[];
  max_tokens: number;
}

/** The default model used for all conversations. */
const DEFAULT_MODEL = 'claude-opus-4-20251101';

/** Resolves SDK configuration from environment or constructor args. */
function resolveClientConfig(apiKey?: string): { apiKey: string; baseURL?: string } {
  // ANTHROPIC_AUTH_TOKEN + ANTHROPIC_BASE_URL = proxy mode (e.g., GLM via z.ai)
  const authToken = config.ANTHROPIC_AUTH_TOKEN ?? process.env.ANTHROPIC_AUTH_TOKEN;
  const baseURL = config.ANTHROPIC_BASE_URL ?? process.env.ANTHROPIC_BASE_URL;

  if (authToken && baseURL) {
    return { apiKey: authToken, baseURL };
  }

  const key = apiKey ?? config.ANTHROPIC_API_KEY ?? process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new Error(
      'ANTHROPIC_API_KEY no esta configurada. Agrega la clave en el archivo .env o pasala al constructor.',
    );
  }

  return baseURL ? { apiKey: key, baseURL } : { apiKey: key };
}

/** Maximum number of retries for rate-limited requests. */
const MAX_RETRIES = 3;

/** Base delay in ms for exponential backoff (1s, 2s, 4s). */
const BASE_DELAY_MS = 1000;

// ---------------------------------------------------------------------------
// ClaudeClient
// ---------------------------------------------------------------------------

/**
 * Wraps the Anthropic SDK to provide a streaming interface for conversation
 * messages.  Handles authentication, rate-limit backoff, and error
 * translation so callers only deal with text chunks.
 */
export class ClaudeClient {
  private client: Anthropic;
  private model: string;

  constructor(apiKey?: string, model?: string) {
    const clientConfig = resolveClientConfig(apiKey);
    this.client = new Anthropic(clientConfig);
    this.model = model ?? config.ANTHROPIC_MODEL ?? DEFAULT_MODEL;
    logger.debug(`ClaudeClient initialised with model ${this.model}${clientConfig.baseURL ? ` via ${clientConfig.baseURL}` : ''}`);
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * Sends a streaming message request to the Claude API.
   *
   * Yields raw `RawMessageStreamEvent` objects from the SDK so that the
   * caller (typically {@link StreamProcessor}) can extract text deltas,
   * usage metadata, etc.
   *
   * Implements exponential backoff for rate-limit errors (up to 3 retries).
   */
  async *streamMessage(
    params: StreamMessageParams,
  ): AsyncGenerator<Anthropic.RawMessageStreamEvent, void, undefined> {
    const { system, messages, max_tokens } = params;

    const apiMessages: Anthropic.MessageParam[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const stream = await this.client.messages.create({
          model: this.model,
          max_tokens,
          system,
          messages: apiMessages,
          stream: true,
        });

        for await (const event of stream) {
          yield event;
        }

        // Successful completion -- exit retry loop.
        return;
      } catch (error: unknown) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (this.isRateLimitError(error) && attempt < MAX_RETRIES) {
          const delay = BASE_DELAY_MS * Math.pow(2, attempt);
          logger.warn(
            `Limite de tasa alcanzado. Reintentando en ${delay}ms (intento ${attempt + 1}/${MAX_RETRIES})...`,
          );
          await this.sleep(delay);
          continue;
        }

        // Not a rate-limit error, or we've exhausted retries.
        throw this.translateError(error);
      }
    }

    // Should be unreachable, but just in case:
    throw lastError ?? new Error('Error desconocido al comunicarse con la API de Claude.');
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  /** Checks whether the error is a rate-limit (429) response. */
  private isRateLimitError(error: unknown): boolean {
    if (error instanceof Anthropic.RateLimitError) return true;
    if (
      error &&
      typeof error === 'object' &&
      'status' in error &&
      (error as { status: number }).status === 429
    ) {
      return true;
    }
    return false;
  }

  /** Translates SDK errors into user-friendly messages. */
  private translateError(error: unknown): Error {
    if (error instanceof Anthropic.AuthenticationError) {
      return new Error(
        'Error de autenticacion: la clave API de Anthropic es invalida o ha expirado.',
      );
    }
    if (error instanceof Anthropic.RateLimitError) {
      return new Error(
        'Limite de tasa excedido: se agotaron los reintentos. Intenta de nuevo mas tarde.',
      );
    }
    if (error instanceof Anthropic.APIConnectionError) {
      return new Error(
        'Error de conexion: no se pudo conectar con la API de Anthropic. Verifica tu conexion a internet.',
      );
    }
    if (error instanceof Anthropic.APIError) {
      const apiErr = error as InstanceType<typeof Anthropic.APIError>;
      return new Error(`Error de la API de Claude (${apiErr.status}): ${apiErr.message}`);
    }
    if (error instanceof Error) {
      return error;
    }
    return new Error('Error desconocido al comunicarse con la API de Claude.');
  }

  /** Returns a promise that resolves after the given number of milliseconds. */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
