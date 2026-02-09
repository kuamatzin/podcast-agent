# Story 03: Character System Core

**ID:** story-03
**Priority:** P0
**Estimated:** 2.5 hours
**Dependencies:** story-01, story-02

## Description
Implement the Character class, CharacterManager (load, list, validate), and CharacterValidator. This enables loading character data from the filesystem and building system prompts for conversations.

## Objectives
- [ ] Implement Character class that loads and holds character data
- [ ] Implement CharacterManager for loading, listing, and managing characters
- [ ] Implement CharacterValidator for validating character context sufficiency
- [ ] Build system prompt from personality config and context files
- [ ] Write unit tests for character loading and validation

## Technical Context
- Framework/Library: TypeScript 5.0+, Zod 3.22+, Node.js fs/promises
- NPM Dependencies: zod (for JSON validation)
- Project structure: src/core/character/ directory
- External APIs: None

## Files to Create/Modify
- `src/core/character/Character.ts` (CREATE)
- `src/core/character/CharacterManager.ts` (CREATE)
- `src/core/character/CharacterValidator.ts` (CREATE)
- `src/core/character/index.ts` (CREATE)
- `tests/unit/character.test.ts` (CREATE)

## Implementation Steps

### Step 1: Implement Character class
- [ ] Create Character class that takes a character directory path
- [ ] Load metadata.json and validate with Zod schema
- [ ] Load personality.json and validate with Zod schema
- [ ] Load voice_config.json and validate with Zod schema
- [ ] Implement `loadAllContext()` method that reads all .md files from context/ directory recursively
- [ ] Concatenate context files into a single string, organized by subfolder
- [ ] Expose display_name, metadata, personality, voiceConfig, contextFiles as properties
- Verification: Can instantiate Character with a valid character directory

### Step 2: Implement CharacterManager
- [ ] Create CharacterManager class that takes the characters/ root directory path
- [ ] Implement `listCharacters()` that scans directories and returns metadata summary for each
- [ ] Implement `loadCharacter(characterId: string)` that creates and returns a Character instance
- [ ] Implement `characterExists(characterId: string)` check
- [ ] Handle missing or malformed character directories gracefully
- Verification: CharacterManager can list and load characters from filesystem

### Step 3: Implement CharacterValidator
- [ ] Create CharacterValidator class
- [ ] Implement `validateContext(character: Character)` that checks:
  - Minimum 3000 words of context
  - Required sections exist (biography, achievements, personality traits)
  - Metadata has valid date ranges
  - Personality config has system_prompt_template
- [ ] Return validation result with specific errors
- Verification: Validator rejects insufficient context, accepts valid characters

### Step 4: Implement system prompt builder
- [ ] In Character class, implement `buildSystemPrompt(expandedContext?: string)` method
- [ ] Compose system prompt from personality.system_prompt_template + all context files
- [ ] Add standard instructions (first person, authentic language, no "files" mentions, etc.)
- [ ] Optionally append expanded context from research
- [ ] Match format from PRD Section FR-2.3 (ConversationEngine.buildSystemPrompt)
- Verification: Generated system prompt includes character context and instructions

### Step 5: Create barrel export
- [ ] Create src/core/character/index.ts exporting Character, CharacterManager, CharacterValidator
- Verification: Imports work from `@/core/character`

### Step 6: Write unit tests
- [ ] Create test fixtures: minimal valid character directory with metadata.json, personality.json, voice_config.json, and context .md files
- [ ] Test Character loading from valid directory
- [ ] Test Character fails gracefully on missing files
- [ ] Test CharacterManager lists characters
- [ ] Test CharacterValidator accepts/rejects appropriately
- [ ] Test system prompt builder output
- Verification: `npm test -- --testPathPattern=character` passes

## Acceptance Criteria
- [ ] Character class loads all JSON configs and context markdown files
- [ ] CharacterManager can list all available characters with summary info
- [ ] CharacterManager can load a specific character by ID
- [ ] CharacterValidator checks minimum 3000 words and required sections
- [ ] System prompt builder produces correct format per PRD
- [ ] All unit tests pass
- [ ] Error handling for missing/invalid files is graceful

## Validation Steps

### Functional Validation
```bash
# Run a quick smoke test
npx ts-node -e "
const { CharacterManager } = require('./src/core/character');
const mgr = new CharacterManager('./characters');
mgr.listCharacters().then(chars => console.log('Characters found:', chars.length));
"
```

### Structure Validation
```bash
ls src/core/character/Character.ts src/core/character/CharacterManager.ts src/core/character/CharacterValidator.ts src/core/character/index.ts
```

### Unit Tests
```bash
npm test -- --testPathPattern=character
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "zod"`
- `context7 query-docs "/colinhacks/zod" "parse and safeParse"`

## Important Notes
- Character directories follow the structure from PRD FR-1.1: characters/{id}/context/{category}/*.md
- The system prompt template in personality.json is a base string that gets combined with context at runtime
- Context files should be read recursively from all subdirectories under context/
- File reading should be async using fs/promises

## Identified Risks
- **Risk:** Character context files could be very large (exceeding memory)
  - **Mitigation:** Log total word count, warn if approaching Claude's 200k token limit
- **Risk:** File system operations could fail silently
  - **Mitigation:** Validate file existence before reading, use try/catch with meaningful errors

## Next Story
After completing this story, proceed with: **Story 04: Base Character Data**
