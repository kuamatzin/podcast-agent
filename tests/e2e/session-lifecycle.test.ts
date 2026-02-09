import fs from 'fs';
import path from 'path';
import os from 'os';
import { ConversationSession } from '../../src/core/session/Session';
import { SessionManager } from '../../src/core/session/SessionManager';
import { SessionExporter } from '../../src/core/session/SessionExporter';
import type { CharacterMetadata } from '../../src/types/character.types';
import type { ConversationTurn } from '../../src/types/conversation.types';
import type { SessionInfo } from '../../src/types/session.types';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

// Mock config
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
// Fixture helpers
// ---------------------------------------------------------------------------

async function createTempDir(): Promise<string> {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'e2e-lifecycle-'));
}

async function removeTempDir(dir: string): Promise<void> {
  await fs.promises.rm(dir, { recursive: true, force: true });
}

function zapataMetadata(overrides: Partial<CharacterMetadata> = {}): CharacterMetadata {
  return {
    id: 'emiliano-zapata',
    display_name: 'Emiliano Zapata',
    full_name: 'Emiliano Zapata Salazar',
    birth_year: 1879,
    death_year: 1919,
    category: 'política',
    nationality: 'mexicano',
    language: 'es',
    context_sources: [
      {
        url: 'https://example.com/wiki',
        type: 'wikipedia',
        reliability: 'high',
        date_accessed: '2026-01-01',
      },
    ],
    created_at: '2026-01-01T00:00:00Z',
    last_updated: '2026-01-01T00:00:00Z',
    total_context_words: 5000,
    verified_by_human: false,
    tags: ['revolucion', 'agrarismo'],
    ...overrides,
  };
}

function curieMetadata(): CharacterMetadata {
  return {
    id: 'marie-curie',
    display_name: 'Marie Curie',
    full_name: 'Maria Salomea Sklodowska-Curie',
    birth_year: 1867,
    death_year: 1934,
    category: 'ciencia',
    nationality: 'polaca',
    language: 'es',
    context_sources: [
      {
        url: 'https://example.com/curie',
        type: 'wikipedia',
        reliability: 'high',
        date_accessed: '2026-01-01',
      },
    ],
    created_at: '2026-01-01T00:00:00Z',
    last_updated: '2026-01-01T00:00:00Z',
    total_context_words: 4000,
    verified_by_human: false,
    tags: ['ciencia', 'radioactividad'],
  };
}

function userTurn(n: number, text: string): ConversationTurn {
  return {
    turn: n,
    speaker: 'user',
    text,
    timestamp: new Date().toISOString(),
  };
}

function characterTurn(
  n: number,
  characterId: string,
  text: string,
  metadata?: Partial<ConversationTurn['metadata']>,
): ConversationTurn {
  return {
    turn: n,
    speaker: characterId,
    text,
    timestamp: new Date().toISOString(),
    metadata: {
      tokens: 100,
      latency_ms: 300,
      context_expanded: false,
      ...metadata,
    },
  };
}

// ===========================================================================
// E2E: Session Lifecycle
// ===========================================================================

describe('E2E: Session Lifecycle', () => {
  // -------------------------------------------------------------------------
  // Full lifecycle: create -> pause -> resume -> complete -> delete
  // -------------------------------------------------------------------------

  describe('complete session lifecycle', () => {
    let tmpDir: string;
    let manager: SessionManager;
    let sessionId: string;

    beforeAll(async () => {
      tmpDir = await createTempDir();
      manager = new SessionManager(tmpDir);
    });

    afterAll(async () => {
      await removeTempDir(tmpDir);
    });

    it('should create a new session with active status', async () => {
      const session = await manager.createSession('emiliano-zapata', zapataMetadata());
      sessionId = session.id;

      expect(session.status).toBe('active');
      expect(session.characterId).toBe('emiliano-zapata');
      expect(session.turns).toHaveLength(0);

      // Directory should exist on disk
      const sessionDir = path.join(tmpDir, session.id);
      const stat = await fs.promises.stat(sessionDir);
      expect(stat.isDirectory()).toBe(true);

      // Audio subdirectory should exist
      const audioDir = path.join(sessionDir, 'audio');
      const audioStat = await fs.promises.stat(audioDir);
      expect(audioStat.isDirectory()).toBe(true);
    });

    it('should add turns and save in active state', async () => {
      // Create a session with known data
      const session = new ConversationSession('emiliano-zapata', zapataMetadata(), new Date('2025-06-15T10:00:00Z'));
      sessionId = session.id;

      session.addTurn(userTurn(1, 'Hola General Zapata'));
      session.addTurn(characterTurn(2, 'emiliano-zapata', 'Buenos dias, companero. La tierra es de quien la trabaja.'));
      session.addTurn(userTurn(3, '¿Que fue el Plan de Ayala?'));
      session.addTurn(characterTurn(4, 'emiliano-zapata', 'El Plan de Ayala exigia la devolucion de tierras al pueblo.'));

      expect(session.turns).toHaveLength(4);

      await manager.saveSession(session);

      // Verify file on disk
      const filePath = path.join(tmpDir, sessionId, 'conversation.json');
      const content = JSON.parse(await fs.promises.readFile(filePath, 'utf-8'));
      expect(content.turns).toHaveLength(4);
      expect(content.status).toBe('active');
    });

    it('should pause the session and persist paused state', async () => {
      const session = await manager.loadSession(sessionId);
      expect(session.status).toBe('active');

      session.pause();
      expect(session.status).toBe('paused');

      await manager.saveSession(session);

      // Reload and verify
      const loaded = await manager.loadSession(sessionId);
      expect(loaded.status).toBe('paused');
      expect(loaded.turns).toHaveLength(4);
    });

    it('should resume a paused session', async () => {
      const session = await manager.loadSession(sessionId);
      expect(session.status).toBe('paused');

      session.resume();
      expect(session.status).toBe('active');

      await manager.saveSession(session);

      // Reload and verify
      const loaded = await manager.loadSession(sessionId);
      expect(loaded.status).toBe('active');
    });

    it('should add more turns after resuming', async () => {
      const session = await manager.loadSession(sessionId);
      expect(session.turns).toHaveLength(4);

      session.addTurn(userTurn(5, '¿Como murio usted?'));
      session.addTurn(characterTurn(6, 'emiliano-zapata', 'Fui emboscado en Chinameca en 1919.'));

      expect(session.turns).toHaveLength(6);

      await manager.saveSession(session);

      const loaded = await manager.loadSession(sessionId);
      expect(loaded.turns).toHaveLength(6);
      expect(loaded.turns[4].text).toBe('¿Como murio usted?');
      expect(loaded.turns[5].text).toContain('Chinameca');
    });

    it('should complete the session and set completed_at', async () => {
      const session = await manager.loadSession(sessionId);
      expect(session.status).toBe('active');

      session.complete();
      expect(session.status).toBe('completed');
      expect(session.completed_at).toBeDefined();

      await manager.saveSession(session);

      const loaded = await manager.loadSession(sessionId);
      expect(loaded.status).toBe('completed');
      expect(loaded.completed_at).toBeDefined();
    });

    it('should list the completed session', async () => {
      const sessions = await manager.listSessions();
      const found = sessions.find((s: SessionInfo) => s.id === sessionId);

      expect(found).toBeDefined();
      expect(found!.status).toBe('completed');
      expect(found!.message_count).toBe(6);
      expect(found!.character.id).toBe('emiliano-zapata');
      expect(found!.character.name).toBe('Emiliano Zapata');
      expect(found!.end_time).toBeDefined();
    });

    it('should export the completed session', async () => {
      const session = await manager.loadSession(sessionId);
      const exporter = new SessionExporter();
      const exported = exporter.exportSession(session);

      expect(exported.session.id).toBe(sessionId);
      expect(exported.session.status).toBe('completed');
      expect(exported.conversation).toHaveLength(6);
      expect(exported.metadata.total_tokens_used).toBeGreaterThan(0);
      expect(exported.metadata.model_used).toBeTruthy();
    });

    it('should delete the session and remove all files', async () => {
      const sessionDir = path.join(tmpDir, sessionId);

      // Verify it exists first
      const exists = await fs.promises.stat(sessionDir);
      expect(exists.isDirectory()).toBe(true);

      await manager.deleteSession(sessionId);

      // Verify it's gone
      await expect(fs.promises.access(sessionDir)).rejects.toThrow();
    });

    it('should not find deleted session in listing', async () => {
      const sessions = await manager.listSessions();
      const found = sessions.find((s: SessionInfo) => s.id === sessionId);
      expect(found).toBeUndefined();
    });

    it('should throw when loading a deleted session', async () => {
      await expect(manager.loadSession(sessionId)).rejects.toThrow('Session not found');
    });
  });

  // -------------------------------------------------------------------------
  // Error handling in lifecycle
  // -------------------------------------------------------------------------

  describe('error handling', () => {
    let tmpDir: string;
    let manager: SessionManager;

    beforeAll(async () => {
      tmpDir = await createTempDir();
      manager = new SessionManager(tmpDir);
    });

    afterAll(async () => {
      await removeTempDir(tmpDir);
    });

    it('should throw when pausing a paused session', async () => {
      const session = new ConversationSession('emiliano-zapata', zapataMetadata());
      session.addTurn(userTurn(1, 'Test'));
      session.pause();

      expect(() => session.pause()).toThrow('Cannot pause session');
    });

    it('should throw when resuming an active session', async () => {
      const session = new ConversationSession('emiliano-zapata', zapataMetadata());

      expect(() => session.resume()).toThrow('Cannot resume session');
    });

    it('should throw when completing a paused session', async () => {
      const session = new ConversationSession('emiliano-zapata', zapataMetadata());
      session.pause();

      expect(() => session.complete()).toThrow('Cannot complete session');
    });

    it('should throw when completing an already completed session', async () => {
      const session = new ConversationSession('emiliano-zapata', zapataMetadata());
      session.complete();

      expect(() => session.complete()).toThrow('Cannot complete session');
    });

    it('should throw when deleting a non-existent session', async () => {
      await expect(manager.deleteSession('nonexistent-session-id')).rejects.toThrow(
        'Session not found',
      );
    });

    it('should throw when loading a session with corrupted JSON', async () => {
      const badId = 'corrupted-session';
      const badDir = path.join(tmpDir, badId);
      await fs.promises.mkdir(badDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(badDir, 'conversation.json'),
        '{ invalid json !!!',
      );

      await expect(manager.loadSession(badId)).rejects.toThrow('Invalid JSON');
    });

    it('should throw when loading a session with invalid schema', async () => {
      const badId = 'bad-schema-session';
      const badDir = path.join(tmpDir, badId);
      await fs.promises.mkdir(badDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(badDir, 'conversation.json'),
        JSON.stringify({ id: 'test', status: 'invalid_status' }),
      );

      await expect(manager.loadSession(badId)).rejects.toThrow('Session validation failed');
    });
  });

  // -------------------------------------------------------------------------
  // Multiple sessions management
  // -------------------------------------------------------------------------

  describe('multiple sessions', () => {
    let tmpDir: string;
    let manager: SessionManager;
    let zapataId1: string;
    let zapataId2: string;
    let curieId1: string;

    beforeAll(async () => {
      tmpDir = await createTempDir();
      manager = new SessionManager(tmpDir);

      // Create sessions with explicit timestamps to guarantee unique IDs
      const z1 = new ConversationSession('emiliano-zapata', zapataMetadata(), new Date('2025-01-15T10:00:00Z'));
      z1.addTurn(userTurn(1, 'Hola Zapata sesion 1'));
      z1.addTurn(characterTurn(2, 'emiliano-zapata', 'Buenos dias.'));
      await manager.saveSession(z1);
      zapataId1 = z1.id;

      const z2 = new ConversationSession('emiliano-zapata', zapataMetadata(), new Date('2025-03-20T14:30:00Z'));
      z2.addTurn(userTurn(1, 'Hola Zapata sesion 2'));
      await manager.saveSession(z2);
      zapataId2 = z2.id;

      const c1 = new ConversationSession('marie-curie', curieMetadata(), new Date('2025-06-10T08:15:00Z'));
      c1.addTurn(userTurn(1, 'Bonjour Madame Curie'));
      c1.addTurn(characterTurn(2, 'marie-curie', 'Bonjour! Je suis Marie Curie.', { tokens: 80 }));
      await manager.saveSession(c1);
      curieId1 = c1.id;
    });

    afterAll(async () => {
      await removeTempDir(tmpDir);
    });

    it('should list all sessions sorted newest first', async () => {
      const sessions = await manager.listSessions();

      expect(sessions).toHaveLength(3);

      // Verify sorted newest first
      for (let i = 0; i < sessions.length - 1; i++) {
        const current = new Date(sessions[i].start_time).getTime();
        const next = new Date(sessions[i + 1].start_time).getTime();
        expect(current).toBeGreaterThanOrEqual(next);
      }

      // Curie session (June) should be first
      expect(sessions[0].character.id).toBe('marie-curie');
      // Zapata session 2 (March) should be second
      expect(sessions[1].character.id).toBe('emiliano-zapata');
    });

    it('should filter sessions by character', async () => {
      const zapataOnly = await manager.listSessions('emiliano-zapata');
      const curieOnly = await manager.listSessions('marie-curie');

      expect(zapataOnly).toHaveLength(2);
      expect(curieOnly).toHaveLength(1);

      for (const s of zapataOnly) {
        expect(s.character.id).toBe('emiliano-zapata');
      }
      for (const s of curieOnly) {
        expect(s.character.id).toBe('marie-curie');
      }
    });

    it('should return correct message counts per session', async () => {
      const sessions = await manager.listSessions();

      const z1Info = sessions.find((s: SessionInfo) => s.id === zapataId1);
      const z2Info = sessions.find((s: SessionInfo) => s.id === zapataId2);
      const c1Info = sessions.find((s: SessionInfo) => s.id === curieId1);

      expect(z1Info).toBeDefined();
      expect(z1Info!.message_count).toBe(2);

      expect(z2Info).toBeDefined();
      expect(z2Info!.message_count).toBe(1);

      expect(c1Info).toBeDefined();
      expect(c1Info!.message_count).toBe(2);
    });

    it('should get summary for individual session', async () => {
      const summary = await manager.getSessionSummary(curieId1);

      expect(summary.id).toBe(curieId1);
      expect(summary.character.id).toBe('marie-curie');
      expect(summary.character.name).toBe('Marie Curie');
      expect(summary.character.period).toBe('1867-1934');
      expect(summary.character.category).toBe('ciencia');
      expect(summary.message_count).toBe(2);
      expect(summary.status).toBe('active');
    });
  });

  // -------------------------------------------------------------------------
  // Serialization round-trip fidelity
  // -------------------------------------------------------------------------

  describe('serialization fidelity', () => {
    let tmpDir: string;
    let manager: SessionManager;

    beforeAll(async () => {
      tmpDir = await createTempDir();
      manager = new SessionManager(tmpDir);
    });

    afterAll(async () => {
      await removeTempDir(tmpDir);
    });

    it('should preserve all turn data through save/load cycle', async () => {
      const session = new ConversationSession('emiliano-zapata', zapataMetadata(), new Date('2025-07-01T12:00:00Z'));

      const turnWithFullMetadata: ConversationTurn = {
        turn: 2,
        speaker: 'emiliano-zapata',
        text: 'Respuesta con todos los campos.',
        timestamp: '2026-02-08T12:00:00.000Z',
        audio_files: ['audio/turn-001a.wav', 'audio/turn-001b.wav'],
        metadata: {
          tokens: 250,
          latency_ms: 500,
          context_expanded: true,
          research_sources: ['https://example.com/src1', 'https://example.com/src2'],
          sentences_generated: 3,
        },
      };

      session.addTurn(userTurn(1, 'Pregunta'));
      session.addTurn(turnWithFullMetadata);

      await manager.saveSession(session);
      const loaded = await manager.loadSession(session.id);

      const restoredTurn = loaded.turns[1];
      expect(restoredTurn.turn).toBe(2);
      expect(restoredTurn.speaker).toBe('emiliano-zapata');
      expect(restoredTurn.text).toBe('Respuesta con todos los campos.');
      expect(restoredTurn.timestamp).toBe('2026-02-08T12:00:00.000Z');
      expect(restoredTurn.audio_files).toEqual(['audio/turn-001a.wav', 'audio/turn-001b.wav']);
      expect(restoredTurn.metadata).toBeDefined();
      expect(restoredTurn.metadata!.tokens).toBe(250);
      expect(restoredTurn.metadata!.latency_ms).toBe(500);
      expect(restoredTurn.metadata!.context_expanded).toBe(true);
      expect(restoredTurn.metadata!.research_sources).toEqual([
        'https://example.com/src1',
        'https://example.com/src2',
      ]);
      expect(restoredTurn.metadata!.sentences_generated).toBe(3);
    });

    it('should preserve character metadata through save/load cycle', async () => {
      const char = zapataMetadata();
      const session = new ConversationSession('emiliano-zapata', char, new Date('2025-08-01T12:00:00Z'));
      session.addTurn(userTurn(1, 'Test'));
      await manager.saveSession(session);

      const loaded = await manager.loadSession(session.id);
      const data = loaded.toJSON();

      expect(data.character.id).toBe('emiliano-zapata');
      expect(data.character.display_name).toBe('Emiliano Zapata');
      expect(data.character.full_name).toBe('Emiliano Zapata Salazar');
      expect(data.character.birth_year).toBe(1879);
      expect(data.character.death_year).toBe(1919);
      expect(data.character.category).toBe('política');
      expect(data.character.tags).toEqual(['revolucion', 'agrarismo']);
    });

    it('should preserve session timestamps through save/load cycle', async () => {
      const session = new ConversationSession('emiliano-zapata', zapataMetadata(), new Date('2025-09-01T12:00:00Z'));
      const createdAt = session.created_at;

      session.addTurn(userTurn(1, 'Test'));
      await manager.saveSession(session);

      const loaded = await manager.loadSession(session.id);
      expect(loaded.created_at).toBe(createdAt);
    });

    it('should produce valid JSON that matches SessionSchema', async () => {
      const session = new ConversationSession('emiliano-zapata', zapataMetadata(), new Date('2025-10-01T12:00:00Z'));
      session.addTurn(userTurn(1, 'Hola'));
      session.addTurn(characterTurn(2, 'emiliano-zapata', 'Buenos dias.'));
      session.complete();
      await manager.saveSession(session);

      // Read raw file and validate it parses correctly
      const filePath = path.join(tmpDir, session.id, 'conversation.json');
      const raw = await fs.promises.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw);

      // Verify the shape matches Session interface
      expect(parsed).toHaveProperty('id');
      expect(parsed).toHaveProperty('character');
      expect(parsed).toHaveProperty('turns');
      expect(parsed).toHaveProperty('status');
      expect(parsed).toHaveProperty('created_at');
      expect(parsed).toHaveProperty('updated_at');
      expect(parsed).toHaveProperty('completed_at');

      expect(parsed.status).toBe('completed');
      expect(parsed.completed_at).toBeTruthy();
    });
  });

  // -------------------------------------------------------------------------
  // Empty sessions directory
  // -------------------------------------------------------------------------

  describe('empty/missing sessions directory', () => {
    it('should return empty list for non-existent sessions directory', async () => {
      const emptyManager = new SessionManager(path.join(os.tmpdir(), 'nonexistent-dir-' + Date.now()));
      const sessions = await emptyManager.listSessions();
      expect(sessions).toEqual([]);
    });

    it('should skip directories without conversation.json', async () => {
      const tmpDir = await createTempDir();
      const mgr = new SessionManager(tmpDir);

      // Create a session with valid data
      const session = new ConversationSession('emiliano-zapata', zapataMetadata(), new Date('2025-11-01T12:00:00Z'));
      session.addTurn(userTurn(1, 'Test'));
      await mgr.saveSession(session);

      // Create an orphan directory
      await fs.promises.mkdir(path.join(tmpDir, 'orphan-dir-lifecycle'), { recursive: true });

      const sessions = await mgr.listSessions();
      expect(sessions).toHaveLength(1);

      const orphan = sessions.find((s: SessionInfo) => s.id === 'orphan-dir-lifecycle');
      expect(orphan).toBeUndefined();

      await removeTempDir(tmpDir);
    });
  });
});
