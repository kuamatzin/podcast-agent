import { AnachronismDetector } from '../../src/core/conversation/AnachronismDetector';
import { StreamProcessor, StreamChunk } from '../../src/services/claude/StreamProcessor';
import { ResponseGenerator } from '../../src/core/conversation/ResponseGenerator';
import { ConversationEngine, ConversationChunk } from '../../src/core/conversation/ConversationEngine';
import { ClaudeClient } from '../../src/services/claude/ClaudeClient';
import type { Character } from '../../src/core/character/Character';
import type Anthropic from '@anthropic-ai/sdk';

// ---------------------------------------------------------------------------
// Mock Character factory
// ---------------------------------------------------------------------------

/**
 * Creates a minimal mock of the Character class with the properties and
 * methods needed by the conversation modules under test.
 */
function createMockCharacter(overrides: Partial<{
  display_name: string;
  birth_year: number;
  death_year: number;
  systemPrompt: string;
}> = {}): Character {
  const display_name = overrides.display_name ?? 'Emiliano Zapata';
  const birth_year = overrides.birth_year ?? 1879;
  const death_year = overrides.death_year ?? 1919;
  const systemPrompt = overrides.systemPrompt ?? 'Eres Emiliano Zapata, lider revolucionario.';

  return {
    display_name,
    metadata: {
      id: 'test-char',
      display_name,
      full_name: display_name,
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
      system_prompt_template: systemPrompt,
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
      let prompt = systemPrompt;
      if (expanded) {
        prompt += '\n\n--- CONTEXTO ADICIONAL DE INVESTIGACION ---\n\n' + expanded;
      }
      return prompt;
    }),
  } as unknown as Character;
}

// ---------------------------------------------------------------------------
// Mock stream event helpers
// ---------------------------------------------------------------------------

/**
 * Creates a sequence of RawMessageStreamEvents simulating a Claude response.
 */
function createMockStreamEvents(text: string, outputTokens = 50, inputTokens = 100): Anthropic.RawMessageStreamEvent[] {
  const events: Anthropic.RawMessageStreamEvent[] = [];

  // message_start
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
      usage: { input_tokens: inputTokens, output_tokens: 0, cache_creation_input_tokens: null, cache_read_input_tokens: null },
    },
  } as Anthropic.RawMessageStartEvent);

  // content_block_start
  events.push({
    type: 'content_block_start',
    index: 0,
    content_block: { type: 'text', text: '' },
  } as Anthropic.RawContentBlockStartEvent);

  // Split text into chunks and create content_block_delta events.
  const chunkSize = 10;
  for (let i = 0; i < text.length; i += chunkSize) {
    const chunk = text.slice(i, i + chunkSize);
    events.push({
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'text_delta', text: chunk },
    } as Anthropic.RawContentBlockDeltaEvent);
  }

  // content_block_stop
  events.push({
    type: 'content_block_stop',
    index: 0,
  } as Anthropic.RawContentBlockStopEvent);

  // message_delta
  events.push({
    type: 'message_delta',
    delta: { stop_reason: 'end_turn', stop_sequence: null },
    usage: { output_tokens: outputTokens },
  } as Anthropic.RawMessageDeltaEvent);

  // message_stop
  events.push({
    type: 'message_stop',
  } as Anthropic.RawMessageStopEvent);

  return events;
}

/**
 * Creates an async iterable from an array of stream events.
 */
async function* asyncIterableFromEvents(
  events: Anthropic.RawMessageStreamEvent[],
): AsyncGenerator<Anthropic.RawMessageStreamEvent> {
  for (const event of events) {
    yield event;
  }
}

// ---------------------------------------------------------------------------
// Mock ClaudeClient
// ---------------------------------------------------------------------------

function createMockClaudeClient(responseText: string): ClaudeClient {
  const events = createMockStreamEvents(responseText);
  const mockClient = {
    streamMessage: jest.fn(function* () {
      // We return an async generator from the events.
    }),
  } as unknown as ClaudeClient;

  // Replace with an actual async generator implementation.
  (mockClient.streamMessage as jest.Mock).mockImplementation(
    async function* () {
      for (const event of events) {
        yield event;
      }
    },
  );

  return mockClient;
}

// ===========================================================================
// TESTS
// ===========================================================================

// ---------------------------------------------------------------------------
// AnachronismDetector
// ---------------------------------------------------------------------------

describe('AnachronismDetector', () => {
  const detector = new AnachronismDetector();

  describe('term-based detection', () => {
    it('should detect "Segunda Guerra Mundial" for Zapata (died 1919)', () => {
      const result = detector.detect(
        '¿Qué opinas de la Segunda Guerra Mundial?',
        1919,
      );

      expect(result).not.toBeNull();
      expect(result!.detected).toBe(true);
      expect(result!.entityYear).toBe(1939);
      expect(result!.characterDeathYear).toBe(1919);
      expect(result!.educationalNote).toContain('1939');
      expect(result!.educationalNote).toContain('1919');
    });

    it('should detect "internet" for Curie (died 1934)', () => {
      const result = detector.detect(
        '¿Usaste internet para tus investigaciones?',
        1934,
      );

      expect(result).not.toBeNull();
      expect(result!.detected).toBe(true);
      expect(result!.entity).toContain('Internet');
      expect(result!.entityYear).toBe(1990);
    });

    it('should detect "bomba atómica" for Zapata (died 1919)', () => {
      const result = detector.detect(
        '¿Qué piensas de la bomba atómica?',
        1919,
      );

      expect(result).not.toBeNull();
      expect(result!.detected).toBe(true);
      expect(result!.entityYear).toBe(1945);
    });

    it('should detect "televisión" for someone who died in 1920', () => {
      const result = detector.detect(
        '¿Has visto algo en la televisión?',
        1920,
      );

      expect(result).not.toBeNull();
      expect(result!.entityYear).toBe(1927);
    });

    it('should detect "computadora" for Curie (died 1934)', () => {
      const result = detector.detect(
        '¿Usaste una computadora?',
        1934,
      );

      expect(result).not.toBeNull();
      expect(result!.entityYear).toBe(1945);
    });

    it('should detect "penicilina" for someone who died in 1920', () => {
      const result = detector.detect(
        '¿Conoces la penicilina?',
        1920,
      );

      expect(result).not.toBeNull();
      expect(result!.entityYear).toBe(1928);
    });

    it('should detect "ADN" for someone who died in 1940', () => {
      const result = detector.detect(
        '¿Qué opinas del ADN?',
        1940,
      );

      expect(result).not.toBeNull();
      expect(result!.entityYear).toBe(1953);
    });

    it('should NOT flag "Plan de Ayala" for Zapata', () => {
      const result = detector.detect(
        '¿Puedes hablarme del Plan de Ayala?',
        1919,
      );

      expect(result).toBeNull();
    });

    it('should NOT flag events before character death', () => {
      // "avión" appeared in 1903 -- Zapata died in 1919, so no anachronism.
      const result = detector.detect(
        '¿Qué piensas de los aviones?',
        1919,
      );

      expect(result).toBeNull();
    });

    it('should NOT flag "internet" for someone who died in 2010', () => {
      const result = detector.detect(
        '¿Usaste internet?',
        2010,
      );

      expect(result).toBeNull();
    });

    it('should be case-insensitive', () => {
      const result = detector.detect(
        '¿Qué opinas de la SEGUNDA GUERRA MUNDIAL?',
        1919,
      );

      expect(result).not.toBeNull();
      expect(result!.entityYear).toBe(1939);
    });
  });

  describe('year-based detection', () => {
    it('should detect explicit year references after death', () => {
      const result = detector.detect(
        '¿Qué pasó en 1950?',
        1919,
      );

      expect(result).not.toBeNull();
      expect(result!.detected).toBe(true);
      expect(result!.type).toBe('post_death');
      expect(result!.entityYear).toBe(1950);
    });

    it('should NOT flag years before character death', () => {
      const result = detector.detect(
        '¿Qué pasó en 1910?',
        1919,
      );

      expect(result).toBeNull();
    });

    it('should handle multiple years and flag the first anachronistic one', () => {
      const result = detector.detect(
        'Entre 1910 y 1950, ¿qué cambió?',
        1919,
      );

      expect(result).not.toBeNull();
      expect(result!.entityYear).toBe(1950);
    });
  });

  describe('educational notes', () => {
    it('should include educational note in Spanish', () => {
      const result = detector.detect(
        '¿Qué opinas de la televisión?',
        1919,
      );

      expect(result).not.toBeNull();
      expect(result!.educationalNote).toContain('Nota educativa');
      expect(result!.educationalNote).toContain('años despues de la muerte');
    });

    it('should include a suggestion for rephrasing', () => {
      const result = detector.detect(
        '¿Usaste internet?',
        1919,
      );

      expect(result).not.toBeNull();
      expect(result!.suggestion).toBeDefined();
      expect(result!.suggestion).toContain('reformular');
    });
  });
});

// ---------------------------------------------------------------------------
// StreamProcessor
// ---------------------------------------------------------------------------

describe('StreamProcessor', () => {
  const processor = new StreamProcessor();

  describe('sentence splitting', () => {
    it('should correctly split text into sentences at period', async () => {
      const text = 'Primera oracion. Segunda oracion.';
      const events = createMockStreamEvents(text);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const sentences = chunks.filter((c) => c.type === 'sentence');
      expect(sentences).toHaveLength(2);
      expect(sentences[0].type === 'sentence' && sentences[0].content).toBe('Primera oracion.');
      expect(sentences[1].type === 'sentence' && sentences[1].content).toBe('Segunda oracion.');
    });

    it('should correctly split text at exclamation marks', async () => {
      const text = '¡Viva la revolución! La tierra es nuestra!';
      const events = createMockStreamEvents(text);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const sentences = chunks.filter((c) => c.type === 'sentence');
      expect(sentences.length).toBeGreaterThanOrEqual(2);
    });

    it('should correctly split text at question marks', async () => {
      const text = '¿Quién eres? ¿De dónde vienes?';
      const events = createMockStreamEvents(text);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const sentences = chunks.filter((c) => c.type === 'sentence');
      expect(sentences.length).toBeGreaterThanOrEqual(2);
    });

    it('should handle abbreviations (Dr., Sr.) without false splits', async () => {
      const text = 'El Dr. Martínez y el Sr. López vinieron.';
      const events = createMockStreamEvents(text);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const sentences = chunks.filter((c) => c.type === 'sentence');
      // Should be 1 sentence (not split at Dr. or Sr.)
      expect(sentences).toHaveLength(1);
      expect(sentences[0].type === 'sentence' && sentences[0].content).toContain('Dr.');
      expect(sentences[0].type === 'sentence' && sentences[0].content).toContain('Sr.');
    });

    it('should yield complete sentences', async () => {
      const text = 'Esta es una oracion completa.';
      const events = createMockStreamEvents(text);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const sentences = chunks.filter((c) => c.type === 'sentence');
      expect(sentences).toHaveLength(1);
      expect(sentences[0].type === 'sentence' && sentences[0].content).toBe(
        'Esta es una oracion completa.',
      );
    });

    it('should flush remaining text as a sentence at the end', async () => {
      // Text that does not end with a sentence boundary
      const text = 'Texto sin punto final';
      const events = createMockStreamEvents(text);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const sentences = chunks.filter((c) => c.type === 'sentence');
      expect(sentences).toHaveLength(1);
      expect(sentences[0].type === 'sentence' && sentences[0].content).toBe(
        'Texto sin punto final',
      );
    });

    it('should handle ellipsis as sentence boundary', async () => {
      const text = 'Pues... déjame pensar. Es complicado.';
      const events = createMockStreamEvents(text);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const sentences = chunks.filter((c) => c.type === 'sentence');
      expect(sentences.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('text chunks', () => {
    it('should yield text chunks as they arrive', async () => {
      const text = 'Hola mundo.';
      const events = createMockStreamEvents(text);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const textChunks = chunks.filter((c) => c.type === 'text');
      expect(textChunks.length).toBeGreaterThan(0);
      // All text chunks concatenated should equal the full text.
      const fullText = textChunks
        .map((c) => (c.type === 'text' ? c.content : ''))
        .join('');
      expect(fullText).toBe(text);
    });
  });

  describe('done event', () => {
    it('should yield a done event with full text and token count', async () => {
      const text = 'Respuesta completa.';
      const events = createMockStreamEvents(text, 42, 100);
      const stream = asyncIterableFromEvents(events);

      const chunks: StreamChunk[] = [];
      for await (const chunk of processor.processStream(stream)) {
        chunks.push(chunk);
      }

      const done = chunks.find((c) => c.type === 'done');
      expect(done).toBeDefined();
      expect(done!.type === 'done' && done!.fullText).toBe(text);
      expect(done!.type === 'done' && done!.tokens).toBe(142); // 100 + 42
    });
  });
});

// ---------------------------------------------------------------------------
// ResponseGenerator
// ---------------------------------------------------------------------------

describe('ResponseGenerator', () => {
  const generator = new ResponseGenerator();

  describe('buildSystemPrompt', () => {
    it('should include character context in the system prompt', () => {
      const character = createMockCharacter();
      const prompt = generator.buildSystemPrompt(character);

      expect(character.buildSystemPrompt).toHaveBeenCalled();
      expect(prompt).toContain('Eres Emiliano Zapata');
    });

    it('should include standard conversation instructions', () => {
      const character = createMockCharacter();
      const prompt = generator.buildSystemPrompt(character);

      expect(prompt).toContain('INSTRUCCIONES DE CONVERSACION');
      expect(prompt).toContain('primera persona');
      expect(prompt).toContain('lenguaje autentico');
      expect(prompt).toContain('archivos');
      expect(prompt).toContain('conversacionales');
    });

    it('should pass expanded context to character buildSystemPrompt', () => {
      const character = createMockCharacter();
      const expanded = 'Informacion adicional de investigacion.';
      generator.buildSystemPrompt(character, expanded);

      expect(character.buildSystemPrompt).toHaveBeenCalledWith(expanded);
    });
  });

  describe('generateIntroduction', () => {
    it('should return a single user message', () => {
      const character = createMockCharacter();
      const messages = generator.generateIntroduction(character);

      expect(messages).toHaveLength(1);
      expect(messages[0].role).toBe('user');
    });

    it('should include character name and dates', () => {
      const character = createMockCharacter({
        display_name: 'Marie Curie',
        birth_year: 1867,
        death_year: 1934,
      });
      const messages = generator.generateIntroduction(character);

      expect(messages[0].content).toContain('Marie Curie');
      expect(messages[0].content).toContain('1867');
      expect(messages[0].content).toContain('1934');
    });

    it('should be formatted as an instruction in Spanish', () => {
      const character = createMockCharacter();
      const messages = generator.generateIntroduction(character);

      expect(messages[0].content).toContain('Presentate');
      expect(messages[0].content).toContain('personaje');
    });
  });

  describe('generateConfusedResponse', () => {
    it('should include the original question', () => {
      const character = createMockCharacter();
      const anachronism = {
        detected: true,
        type: 'future_tech' as const,
        entity: 'Internet',
        characterDeathYear: 1919,
        entityYear: 1990,
        educationalNote: 'Nota...',
      };

      const result = generator.generateConfusedResponse(
        anachronism,
        character,
        '¿Usaste internet?',
      );

      expect(result).toContain('¿Usaste internet?');
    });

    it('should instruct the character to express confusion', () => {
      const character = createMockCharacter();
      const anachronism = {
        detected: true,
        type: 'future_tech' as const,
        entity: 'Internet',
        characterDeathYear: 1919,
        entityYear: 1990,
        educationalNote: 'Nota...',
      };

      const result = generator.generateConfusedResponse(
        anachronism,
        character,
        '¿Usaste internet?',
      );

      expect(result).toContain('confusion');
      expect(result).toContain('1919');
      expect(result).toContain('1990');
    });
  });
});

// ---------------------------------------------------------------------------
// ConversationEngine (with mocked ClaudeClient)
// ---------------------------------------------------------------------------

describe('ConversationEngine', () => {
  describe('startConversation', () => {
    it('should generate an introduction', async () => {
      const client = createMockClaudeClient('Soy Emiliano Zapata. Bienvenido.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter();

      const chunks: ConversationChunk[] = [];
      for await (const chunk of engine.startConversation(character)) {
        chunks.push(chunk);
      }

      // Should have text chunks, at least one sentence, a done event, and metadata.
      const textChunks = chunks.filter((c) => c.type === 'text');
      const sentenceChunks = chunks.filter((c) => c.type === 'sentence');
      const doneChunk = chunks.find((c) => c.type === 'done');
      const metaChunk = chunks.find((c) => c.type === 'metadata');

      expect(textChunks.length).toBeGreaterThan(0);
      expect(sentenceChunks.length).toBeGreaterThan(0);
      expect(doneChunk).toBeDefined();
      expect(metaChunk).toBeDefined();

      if (doneChunk && doneChunk.type === 'done') {
        expect(doneChunk.fullText).toContain('Emiliano Zapata');
      }
    });

    it('should store intro in history after start', async () => {
      const client = createMockClaudeClient('Soy Zapata.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter();

      // Consume the generator
      for await (const _ of engine.startConversation(character)) {
        // drain
      }

      const history = engine.getHistory();
      expect(history).toHaveLength(2); // user intro prompt + assistant response
      expect(history[0].role).toBe('user');
      expect(history[1].role).toBe('assistant');
      expect(history[1].content).toBe('Soy Zapata.');
    });
  });

  describe('generateResponse', () => {
    it('should process a user message and return response chunks', async () => {
      const client = createMockClaudeClient('La tierra es de quien la trabaja.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter();

      const chunks: ConversationChunk[] = [];
      for await (const chunk of engine.generateResponse(
        '¿Cuál era tu lema?',
        character,
      )) {
        chunks.push(chunk);
      }

      const doneChunk = chunks.find((c) => c.type === 'done');
      expect(doneChunk).toBeDefined();
      if (doneChunk && doneChunk.type === 'done') {
        expect(doneChunk.fullText).toContain('La tierra es de quien la trabaja.');
      }
    });

    it('should maintain history across turns', async () => {
      const responseTexts = [
        'Soy Zapata.',
        'La tierra es para el pueblo.',
      ];
      let callCount = 0;

      const mockClient = {
        streamMessage: jest.fn(),
      } as unknown as ClaudeClient;

      (mockClient.streamMessage as jest.Mock).mockImplementation(
        async function* () {
          const text = responseTexts[callCount] || 'Respuesta generica.';
          callCount++;
          const events = createMockStreamEvents(text);
          for (const event of events) {
            yield event;
          }
        },
      );

      const engine = new ConversationEngine(mockClient);
      const character = createMockCharacter();

      // Turn 1
      for await (const _ of engine.startConversation(character)) {
        // drain
      }

      // Turn 2
      for await (const _ of engine.generateResponse('¿Cuál era tu causa?', character)) {
        // drain
      }

      const history = engine.getHistory();
      // Intro: user prompt + assistant response
      // Turn 2: user question + assistant response
      expect(history).toHaveLength(4);
      expect(history[0].role).toBe('user');
      expect(history[1].role).toBe('assistant');
      expect(history[1].content).toBe('Soy Zapata.');
      expect(history[2].role).toBe('user');
      expect(history[2].content).toBe('¿Cuál era tu causa?');
      expect(history[3].role).toBe('assistant');
      expect(history[3].content).toBe('La tierra es para el pueblo.');
    });

    it('should detect anachronisms and yield anachronism chunk', async () => {
      const client = createMockClaudeClient('No entiendo de que hablas.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter({ death_year: 1919 });

      const chunks: ConversationChunk[] = [];
      for await (const chunk of engine.generateResponse(
        '¿Qué opinas de la Segunda Guerra Mundial?',
        character,
      )) {
        chunks.push(chunk);
      }

      const anachronismChunk = chunks.find((c) => c.type === 'anachronism');
      expect(anachronismChunk).toBeDefined();
      if (anachronismChunk && anachronismChunk.type === 'anachronism') {
        expect(anachronismChunk.result.detected).toBe(true);
        expect(anachronismChunk.result.entityYear).toBe(1939);
      }
    });

    it('should still generate response even with anachronism', async () => {
      const client = createMockClaudeClient('No se de que me hablan.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter({ death_year: 1919 });

      const chunks: ConversationChunk[] = [];
      for await (const chunk of engine.generateResponse(
        '¿Usaste internet?',
        character,
      )) {
        chunks.push(chunk);
      }

      const doneChunk = chunks.find((c) => c.type === 'done');
      expect(doneChunk).toBeDefined();

      // Also should have the anachronism chunk
      const anachronismChunk = chunks.find((c) => c.type === 'anachronism');
      expect(anachronismChunk).toBeDefined();
    });

    it('should yield metadata with anachronism info', async () => {
      const client = createMockClaudeClient('No se.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter({ death_year: 1919 });

      const chunks: ConversationChunk[] = [];
      for await (const chunk of engine.generateResponse(
        '¿Qué opinas de la bomba atómica?',
        character,
      )) {
        chunks.push(chunk);
      }

      const metaChunk = chunks.find((c) => c.type === 'metadata');
      expect(metaChunk).toBeDefined();
      if (metaChunk && metaChunk.type === 'metadata') {
        expect(metaChunk.data.anachronism).not.toBeNull();
        expect(metaChunk.data.anachronism!.entityYear).toBe(1945);
      }
    });

    it('should not yield anachronism chunk when no anachronism', async () => {
      const client = createMockClaudeClient('El Plan de Ayala es mi obra.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter({ death_year: 1919 });

      const chunks: ConversationChunk[] = [];
      for await (const chunk of engine.generateResponse(
        '¿Cuéntame del Plan de Ayala?',
        character,
      )) {
        chunks.push(chunk);
      }

      const anachronismChunk = chunks.find((c) => c.type === 'anachronism');
      expect(anachronismChunk).toBeUndefined();

      const metaChunk = chunks.find((c) => c.type === 'metadata');
      expect(metaChunk).toBeDefined();
      if (metaChunk && metaChunk.type === 'metadata') {
        expect(metaChunk.data.anachronism).toBeNull();
      }
    });
  });

  describe('history management', () => {
    it('should clear history', async () => {
      const client = createMockClaudeClient('Hola.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter();

      for await (const _ of engine.startConversation(character)) {
        // drain
      }
      expect(engine.getHistory().length).toBeGreaterThan(0);

      engine.clearHistory();
      expect(engine.getHistory()).toHaveLength(0);
    });

    it('should return a copy of history (not a reference)', async () => {
      const client = createMockClaudeClient('Hola.');
      const engine = new ConversationEngine(client);
      const character = createMockCharacter();

      for await (const _ of engine.startConversation(character)) {
        // drain
      }

      const history1 = engine.getHistory();
      const history2 = engine.getHistory();
      expect(history1).not.toBe(history2);
      expect(history1).toEqual(history2);
    });
  });
});
