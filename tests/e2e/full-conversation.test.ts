import fs from 'fs';
import path from 'path';
import os from 'os';
import type Anthropic from '@anthropic-ai/sdk';
import { Character } from '../../src/core/character/Character';
import { CharacterManager } from '../../src/core/character/CharacterManager';
import { ConversationEngine } from '../../src/core/conversation/ConversationEngine';
import type { ConversationChunk } from '../../src/core/conversation/ConversationEngine';
import { ClaudeClient } from '../../src/services/claude/ClaudeClient';
import { ConversationSession } from '../../src/core/session/Session';
import { SessionManager } from '../../src/core/session/SessionManager';
import { SessionExporter } from '../../src/core/session/SessionExporter';
import type { ConversationTurn } from '../../src/types/conversation.types';
import type { ConversationExport } from '../../src/types/session.types';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

// Mock the Anthropic SDK so ClaudeClient constructor doesn't fail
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

// Mock config to provide a stable API key
jest.mock('../../src/utils/config', () => ({
  config: {
    ANTHROPIC_API_KEY: 'test-api-key',
    BRAVE_SEARCH_API_KEY: 'test-brave-key',
    LOG_LEVEL: 'error',
    TTS_SERVER_URL: 'http://localhost:8000',
    NODE_ENV: 'test',
  },
  configWarnings: [],
}));

// Suppress logger output during tests
jest.mock('../../src/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    success: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const PROJECT_ROOT = path.resolve(__dirname, '../..');
const CHARACTERS_DIR = path.join(PROJECT_ROOT, 'characters');

async function createTempDir(): Promise<string> {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'e2e-fullconv-'));
}

async function removeTempDir(dir: string): Promise<void> {
  await fs.promises.rm(dir, { recursive: true, force: true });
}

/**
 * Creates a sequence of RawMessageStreamEvents simulating a Claude response.
 */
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

  // Emit text in small chunks for realistic streaming
  const chunkSize = 15;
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

/**
 * Creates a mock ClaudeClient that yields different responses per call.
 */
function createMultiResponseMockClient(responses: string[]): ClaudeClient {
  let callIndex = 0;
  const mockClient = {
    streamMessage: jest.fn(),
  } as unknown as ClaudeClient;

  (mockClient.streamMessage as jest.Mock).mockImplementation(async function* () {
    const text = responses[callIndex] ?? 'Respuesta por defecto.';
    callIndex++;
    const events = createMockStreamEvents(text);
    for (const event of events) {
      yield event;
    }
  });

  return mockClient;
}

/**
 * Collects all chunks from a ConversationEngine async generator.
 */
async function collectChunks(
  gen: AsyncGenerator<ConversationChunk, void, undefined>,
): Promise<ConversationChunk[]> {
  const chunks: ConversationChunk[] = [];
  for await (const chunk of gen) {
    chunks.push(chunk);
  }
  return chunks;
}

// ===========================================================================
// E2E: Full Conversation Flow
// ===========================================================================

describe('E2E: Full Conversation Flow', () => {
  let tmpDir: string;
  let character: Character;
  let sessionManager: SessionManager;

  beforeAll(async () => {
    tmpDir = await createTempDir();

    // Load a REAL character from disk
    const manager = new CharacterManager(CHARACTERS_DIR);
    character = await manager.loadCharacter('emiliano-zapata');
    sessionManager = new SessionManager(tmpDir);
  });

  afterAll(async () => {
    await removeTempDir(tmpDir);
  });

  // -------------------------------------------------------------------------
  // Test: Complete conversation pipeline
  // -------------------------------------------------------------------------

  it('should run a complete conversation: intro -> user message -> response -> save', async () => {
    const introText = 'Soy Emiliano Zapata, lider de la Revolucion del Sur. Bienvenido, companero. Preguntame lo que desees sobre mi vida y mi lucha.';
    const responseText = 'La tierra es de quien la trabaja, companero. El Plan de Ayala fue nuestra bandera. Luchamos por la justicia agraria.';

    const mockClient = createMultiResponseMockClient([introText, responseText]);
    const engine = new ConversationEngine(mockClient);

    // 1. Create a real session
    const session = await sessionManager.createSession('emiliano-zapata', character.metadata);
    expect(session.status).toBe('active');
    expect(session.id).toMatch(/^emiliano-zapata-\d{8}-\d{6}$/);

    // 2. Start conversation (intro)
    const introChunks = await collectChunks(engine.startConversation(character));

    const introDone = introChunks.find((c) => c.type === 'done');
    expect(introDone).toBeDefined();
    expect(introDone!.type === 'done' && introDone!.fullText).toContain('Emiliano Zapata');

    const introMeta = introChunks.find((c) => c.type === 'metadata');
    expect(introMeta).toBeDefined();

    // Add intro turns to session
    let turnNumber = 1;

    session.addTurn({
      turn: turnNumber++,
      speaker: 'user',
      text: '(Inicio de conversacion)',
      timestamp: new Date().toISOString(),
    });

    const introFullText = introDone!.type === 'done' ? introDone!.fullText : '';
    const introMetaData = introMeta!.type === 'metadata' ? introMeta!.data : null;

    session.addTurn({
      turn: turnNumber++,
      speaker: 'emiliano-zapata',
      text: introFullText,
      timestamp: new Date().toISOString(),
      metadata: {
        tokens: introMetaData?.tokens ?? 0,
        latency_ms: introMetaData?.latency_ms ?? 0,
        context_expanded: false,
      },
    });

    // 3. User asks a question
    const userMessage = '¿Cual era tu lema y tu causa principal?';

    const responseChunks = await collectChunks(
      engine.generateResponse(userMessage, character),
    );

    const responseDone = responseChunks.find((c) => c.type === 'done');
    expect(responseDone).toBeDefined();
    expect(responseDone!.type === 'done' && responseDone!.fullText).toContain('La tierra');

    const responseMeta = responseChunks.find((c) => c.type === 'metadata');
    expect(responseMeta).toBeDefined();

    // No anachronism for this question
    const anachronismChunk = responseChunks.find((c) => c.type === 'anachronism');
    expect(anachronismChunk).toBeUndefined();

    // Add user + character turns to session
    session.addTurn({
      turn: turnNumber++,
      speaker: 'user',
      text: userMessage,
      timestamp: new Date().toISOString(),
    });

    const respFullText = responseDone!.type === 'done' ? responseDone!.fullText : '';
    const respMetaData = responseMeta!.type === 'metadata' ? responseMeta!.data : null;

    session.addTurn({
      turn: turnNumber++,
      speaker: 'emiliano-zapata',
      text: respFullText,
      timestamp: new Date().toISOString(),
      metadata: {
        tokens: respMetaData?.tokens ?? 0,
        latency_ms: respMetaData?.latency_ms ?? 0,
        context_expanded: false,
      },
    });

    // 4. Save session
    await sessionManager.saveSession(session);

    // 5. Verify conversation.json on disk
    const conversationPath = path.join(tmpDir, session.id, 'conversation.json');
    const exists = await fs.promises.stat(conversationPath);
    expect(exists.isFile()).toBe(true);

    const raw = await fs.promises.readFile(conversationPath, 'utf-8');
    const parsed = JSON.parse(raw);

    expect(parsed.id).toBe(session.id);
    expect(parsed.character.id).toBe('emiliano-zapata');
    expect(parsed.character.display_name).toBe('Emiliano Zapata');
    expect(parsed.turns).toHaveLength(4);
    expect(parsed.status).toBe('active');
    expect(parsed.created_at).toBeDefined();
    expect(parsed.updated_at).toBeDefined();

    // Verify turn structure
    expect(parsed.turns[0].speaker).toBe('user');
    expect(parsed.turns[1].speaker).toBe('emiliano-zapata');
    expect(parsed.turns[2].speaker).toBe('user');
    expect(parsed.turns[3].speaker).toBe('emiliano-zapata');
    expect(parsed.turns[3].metadata).toBeDefined();
    expect(parsed.turns[3].metadata.tokens).toBeGreaterThanOrEqual(0);
  });

  // -------------------------------------------------------------------------
  // Test: Anachronism detection in full pipeline
  // -------------------------------------------------------------------------

  it('should detect anachronisms and still produce a response', async () => {
    const introText = 'Soy Zapata. Bienvenido.';
    const confusedResponse = 'No entiendo de que hablas, companero. Segunda Guerra? No conozco tal cosa.';

    const mockClient = createMultiResponseMockClient([introText, confusedResponse]);
    const engine = new ConversationEngine(mockClient);

    // Start conversation
    await collectChunks(engine.startConversation(character));

    // Ask about something anachronistic
    const chunks = await collectChunks(
      engine.generateResponse('¿Que opinas de la Segunda Guerra Mundial?', character),
    );

    // Should have anachronism chunk
    const anachronismChunk = chunks.find((c) => c.type === 'anachronism');
    expect(anachronismChunk).toBeDefined();
    if (anachronismChunk && anachronismChunk.type === 'anachronism') {
      expect(anachronismChunk.result.detected).toBe(true);
      expect(anachronismChunk.result.entity).toContain('Segunda Guerra Mundial');
      expect(anachronismChunk.result.entityYear).toBe(1939);
      expect(anachronismChunk.result.characterDeathYear).toBe(1919);
      expect(anachronismChunk.result.educationalNote).toContain('Nota educativa');
      expect(anachronismChunk.result.suggestion).toBeDefined();
    }

    // Should still have a done chunk with the response
    const doneChunk = chunks.find((c) => c.type === 'done');
    expect(doneChunk).toBeDefined();

    // Metadata should include anachronism info
    const metaChunk = chunks.find((c) => c.type === 'metadata');
    expect(metaChunk).toBeDefined();
    if (metaChunk && metaChunk.type === 'metadata') {
      expect(metaChunk.data.anachronism).not.toBeNull();
      expect(metaChunk.data.anachronism!.detected).toBe(true);
    }
  });

  it('should detect anachronism for "internet"', async () => {
    const introText = 'Soy Zapata.';
    const confusedResponse = 'Inter-que? No conozco esa palabra.';

    const mockClient = createMultiResponseMockClient([introText, confusedResponse]);
    const engine = new ConversationEngine(mockClient);

    await collectChunks(engine.startConversation(character));

    const chunks = await collectChunks(
      engine.generateResponse('¿Conociste el internet?', character),
    );

    const anachronismChunk = chunks.find((c) => c.type === 'anachronism');
    expect(anachronismChunk).toBeDefined();
    if (anachronismChunk && anachronismChunk.type === 'anachronism') {
      expect(anachronismChunk.result.entityYear).toBe(1990);
      expect(anachronismChunk.result.type).toBe('future_tech');
    }
  });

  // -------------------------------------------------------------------------
  // Test: Session export structure (PRD Section 7.1)
  // -------------------------------------------------------------------------

  it('should produce a valid ConversationExport via SessionExporter', async () => {
    const session = await sessionManager.createSession('emiliano-zapata', character.metadata);

    session.addTurn({
      turn: 1,
      speaker: 'user',
      text: '¿Cuentame sobre el Plan de Ayala?',
      timestamp: new Date().toISOString(),
    });

    session.addTurn({
      turn: 2,
      speaker: 'emiliano-zapata',
      text: 'El Plan de Ayala fue la voz del pueblo. Exigiamos la restitucion de tierras.',
      timestamp: new Date().toISOString(),
      metadata: {
        tokens: 150,
        latency_ms: 420,
        context_expanded: false,
      },
    });

    session.addTurn({
      turn: 3,
      speaker: 'user',
      text: '¿Como empezo tu lucha?',
      timestamp: new Date().toISOString(),
    });

    session.addTurn({
      turn: 4,
      speaker: 'emiliano-zapata',
      text: 'Desde joven vi la injusticia. Los hacendados tomaban las tierras de mi pueblo.',
      timestamp: new Date().toISOString(),
      metadata: {
        tokens: 180,
        latency_ms: 380,
        context_expanded: true,
        research_sources: ['https://example.com/zapata-bio'],
      },
      audio_files: ['audio/turn-004.wav'],
    });

    const exporter = new SessionExporter();
    const exported: ConversationExport = exporter.exportSession(session);

    // Verify top-level keys
    expect(exported).toHaveProperty('session');
    expect(exported).toHaveProperty('conversation');
    expect(exported).toHaveProperty('insights');
    expect(exported).toHaveProperty('metadata');

    // Verify session info
    expect(exported.session.id).toBe(session.id);
    expect(exported.session.character.id).toBe('emiliano-zapata');
    expect(exported.session.character.name).toBe('Emiliano Zapata');
    expect(exported.session.character.period).toBe('1879-1919');
    expect(exported.session.character.category).toBe('política');
    expect(exported.session.message_count).toBe(4);
    expect(exported.session.status).toBe('active');
    expect(exported.session.start_time).toBeDefined();

    // Verify conversation turns
    expect(exported.conversation).toHaveLength(4);
    expect(exported.conversation[0].speaker).toBe('user');
    expect(exported.conversation[1].speaker).toBe('emiliano-zapata');
    expect(exported.conversation[1].metadata?.tokens).toBe(150);
    expect(exported.conversation[3].audio_files).toEqual(['audio/turn-004.wav']);

    // Verify insights (stub)
    expect(exported.insights.topics_discussed).toEqual([]);
    expect(exported.insights.historical_periods_mentioned).toEqual([]);
    expect(exported.insights.key_quotes).toEqual([]);
    expect(exported.insights.facts_learned).toEqual([]);
    expect(exported.insights.context_expansions).toBe(0);

    // Verify metadata aggregation
    expect(exported.metadata.total_tokens_used).toBe(330); // 150 + 180
    expect(exported.metadata.research_queries).toEqual(['https://example.com/zapata-bio']);
    expect(exported.metadata.audio_files).toEqual(['audio/turn-004.wav']);
    expect(exported.metadata.model_used).toBeTruthy();
    expect(exported.metadata.export_date).toBeTruthy();
    expect(new Date(exported.metadata.export_date).getTime()).not.toBeNaN();
  });

  // -------------------------------------------------------------------------
  // Test: Engine history integrates with session
  // -------------------------------------------------------------------------

  it('should maintain consistent history between engine and session', async () => {
    const introText = 'Buenos dias. Soy el General Zapata.';
    const response1 = 'Luchamos por la tierra y la libertad.';
    const response2 = 'El Plan de Ayala es nuestra carta magna.';

    const mockClient = createMultiResponseMockClient([introText, response1, response2]);
    const engine = new ConversationEngine(mockClient);
    const session = await sessionManager.createSession('emiliano-zapata', character.metadata);

    // Intro
    let turnNum = 1;
    const introChunks = await collectChunks(engine.startConversation(character));
    const introFullText = introChunks.find((c) => c.type === 'done');

    session.addTurn({
      turn: turnNum++,
      speaker: 'user',
      text: '(Inicio)',
      timestamp: new Date().toISOString(),
    });
    session.addTurn({
      turn: turnNum++,
      speaker: 'emiliano-zapata',
      text: introFullText!.type === 'done' ? introFullText!.fullText : '',
      timestamp: new Date().toISOString(),
    });

    // Turn 1
    await collectChunks(engine.generateResponse('¿Por que luchaban?', character));
    session.addTurn({
      turn: turnNum++,
      speaker: 'user',
      text: '¿Por que luchaban?',
      timestamp: new Date().toISOString(),
    });
    session.addTurn({
      turn: turnNum++,
      speaker: 'emiliano-zapata',
      text: response1,
      timestamp: new Date().toISOString(),
    });

    // Turn 2
    await collectChunks(engine.generateResponse('¿Que fue el Plan de Ayala?', character));
    session.addTurn({
      turn: turnNum++,
      speaker: 'user',
      text: '¿Que fue el Plan de Ayala?',
      timestamp: new Date().toISOString(),
    });
    session.addTurn({
      turn: turnNum++,
      speaker: 'emiliano-zapata',
      text: response2,
      timestamp: new Date().toISOString(),
    });

    // Engine history should have 6 messages (3 user + 3 assistant)
    const engineHistory = engine.getHistory();
    expect(engineHistory).toHaveLength(6);

    // Session should have 6 turns
    expect(session.turns).toHaveLength(6);

    // Session history (as Message[]) should map correctly
    const sessionHistory = session.getHistory();
    expect(sessionHistory).toHaveLength(6);
    expect(sessionHistory[0].role).toBe('user');
    expect(sessionHistory[1].role).toBe('assistant');
    expect(sessionHistory[2].role).toBe('user');
    expect(sessionHistory[3].role).toBe('assistant');
    expect(sessionHistory[4].role).toBe('user');
    expect(sessionHistory[5].role).toBe('assistant');

    // Save and verify round-trip
    await sessionManager.saveSession(session);
    const loaded = await sessionManager.loadSession(session.id);
    expect(loaded.turns).toHaveLength(6);
    expect(loaded.characterId).toBe('emiliano-zapata');
  });

  // -------------------------------------------------------------------------
  // Test: Real character loads correctly
  // -------------------------------------------------------------------------

  it('should load a real character with all required fields', () => {
    expect(character.isLoaded).toBe(true);
    expect(character.metadata.id).toBe('emiliano-zapata');
    expect(character.metadata.display_name).toBe('Emiliano Zapata');
    expect(character.metadata.birth_year).toBe(1879);
    expect(character.metadata.death_year).toBe(1919);
    expect(character.metadata.category).toBe('política');
    expect(character.personality).toBeDefined();
    expect(character.personality.system_prompt_template).toBeTruthy();
    expect(character.voiceConfig).toBeDefined();
    expect(character.contextContent.length).toBeGreaterThan(0);
    expect(character.contextFiles.length).toBeGreaterThan(0);
  });

  it('should build a system prompt from real character data', () => {
    const prompt = character.buildSystemPrompt();
    expect(prompt.length).toBeGreaterThan(100);
    expect(prompt).toContain('CONTEXTO HISTORICO');
    expect(prompt).toContain('INSTRUCCIONES');
  });

  // -------------------------------------------------------------------------
  // Test: Multiple characters can participate in separate sessions
  // -------------------------------------------------------------------------

  it('should support sessions for different characters', async () => {
    const curieManager = new CharacterManager(CHARACTERS_DIR);
    const curie = await curieManager.loadCharacter('marie-curie');

    const zapataSession = await sessionManager.createSession('emiliano-zapata', character.metadata);
    const curieSession = await sessionManager.createSession('marie-curie', curie.metadata);

    zapataSession.addTurn({
      turn: 1,
      speaker: 'user',
      text: 'Hola Zapata',
      timestamp: new Date().toISOString(),
    });

    curieSession.addTurn({
      turn: 1,
      speaker: 'user',
      text: 'Hello Madame Curie',
      timestamp: new Date().toISOString(),
    });

    await sessionManager.saveSession(zapataSession);
    await sessionManager.saveSession(curieSession);

    const allSessions = await sessionManager.listSessions();
    expect(allSessions.length).toBeGreaterThanOrEqual(2);

    const zapataOnly = await sessionManager.listSessions('emiliano-zapata');
    const curieOnly = await sessionManager.listSessions('marie-curie');

    expect(zapataOnly.length).toBeGreaterThanOrEqual(1);
    expect(curieOnly.length).toBeGreaterThanOrEqual(1);

    // Characters are different
    expect(zapataOnly[0].character.id).toBe('emiliano-zapata');
    expect(curieOnly[0].character.id).toBe('marie-curie');
  });

  // -------------------------------------------------------------------------
  // Test: Streaming chunks arrive in correct order
  // -------------------------------------------------------------------------

  it('should yield chunks in correct order: text* -> sentence* -> done -> metadata', async () => {
    const mockClient = createMultiResponseMockClient([
      'Primera oracion. Segunda oracion.',
    ]);
    const engine = new ConversationEngine(mockClient);

    const chunks = await collectChunks(engine.startConversation(character));

    const types = chunks.map((c) => c.type);

    // Text chunks come first (possibly interleaved with sentences)
    const doneIndex = types.indexOf('done');
    const metaIndex = types.indexOf('metadata');

    expect(doneIndex).toBeGreaterThan(0);
    expect(metaIndex).toBeGreaterThan(doneIndex);

    // There should be at least one text and one sentence chunk before done
    const textChunks = chunks.filter((c) => c.type === 'text');
    const sentenceChunks = chunks.filter((c) => c.type === 'sentence');

    expect(textChunks.length).toBeGreaterThan(0);
    expect(sentenceChunks.length).toBeGreaterThan(0);
  });
});
