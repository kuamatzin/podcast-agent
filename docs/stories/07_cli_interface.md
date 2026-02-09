# Story 07: CLI Interface (Text-Only MVP)

**ID:** story-07
**Priority:** P0
**Estimated:** 3 hours
**Dependencies:** story-03, story-04, story-05, story-06

## Description
Build the interactive CLI interface that ties all Phase 1 components together: character selection, conversation loop with streaming, in-conversation commands (/pausar, /terminar, /ayuda), session management commands (--session, --list, --delete), and the full user experience flow from PRD Section 6.

## Objectives
- [ ] Implement CLI entry point with Commander.js for argument parsing
- [ ] Implement character selector UI with inquirer
- [ ] Implement main conversation loop with streaming text display
- [ ] Implement in-conversation commands (/pausar, /terminar, /ayuda, /info, /contexto)
- [ ] Implement --session flag for resuming conversations
- [ ] Implement --list flag for listing previous conversations
- [ ] Implement --delete flag for deleting conversations
- [ ] Implement --no-audio flag (stub for Phase 2)
- [ ] Implement conversation summary on /terminar
- [ ] Handle Ctrl+C and Ctrl+D gracefully

## Technical Context
- Framework/Library: Commander.js 12+, Inquirer 9+, Chalk 4.x, Ora 5.x
- NPM Dependencies: commander, inquirer, chalk, ora (all installed)
- Project structure: src/cli/ directory
- External APIs: Claude API (via ConversationEngine)

## Files to Create/Modify
- `src/cli/index.ts` (CREATE)
- `src/cli/commands.ts` (CREATE)
- `src/cli/ui.ts` (CREATE)
- `src/cli/conversationLoop.ts` (CREATE)

## Implementation Steps

### Step 1: Create terminal UI helpers
- [ ] Create src/cli/ui.ts with chalk-based display functions:
  - `displayHeader()` - show app title with ASCII art/box
  - `displayCharacterList(characters)` - formatted character table
  - `displaySeparator()` - horizontal line divider
  - `displayCharacterMessage(name, text)` - styled character response
  - `displayUserPrompt()` - "Tú: " prompt
  - `displaySessionSummary(summary)` - end-of-session stats display
  - `displaySessionList(sessions)` - list previous sessions
  - `displayResumeSummary(session)` - show info when resuming
  - `displayError(message)` - styled error message
  - `displaySubtle(message)` - gray subtle text for indicators
  - `displayCommands()` - show available in-conversation commands
- Verification: UI functions produce correctly styled terminal output

### Step 2: Implement CLI entry point with Commander
- [ ] Create src/cli/index.ts as the main entry point
- [ ] Configure Commander with:
  - `--session <id>` - resume a specific session
  - `--list` - list all saved conversations
  - `--delete <id>` - delete a conversation
  - `--no-audio` - disable audio (flag stored for Phase 2)
  - `--character-info <id>` - show character information
  - `--debug` - enable verbose logging
- [ ] Parse arguments and route to appropriate handler
- [ ] If no arguments, start main interactive flow
- Verification: `ts-node src/cli/index.ts --help` shows all options

### Step 3: Implement character selector
- [ ] Create character selection flow:
  1. Load all characters via CharacterManager
  2. Display numbered list with name, category, period
  3. Show "+" option for adding new character (stub - "Coming soon" message)
  4. Show "Ver conversaciones anteriores" option
  5. Use inquirer for selection
  6. Load selected character
  7. Display "Cargando contexto de {name}..." with ora spinner
- Verification: Can select a character from the list

### Step 4: Implement conversation loop
- [ ] Create src/cli/conversationLoop.ts with main conversation loop:
  1. Create new Session via SessionManager
  2. Start conversation (get character intro via ConversationEngine)
  3. Display intro message with streaming effect
  4. Enter loop:
     a. Show "Tú: " prompt (readline or inquirer)
     b. Check for commands (/pausar, /terminar, /ayuda, etc.)
     c. If regular message: send to ConversationEngine
     d. Display streaming response word-by-word to terminal
     e. Save turn to session
     f. Repeat
  5. Auto-save session periodically (every 5 turns)
- [ ] Handle empty input (ignore)
- [ ] Handle very long input gracefully
- Verification: Full conversation loop works with streaming text

### Step 5: Implement in-conversation commands
- [ ] `/pausar` - Save session with 'paused' status, display session ID, return to character selector
- [ ] `/terminar` or Ctrl+D - Generate insights (via Claude), display summary, save as 'completed', return to selector
- [ ] `/ayuda` - Display available commands
- [ ] `/info` - Show current character info (name, period, category, context words loaded)
- [ ] `/contexto` - Show which context files are loaded and total word count
- [ ] `/research` - Show "No research queries yet" (stub for Phase 3)
- [ ] `/audio off` and `/audio on` - Toggle audio flag (stub for Phase 2)
- [ ] Ctrl+C - Show confirmation "¿Salir sin guardar? [S/n]", if yes exit, if no continue
- Verification: All commands work correctly within conversation

### Step 6: Implement --list handler
- [ ] When --list is passed, use SessionManager to list all sessions
- [ ] Group sessions by character name
- [ ] Display: session ID, status (Completada/Pausada), duration, message count, topics
- [ ] Match format from PRD US-3.4
- [ ] Show "Usar --session=ID para retomar"
- Verification: `ts-node src/cli/index.ts --list` shows formatted session list

### Step 7: Implement --session handler (resume)
- [ ] When --session=<id> is passed, load session via SessionManager
- [ ] Display resume summary (PRD US-3.2): character name, start time, duration, topics, last message
- [ ] Restore conversation history in ConversationEngine
- [ ] Enter normal conversation loop
- Verification: Can resume a previously paused conversation

### Step 8: Implement conversation finalization
- [ ] On /terminar, call Claude to generate insights from conversation:
  - topics_discussed
  - facts_learned
  - key_quotes
  - historical_periods_mentioned
- [ ] Display summary matching PRD US-3.3 format
- [ ] Show files saved location
- [ ] Show character-appropriate farewell (e.g., "¡Tierra y Libertad, compañero!" for Zapata)
- [ ] Return to character selector (or exit if user chooses)
- Verification: Summary displays all expected information

## Acceptance Criteria
- [ ] App starts with `npm run dev` and shows character selection menu
- [ ] Characters display with name, category, and period
- [ ] Selecting a character starts a conversation with an authentic introduction
- [ ] User can type messages and receive streaming text responses
- [ ] All in-conversation commands work (/pausar, /terminar, /ayuda, /info, /contexto)
- [ ] /pausar saves session and shows resumption instructions
- [ ] /terminar generates summary with topics, quotes, facts learned
- [ ] --list shows all saved conversations grouped by character
- [ ] --session=ID resumes a paused conversation with full context
- [ ] --delete=ID removes a saved conversation
- [ ] Ctrl+C prompts for confirmation before exiting
- [ ] --no-audio flag is accepted (functional in Phase 2)
- [ ] Streaming text appears word-by-word in the terminal

## Validation Steps

### Functional Validation
```bash
# Start the app
npm run dev

# List sessions
npx ts-node src/cli/index.ts --list

# Start with no-audio
npx ts-node src/cli/index.ts --no-audio
```

### Structure Validation
```bash
ls src/cli/index.ts src/cli/commands.ts src/cli/ui.ts src/cli/conversationLoop.ts
```

### Unit Tests
```bash
npm test -- --testPathPattern=cli
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "commander"`
- `context7 query-docs "/tj/commander.js" "option parsing and commands"`
- `context7 resolve-library-id "inquirer"`
- `context7 query-docs "/SBoudrias/Inquirer.js" "list prompt select"`
- `context7 resolve-library-id "chalk"`
- `context7 query-docs "/chalk/chalk" "colors and styling"`
- `context7 resolve-library-id "ora"`
- `context7 query-docs "/sindresorhus/ora" "spinner usage"`

## Important Notes
- Use chalk@4 and ora@5 for CommonJS compatibility (not v5/v8 which are ESM-only)
- The streaming display should write characters to stdout without newlines until sentence ends
- readline interface should handle multi-line responses correctly
- Auto-save every 5 turns prevents data loss on crash
- The insight generation at /terminar uses a separate Claude call with Sonnet for speed
- Keep the UI clean and match the PRD Section 6.1 formatting exactly

## Identified Risks
- **Risk:** readline and inquirer conflicting for input handling
  - **Mitigation:** Use readline for conversation loop, inquirer only for menus
- **Risk:** Streaming display flickering or misaligned
  - **Mitigation:** Use process.stdout.write() for character-by-character, console.log for full lines
- **Risk:** Ctrl+C handler interfering with normal readline behavior
  - **Mitigation:** Register SIGINT handler carefully, test edge cases

## Next Story
After completing this story, proceed with: **Story 08: TTS Local Setup (Coqui XTTS v2)**
