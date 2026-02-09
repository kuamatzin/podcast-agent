# Story 06: Session Management

**ID:** story-06
**Priority:** P0
**Estimated:** 2 hours
**Dependencies:** story-01, story-02, story-05

## Description
Implement the SessionManager for creating, saving, loading, pausing, resuming, listing, and deleting conversation sessions. Includes the session export to JSON format as specified in PRD Section 7.1.

## Objectives
- [ ] Implement Session class that represents an active conversation session
- [ ] Implement SessionManager for CRUD operations on sessions
- [ ] Implement session save/load to filesystem (sessions/ directory)
- [ ] Implement session listing with summary information
- [ ] Implement session export to rich JSON format (PRD Section 7.1)
- [ ] Implement insight generation stub (full implementation in conversation engine)
- [ ] Write unit tests

## Technical Context
- Framework/Library: TypeScript, Node.js fs/promises, date-fns
- NPM Dependencies: date-fns (already installed)
- Project structure: src/core/session/ directory, sessions/ data directory
- External APIs: None

## Files to Create/Modify
- `src/core/session/Session.ts` (CREATE)
- `src/core/session/SessionManager.ts` (CREATE)
- `src/core/session/SessionExporter.ts` (CREATE)
- `src/core/session/index.ts` (CREATE)
- `tests/unit/session.test.ts` (CREATE)

## Implementation Steps

### Step 1: Implement Session class
- [ ] Create Session class with properties: id, characterId, turns, status, created_at, updated_at
- [ ] Generate session ID with format: `{characterId}-{YYYYMMDD}-{HHmmss}` (e.g., "zapata-20250208-143022")
- [ ] Implement `addTurn(turn: ConversationTurn)` to append a conversation turn
- [ ] Implement `getHistory(): Message[]` to return turns as Claude message format
- [ ] Implement `getDurationMinutes()` to calculate session duration
- [ ] Track status transitions: active → paused, active → completed
- Verification: Session correctly generates ID and tracks turns

### Step 2: Implement SessionManager - Create & Save
- [ ] Create SessionManager class that manages sessions/ directory
- [ ] Implement `createSession(characterId: string): Session` to start a new session
- [ ] Implement `saveSession(session: Session)` that writes to:
  - `sessions/{session-id}/conversation.json` - the full export
  - `sessions/{session-id}/audio/` - directory for audio files (created but empty for now)
- [ ] Ensure directories are created if they don't exist
- [ ] Save atomically (write to temp, then rename)
- Verification: Session data persists to disk as valid JSON

### Step 3: Implement SessionManager - Load & Resume
- [ ] Implement `loadSession(sessionId: string): Session` that reads from filesystem
- [ ] Validate loaded JSON against session schema
- [ ] Restore full conversation history from turns
- [ ] Set status back to 'active' when resuming a 'paused' session
- [ ] Implement `getSessionSummary(sessionId: string)` for quick metadata without full load
- Verification: Can save a session, then load and resume it

### Step 4: Implement SessionManager - List & Delete
- [ ] Implement `listSessions(characterId?: string): SessionInfo[]` that:
  - Scans sessions/ directory for all session folders
  - Reads minimal metadata (id, character, status, duration, message_count, topics)
  - Optionally filters by character
  - Sorts by date (newest first)
- [ ] Implement `deleteSession(sessionId: string)` that removes session directory
- Verification: Can list all sessions and filter by character

### Step 5: Implement SessionExporter
- [ ] Create SessionExporter class
- [ ] Implement `exportSession(session: Session): ConversationExport` that creates the full JSON format from PRD Section 7.1
- [ ] Include: session info, conversation turns, insights (stub with empty arrays), metadata
- [ ] Calculate aggregated metadata: total_tokens, research_queries, audio_files, model_used
- [ ] Implement `generateInsightsStub()` - returns empty insights structure to be filled later by ConversationEngine
- Verification: Exported JSON matches PRD Section 7.1 structure

### Step 6: Create barrel export and write tests
- [ ] Create src/core/session/index.ts
- [ ] Write unit tests:
  - Session ID generation format
  - Turn addition and history retrieval
  - Session save and load round-trip
  - Session listing and filtering
  - Export format validation
- Verification: `npm test -- --testPathPattern=session` passes

## Acceptance Criteria
- [ ] Sessions are created with correct ID format (characterId-YYYYMMDD-HHmmss)
- [ ] Sessions can be saved to and loaded from the filesystem
- [ ] Session listing returns summary info for all sessions
- [ ] Session listing can filter by character
- [ ] Paused sessions can be resumed with full history
- [ ] Sessions can be deleted
- [ ] Exported JSON matches PRD Section 7.1 format
- [ ] All unit tests pass

## Validation Steps

### Functional Validation
```bash
# Test session lifecycle
npx ts-node -e "
const { SessionManager } = require('./src/core/session');
const mgr = new SessionManager('./sessions');
async function test() {
  const session = mgr.createSession('emiliano-zapata');
  console.log('Created:', session.id);
  session.addTurn({ turn: 1, speaker: 'zapata', text: 'Hola compañero', timestamp: new Date().toISOString() });
  await mgr.saveSession(session);
  const loaded = await mgr.loadSession(session.id);
  console.log('Loaded:', loaded.id, 'turns:', loaded.turns.length);
  const list = await mgr.listSessions();
  console.log('Sessions:', list.length);
}
test();
"
```

### Structure Validation
```bash
ls src/core/session/Session.ts src/core/session/SessionManager.ts src/core/session/SessionExporter.ts src/core/session/index.ts
```

### Unit Tests
```bash
npm test -- --testPathPattern=session
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "date-fns"`
- `context7 query-docs "/date-fns/date-fns" "format date"`

## Important Notes
- Session IDs use the character ID slug (e.g., "emiliano-zapata") not the display name
- The conversation.json file IS the export file - same file serves both as session save and export
- Audio files are stored in sessions/{id}/audio/ directory (paths are relative in JSON)
- When resuming, the full message history must be loadable to pass to Claude API
- The insights section will be populated by ConversationEngine at /terminar time - for now use stubs

## Identified Risks
- **Risk:** File system race conditions if same session saved concurrently
  - **Mitigation:** Use atomic writes (write to .tmp, rename)
- **Risk:** Large session files (many turns) slow to load
  - **Mitigation:** Sessions are for personal use, unlikely to exceed reasonable size

## Next Story
After completing this story, proceed with: **Story 07: CLI Interface**
