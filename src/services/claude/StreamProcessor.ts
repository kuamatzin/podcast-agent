import type Anthropic from '@anthropic-ai/sdk';
import { logger } from '../../utils/logger';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A chunk emitted by the stream processor. */
export type StreamChunk =
  | { type: 'text'; content: string }
  | { type: 'sentence'; content: string }
  | { type: 'done'; fullText: string; tokens: number };

// ---------------------------------------------------------------------------
// Sentence boundary detection
// ---------------------------------------------------------------------------

/**
 * Abbreviations that end with a period but should NOT be treated as sentence
 * boundaries.  Case-insensitive matching is applied.
 */
const ABBREVIATIONS = new Set([
  'dr.',
  'sr.',
  'sra.',
  'srta.',
  'prof.',
  'ing.',
  'lic.',
  'gral.',
  'col.',
  'av.',
  'etc.',
  'vs.',
  'ed.',
  'vol.',
  'no.',
  'tel.',
  'ext.',
  'dept.',
  'approx.',
  'aprox.',
  'máx.',
  'mín.',
  'p.ej.',
  'ej.',
  'fig.',
  'cap.',
  'pág.',
  'st.',
  'mr.',
  'mrs.',
  'ms.',
  'jr.',
  'ltd.',
  'inc.',
  'corp.',
  'u.s.',
  'e.u.',
  'ee.uu.',
]);

/**
 * Checks whether the word immediately before position `pos` (which should be
 * pointing at a '.', '!' or '?') forms an abbreviation.
 */
function isAbbreviation(text: string, dotPos: number): boolean {
  // Walk backwards from the dot to find the start of the word.
  let start = dotPos;
  while (start > 0 && text[start - 1] !== ' ' && text[start - 1] !== '\n') {
    start--;
  }
  const word = text.slice(start, dotPos + 1).toLowerCase();
  return ABBREVIATIONS.has(word);
}

/**
 * Finds the index of the first sentence boundary in the buffer where the
 * boundary punctuation (`.`, `!`, `?`, `...`) is followed by at least one
 * whitespace character.  Returns -1 if no boundary is found.
 *
 * The returned index is the position of the last character that belongs to
 * the sentence (i.e. the punctuation mark itself), so slicing
 * `buffer.slice(0, idx + 1)` gives the complete sentence.
 */
function findSentenceBoundary(buffer: string): number {
  // Regex: punctuation (.!?) followed by whitespace.
  // We iterate manually to handle abbreviations correctly.
  for (let i = 0; i < buffer.length; i++) {
    const ch = buffer[i];

    if (ch === '!' || ch === '?') {
      // These are always sentence boundaries if followed by a space.
      if (i + 1 < buffer.length && /\s/.test(buffer[i + 1])) {
        return i;
      }
      continue;
    }

    if (ch === '.') {
      // Check for ellipsis first: "..."
      if (
        i >= 2 &&
        buffer[i - 1] === '.' &&
        buffer[i - 2] === '.' &&
        i + 1 < buffer.length &&
        /\s/.test(buffer[i + 1])
      ) {
        return i;
      }

      // Regular period: must be followed by whitespace and NOT be an abbreviation.
      if (i + 1 < buffer.length && /\s/.test(buffer[i + 1])) {
        if (isAbbreviation(buffer, i)) continue;

        // Single-letter initial check: "A." in "J. A. Smith"
        // If the word before the dot is just 1 letter, skip.
        let start = i;
        while (start > 0 && buffer[start - 1] !== ' ' && buffer[start - 1] !== '\n') {
          start--;
        }
        const word = buffer.slice(start, i);
        if (word.length === 1 && /[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(word)) {
          continue;
        }

        return i;
      }
    }
  }

  return -1;
}

// ---------------------------------------------------------------------------
// StreamProcessor
// ---------------------------------------------------------------------------

/**
 * Processes a raw Claude streaming response (as an async iterable of
 * {@link Anthropic.RawMessageStreamEvent}) and emits higher-level chunks:
 *
 * 1. **text** -- each text delta as it arrives (for real-time display).
 * 2. **sentence** -- buffered complete sentences (for future TTS pipeline).
 * 3. **done** -- emitted once at the end with the full text and token count.
 */
export class StreamProcessor {
  /**
   * Processes a raw SDK stream and yields {@link StreamChunk} items.
   *
   * @param stream - Async iterable of raw message stream events from the SDK.
   */
  async *processStream(
    stream: AsyncIterable<Anthropic.RawMessageStreamEvent>,
  ): AsyncGenerator<StreamChunk, void, undefined> {
    let fullText = '';
    let sentenceBuffer = '';
    let totalOutputTokens = 0;
    let totalInputTokens = 0;

    for await (const event of stream) {
      switch (event.type) {
        case 'message_start': {
          // Capture initial usage (input tokens counted here).
          if (event.message?.usage) {
            totalInputTokens += event.message.usage.input_tokens ?? 0;
            totalOutputTokens += event.message.usage.output_tokens ?? 0;
          }
          break;
        }

        case 'content_block_delta': {
          if (event.delta.type === 'text_delta') {
            const text = event.delta.text;
            fullText += text;
            sentenceBuffer += text;

            // Yield raw text chunk for real-time rendering.
            yield { type: 'text', content: text };

            // Drain all complete sentences from the buffer.
            let boundaryIdx = findSentenceBoundary(sentenceBuffer);
            while (boundaryIdx !== -1) {
              const sentence = sentenceBuffer.slice(0, boundaryIdx + 1).trim();
              if (sentence.length > 0) {
                yield { type: 'sentence', content: sentence };
              }
              sentenceBuffer = sentenceBuffer.slice(boundaryIdx + 1);
              boundaryIdx = findSentenceBoundary(sentenceBuffer);
            }
          }
          break;
        }

        case 'message_delta': {
          // Capture final usage (output tokens counted here).
          if (event.usage) {
            totalOutputTokens = event.usage.output_tokens ?? totalOutputTokens;
          }
          break;
        }

        default:
          // content_block_start, content_block_stop, message_stop -- ignored.
          break;
      }
    }

    // Flush any remaining text in the sentence buffer.
    if (sentenceBuffer.trim().length > 0) {
      yield { type: 'sentence', content: sentenceBuffer.trim() };
    }

    const totalTokens = totalInputTokens + totalOutputTokens;

    logger.debug(
      `Stream completed: ${fullText.length} chars, ${totalTokens} tokens (in: ${totalInputTokens}, out: ${totalOutputTokens})`,
    );

    yield { type: 'done', fullText, tokens: totalTokens };
  }
}
