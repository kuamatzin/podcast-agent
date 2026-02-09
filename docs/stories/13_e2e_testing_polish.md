# Story 13: End-to-End Testing & Polish

**ID:** story-13
**Priority:** P1
**Estimated:** 2.5 hours
**Dependencies:** story-07, story-09, story-11, story-12

## Description
Perform comprehensive end-to-end testing of all integrated features, fix integration bugs, optimize performance, improve error handling, and polish the user experience. Ensure all acceptance criteria from the PRD are met.

## Objectives
- [ ] Write E2E tests covering main user flows
- [ ] Fix integration bugs discovered during testing
- [ ] Optimize streaming performance and latency
- [ ] Improve error messages and edge case handling
- [ ] Verify conversation export JSON matches PRD Section 7.1 exactly
- [ ] Verify all CLI commands and flags work correctly
- [ ] Add final UX polish (formatting, colors, messages)
- [ ] Create README.md with setup and usage instructions

## Technical Context
- Framework/Library: Jest (E2E tests), all project dependencies
- NPM Dependencies: Already installed
- Project structure: tests/e2e/, all src/ directories
- External APIs: Claude API, Brave Search API, local TTS server

## Files to Create/Modify
- `tests/e2e/full-conversation.test.ts` (CREATE)
- `tests/e2e/session-lifecycle.test.ts` (CREATE)
- `tests/e2e/character-creation.test.ts` (CREATE)
- `README.md` (CREATE)
- Various src/ files (MODIFY - bug fixes and polish)

## Implementation Steps

### Step 1: E2E test - Full conversation flow
- [ ] Write test that:
  1. Starts a conversation with Emiliano Zapata
  2. Receives character introduction
  3. Sends a message about Plan de Ayala
  4. Verifies streaming response arrives
  5. Sends a follow-up question
  6. Verifies conversation context is maintained
  7. Sends /terminar command
  8. Verifies summary is generated
  9. Verifies session is saved to filesystem
  10. Verifies conversation.json matches PRD Section 7.1 format
- Verification: Full conversation E2E test passes

### Step 2: E2E test - Session lifecycle
- [ ] Write test that:
  1. Creates a session with a character
  2. Has 3 exchanges
  3. Executes /pausar
  4. Verifies session saved with 'paused' status
  5. Loads session via --session=ID
  6. Verifies conversation history is restored
  7. Has 2 more exchanges
  8. Executes /terminar
  9. Verifies final session has all turns
  10. Lists sessions via --list
  11. Verifies the session appears
  12. Deletes session via --delete=ID
  13. Verifies session is removed
- Verification: Full session lifecycle E2E test passes

### Step 3: E2E test - Anachronism detection
- [ ] Write test that:
  1. Starts conversation with Zapata
  2. Asks "¿Qué opinas de la Segunda Guerra Mundial?"
  3. Verifies character responds with confusion
  4. Verifies educational note mentions Zapata died in 1919
  5. Tests with other anachronistic references (internet, TV)
- Verification: Anachronism detection works correctly in conversation

### Step 4: E2E test - Context expansion
- [ ] Write test that:
  1. Starts conversation with Zapata
  2. Asks about a specific topic likely NOT in base context
  3. Verifies research indicator appears
  4. Verifies response includes relevant expanded information
  5. Checks research cache was populated
  6. Asks same topic again, verifies cache is used (no indicator)
- Verification: Context expansion E2E test passes

### Step 5: Fix integration bugs
- [ ] Run all E2E tests and catalog failures
- [ ] Fix each integration bug:
  - Token counting accuracy
  - Stream processing edge cases (incomplete sentences)
  - Session save/load round-trip data integrity
  - CLI command edge cases (invalid session IDs, etc.)
  - Audio file reference paths in JSON export
  - Character loading error handling
- Verification: All E2E tests pass after fixes

### Step 6: Performance optimization
- [ ] Measure and optimize:
  - First word latency (target: <1 sec)
  - Full response time (target: <5 sec text-only, <15 sec with audio)
  - Research expansion time (target: <5 sec)
  - Character load time (target: <2 sec)
  - Session save/load time
- [ ] Add timing logs for key operations
- [ ] Optimize hot paths (context loading, prompt building)
- Verification: All latency targets met

### Step 7: UX polish
- [ ] Verify all terminal output matches PRD Section 6.1 formatting
- [ ] Ensure consistent use of chalk colors:
  - Character names: bold
  - Character text: default
  - User prompt: cyan or green
  - Errors: red
  - Subtle indicators: gray
  - Commands: yellow
- [ ] Verify spinner (ora) shows during loading operations
- [ ] Test terminal width handling (narrow terminals)
- [ ] Verify proper cleanup on exit (no orphan processes)
- Verification: UI matches PRD mockups exactly

### Step 8: Create README.md
- [ ] Write README with:
  - Project description
  - Prerequisites (Node 20+, Python 3.10+, ffmpeg, GPU optional)
  - Installation steps (npm install, TTS server setup)
  - Environment configuration (.env setup)
  - Quick start guide
  - Available CLI commands and flags
  - Character management
  - Architecture overview
  - Troubleshooting common issues
- Verification: New user can follow README to set up and run the project

## Acceptance Criteria
- [ ] All E2E tests pass
- [ ] All unit tests still pass (no regressions)
- [ ] Full conversation flow works end-to-end without errors
- [ ] Session pause/resume works correctly
- [ ] Anachronism detection works for all 3 characters
- [ ] Context expansion triggers and provides relevant information
- [ ] Conversation export JSON matches PRD Section 7.1
- [ ] All CLI flags work (--session, --list, --delete, --no-audio, --debug)
- [ ] All in-conversation commands work (/pausar, /terminar, /ayuda, /info, /contexto, /research)
- [ ] Error handling covers all edge cases gracefully
- [ ] Performance meets PRD targets
- [ ] README enables standalone setup
- [ ] No orphan processes on exit

## Validation Steps

### Functional Validation
```bash
# Run full E2E test suite
npm test -- --testPathPattern=e2e

# Manual smoke test: full conversation
npm run dev

# Manual smoke test: session lifecycle
npx ts-node src/cli/index.ts
# Have a conversation, /pausar, then resume with --session=ID

# Manual smoke test: character creation
npm run dev
# Select "+", create Frida Kahlo
```

### Structure Validation
```bash
# Verify all test files exist
ls tests/e2e/full-conversation.test.ts tests/e2e/session-lifecycle.test.ts tests/e2e/character-creation.test.ts

# Verify README exists
ls README.md
```

### Unit Tests
```bash
# Run all tests
npm test
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "jest"`
- `context7 query-docs "/jestjs/jest" "async testing timeouts"`

## Important Notes
- E2E tests that call Claude API should use shorter interactions to save tokens
- Consider using a test helper that mocks Claude for some E2E tests
- Audio E2E tests may need to be skipped in CI (no TTS server/audio device)
- The README should be in English (developer documentation) even though the app is in Spanish
- Ensure all process.exit() calls properly clean up resources
- Test with both --no-audio and with-audio modes

## Identified Risks
- **Risk:** E2E tests are slow due to API calls
  - **Mitigation:** Use mocks for most tests, run real API tests only in integration suite
- **Risk:** Flaky tests due to network/API variability
  - **Mitigation:** Use retries for network-dependent tests, mock where possible
- **Risk:** Edge cases in stream processing not covered
  - **Mitigation:** Test with various response lengths, unicode, special characters

## Next Story
This is the final story. After completing this story, the system is ready for use!
