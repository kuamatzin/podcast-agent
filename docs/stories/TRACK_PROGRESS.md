# Story Progress Tracking - Sistema de Conversaciones Históricas Interactivas

**Last Updated:** 2026-02-08
**Total Stories:** 13
**Completed:** 7
**In Progress:** 0
**Blocked:** 0
**Not Started:** 6

## Story Status

| # | Story | Status | Dependencies | Started | Completed |
|---|-------|--------|--------------|---------|-----------|
| 01 | Project Setup & Infrastructure | 🟢 Completed | - | 2026-02-08 | 2026-02-08 |
| 02 | TypeScript Type Definitions | 🟢 Completed | 01 | 2026-02-08 | 2026-02-08 |
| 03 | Character System Core | 🟢 Completed | 01, 02 | 2026-02-08 | 2026-02-08 |
| 04 | Base Character Data (Zapata, Curie, Tesla) | 🟢 Completed | 02, 03 | 2026-02-08 | 2026-02-08 |
| 05 | Claude API Integration & Conversation Engine | 🟢 Completed | 01, 02, 03 | 2026-02-08 | 2026-02-08 |
| 06 | Session Management | 🔴 Not Started | 01, 02, 05 | - | - |
| 07 | CLI Interface (Text-Only MVP) | 🔴 Not Started | 03, 04, 05, 06 | - | - |
| 08 | TTS Local Setup (Coqui XTTS v2) | 🟢 Completed | 01, 02 | 2026-02-08 | 2026-02-08 |
| 09 | Audio Streaming Pipeline & Integration | 🔴 Not Started | 05, 07, 08 | - | - |
| 10 | Web Search & Content Extraction | 🟢 Completed | 01, 02 | 2026-02-08 | 2026-02-08 |
| 11 | Context Expansion System | 🔴 Not Started | 05, 10 | - | - |
| 12 | Character Auto-Creator | 🔴 Not Started | 03, 10 | - | - |
| 13 | End-to-End Testing & Polish | 🔴 Not Started | 07, 09, 11, 12 | - | - |

**Legend:**
- 🟢 Completed
- 🟡 In Progress
- 🔴 Not Started
- 🟠 Blocked

## Phase Milestones

| Phase | Stories | Target | Status |
|-------|---------|--------|--------|
| Phase 1: Foundation (Text-Only) | 01-07 | Functional text conversations | 🟡 In Progress |
| Phase 2: Audio (TTS Integration) | 08-09 | Audio generation & playback | 🟡 In Progress |
| Phase 3: Research (Auto Context) | 10-12 | Web research & character creation | 🟡 In Progress |
| Phase 4: Polish (E2E & UX) | 13 | Production-ready system | 🔴 Not Started |

## Technical Decisions

*Document architectural decisions made during implementation. This helps maintain consistency across stories.*

### Decision #01: CommonJS module system with chalk@4 and ora@5

**Story:** 01
**Date:** 2026-02-08
**Context:** chalk v5+ and ora v8+ are ESM-only. The project uses CommonJS for broader compatibility with Node.js tooling (ts-node, jest).

**Decision:**
Use chalk@4.x and ora@5.x to maintain CommonJS compatibility throughout the project.

**Impact:**
All source files use `require`/`import` with CommonJS resolution. Future stories must avoid ESM-only package versions.

## Implementation Notes

### Story 01: Project Setup & Infrastructure

**Status:** 🟢 Completed
**Started:** 2026-02-08
**Completed:** 2026-02-08
**Notes:**

- Initialized package.json with all dependencies (chalk@4, ora@5 for CJS compat)
- Configured TypeScript (ES2022 target, commonjs module, strict mode, path aliases)
- Set up ESLint with @typescript-eslint and Prettier
- Created full directory structure: src/{cli,core,services,types,utils}, characters/, sessions/, cache/, models/, voice-samples/, tests/{unit,integration,e2e}
- Created .env.example with ANTHROPIC_API_KEY, BRAVE_SEARCH_API_KEY, LOG_LEVEL, TTS_SERVER_URL, NODE_ENV
- Implemented src/utils/config.ts with zod validation (warns on missing keys, does not crash)
- Implemented src/utils/logger.ts with chalk-based log levels (debug/info/warn/error) and timestamps
- Implemented src/utils/fileSystem.ts with readJSON, writeJSON, ensureDirectory, listFiles, fileExists helpers
- Created .gitignore excluding node_modules, dist, .env, models/, sessions/, cache/, *.mp3, *.wav
- `npm install` and `npx tsc --noEmit` both pass with zero errors

### Story 02: TypeScript Type Definitions

**Status:** 🟢 Completed
**Started:** 2026-02-08
**Completed:** 2026-02-08
**Dependencies:** Story 01
**Notes:**

- Created `src/types/character.types.ts` with CharacterCategory, LanguageCode, ContextSource, CharacterMetadata, EmotionRange, SpeechPatterns, KnowledgeAttitudes, PersonalityConfig, VoiceConfig, and Character interfaces
- Created Zod schemas for all character types: ContextSourceSchema, CharacterMetadataSchema, EmotionRangeSchema, SpeechPatternsSchema, KnowledgeAttitudesSchema, PersonalityConfigSchema, VoiceConfigSchema, CharacterSchema
- Created `src/types/conversation.types.ts` with Message, TurnMetadata, ConversationTurn, ResearchSource, ResearchResult, AnachronismResult, ExpandedContext, and ConversationContext interfaces
- Created `src/types/session.types.ts` with SessionStatus, Session, SessionInfo, FactLearned, ConversationInsights, ExportMetadata, ConversationExport interfaces
- Created Zod schemas for session types: SessionStatusSchema, FactLearnedSchema, ConversationInsightsSchema, ConversationTurnSchema, ExportMetadataSchema, SessionInfoSchema, ConversationExportSchema, SessionSchema
- Created `src/types/audio.types.ts` with TTSDevice, TTSConfig, AudioPlayerConfig, AudioSegment types
- Created `src/types/index.ts` barrel file re-exporting all types and schemas
- All type definitions match PRD Section 5.5 specifications
- `npx tsc --noEmit` passes with zero errors

### Story 03: Character System Core

**Status:** 🟢 Completed
**Started:** 2026-02-08
**Completed:** 2026-02-08
**Dependencies:** Stories 01, 02
**Notes:**

- Created `src/core/character/Character.ts` - loads metadata.json, personality.json, voice_config.json from character directory with Zod validation; reads all .md files from context/ recursively; builds system prompts from personality template + context + standard instructions + optional expanded research context
- Created `src/core/character/CharacterManager.ts` - scans characters root directory, lists valid characters with metadata summaries, loads individual Character instances, checks character existence; gracefully skips directories with missing/invalid metadata
- Created `src/core/character/CharacterValidator.ts` - validates minimum 3000 words of context, required sections (biografia, logros, personalidad), valid date ranges (birth < death), non-empty system_prompt_template; returns structured ValidationResult with error/warning counts
- Created `src/core/character/index.ts` barrel export for Character, CharacterManager, CharacterValidator and their types
- Created `jest.config.ts` with ts-jest preset, node environment, and path alias support
- Created `tests/unit/character.test.ts` with 25 unit tests covering: loading valid characters, graceful failures on missing/invalid files, context loading order, nested context subdirectories, system prompt building with/without expanded context, CharacterManager listing/loading/existence checking, and CharacterValidator accept/reject scenarios
- `npx tsc --noEmit` passes with zero errors
- All 25 tests pass

### Story 04: Base Character Data (Zapata, Curie, Tesla)

**Status:** 🟢 Completed
**Started:** 2026-02-08
**Completed:** 2026-02-08
**Dependencies:** Stories 02, 03
**Notes:**

- Created `characters/emiliano-zapata/` with metadata.json, personality.json, voice_config.json and 15 context files across 5 subdirectories (01-biografia, 02-revolucion, 03-batallas, 04-documentos, 05-legado); total context: 6716 words; category: politica; system_prompt_template captures Zapata's revolutionary campesino voice, distrust of politicians, and passion for agrarian reform
- Created `characters/marie-curie/` with metadata.json, personality.json, voice_config.json and 8 context files across 3 subdirectories (01-biografia, 02-ciencia, 03-legado); total context: 3701 words; category: ciencia; system_prompt_template captures Curie's formal scientific precision, Nobel achievements, personal tragedy, and pioneering role for women in science
- Created `characters/nikola-tesla/` with metadata.json, personality.json, voice_config.json and 8 context files across 3 subdirectories (01-biografia, 02-inventos, 03-legado); total context: 3844 words; category: tecnologia; system_prompt_template captures Tesla's visionary enthusiasm, rivalry with Edison, eccentric personality, and passion for wireless energy
- All content written entirely in Spanish with historically accurate facts
- All JSON files pass Zod schema validation (CharacterMetadataSchema, PersonalityConfigSchema, VoiceConfigSchema)
- All three characters pass CharacterValidator checks: minimum 3000 words, required sections (biografia, logros, personalidad), valid date ranges, non-empty system_prompt_template
- Each personality.json includes unique system_prompt_template, emotion_range, speech_patterns (regional_expressions, avoids), and knowledge_attitudes
- All 25 existing character tests pass with no regressions

### Story 05: Claude API Integration & Conversation Engine

**Status:** 🟢 Completed
**Started:** 2026-02-08
**Completed:** 2026-02-08
**Dependencies:** Stories 01, 02, 03
**Notes:**

- Created `src/services/claude/ClaudeClient.ts` - wraps @anthropic-ai/sdk; initializes with ANTHROPIC_API_KEY from config; `streamMessage()` returns async generator of RawMessageStreamEvent; uses model claude-opus-4-20251101; translates API errors (auth, rate limit, connection) into Spanish user-friendly messages; implements exponential backoff for rate limits (3 retries, 1s/2s/4s delays)
- Created `src/services/claude/StreamProcessor.ts` - processes raw Claude streaming events; `processStream()` yields three chunk types: 'text' (raw deltas for real-time display), 'sentence' (complete sentences for TTS pipeline), 'done' (full text + token count); sentence boundary detection handles periods, exclamation/question marks, ellipsis (...); correctly skips abbreviations (Dr., Sr., Sra., etc.) and single-letter initials; tracks input+output tokens from stream metadata
- Created `src/core/conversation/AnachronismDetector.ts` - rule-based (not LLM-based) detector; maintains map of 40+ anachronistic terms with dates (wars, technology, science, politics, culture, space); extracts 4-digit year references via regex; `detect()` returns AnachronismResult with educational note in Spanish or null; case-insensitive matching
- Created `src/core/conversation/ResponseGenerator.ts` - builds system prompts combining character.buildSystemPrompt() + standard conversation instructions in Spanish; `generateIntroduction()` creates intro prompt with character name/dates; `generateConfusedResponse()` generates in-character confusion prompt for anachronistic questions while preserving the original question
- Created `src/core/conversation/ConversationEngine.ts` - main orchestrator; coordinates ClaudeClient, StreamProcessor, AnachronismDetector, ResponseGenerator; `startConversation()` generates character intro via streaming; `generateResponse()` checks anachronisms, builds prompts, streams response, yields metadata; maintains internal conversation history; designed to accept optional ContextExpander dependency later
- Created `src/services/claude/index.ts` and `src/core/conversation/index.ts` barrel exports
- Created `tests/unit/conversation.test.ts` with 43 tests: AnachronismDetector (16 tests - term detection for wars/tech/science, year detection, no false positives for pre-death events, case insensitivity, educational notes in Spanish), StreamProcessor (10 tests - sentence splitting at ./!/?/..., abbreviation handling, text chunk yielding, done event with tokens), ResponseGenerator (8 tests - system prompt composition, intro formatting, confused response generation), ConversationEngine (9 tests - intro generation, response processing, history maintenance across turns, anachronism integration, history management)
- All Claude API calls are fully mocked in tests (no real API calls)
- `npx tsc --noEmit` passes with zero errors; all 43 tests pass; no regressions in existing 102 tests (145 total)

### Story 06: Session Management

**Status:** 🔴 Not Started
**Started:** -
**Completed:** -
**Dependencies:** Stories 01, 02, 05
**Notes:**

[Implementation notes will be added as story is completed]

### Story 07: CLI Interface (Text-Only MVP)

**Status:** 🔴 Not Started
**Started:** -
**Completed:** -
**Dependencies:** Stories 03, 04, 05, 06
**Notes:**

[Implementation notes will be added as story is completed]

### Story 08: TTS Local Setup (Coqui XTTS v2)

**Status:** 🟢 Completed
**Started:** 2026-02-08
**Completed:** 2026-02-08
**Dependencies:** Stories 01, 02
**Notes:**

- Created `tts-server/server.py` - Flask server exposing Coqui XTTS v2 model with endpoints: GET /health (status, device, model, readiness), POST /synthesize (text-to-speech returning WAV bytes), POST /compute-embedding (pre-compute and cache speaker embeddings). Auto-detects CUDA GPU. Thread-safe with model lock and embedding cache.
- Created `tts-server/requirements.txt` with TTS, Flask, Flask-CORS, torch, torchaudio dependencies
- Created `tts-server/setup.sh` - automated setup script that creates Python venv, installs deps, and prints startup instructions (chmod +x)
- Created `src/services/tts/LocalTTS.ts` - TypeScript wrapper class for the TTS server; uses Node.js built-in fetch (no axios needed with Node 20+); health check (3s timeout), synthesize (30s timeout); graceful degradation when server is down (returns null, logs warning, never crashes)
- Created `src/services/tts/AudioConverter.ts` - WAV-to-MP3 conversion using child_process.execFile with ffmpeg; falls back to saving as .wav with a warning if ffmpeg is not available
- Created `src/services/tts/index.ts` barrel export for LocalTTS, DeviceInfo, AudioConverter
- Created `voice-samples/README.md` documenting required WAV format (16kHz+, 6-30s, clean speech), naming convention, and XTTS default speaker fallback
- Created `tests/unit/tts.test.ts` with 18 tests covering: health check success/failure/unreachable, initialize with ready/not-ready/unreachable states, getDeviceInfo, synthesize request format/success/error/unreachable/timeout, constructor URL configuration, ffmpeg availability detection, WAV fallback when ffmpeg missing
- TypeScript compiles cleanly (no new errors); all 18 tests pass

### Story 09: Audio Streaming Pipeline & Integration

**Status:** 🔴 Not Started
**Started:** -
**Completed:** -
**Dependencies:** Stories 05, 07, 08
**Notes:**

[Implementation notes will be added as story is completed]

### Story 10: Web Search & Content Extraction

**Status:** 🟢 Completed
**Started:** 2026-02-08
**Completed:** 2026-02-08
**Dependencies:** Stories 01, 02
**Notes:**

- Installed new dependencies: axios (HTTP client), cheerio (HTML parsing), turndown (HTML-to-Markdown), @types/turndown, @types/cheerio
- Created `src/services/research/WebSearchClient.ts` - Brave Web Search API client; initializes with BRAVE_SEARCH_API_KEY from config; `search()` calls GET /res/v1/web/search with proper headers and params, parses url/title/description/age from web.results; `searchMultiple()` executes queries sequentially with 500ms delay for rate limit compliance; handles 429/401/403/network errors gracefully (warns, returns empty array, never crashes)
- Created `src/services/research/ContentExtractor.ts` - fetches web pages with 10s timeout and User-Agent; parses HTML with cheerio, removes scripts/styles/nav/footer/ads/sidebars; extracts main content from `<main>`, `<article>`, or `[role="main"]`; converts to clean Markdown via Turndown; limits to 5000 words max; `extractRelevantInfo()` uses Claude Sonnet (claude-sonnet-4-5-20250929) to filter content for historically relevant facts in Spanish; graceful fallback when API key is missing
- Created `src/services/research/SourceValidator.ts` - `isReliableSource()` checks against whitelist (wikipedia, britannica, jstor, archive.org, .edu, .gob.mx, biography.com, bbc.com, history.com) and blacklist (social media, forums, commercial); `classifySource()` returns type (wikipedia/encyclopedia/academic/government/news/other); `scoreReliability()` returns high/medium/low based on domain category
- Created `src/services/research/ResearchCache.ts` - file-system cache in cache/research-cache/; cache key = `{characterId}-{md5(sorted topics)}`; 30-day default expiration; `get()` checks expiration and updates hit_count/last_used on hit; `set()` writes entry with metadata; `clear()` supports all-cache or character-specific clearing
- Created `src/services/research/index.ts` barrel export for all research services and types
- Created `tests/unit/research.test.ts` with 59 tests covering: WebSearchClient (API responses, missing key, empty response, error handling, multiple queries), ContentExtractor (HTML parsing with script/ad removal, 404/timeout handling, 5000 word limit, Claude extraction, missing API key fallback), SourceValidator (17 isReliableSource tests, 9 classifySource tests, 10 scoreReliability tests), ResearchCache (store/retrieve, expiration, hit counting, topic-order-independent keys, clear all/per-character, multi-character isolation)
- All external API calls (Brave Search, HTTP fetches, Claude) are fully mocked in tests
- TypeScript compiles cleanly (no new errors); all 59 tests pass

### Story 11: Context Expansion System

**Status:** 🔴 Not Started
**Started:** -
**Completed:** -
**Dependencies:** Stories 05, 10
**Notes:**

[Implementation notes will be added as story is completed]

### Story 12: Character Auto-Creator

**Status:** 🔴 Not Started
**Started:** -
**Completed:** -
**Dependencies:** Stories 03, 10
**Notes:**

[Implementation notes will be added as story is completed]

### Story 13: End-to-End Testing & Polish

**Status:** 🔴 Not Started
**Started:** -
**Completed:** -
**Dependencies:** Stories 07, 09, 11, 12
**Notes:**

[Implementation notes will be added as story is completed]

## Blockers

*Track any blockers preventing story implementation*

*No blockers at this time.*
