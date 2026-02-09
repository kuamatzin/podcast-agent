import type { Character } from '../character/Character';
import type { Message, AnachronismResult, ConversationContext, ExpandedContext } from '../../types';
import type { StreamChunk } from '../../services/claude/StreamProcessor';
import { ClaudeClient } from '../../services/claude/ClaudeClient';
import { StreamProcessor } from '../../services/claude/StreamProcessor';
import { AnachronismDetector } from './AnachronismDetector';
import { ResponseGenerator } from './ResponseGenerator';
import type { ContextExpander } from './ContextExpander';
import { logger } from '../../utils/logger';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Configuration options for the ConversationEngine. */
export interface ConversationEngineConfig {
  /** Maximum tokens per response. Default: 1024. */
  maxTokens?: number;
  /** Optional context expander for automatic knowledge gap detection. */
  contextExpander?: ContextExpander;
}

/** Metadata returned alongside a completed response. */
export interface ResponseMetadata {
  tokens: number;
  latency_ms: number;
  anachronism: AnachronismResult | null;
  sentenceCount: number;
  contextExpansion?: ExpandedContext;
}

/** A chunk yielded by the conversation engine during response generation. */
export type ConversationChunk =
  | StreamChunk
  | { type: 'anachronism'; result: AnachronismResult }
  | { type: 'metadata'; data: ResponseMetadata };

// ---------------------------------------------------------------------------
// ConversationEngine
// ---------------------------------------------------------------------------

/**
 * Main orchestrator for character conversations.
 *
 * Coordinates the {@link ClaudeClient}, {@link StreamProcessor},
 * {@link AnachronismDetector}, and {@link ResponseGenerator} to produce
 * streaming responses to user messages.
 *
 * Maintains internal conversation history and tracks metadata per turn.
 */
export class ConversationEngine {
  private client: ClaudeClient;
  private streamProcessor: StreamProcessor;
  private anachronismDetector: AnachronismDetector;
  private responseGenerator: ResponseGenerator;
  private contextExpander: ContextExpander | undefined;
  private maxTokens: number;
  private history: Message[] = [];

  /**
   * @param client - The Claude API client (or a mock for testing).
   * @param config - Optional configuration overrides.
   */
  constructor(client: ClaudeClient, config?: ConversationEngineConfig) {
    this.client = client;
    this.streamProcessor = new StreamProcessor();
    this.anachronismDetector = new AnachronismDetector();
    this.responseGenerator = new ResponseGenerator();
    this.contextExpander = config?.contextExpander;
    this.maxTokens = config?.maxTokens ?? 1024;
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * Starts a new conversation with a character by generating an opening
   * introduction / greeting.
   *
   * @param character - The loaded Character instance.
   * @param expandedContext - Optional additional context from research.
   * @yields {@link ConversationChunk} items (text, sentence, done, metadata).
   */
  async *startConversation(
    character: Character,
    expandedContext?: string,
  ): AsyncGenerator<ConversationChunk, void, undefined> {
    const startTime = Date.now();
    this.history = [];

    const systemPrompt = this.responseGenerator.buildSystemPrompt(character, expandedContext);
    const introMessages = this.responseGenerator.generateIntroduction(character);

    logger.debug('Starting conversation introduction...');

    const rawStream = this.client.streamMessage({
      system: systemPrompt,
      messages: introMessages,
      max_tokens: this.maxTokens,
    });

    let sentenceCount = 0;
    let tokens = 0;

    for await (const chunk of this.streamProcessor.processStream(rawStream)) {
      yield chunk;

      if (chunk.type === 'sentence') sentenceCount++;
      if (chunk.type === 'done') {
        tokens = chunk.tokens;
        // Store intro exchange in history.
        this.history.push(introMessages[0]);
        this.history.push({ role: 'assistant', content: chunk.fullText });
      }
    }

    const latency = Date.now() - startTime;
    yield {
      type: 'metadata',
      data: {
        tokens,
        latency_ms: latency,
        anachronism: null,
        sentenceCount,
      },
    };
  }

  /**
   * Generates a streaming response to a user message within an ongoing
   * conversation.
   *
   * Steps:
   * 1. Check for anachronisms in the user message.
   * 2. Build system prompt (with optional expanded context).
   * 3. If anachronism detected, modify the user message to prompt in-character confusion.
   * 4. Stream the response from Claude.
   * 5. Yield chunks + metadata.
   *
   * @param userMessage - The user's question text.
   * @param character - The loaded Character instance.
   * @param expandedContext - Optional additional context from research.
   * @yields {@link ConversationChunk} items.
   */
  async *generateResponse(
    userMessage: string,
    character: Character,
    expandedContext?: string,
  ): AsyncGenerator<ConversationChunk, void, undefined> {
    const startTime = Date.now();

    // 1. Check for anachronisms.
    const anachronism = this.anachronismDetector.detect(
      userMessage,
      character.metadata.death_year,
    );

    if (anachronism) {
      logger.debug(`Anachronism detected: ${anachronism.entity}`);
      yield { type: 'anachronism', result: anachronism };
    }

    // 1b. Attempt automatic context expansion if a ContextExpander is available
    //     and no expandedContext was explicitly provided.
    let contextExpansion: ExpandedContext | undefined;
    let effectiveExpandedContext = expandedContext;

    if (this.contextExpander && !expandedContext) {
      try {
        const conversationContext: ConversationContext = {
          character,
          history: [...this.history],
          availableContext: character.contextContent ? [character.contextContent] : [],
          researchCache: new Map(),
        };

        contextExpansion = await this.contextExpander.detectAndExpand(
          userMessage,
          conversationContext,
        );

        if (contextExpansion.needsExpansion && contextExpansion.additionalContext) {
          effectiveExpandedContext = contextExpansion.additionalContext;
          logger.debug(
            `Context expanded via ${contextExpansion.source} (${contextExpansion.sources?.length ?? 0} sources)`,
          );
        }
      } catch (error) {
        logger.error('Context expansion failed, continuing without expansion:', error);
      }
    }

    // 2. Build system prompt.
    const systemPrompt = this.responseGenerator.buildSystemPrompt(character, effectiveExpandedContext);

    // 3. Build the message to send.
    let messageContent = userMessage;
    if (anachronism) {
      messageContent = this.responseGenerator.generateConfusedResponse(
        anachronism,
        character,
        userMessage,
      );
    }

    // Add user message to history.
    this.history.push({ role: 'user', content: userMessage });

    // Build messages array: full history but with the last user message
    // potentially modified for anachronism handling.
    const messagesForApi: Message[] = [
      ...this.history.slice(0, -1),
      { role: 'user', content: messageContent },
    ];

    // 4. Stream the response.
    const rawStream = this.client.streamMessage({
      system: systemPrompt,
      messages: messagesForApi,
      max_tokens: this.maxTokens,
    });

    let sentenceCount = 0;
    let tokens = 0;

    for await (const chunk of this.streamProcessor.processStream(rawStream)) {
      yield chunk;

      if (chunk.type === 'sentence') sentenceCount++;
      if (chunk.type === 'done') {
        tokens = chunk.tokens;
        // Store assistant response in history.
        this.history.push({ role: 'assistant', content: chunk.fullText });
      }
    }

    // 5. Yield metadata.
    const latency = Date.now() - startTime;
    yield {
      type: 'metadata',
      data: {
        tokens,
        latency_ms: latency,
        anachronism,
        sentenceCount,
        contextExpansion,
      },
    };
  }

  // -------------------------------------------------------------------------
  // Accessors
  // -------------------------------------------------------------------------

  /** Returns a copy of the current conversation history. */
  getHistory(): Message[] {
    return [...this.history];
  }

  /** Clears the internal conversation history. */
  clearHistory(): void {
    this.history = [];
  }
}
