import fs from 'fs';
import path from 'path';
import os from 'os';
import { ConversationSession } from '../../src/core/session/Session';
import { SessionManager } from '../../src/core/session/SessionManager';
import { SessionExporter } from '../../src/core/session/SessionExporter';
import type { CharacterMetadata } from '../../src/types/character.types';
import type { ConversationTurn } from '../../src/types/conversation.types';

// ---------------------------------------------------------------------------
// Fixture helpers
// ---------------------------------------------------------------------------

/** Creates a temporary directory for test fixtures. */
async function createTempDir(): Promise<string> {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'session-test-'));
}

/** Recursively removes a directory. */
async function removeTempDir(dir: string): Promise<void> {
  await fs.promises.rm(dir, { recursive: true, force: true });
}

/** Returns a valid CharacterMetadata object. */
function validCharacter(overrides: Partial<CharacterMetadata> = {}): CharacterMetadata {
  return {
    id: 'emiliano-zapata',
    display_name: 'Emiliano Zapata',
    full_name: 'Emiliano Zapata Salazar',
    birth_year: 1879,
    death_year: 1919,
    category: 'política',
    nationality: 'Mexicana',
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
    tags: ['revolución', 'agrarismo'],
    ...overrides,
  };
}

/** Returns a sample ConversationTurn for 'user'. */
function userTurn(n: number, text = 'Hola, General Zapata'): ConversationTurn {
  return {
    turn: n,
    speaker: 'user',
    text,
    timestamp: new Date().toISOString(),
  };
}

/** Returns a sample ConversationTurn for the character. */
function characterTurn(
  n: number,
  text = 'La tierra es de quien la trabaja.',
  opts: Partial<ConversationTurn> = {},
): ConversationTurn {
  return {
    turn: n,
    speaker: 'emiliano-zapata',
    text,
    timestamp: new Date().toISOString(),
    metadata: {
      tokens: 120,
      latency_ms: 350,
      context_expanded: false,
    },
    ...opts,
  };
}

// ---------------------------------------------------------------------------
// ConversationSession
// ---------------------------------------------------------------------------

describe('ConversationSession', () => {
  // -----------------------------------------------------------------------
  // ID generation
  // -----------------------------------------------------------------------

  describe('ID generation', () => {
    it('should generate an ID with format {characterId}-{YYYYMMDD}-{HHmmss}', () => {
      const now = new Date('2025-02-08T14:30:22Z');
      const session = new ConversationSession('emiliano-zapata', validCharacter(), now);

      expect(session.id).toMatch(/^emiliano-zapata-\d{8}-\d{6}$/);
    });

    it('should use UTC-local date components in the ID', () => {
      const now = new Date(2025, 1, 8, 14, 30, 22); // local time
      const session = new ConversationSession('zapata', validCharacter({ id: 'zapata' }), now);

      expect(session.id).toBe('zapata-20250208-143022');
    });

    it('should pad single-digit months and days with zeros', () => {
      const now = new Date(2025, 0, 5, 3, 7, 9); // Jan 5, 03:07:09
      const session = new ConversationSession('test', validCharacter({ id: 'test' }), now);

      expect(session.id).toBe('test-20250105-030709');
    });
  });

  // -----------------------------------------------------------------------
  // Turn management
  // -----------------------------------------------------------------------

  describe('turn management', () => {
    it('should start with no turns', () => {
      const session = new ConversationSession('zapata', validCharacter());
      expect(session.turns).toEqual([]);
    });

    it('should add turns and return them in order', () => {
      const session = new ConversationSession('zapata', validCharacter());
      const t1 = userTurn(1);
      const t2 = characterTurn(2);

      session.addTurn(t1);
      session.addTurn(t2);

      expect(session.turns).toHaveLength(2);
      expect(session.turns[0].turn).toBe(1);
      expect(session.turns[1].turn).toBe(2);
    });

    it('should update updated_at when a turn is added', () => {
      const session = new ConversationSession('zapata', validCharacter());
      const before = session.updated_at;

      // Small delay to ensure timestamp differs
      session.addTurn(userTurn(1));

      // updated_at should be a valid ISO string (may or may not differ depending on speed)
      expect(new Date(session.updated_at).getTime()).toBeGreaterThanOrEqual(
        new Date(before).getTime(),
      );
    });

    it('should return a copy of turns (not a reference)', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn(userTurn(1));

      const turns = session.turns;
      turns.push(userTurn(2));

      expect(session.turns).toHaveLength(1);
    });
  });

  // -----------------------------------------------------------------------
  // History retrieval
  // -----------------------------------------------------------------------

  describe('getHistory()', () => {
    it('should map user turns to role "user"', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn(userTurn(1, 'Buenos dias'));

      const history = session.getHistory();

      expect(history).toHaveLength(1);
      expect(history[0].role).toBe('user');
      expect(history[0].content).toBe('Buenos dias');
    });

    it('should map character turns to role "assistant"', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn(characterTurn(1));

      const history = session.getHistory();

      expect(history).toHaveLength(1);
      expect(history[0].role).toBe('assistant');
    });

    it('should maintain conversation order', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn(userTurn(1, 'Pregunta'));
      session.addTurn(characterTurn(2, 'Respuesta'));
      session.addTurn(userTurn(3, 'Otra pregunta'));
      session.addTurn(characterTurn(4, 'Otra respuesta'));

      const history = session.getHistory();

      expect(history).toHaveLength(4);
      expect(history.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    });
  });

  // -----------------------------------------------------------------------
  // Duration
  // -----------------------------------------------------------------------

  describe('getDurationMinutes()', () => {
    it('should return 0 for a brand new session', () => {
      const session = new ConversationSession('zapata', validCharacter());
      // Duration should be very small (0 when rounded)
      expect(session.getDurationMinutes()).toBe(0);
    });

    it('should use completed_at when session is completed', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.complete();

      // completed_at and created_at should be very close
      expect(session.getDurationMinutes()).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // Status transitions
  // -----------------------------------------------------------------------

  describe('status transitions', () => {
    it('should start with status "active"', () => {
      const session = new ConversationSession('zapata', validCharacter());
      expect(session.status).toBe('active');
    });

    it('should transition from active to paused', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.pause();
      expect(session.status).toBe('paused');
    });

    it('should transition from paused to active (resume)', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.pause();
      session.resume();
      expect(session.status).toBe('active');
    });

    it('should transition from active to completed', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.complete();
      expect(session.status).toBe('completed');
      expect(session.completed_at).toBeDefined();
    });

    it('should throw when pausing a non-active session', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.pause();
      expect(() => session.pause()).toThrow('Cannot pause session');
    });

    it('should throw when resuming a non-paused session', () => {
      const session = new ConversationSession('zapata', validCharacter());
      expect(() => session.resume()).toThrow('Cannot resume session');
    });

    it('should throw when completing a non-active session', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.pause();
      expect(() => session.complete()).toThrow('Cannot complete session');
    });
  });

  // -----------------------------------------------------------------------
  // Serialisation
  // -----------------------------------------------------------------------

  describe('toJSON()', () => {
    it('should produce a valid Session data object', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn(userTurn(1));
      session.addTurn(characterTurn(2));

      const json = session.toJSON();

      expect(json.id).toBe(session.id);
      expect(json.character.id).toBe('emiliano-zapata');
      expect(json.turns).toHaveLength(2);
      expect(json.status).toBe('active');
      expect(json.created_at).toBe(session.created_at);
      expect(json.updated_at).toBe(session.updated_at);
    });
  });

  describe('toSessionInfo()', () => {
    it('should return a SessionInfo summary', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn(userTurn(1));

      const info = session.toSessionInfo();

      expect(info.id).toBe(session.id);
      expect(info.character.id).toBe('emiliano-zapata');
      expect(info.character.name).toBe('Emiliano Zapata');
      expect(info.character.period).toBe('1879-1919');
      expect(info.character.category).toBe('política');
      expect(info.message_count).toBe(1);
      expect(info.status).toBe('active');
    });
  });

  describe('fromData()', () => {
    it('should restore a session from serialised data', () => {
      const original = new ConversationSession('zapata', validCharacter());
      original.addTurn(userTurn(1, 'Pregunta'));
      original.addTurn(characterTurn(2, 'Respuesta'));

      const data = original.toJSON();
      const restored = ConversationSession.fromData(data);

      expect(restored.id).toBe(original.id);
      expect(restored.characterId).toBe('emiliano-zapata');
      expect(restored.turns).toHaveLength(2);
      expect(restored.status).toBe('active');
      expect(restored.created_at).toBe(original.created_at);
    });

    it('should restore history from a restored session', () => {
      const original = new ConversationSession('zapata', validCharacter());
      original.addTurn(userTurn(1, 'Pregunta'));
      original.addTurn(characterTurn(2, 'Respuesta'));

      const restored = ConversationSession.fromData(original.toJSON());
      const history = restored.getHistory();

      expect(history).toHaveLength(2);
      expect(history[0]).toEqual({ role: 'user', content: 'Pregunta' });
      expect(history[1]).toEqual({ role: 'assistant', content: 'Respuesta' });
    });
  });
});

// ---------------------------------------------------------------------------
// SessionManager
// ---------------------------------------------------------------------------

describe('SessionManager', () => {
  let tmpDir: string;
  let manager: SessionManager;

  beforeEach(async () => {
    tmpDir = await createTempDir();
    manager = new SessionManager(tmpDir);
  });

  afterEach(async () => {
    await removeTempDir(tmpDir);
  });

  // -----------------------------------------------------------------------
  // Create
  // -----------------------------------------------------------------------

  describe('createSession()', () => {
    it('should create a new session and its directory structure', async () => {
      const session = await manager.createSession('zapata', validCharacter());

      expect(session.id).toMatch(/^zapata-/);
      expect(session.status).toBe('active');

      // Verify directory structure
      const sessionDir = path.join(tmpDir, session.id);
      const dirStat = await fs.promises.stat(sessionDir);
      expect(dirStat.isDirectory()).toBe(true);

      const audioDir = path.join(sessionDir, 'audio');
      const audioStat = await fs.promises.stat(audioDir);
      expect(audioStat.isDirectory()).toBe(true);
    });
  });

  // -----------------------------------------------------------------------
  // Save + Load round-trip
  // -----------------------------------------------------------------------

  describe('save and load round-trip', () => {
    it('should save and load a session with full fidelity', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1, 'Hola General'));
      session.addTurn(characterTurn(2, 'Buenos dias, companero.'));

      await manager.saveSession(session);
      const loaded = await manager.loadSession(session.id);

      expect(loaded.id).toBe(session.id);
      expect(loaded.characterId).toBe('emiliano-zapata');
      expect(loaded.turns).toHaveLength(2);
      expect(loaded.turns[0].text).toBe('Hola General');
      expect(loaded.turns[1].text).toBe('Buenos dias, companero.');
      expect(loaded.status).toBe('active');
      expect(loaded.created_at).toBe(session.created_at);
    });

    it('should save a completed session and restore its completed_at', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1));
      session.complete();

      await manager.saveSession(session);
      const loaded = await manager.loadSession(session.id);

      expect(loaded.status).toBe('completed');
      expect(loaded.completed_at).toBeDefined();
      expect(loaded.completed_at).toBe(session.completed_at);
    });

    it('should save a paused session and restore it', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1));
      session.pause();

      await manager.saveSession(session);
      const loaded = await manager.loadSession(session.id);

      expect(loaded.status).toBe('paused');
    });

    it('should produce a valid conversation.json file', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1));

      await manager.saveSession(session);

      const filePath = path.join(tmpDir, session.id, 'conversation.json');
      const stat = await fs.promises.stat(filePath);
      expect(stat.isFile()).toBe(true);

      const content = await fs.promises.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(content);
      expect(parsed.id).toBe(session.id);
      expect(parsed.turns).toHaveLength(1);
    });
  });

  // -----------------------------------------------------------------------
  // Atomic save
  // -----------------------------------------------------------------------

  describe('atomic save', () => {
    it('should not leave a .tmp file after successful save', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1));

      await manager.saveSession(session);

      const tmpPath = path.join(tmpDir, session.id, 'conversation.json.tmp');
      await expect(fs.promises.access(tmpPath)).rejects.toThrow();
    });

    it('should write the final file with correct content', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1, 'Test atomic'));

      await manager.saveSession(session);

      const filePath = path.join(tmpDir, session.id, 'conversation.json');
      const content = JSON.parse(await fs.promises.readFile(filePath, 'utf-8'));
      expect(content.turns[0].text).toBe('Test atomic');
    });
  });

  // -----------------------------------------------------------------------
  // Load errors
  // -----------------------------------------------------------------------

  describe('loadSession() errors', () => {
    it('should throw for a non-existent session', async () => {
      await expect(manager.loadSession('nonexistent-123')).rejects.toThrow('Session not found');
    });

    it('should throw for invalid JSON', async () => {
      const sessionId = 'bad-json-session';
      const sessionDir = path.join(tmpDir, sessionId);
      await fs.promises.mkdir(sessionDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(sessionDir, 'conversation.json'),
        'not valid json {{{',
      );

      await expect(manager.loadSession(sessionId)).rejects.toThrow('Invalid JSON');
    });

    it('should throw for JSON that fails schema validation', async () => {
      const sessionId = 'bad-schema-session';
      const sessionDir = path.join(tmpDir, sessionId);
      await fs.promises.mkdir(sessionDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(sessionDir, 'conversation.json'),
        JSON.stringify({ id: '', status: 'unknown' }),
      );

      await expect(manager.loadSession(sessionId)).rejects.toThrow('Session validation failed');
    });
  });

  // -----------------------------------------------------------------------
  // List sessions
  // -----------------------------------------------------------------------

  describe('listSessions()', () => {
    it('should return empty array when no sessions exist', async () => {
      const sessions = await manager.listSessions();
      expect(sessions).toEqual([]);
    });

    it('should return empty array when sessions directory does not exist', async () => {
      const emptyManager = new SessionManager(path.join(tmpDir, 'nonexistent'));
      const sessions = await emptyManager.listSessions();
      expect(sessions).toEqual([]);
    });

    it('should list all sessions sorted newest first', async () => {
      // Create two sessions with different timestamps
      const char = validCharacter();

      const session1 = new ConversationSession(
        'zapata',
        char,
        new Date('2025-01-01T10:00:00Z'),
      );
      session1.addTurn(userTurn(1));
      await manager.saveSession(session1);

      const session2 = new ConversationSession(
        'zapata',
        char,
        new Date('2025-06-15T10:00:00Z'),
      );
      session2.addTurn(userTurn(1));
      await manager.saveSession(session2);

      const sessions = await manager.listSessions();

      expect(sessions).toHaveLength(2);
      // Newest first
      expect(sessions[0].id).toBe(session2.id);
      expect(sessions[1].id).toBe(session1.id);
    });

    it('should filter sessions by character ID', async () => {
      const zapata = validCharacter({ id: 'emiliano-zapata', display_name: 'Zapata' });
      const curie = validCharacter({
        id: 'marie-curie',
        display_name: 'Marie Curie',
        category: 'ciencia',
      });

      const s1 = await manager.createSession('emiliano-zapata', zapata);
      s1.addTurn(userTurn(1));
      await manager.saveSession(s1);

      const s2 = await manager.createSession('marie-curie', curie);
      s2.addTurn(userTurn(1));
      await manager.saveSession(s2);

      const zapataOnly = await manager.listSessions('emiliano-zapata');

      expect(zapataOnly).toHaveLength(1);
      expect(zapataOnly[0].character.id).toBe('emiliano-zapata');
    });

    it('should skip directories without conversation.json', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1));
      await manager.saveSession(session);

      // Create a directory without conversation.json
      await fs.promises.mkdir(path.join(tmpDir, 'orphan-dir'), { recursive: true });

      const sessions = await manager.listSessions();
      expect(sessions).toHaveLength(1);
    });
  });

  // -----------------------------------------------------------------------
  // Summary
  // -----------------------------------------------------------------------

  describe('getSessionSummary()', () => {
    it('should return a SessionInfo for an existing session', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1));
      session.addTurn(characterTurn(2));
      await manager.saveSession(session);

      const summary = await manager.getSessionSummary(session.id);

      expect(summary.id).toBe(session.id);
      expect(summary.message_count).toBe(2);
      expect(summary.character.id).toBe('emiliano-zapata');
      expect(summary.status).toBe('active');
    });
  });

  // -----------------------------------------------------------------------
  // Delete
  // -----------------------------------------------------------------------

  describe('deleteSession()', () => {
    it('should remove the session directory', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1));
      await manager.saveSession(session);

      const sessionDir = path.join(tmpDir, session.id);
      expect((await fs.promises.stat(sessionDir)).isDirectory()).toBe(true);

      await manager.deleteSession(session.id);

      await expect(fs.promises.access(sessionDir)).rejects.toThrow();
    });

    it('should throw when deleting a non-existent session', async () => {
      await expect(manager.deleteSession('nonexistent')).rejects.toThrow('Session not found');
    });

    it('should remove audio files along with the session', async () => {
      const session = await manager.createSession('zapata', validCharacter());
      session.addTurn(userTurn(1));
      await manager.saveSession(session);

      // Create a dummy audio file
      const audioPath = path.join(tmpDir, session.id, 'audio', 'turn-001.wav');
      await fs.promises.writeFile(audioPath, 'fake audio data');

      await manager.deleteSession(session.id);

      const sessionDir = path.join(tmpDir, session.id);
      await expect(fs.promises.access(sessionDir)).rejects.toThrow();
    });
  });
});

// ---------------------------------------------------------------------------
// SessionExporter
// ---------------------------------------------------------------------------

describe('SessionExporter', () => {
  const exporter = new SessionExporter();

  describe('exportSession()', () => {
    it('should produce a valid ConversationExport', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn(userTurn(1, 'Pregunta'));
      session.addTurn(characterTurn(2, 'Respuesta'));

      const exported = exporter.exportSession(session);

      expect(exported.session.id).toBe(session.id);
      expect(exported.conversation).toHaveLength(2);
      expect(exported.conversation[0].text).toBe('Pregunta');
      expect(exported.conversation[1].text).toBe('Respuesta');
    });

    it('should include session info with character summary', () => {
      const session = new ConversationSession('zapata', validCharacter());

      const exported = exporter.exportSession(session);

      expect(exported.session.character.id).toBe('emiliano-zapata');
      expect(exported.session.character.name).toBe('Emiliano Zapata');
      expect(exported.session.character.period).toBe('1879-1919');
    });

    it('should include stubbed insights with empty arrays', () => {
      const session = new ConversationSession('zapata', validCharacter());

      const exported = exporter.exportSession(session);

      expect(exported.insights.topics_discussed).toEqual([]);
      expect(exported.insights.historical_periods_mentioned).toEqual([]);
      expect(exported.insights.key_quotes).toEqual([]);
      expect(exported.insights.facts_learned).toEqual([]);
      expect(exported.insights.context_expansions).toBe(0);
    });

    it('should aggregate tokens from turn metadata', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn(
        characterTurn(1, 'R1', {
          turn: 1,
          speaker: 'emiliano-zapata',
          text: 'R1',
          timestamp: new Date().toISOString(),
          metadata: { tokens: 100, latency_ms: 200, context_expanded: false },
        }),
      );
      session.addTurn(
        characterTurn(2, 'R2', {
          turn: 2,
          speaker: 'emiliano-zapata',
          text: 'R2',
          timestamp: new Date().toISOString(),
          metadata: { tokens: 200, latency_ms: 300, context_expanded: false },
        }),
      );

      const exported = exporter.exportSession(session);

      expect(exported.metadata.total_tokens_used).toBe(300);
    });

    it('should aggregate audio files from turns', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn({
        turn: 1,
        speaker: 'emiliano-zapata',
        text: 'Respuesta',
        timestamp: new Date().toISOString(),
        audio_files: ['audio/turn-001.wav', 'audio/turn-001b.wav'],
      });
      session.addTurn({
        turn: 2,
        speaker: 'emiliano-zapata',
        text: 'Otra respuesta',
        timestamp: new Date().toISOString(),
        audio_files: ['audio/turn-002.wav'],
      });

      const exported = exporter.exportSession(session);

      expect(exported.metadata.audio_files).toEqual([
        'audio/turn-001.wav',
        'audio/turn-001b.wav',
        'audio/turn-002.wav',
      ]);
    });

    it('should aggregate research queries from turn metadata', () => {
      const session = new ConversationSession('zapata', validCharacter());
      session.addTurn({
        turn: 1,
        speaker: 'emiliano-zapata',
        text: 'Respuesta',
        timestamp: new Date().toISOString(),
        metadata: {
          tokens: 50,
          latency_ms: 100,
          context_expanded: true,
          research_sources: ['https://example.com/source1'],
        },
      });

      const exported = exporter.exportSession(session);

      expect(exported.metadata.research_queries).toEqual(['https://example.com/source1']);
    });

    it('should include model_used and export_date in metadata', () => {
      const session = new ConversationSession('zapata', validCharacter());

      const exported = exporter.exportSession(session);

      expect(exported.metadata.model_used).toBeTruthy();
      expect(exported.metadata.export_date).toBeTruthy();
      // export_date should be a valid ISO string
      expect(new Date(exported.metadata.export_date).getTime()).not.toBeNaN();
    });
  });

  describe('generateInsightsStub()', () => {
    it('should return an empty ConversationInsights object', () => {
      const insights = SessionExporter.generateInsightsStub();

      expect(insights).toEqual({
        topics_discussed: [],
        historical_periods_mentioned: [],
        key_quotes: [],
        facts_learned: [],
        context_expansions: 0,
      });
    });
  });
});
