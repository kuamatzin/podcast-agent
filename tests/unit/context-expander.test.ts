import { ContextExpander } from '../../src/core/conversation/ContextExpander';
import { ConversationEngine, ConversationChunk } from '../../src/core/conversation/ConversationEngine';
import { ClaudeClient } from '../../src/services/claude/ClaudeClient';
import type { WebSearchClient, SearchResult } from '../../src/services/research/WebSearchClient';
import type { ContentExtractor, ExtractedContent } from '../../src/services/research/ContentExtractor';
import type { SourceValidator } from '../../src/services/research/SourceValidator';
import type { ResearchCache } from '../../src/services/research/ResearchCache';
import type { Character } from '../../src/core/character/Character';
import type { ConversationContext, ResearchResult } from '../../src/types/conversation.types';
import type Anthropic from '@anthropic-ai/sdk';

// ---------------------------------------------------------------------------
// Mock Anthropic SDK
// ---------------------------------------------------------------------------

jest.mock('@anthropic-ai/sdk', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn(),
      },
    })),
  };
});

// ---------------------------------------------------------------------------
// Mock Character factory
// ---------------------------------------------------------------------------

function createMockCharacter(overrides: Partial<{
  id: string;
  display_name: string;
  full_name: string;
  birth_year: number;
  death_year: number;
}> = {}): Character {
  const display_name = overrides.display_name ?? 'Emiliano Zapata';
  const full_name = overrides.full_name ?? 'Emiliano Zapata Salazar';
  const id = overrides.id ?? 'emiliano-zapata';
  const birth_year = overrides.birth_year ?? 1879;
  const death_year = overrides.death_year ?? 1919;

  return {
    display_name,
    metadata: {
      id,
      display_name,
      full_name,
      birth_year,
      death_year,
      category: 'política' as const,
      nationality: 'Mexicana',
      language: 'es' as const,
      context_sources: [],
      created_at: '2026-01-01T00:00:00Z',
      last_updated: '2026-01-01T00:00:00Z',
      total_context_words: 5000,
      verified_by_human: false,
      tags: [],
    },
    personality: {
      character_name: display_name,
      base_tone: 'mixed' as const,
      emotion_range: { passion: 0.9, formality: 0.3, skepticism: 0.7, warmth: 0.6 },
      speech_patterns: { uses_usted: false, regional_expressions: [], avoids: [] },
      knowledge_attitudes: {
        confident_about: [],
        uncertain_about: [],
        passionate_about: [],
        distrustful_of: [],
      },
      system_prompt_template: 'Eres Emiliano Zapata, lider revolucionario.',
    },
    voiceConfig: {
      tts_model: 'xtts_v2' as const,
      speaker_wav: 'test.wav',
      language: 'es' as const,
      speed: 1.0,
      temperature: 0.7,
      emotion_strength: 0.8,
    },
    contextFiles: [],
    contextContent: '',
    isLoaded: true,
    buildSystemPrompt: jest.fn((expanded?: string) => {
      let prompt = 'Eres Emiliano Zapata, lider revolucionario.';
      if (expanded) {
        prompt += '\n\n--- CONTEXTO ADICIONAL DE INVESTIGACION ---\n\n' + expanded;
      }
      return prompt;
    }),
  } as unknown as Character;
}

// ---------------------------------------------------------------------------
// Mock research service factories
// ---------------------------------------------------------------------------

function createMockWebSearchClient(
  results: SearchResult[][] = [],
): WebSearchClient {
  return {
    search: jest.fn().mockResolvedValue(results[0] ?? []),
    searchMultiple: jest.fn().mockResolvedValue(results),
  } as unknown as WebSearchClient;
}

function createMockContentExtractor(
  content: string = 'Informacion historica relevante sobre el tema.',
): ContentExtractor {
  return {
    extractFromUrl: jest.fn().mockResolvedValue({
      url: 'https://es.wikipedia.org/wiki/test',
      title: 'Test Article',
      content,
      wordCount: content.split(' ').length,
      extractedAt: new Date().toISOString(),
    } as ExtractedContent),
    extractRelevantInfo: jest.fn().mockResolvedValue(content),
  } as unknown as ContentExtractor;
}

function createMockSourceValidator(
  reliable: boolean = true,
  sourceType: string = 'wikipedia',
  reliability: 'high' | 'medium' | 'low' = 'medium',
): SourceValidator {
  return {
    isReliableSource: jest.fn().mockReturnValue(reliable),
    classifySource: jest.fn().mockReturnValue(sourceType),
    scoreReliability: jest.fn().mockReturnValue(reliability),
  } as unknown as SourceValidator;
}

function createMockResearchCache(
  cachedResult: ResearchResult | null = null,
): ResearchCache {
  return {
    get: jest.fn().mockResolvedValue(cachedResult),
    set: jest.fn().mockResolvedValue(undefined),
    clear: jest.fn().mockResolvedValue(undefined),
  } as unknown as ResearchCache;
}

// ---------------------------------------------------------------------------
// Mock Anthropic response helper
// ---------------------------------------------------------------------------

function mockAnthropicTopicResponse(topics: string[]): void {
  const AnthropicMock = require('@anthropic-ai/sdk').default;
  AnthropicMock.mockImplementation(() => ({
    messages: {
      create: jest.fn().mockResolvedValue({
        content: [{ type: 'text', text: JSON.stringify(topics) }],
      }),
    },
  }));
}

// ---------------------------------------------------------------------------
// Mock stream event helpers (for ConversationEngine integration tests)
// ---------------------------------------------------------------------------

function createMockStreamEvents(
  text: string,
  outputTokens = 50,
  inputTokens = 100,
): Anthropic.RawMessageStreamEvent[] {
  const events: Anthropic.RawMessageStreamEvent[] = [];

  events.push({
    type: 'message_start',
    message: {
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      content: [],
      model: 'claude-opus-4-20251101',
      stop_reason: null,
      stop_sequence: null,
      usage: {
        input_tokens: inputTokens,
        output_tokens: 0,
        cache_creation_input_tokens: null,
        cache_read_input_tokens: null,
      },
    },
  } as Anthropic.RawMessageStartEvent);

  events.push({
    type: 'content_block_start',
    index: 0,
    content_block: { type: 'text', text: '' },
  } as Anthropic.RawContentBlockStartEvent);

  const chunkSize = 10;
  for (let i = 0; i < text.length; i += chunkSize) {
    const chunk = text.slice(i, i + chunkSize);
    events.push({
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'text_delta', text: chunk },
    } as Anthropic.RawContentBlockDeltaEvent);
  }

  events.push({
    type: 'content_block_stop',
    index: 0,
  } as Anthropic.RawContentBlockStopEvent);

  events.push({
    type: 'message_delta',
    delta: { stop_reason: 'end_turn', stop_sequence: null },
    usage: { output_tokens: outputTokens },
  } as Anthropic.RawMessageDeltaEvent);

  events.push({
    type: 'message_stop',
  } as Anthropic.RawMessageStopEvent);

  return events;
}

function createMockClaudeClient(responseText: string): ClaudeClient {
  const events = createMockStreamEvents(responseText);
  const mockClient = {
    streamMessage: jest.fn(),
  } as unknown as ClaudeClient;

  (mockClient.streamMessage as jest.Mock).mockImplementation(async function* () {
    for (const event of events) {
      yield event;
    }
  });

  return mockClient;
}

// ===========================================================================
// TESTS
// ===========================================================================

describe('ContextExpander', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // extractTopics
  // -------------------------------------------------------------------------

  describe('extractTopics', () => {
    it('should extract topics from a historical question', async () => {
      const topics = ['Batalla de Cuautla', 'sitio de Cuautla'];
      mockAnthropicTopicResponse(topics);

      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const result = await expander.extractTopics('¿Qué pasó en la Batalla de Cuautla?');
      expect(result).toEqual(topics);
    });

    it('should extract topics from a question about a person', async () => {
      const topics = ['Plan de Ayala', 'reforma agraria'];
      mockAnthropicTopicResponse(topics);

      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const result = await expander.extractTopics('¿Cuál fue la importancia del Plan de Ayala?');
      expect(result).toEqual(topics);
    });

    it('should return empty array when API key is missing', async () => {
      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        undefined,
      );

      // Override config value
      const configModule = require('../../src/utils/config');
      const originalKey = configModule.config.ANTHROPIC_API_KEY;
      configModule.config.ANTHROPIC_API_KEY = undefined;

      const result = await expander.extractTopics('¿Qué pasó?');
      expect(result).toEqual([]);

      configModule.config.ANTHROPIC_API_KEY = originalKey;
    });

    it('should return empty array when API call fails', async () => {
      const AnthropicMock = require('@anthropic-ai/sdk').default;
      AnthropicMock.mockImplementation(() => ({
        messages: {
          create: jest.fn().mockRejectedValue(new Error('API error')),
        },
      }));

      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const result = await expander.extractTopics('¿Qué pasó en la Revolución?');
      expect(result).toEqual([]);
    });

    it('should return empty array when response is not a valid JSON array', async () => {
      const AnthropicMock = require('@anthropic-ai/sdk').default;
      AnthropicMock.mockImplementation(() => ({
        messages: {
          create: jest.fn().mockResolvedValue({
            content: [{ type: 'text', text: 'not a json array' }],
          }),
        },
      }));

      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const result = await expander.extractTopics('¿Qué pasó?');
      expect(result).toEqual([]);
    });
  });

  // -------------------------------------------------------------------------
  // checkExistingContext
  // -------------------------------------------------------------------------

  describe('checkExistingContext', () => {
    it('should return true when context covers the question topics', async () => {
      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const context = [
        'La Batalla de Cuautla fue un enfrentamiento importante durante la guerra de independencia.',
        'José María Morelos defendió la ciudad de Cuautla contra las fuerzas realistas.',
      ];

      const result = await expander.checkExistingContext(
        '¿Cómo fue la Batalla de Cuautla?',
        context,
      );

      expect(result).toBe(true);
    });

    it('should return false when context does not cover the question', async () => {
      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const context = [
        'Emiliano Zapata nació en Anenecuilco, Morelos.',
      ];

      const result = await expander.checkExistingContext(
        '¿Cómo fue el sitio de Cuautla durante la independencia?',
        context,
      );

      expect(result).toBe(false);
    });

    it('should return false when available context is empty', async () => {
      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const result = await expander.checkExistingContext(
        '¿Qué pasó en la Revolución?',
        [],
      );

      expect(result).toBe(false);
    });

    it('should return true for very short questions with only stop words', async () => {
      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const result = await expander.checkExistingContext(
        '¿Qué es?',
        ['Algo de contexto.'],
      );

      expect(result).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // detectAndExpand - cache hit
  // -------------------------------------------------------------------------

  describe('detectAndExpand - cache hit', () => {
    it('should return cached content when available', async () => {
      const topics = ['Batalla de Cuautla'];
      mockAnthropicTopicResponse(topics);

      const cachedResult: ResearchResult = {
        topics,
        content: 'La Batalla de Cuautla fue un evento crucial.',
        sources: [
          {
            url: 'https://es.wikipedia.org/wiki/Batalla_de_Cuautla',
            title: 'Batalla de Cuautla',
            type: 'wikipedia',
            reliability: 'medium',
          },
        ],
        timestamp: new Date().toISOString(),
        cached: true,
      };

      const cache = createMockResearchCache(cachedResult);
      const webSearch = createMockWebSearchClient();

      const expander = new ContextExpander(
        webSearch,
        createMockContentExtractor(),
        createMockSourceValidator(),
        cache,
        'test-api-key',
      );

      const character = createMockCharacter();
      const context: ConversationContext = {
        character,
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      const result = await expander.detectAndExpand(
        '¿Qué pasó en la Batalla de Cuautla?',
        context,
      );

      expect(result.needsExpansion).toBe(true);
      expect(result.source).toBe('cache');
      expect(result.additionalContext).toContain('Batalla de Cuautla');
      // Web search should NOT have been called.
      expect((webSearch.searchMultiple as jest.Mock)).not.toHaveBeenCalled();
    });

    it('should log cached query in the research log', async () => {
      const topics = ['revolución mexicana'];
      mockAnthropicTopicResponse(topics);

      const cachedResult: ResearchResult = {
        topics,
        content: 'La revolución mexicana fue un conflicto armado.',
        sources: [],
        timestamp: new Date().toISOString(),
        cached: true,
      };

      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(cachedResult),
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter(),
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      await expander.detectAndExpand('¿Qué fue la revolución mexicana?', context);

      const log = expander.getResearchLog();
      expect(log).toHaveLength(1);
      expect(log[0].cached).toBe(true);
      expect(log[0].query).toContain('revolución mexicana');
    });
  });

  // -------------------------------------------------------------------------
  // detectAndExpand - cache miss (web research)
  // -------------------------------------------------------------------------

  describe('detectAndExpand - cache miss', () => {
    it('should perform web research when cache misses', async () => {
      const topics = ['Batalla de Puebla'];
      mockAnthropicTopicResponse(topics);

      const searchResults: SearchResult[][] = [
        [
          {
            url: 'https://es.wikipedia.org/wiki/Batalla_de_Puebla',
            title: 'Batalla de Puebla - Wikipedia',
            description: 'La Batalla de Puebla tuvo lugar el 5 de mayo de 1862.',
          },
        ],
      ];

      const webSearch = createMockWebSearchClient(searchResults);
      const contentExtractor = createMockContentExtractor('La Batalla de Puebla fue una victoria mexicana.');
      const sourceValidator = createMockSourceValidator(true, 'wikipedia', 'medium');
      const cache = createMockResearchCache(null);

      const expander = new ContextExpander(
        webSearch,
        contentExtractor,
        sourceValidator,
        cache,
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter(),
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      const result = await expander.detectAndExpand(
        '¿Qué pasó en la Batalla de Puebla?',
        context,
      );

      expect(result.needsExpansion).toBe(true);
      expect(result.source).toBe('web_research');
      expect(result.additionalContext).toContain('Batalla de Puebla');
      expect(result.sources).toBeDefined();
      expect(result.sources!.length).toBeGreaterThan(0);

      // Cache should have been populated.
      expect((cache.set as jest.Mock)).toHaveBeenCalled();
    });

    it('should filter out unreliable sources', async () => {
      const topics = ['Tratado de Guadalupe Hidalgo'];
      mockAnthropicTopicResponse(topics);

      const searchResults: SearchResult[][] = [
        [
          {
            url: 'https://facebook.com/history-post',
            title: 'History post',
            description: 'Some post',
          },
          {
            url: 'https://reddit.com/r/history',
            title: 'Reddit thread',
            description: 'Some thread',
          },
        ],
      ];

      const webSearch = createMockWebSearchClient(searchResults);
      const sourceValidator = createMockSourceValidator(false);

      const expander = new ContextExpander(
        webSearch,
        createMockContentExtractor(),
        sourceValidator,
        createMockResearchCache(null),
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter(),
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      const result = await expander.detectAndExpand(
        '¿Qué fue el Tratado de Guadalupe Hidalgo?',
        context,
      );

      // No reliable sources found, so no expansion.
      expect(result.needsExpansion).toBe(false);
    });

    it('should build queries with character name and lifespan', async () => {
      const topics = ['Plan de Ayala'];
      mockAnthropicTopicResponse(topics);

      const searchResults: SearchResult[][] = [
        [
          {
            url: 'https://es.wikipedia.org/wiki/Plan_de_Ayala',
            title: 'Plan de Ayala',
            description: 'El Plan de Ayala fue un manifiesto.',
          },
        ],
      ];

      const webSearch = createMockWebSearchClient(searchResults);
      const sourceValidator = createMockSourceValidator(true);

      const expander = new ContextExpander(
        webSearch,
        createMockContentExtractor(),
        sourceValidator,
        createMockResearchCache(null),
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter({
          full_name: 'Emiliano Zapata Salazar',
          birth_year: 1879,
          death_year: 1919,
        }),
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      await expander.detectAndExpand('¿Cuál fue el Plan de Ayala?', context);

      expect((webSearch.searchMultiple as jest.Mock)).toHaveBeenCalledWith(
        ['Emiliano Zapata Salazar Plan de Ayala 1879-1919'],
        200,
      );
    });
  });

  // -------------------------------------------------------------------------
  // detectAndExpand - sufficient context
  // -------------------------------------------------------------------------

  describe('detectAndExpand - sufficient context', () => {
    it('should return needsExpansion false when context is sufficient', async () => {
      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter(),
        history: [],
        availableContext: [
          'La revolución mexicana fue un conflicto armado que inicio en 1910.',
          'Emiliano Zapata fue un lider importante de la revolución.',
        ],
        researchCache: new Map(),
      };

      const result = await expander.detectAndExpand(
        '¿Qué papel tuvo Zapata en la revolución mexicana?',
        context,
      );

      expect(result.needsExpansion).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // detectAndExpand - timeout
  // -------------------------------------------------------------------------

  describe('detectAndExpand - timeout', () => {
    it('should return needsExpansion false when research times out', async () => {
      const topics = ['tema lento'];
      mockAnthropicTopicResponse(topics);

      // Create a web search client that takes too long.
      const slowWebSearch = {
        search: jest.fn(),
        searchMultiple: jest.fn().mockImplementation(
          () => new Promise((resolve) => setTimeout(() => resolve([[]]), 10_000)),
        ),
      } as unknown as WebSearchClient;

      const expander = new ContextExpander(
        slowWebSearch,
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(null),
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter(),
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      const result = await expander.detectAndExpand(
        '¿Algo sobre un tema lento?',
        context,
      );

      // Should have timed out and returned no expansion.
      expect(result.needsExpansion).toBe(false);
    }, 10_000);
  });

  // -------------------------------------------------------------------------
  // getResearchLog
  // -------------------------------------------------------------------------

  describe('getResearchLog', () => {
    it('should return empty log initially', () => {
      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      expect(expander.getResearchLog()).toEqual([]);
    });

    it('should accumulate log entries across multiple calls', async () => {
      const topics = ['tema uno'];
      mockAnthropicTopicResponse(topics);

      const searchResults: SearchResult[][] = [
        [
          {
            url: 'https://es.wikipedia.org/wiki/test',
            title: 'Test',
            description: 'Desc',
          },
        ],
      ];

      const expander = new ContextExpander(
        createMockWebSearchClient(searchResults),
        createMockContentExtractor(),
        createMockSourceValidator(true),
        createMockResearchCache(null),
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter(),
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      await expander.detectAndExpand('¿Pregunta uno?', context);
      await expander.detectAndExpand('¿Pregunta dos?', context);

      const log = expander.getResearchLog();
      expect(log).toHaveLength(2);
      expect(log[0].cached).toBe(false);
      expect(log[0].timestamp).toBeDefined();
    });

    it('should return a copy of the log (not a reference)', () => {
      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(),
        'test-api-key',
      );

      const log1 = expander.getResearchLog();
      const log2 = expander.getResearchLog();
      expect(log1).not.toBe(log2);
      expect(log1).toEqual(log2);
    });
  });

  // -------------------------------------------------------------------------
  // Full detectAndExpand flow
  // -------------------------------------------------------------------------

  describe('full detectAndExpand flow', () => {
    it('should format context with INFORMACION ADICIONAL RELEVANTE header', async () => {
      const topics = ['sitio de Cuautla'];
      mockAnthropicTopicResponse(topics);

      const searchResults: SearchResult[][] = [
        [
          {
            url: 'https://es.wikipedia.org/wiki/Sitio_de_Cuautla',
            title: 'Sitio de Cuautla',
            description: 'El sitio de Cuautla fue un cerco militar.',
          },
        ],
      ];

      const expander = new ContextExpander(
        createMockWebSearchClient(searchResults),
        createMockContentExtractor('El sitio de Cuautla duro 72 dias.'),
        createMockSourceValidator(true, 'wikipedia', 'medium'),
        createMockResearchCache(null),
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter(),
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      const result = await expander.detectAndExpand(
        '¿Cómo fue el sitio de Cuautla?',
        context,
      );

      expect(result.needsExpansion).toBe(true);
      expect(result.additionalContext).toContain('INFORMACION ADICIONAL RELEVANTE:');
      expect(result.additionalContext).toContain('sitio de Cuautla');
      expect(result.additionalContext).toContain('Fuentes consultadas');
    });

    it('should return needsExpansion false when no topics extracted', async () => {
      mockAnthropicTopicResponse([]);

      const expander = new ContextExpander(
        createMockWebSearchClient(),
        createMockContentExtractor(),
        createMockSourceValidator(),
        createMockResearchCache(null),
        'test-api-key',
      );

      const context: ConversationContext = {
        character: createMockCharacter(),
        history: [],
        availableContext: [],
        researchCache: new Map(),
      };

      const result = await expander.detectAndExpand('Hola', context);
      expect(result.needsExpansion).toBe(false);
    });
  });
});

// ---------------------------------------------------------------------------
// ConversationEngine integration with ContextExpander
// ---------------------------------------------------------------------------

describe('ConversationEngine with ContextExpander', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should use ContextExpander when provided in config', async () => {
    const mockExpander = {
      detectAndExpand: jest.fn().mockResolvedValue({
        needsExpansion: true,
        source: 'web_research',
        additionalContext: 'Informacion adicional sobre el Plan de Ayala.',
        sources: [
          {
            url: 'https://es.wikipedia.org/wiki/Plan_de_Ayala',
            title: 'Plan de Ayala',
            type: 'wikipedia',
            reliability: 'medium',
          },
        ],
      }),
      getResearchLog: jest.fn().mockReturnValue([]),
    } as unknown as ContextExpander;

    const claudeClient = createMockClaudeClient('El Plan de Ayala fue mi obra maestra.');
    const engine = new ConversationEngine(claudeClient, {
      contextExpander: mockExpander,
    });

    const character = createMockCharacter();
    const chunks: ConversationChunk[] = [];

    for await (const chunk of engine.generateResponse(
      '¿Qué fue el Plan de Ayala?',
      character,
    )) {
      chunks.push(chunk);
    }

    // ContextExpander should have been called.
    expect(mockExpander.detectAndExpand).toHaveBeenCalled();

    // Metadata should contain contextExpansion info.
    const metaChunk = chunks.find((c) => c.type === 'metadata');
    expect(metaChunk).toBeDefined();
    if (metaChunk && metaChunk.type === 'metadata') {
      expect(metaChunk.data.contextExpansion).toBeDefined();
      expect(metaChunk.data.contextExpansion!.needsExpansion).toBe(true);
      expect(metaChunk.data.contextExpansion!.source).toBe('web_research');
    }
  });

  it('should not use ContextExpander when expandedContext is passed manually', async () => {
    const mockExpander = {
      detectAndExpand: jest.fn(),
      getResearchLog: jest.fn().mockReturnValue([]),
    } as unknown as ContextExpander;

    const claudeClient = createMockClaudeClient('Respuesta con contexto manual.');
    const engine = new ConversationEngine(claudeClient, {
      contextExpander: mockExpander,
    });

    const character = createMockCharacter();

    for await (const _ of engine.generateResponse(
      '¿Pregunta?',
      character,
      'Contexto manual proporcionado.',
    )) {
      // drain
    }

    // ContextExpander should NOT have been called because expandedContext was provided.
    expect(mockExpander.detectAndExpand).not.toHaveBeenCalled();
  });

  it('should still work without ContextExpander (backward compatibility)', async () => {
    const claudeClient = createMockClaudeClient('Soy Zapata.');
    const engine = new ConversationEngine(claudeClient);
    const character = createMockCharacter();

    const chunks: ConversationChunk[] = [];
    for await (const chunk of engine.generateResponse('¿Quién eres?', character)) {
      chunks.push(chunk);
    }

    const doneChunk = chunks.find((c) => c.type === 'done');
    expect(doneChunk).toBeDefined();
    if (doneChunk && doneChunk.type === 'done') {
      expect(doneChunk.fullText).toBe('Soy Zapata.');
    }
  });

  it('should handle ContextExpander errors gracefully', async () => {
    const mockExpander = {
      detectAndExpand: jest.fn().mockRejectedValue(new Error('Expansion failed')),
      getResearchLog: jest.fn().mockReturnValue([]),
    } as unknown as ContextExpander;

    const claudeClient = createMockClaudeClient('Respuesta normal sin expansion.');
    const engine = new ConversationEngine(claudeClient, {
      contextExpander: mockExpander,
    });

    const character = createMockCharacter();
    const chunks: ConversationChunk[] = [];

    for await (const chunk of engine.generateResponse('¿Pregunta?', character)) {
      chunks.push(chunk);
    }

    // Should still produce a valid response.
    const doneChunk = chunks.find((c) => c.type === 'done');
    expect(doneChunk).toBeDefined();
    if (doneChunk && doneChunk.type === 'done') {
      expect(doneChunk.fullText).toBe('Respuesta normal sin expansion.');
    }
  });

  it('should include contextExpansion in metadata when expansion occurs', async () => {
    const expansionResult = {
      needsExpansion: true,
      source: 'cache' as const,
      additionalContext: 'Datos del cache.',
      sources: [],
    };

    const mockExpander = {
      detectAndExpand: jest.fn().mockResolvedValue(expansionResult),
      getResearchLog: jest.fn().mockReturnValue([]),
    } as unknown as ContextExpander;

    const claudeClient = createMockClaudeClient('Respuesta informada.');
    const engine = new ConversationEngine(claudeClient, {
      contextExpander: mockExpander,
    });

    const character = createMockCharacter();
    const chunks: ConversationChunk[] = [];

    for await (const chunk of engine.generateResponse('¿Pregunta?', character)) {
      chunks.push(chunk);
    }

    const metaChunk = chunks.find((c) => c.type === 'metadata');
    expect(metaChunk).toBeDefined();
    if (metaChunk && metaChunk.type === 'metadata') {
      expect(metaChunk.data.contextExpansion).toEqual(expansionResult);
    }
  });
});
