import type { CharacterMetadata } from '../../types/character.types';
import type {
  Session as SessionData,
  SessionStatus,
  SessionInfo,
} from '../../types/session.types';
import type { ConversationTurn, Message } from '../../types/conversation.types';

// ---------------------------------------------------------------------------
// Session ID generation
// ---------------------------------------------------------------------------

/**
 * Generates a session ID with the format: {characterId}-{YYYYMMDD}-{HHmmss}
 * Example: "emiliano-zapata-20250208-143022"
 */
function generateSessionId(characterId: string, now: Date = new Date()): string {
  const yyyy = now.getFullYear().toString();
  const mm = (now.getMonth() + 1).toString().padStart(2, '0');
  const dd = now.getDate().toString().padStart(2, '0');
  const hh = now.getHours().toString().padStart(2, '0');
  const min = now.getMinutes().toString().padStart(2, '0');
  const ss = now.getSeconds().toString().padStart(2, '0');

  return `${characterId}-${yyyy}${mm}${dd}-${hh}${min}${ss}`;
}

// ---------------------------------------------------------------------------
// ConversationSession class
// ---------------------------------------------------------------------------

/**
 * Manages a single conversation session with a historical character.
 *
 * Named `ConversationSession` to avoid conflict with the `Session` interface
 * from session.types.ts.
 */
export class ConversationSession {
  readonly id: string;
  readonly characterId: string;
  readonly character: CharacterMetadata;
  private _turns: ConversationTurn[];
  private _status: SessionStatus;
  readonly created_at: string;
  private _updated_at: string;
  private _completed_at?: string;

  constructor(characterId: string, character: CharacterMetadata, now?: Date) {
    const timestamp = now ?? new Date();
    this.id = generateSessionId(characterId, timestamp);
    this.characterId = characterId;
    this.character = character;
    this._turns = [];
    this._status = 'active';
    this.created_at = timestamp.toISOString();
    this._updated_at = timestamp.toISOString();
  }

  // -----------------------------------------------------------------------
  // Accessors
  // -----------------------------------------------------------------------

  get turns(): ConversationTurn[] {
    return [...this._turns];
  }

  get status(): SessionStatus {
    return this._status;
  }

  get updated_at(): string {
    return this._updated_at;
  }

  get completed_at(): string | undefined {
    return this._completed_at;
  }

  // -----------------------------------------------------------------------
  // Turn management
  // -----------------------------------------------------------------------

  /** Appends a conversation turn and updates the session timestamp. */
  addTurn(turn: ConversationTurn): void {
    this._turns.push(turn);
    this._updated_at = new Date().toISOString();
  }

  /**
   * Returns turns as Claude message format (role/content pairs).
   * Speaker 'user' maps to role 'user', everything else to 'assistant'.
   */
  getHistory(): Message[] {
    return this._turns.map((t) => ({
      role: (t.speaker === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: t.text,
    }));
  }

  // -----------------------------------------------------------------------
  // Duration
  // -----------------------------------------------------------------------

  /** Calculates session duration in minutes from created_at to now or completed_at. */
  getDurationMinutes(): number {
    const start = new Date(this.created_at).getTime();
    const end = this._completed_at
      ? new Date(this._completed_at).getTime()
      : Date.now();
    return Math.round((end - start) / 60_000);
  }

  // -----------------------------------------------------------------------
  // Status transitions
  // -----------------------------------------------------------------------

  /** Pauses an active session. Throws if the session is not active. */
  pause(): void {
    if (this._status !== 'active') {
      throw new Error(`Cannot pause session with status "${this._status}". Session must be active.`);
    }
    this._status = 'paused';
    this._updated_at = new Date().toISOString();
  }

  /** Resumes a paused session. Throws if the session is not paused. */
  resume(): void {
    if (this._status !== 'paused') {
      throw new Error(
        `Cannot resume session with status "${this._status}". Session must be paused.`,
      );
    }
    this._status = 'active';
    this._updated_at = new Date().toISOString();
  }

  /** Completes an active session. Throws if the session is not active. */
  complete(): void {
    if (this._status !== 'active') {
      throw new Error(
        `Cannot complete session with status "${this._status}". Session must be active.`,
      );
    }
    this._status = 'completed';
    const now = new Date().toISOString();
    this._completed_at = now;
    this._updated_at = now;
  }

  // -----------------------------------------------------------------------
  // Serialisation helpers
  // -----------------------------------------------------------------------

  /** Returns a summary of the session for listing views. */
  toSessionInfo(): SessionInfo {
    return {
      id: this.id,
      character: {
        id: this.character.id,
        name: this.character.display_name,
        period: `${this.character.birth_year}-${this.character.death_year}`,
        category: this.character.category,
      },
      duration_minutes: this.getDurationMinutes(),
      message_count: this._turns.length,
      start_time: this.created_at,
      end_time: this._completed_at,
      status: this._status,
    };
  }

  /** Serialises the session to a plain object matching the Session interface. */
  toJSON(): SessionData {
    return {
      id: this.id,
      character: this.character,
      turns: this._turns,
      status: this._status,
      created_at: this.created_at,
      updated_at: this._updated_at,
      completed_at: this._completed_at,
    };
  }

  // -----------------------------------------------------------------------
  // Restoration from persisted data
  // -----------------------------------------------------------------------

  /**
   * Restores a ConversationSession from a persisted SessionData object.
   * This is the inverse of `toJSON()`.
   */
  static fromData(data: SessionData): ConversationSession {
    const session = Object.create(ConversationSession.prototype) as ConversationSession;

    // Use Object.defineProperty for readonly properties
    Object.defineProperty(session, 'id', { value: data.id, writable: false, enumerable: true });
    Object.defineProperty(session, 'characterId', {
      value: data.character.id,
      writable: false,
      enumerable: true,
    });
    Object.defineProperty(session, 'character', {
      value: data.character,
      writable: false,
      enumerable: true,
    });
    Object.defineProperty(session, 'created_at', {
      value: data.created_at,
      writable: false,
      enumerable: true,
    });

    // Restore mutable private fields
    session._turns = data.turns;
    session._status = data.status;
    session._updated_at = data.updated_at;
    session._completed_at = data.completed_at;

    return session;
  }
}
