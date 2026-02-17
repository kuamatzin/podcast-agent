import { ConversationEngine } from '@/core/conversation/ConversationEngine';
import { ClaudeClient } from '@/services/claude/ClaudeClient';
import { Character } from '@/core/character/Character';

interface EngineEntry {
  engine: ConversationEngine;
  character: Character;
  lastAccess: number;
}

// Use globalThis to persist across hot reloads in dev
const globalStore = globalThis as typeof globalThis & {
  __engineStore?: Map<string, EngineEntry>;
};

if (!globalStore.__engineStore) {
  globalStore.__engineStore = new Map();
}

const store = globalStore.__engineStore;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

export function getEngine(sessionId: string): EngineEntry | undefined {
  const entry = store.get(sessionId);
  if (entry) {
    entry.lastAccess = Date.now();
  }
  return entry;
}

export function createEngine(sessionId: string, character: Character): ConversationEngine {
  const client = new ClaudeClient();
  const engine = new ConversationEngine(client);
  store.set(sessionId, { engine, character, lastAccess: Date.now() });
  return engine;
}

export function removeEngine(sessionId: string): void {
  store.delete(sessionId);
}

// Clean up stale entries periodically
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [id, entry] of store) {
      if (now - entry.lastAccess > CLEANUP_INTERVAL_MS) {
        store.delete(id);
      }
    }
  }, CLEANUP_INTERVAL_MS);
}
