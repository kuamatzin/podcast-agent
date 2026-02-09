# Story 11: Context Expansion System

**ID:** story-11
**Priority:** P1
**Estimated:** 2.5 hours
**Dependencies:** story-05, story-10

## Description
Implement the ContextExpander that detects knowledge gaps in real-time during conversations and automatically performs web research to expand the character's context without breaking immersion.

## Objectives
- [ ] Implement ContextExpander class with knowledge gap detection
- [ ] Implement topic extraction from user questions
- [ ] Integrate with WebSearchClient and ResearchCache
- [ ] Integrate ContextExpander into ConversationEngine
- [ ] Show subtle research indicator in CLI
- [ ] Cache research results for reuse
- [ ] Write unit tests

## Technical Context
- Framework/Library: TypeScript, @anthropic-ai/sdk (Claude Sonnet for analysis)
- NPM Dependencies: Already installed
- Project structure: src/core/conversation/
- External APIs: Claude API (Sonnet for topic extraction), Brave Search (via WebSearchClient)

## Files to Create/Modify
- `src/core/conversation/ContextExpander.ts` (CREATE)
- `src/core/conversation/ConversationEngine.ts` (MODIFY - integrate context expansion)
- `src/core/conversation/index.ts` (MODIFY - add ContextExpander export)
- `src/cli/conversationLoop.ts` (MODIFY - add research indicator)
- `tests/unit/context-expander.test.ts` (CREATE)

## Implementation Steps

### Step 1: Implement topic extraction
- [ ] In ContextExpander class, implement `extractTopics(userQuestion: string): Promise<string[]>`
- [ ] Use Claude Sonnet to analyze the user question and extract:
  - Named entities (people, places, events, documents)
  - Historical periods or dates
  - Concepts or themes being asked about
- [ ] Return array of search-friendly topic strings
- [ ] Example: "¿Qué pasó en la Batalla de Cuautla?" → ["Batalla de Cuautla", "sitio de Cuautla"]
- Verification: Extracts meaningful topics from Spanish historical questions

### Step 2: Implement knowledge gap detection
- [ ] Implement `checkExistingContext(question: string, availableContext: string[]): Promise<boolean>`
- [ ] Use simple keyword matching first: check if key topics appear in loaded context
- [ ] If basic check is ambiguous, use Claude Sonnet for quick assessment:
  - "Given this context: [...truncated context summary...], can we adequately answer: {question}?"
  - Return boolean
- [ ] Optimize: keep context summary cached to avoid re-summarizing
- Verification: Correctly identifies when context is sufficient vs insufficient

### Step 3: Implement detectAndExpand main method
- [ ] Implement `detectAndExpand(userQuestion: string, context: ConversationContext): Promise<ExpandedContext>` matching PRD FR-2.1:
  1. Quick check existing context
  2. If sufficient, return `{ needsExpansion: false }`
  3. Extract topics from question
  4. Check research cache for topics
  5. If cached, return cached content
  6. Perform web research via WebSearchClient
  7. Filter to reliable sources via SourceValidator
  8. Extract relevant info via ContentExtractor (with Claude Sonnet)
  9. Cache result
  10. Format for Claude context injection
  11. Return `{ needsExpansion: true, source: 'web_research'|'cache', additionalContext, sources }`
- [ ] Build search queries as: `{character.full_name} {topic} {birth_year}-{death_year}`
- [ ] Limit total research time to 5 seconds timeout
- Verification: Full pipeline: detect gap → search → extract → return context

### Step 4: Integrate into ConversationEngine
- [ ] Modify ConversationEngine to accept ContextExpander as dependency
- [ ] In `generateResponse()`, call `contextExpander.detectAndExpand()` before building system prompt
- [ ] If expansion found, include additionalContext in system prompt via ResponseGenerator.buildSystemPrompt()
- [ ] Track expansion metadata in turn (context_expanded: true, research_sources: [...])
- [ ] Log research activity for /research command display
- Verification: ConversationEngine uses expanded context when gap detected

### Step 5: Add CLI research indicator
- [ ] When research is triggered, show subtle indicator in terminal:
  - Brief spinner or text like `[Buscando información adicional...]` (matching PRD US-2.4)
  - Show for duration of research
  - Remove when done (before character response starts)
- [ ] Implement /research command that shows research queries performed in current session
- [ ] Store research log in session for export
- Verification: User sees subtle indicator during research, /research shows log

### Step 6: Write tests
- [ ] Test topic extraction with various question types
- [ ] Test knowledge gap detection (sufficient context vs insufficient)
- [ ] Test cache hit vs cache miss flow
- [ ] Test full detectAndExpand flow with mocked WebSearchClient
- [ ] Test ConversationEngine integration
- [ ] Test timeout handling
- Verification: `npm test -- --testPathPattern=context-expander` passes

## Acceptance Criteria
- [ ] ContextExpander detects when character context is insufficient for user's question
- [ ] Extracts relevant topics from user questions in Spanish
- [ ] Performs web research using Brave Search when needed
- [ ] Filters results to reliable sources only
- [ ] Caches research for reuse across turns and sessions
- [ ] Expanded context is seamlessly injected into Claude's system prompt
- [ ] Subtle indicator shows during research ([Buscando información adicional...])
- [ ] Total research latency < 5 seconds (with timeout)
- [ ] /research command shows queries performed
- [ ] Research metadata appears in conversation export JSON
- [ ] Character responses use expanded context naturally
- [ ] All tests pass

## Validation Steps

### Functional Validation
```bash
# Start conversation and ask about a topic not in base context
npm run dev
# Select Zapata
# Ask: "¿Qué papel jugó Zapata en la Convención de Aguascalientes?"
# Should see research indicator and detailed response

# Check research log
# Type: /research
# Should show queries performed
```

### Structure Validation
```bash
ls src/core/conversation/ContextExpander.ts

# Check cache was created
ls cache/research-cache/
```

### Unit Tests
```bash
npm test -- --testPathPattern=context-expander
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "@anthropic-ai/sdk"`
- `context7 query-docs "/anthropics/anthropic-sdk-typescript" "messages create non-streaming"`

## Important Notes
- Use Claude Sonnet (claude-sonnet-4-5-20250929) for topic extraction and info extraction - it's faster and cheaper than Opus
- The expansion should be transparent to the user - character should not say "I just looked this up"
- Research adds 3-5 seconds latency per PRD - keep within this budget
- Cache is critical for performance - same topics shouldn't trigger re-research
- The context expansion only adds to in-memory context, not to disk files
- Format expanded context clearly in system prompt under "INFORMACIÓN ADICIONAL RELEVANTE:" header

## Identified Risks
- **Risk:** Research latency exceeds 5 second target
  - **Mitigation:** Set strict timeout, skip if too slow, rely on cache for repeat queries
- **Risk:** Extracted research content is off-topic or inaccurate
  - **Mitigation:** Claude Sonnet filters relevance, SourceValidator scores reliability
- **Risk:** Too many research triggers (every question causes research)
  - **Mitigation:** Good knowledge gap detection, check context thoroughly before researching

## Next Story
After completing this story, proceed with: **Story 12: Character Auto-Creator**
