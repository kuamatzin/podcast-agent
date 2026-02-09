import fs from 'fs';
import path from 'path';
import type { CharacterMetadata } from '../../types/character.types';
import type { SessionInfo } from '../../types/session.types';
import { SessionSchema } from '../../types/session.types';
import { ensureDirectory, fileExists } from '../../utils/fileSystem';
import { logger } from '../../utils/logger';
import { getProjectRoot } from '../../utils/fileSystem';
import { ConversationSession } from './Session';

// ---------------------------------------------------------------------------
// SessionManager
// ---------------------------------------------------------------------------

/**
 * CRUD operations for conversation sessions on the filesystem.
 *
 * Each session is stored in its own directory:
 *   sessions/{session-id}/conversation.json
 *   sessions/{session-id}/audio/
 */
export class SessionManager {
  private readonly sessionsDir: string;

  constructor(sessionsDir?: string) {
    this.sessionsDir = sessionsDir ?? path.join(getProjectRoot(), 'sessions');
  }

  // -----------------------------------------------------------------------
  // Create
  // -----------------------------------------------------------------------

  /** Creates a new conversation session and prepares its directory. */
  async createSession(
    characterId: string,
    character: CharacterMetadata,
  ): Promise<ConversationSession> {
    const session = new ConversationSession(characterId, character);

    // Ensure session directory and audio subdirectory exist
    const sessionDir = path.join(this.sessionsDir, session.id);
    await ensureDirectory(sessionDir);
    await ensureDirectory(path.join(sessionDir, 'audio'));

    logger.info(`Session created: ${session.id}`);
    return session;
  }

  // -----------------------------------------------------------------------
  // Save (atomic write)
  // -----------------------------------------------------------------------

  /** Persists a session to conversation.json using atomic write (tmp + rename). */
  async saveSession(session: ConversationSession): Promise<void> {
    const sessionDir = path.join(this.sessionsDir, session.id);
    await ensureDirectory(sessionDir);
    await ensureDirectory(path.join(sessionDir, 'audio'));

    const filePath = path.join(sessionDir, 'conversation.json');
    const tmpPath = filePath + '.tmp';

    const content = JSON.stringify(session.toJSON(), null, 2) + '\n';

    // Write to a temporary file, then rename for atomicity
    await fs.promises.writeFile(tmpPath, content, 'utf-8');
    await fs.promises.rename(tmpPath, filePath);

    logger.debug(`Session saved: ${session.id}`);
  }

  // -----------------------------------------------------------------------
  // Load
  // -----------------------------------------------------------------------

  /** Loads a session from the filesystem and validates its JSON. */
  async loadSession(sessionId: string): Promise<ConversationSession> {
    const filePath = path.join(this.sessionsDir, sessionId, 'conversation.json');

    if (!(await fileExists(filePath))) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const raw = await fs.promises.readFile(filePath, 'utf-8');
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(`Invalid JSON in session file: ${sessionId}`);
    }

    const result = SessionSchema.safeParse(parsed);
    if (!result.success) {
      const issues = result.error.issues.map((i) => i.message).join(', ');
      throw new Error(`Session validation failed for ${sessionId}: ${issues}`);
    }

    logger.debug(`Session loaded: ${sessionId}`);
    return ConversationSession.fromData(result.data);
  }

  // -----------------------------------------------------------------------
  // Summary
  // -----------------------------------------------------------------------

  /** Reads minimal metadata for a session without loading full turn data. */
  async getSessionSummary(sessionId: string): Promise<SessionInfo> {
    const session = await this.loadSession(sessionId);
    return session.toSessionInfo();
  }

  // -----------------------------------------------------------------------
  // List
  // -----------------------------------------------------------------------

  /**
   * Scans the sessions directory and returns summaries sorted newest first.
   * Optionally filters by character ID.
   */
  async listSessions(characterId?: string): Promise<SessionInfo[]> {
    if (!(await fileExists(this.sessionsDir))) {
      return [];
    }

    const entries = await fs.promises.readdir(this.sessionsDir, { withFileTypes: true });
    const dirs = entries.filter((e) => e.isDirectory());

    const summaries: SessionInfo[] = [];

    for (const dir of dirs) {
      const conversationPath = path.join(this.sessionsDir, dir.name, 'conversation.json');
      if (!(await fileExists(conversationPath))) {
        continue;
      }

      try {
        const session = await this.loadSession(dir.name);
        const info = session.toSessionInfo();

        if (characterId && info.character.id !== characterId) {
          continue;
        }

        summaries.push(info);
      } catch (error) {
        logger.warn(`Skipping invalid session directory: ${dir.name}`, error);
      }
    }

    // Sort newest first by start_time
    summaries.sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());

    return summaries;
  }

  // -----------------------------------------------------------------------
  // Delete
  // -----------------------------------------------------------------------

  /** Removes a session directory and all its contents. */
  async deleteSession(sessionId: string): Promise<void> {
    const sessionDir = path.join(this.sessionsDir, sessionId);

    if (!(await fileExists(sessionDir))) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    await fs.promises.rm(sessionDir, { recursive: true, force: true });
    logger.info(`Session deleted: ${sessionId}`);
  }
}
