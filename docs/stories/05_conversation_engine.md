# Story 05: Claude API Integration & Conversation Engine

**ID:** story-05
**Priority:** P0
**Estimated:** 3 hours
**Dependencies:** story-01, story-02, story-03

## Description
Implement the Claude API client with streaming support and the core ConversationEngine that manages conversation flow, builds prompts with character context, and generates streaming responses.

## Objectives
- [ ] Implement ClaudeClient wrapper around Anthropic SDK with streaming
- [ ] Implement StreamProcessor for handling Claude's streaming responses
- [ ] Implement ConversationEngine that orchestrates conversation turns
- [ ] Implement basic AnachronismDetector for post-death event detection
- [ ] Support multi-turn conversations with full history
- [ ] Write unit tests for conversation engine logic

## Technical Context
- Framework/Library: @anthropic-ai/sdk, TypeScript
- NPM Dependencies: @anthropic-ai/sdk (already installed)
- Project structure: src/services/claude/, src/core/conversation/
- External APIs: Anthropic Claude API (claude-opus-4-20251101)

## Files to Create/Modify
- `src/services/claude/ClaudeClient.ts` (CREATE)
- `src/services/claude/StreamProcessor.ts` (CREATE)
- `src/services/claude/index.ts` (CREATE)
- `src/core/conversation/ConversationEngine.ts` (CREATE)
- `src/core/conversation/AnachronismDetector.ts` (CREATE)
- `src/core/conversation/ResponseGenerator.ts` (CREATE)
- `src/core/conversation/index.ts` (CREATE)
- `tests/unit/conversation.test.ts` (CREATE)

## Implementation Steps

### Step 1: Implement ClaudeClient
- [ ] Create ClaudeClient class that wraps @anthropic-ai/sdk
- [ ] Initialize with ANTHROPIC_API_KEY from config
- [ ] Implement `streamMessage(params)` method that returns an async stream of text chunks
- [ ] Use model: 'claude-opus-4-20251101' for main conversations
- [ ] Support system prompt, message history, and max_tokens parameters
- [ ] Handle API errors (rate limits, auth errors, network errors) with meaningful error messages
- [ ] Implement exponential backoff for rate limit errors
- Verification: Can make a streaming API call and receive text chunks

### Step 2: Implement StreamProcessor
- [ ] Create StreamProcessor class for processing Claude's streaming response
- [ ] Implement `processStream(stream)` that yields text chunks as they arrive
- [ ] Track total tokens used from stream metadata
- [ ] Emit events: 'text' (for each chunk), 'sentence' (for complete sentences), 'done' (when complete)
- [ ] Detect sentence boundaries (., !, ?) for audio pipeline (future use)
- [ ] Collect full response text
- Verification: Stream processor correctly splits text into sentences

### Step 3: Implement AnachronismDetector
- [ ] Create AnachronismDetector class
- [ ] Implement `detect(userQuestion: string, character: Character): AnachronismResult | null`
- [ ] Extract temporal references from user questions (years, event names, technology names)
- [ ] Check if referenced year > character.death_year → post_death anachronism
- [ ] Generate educational note with character death year and event year
- [ ] Handle common anachronistic terms (internet, TV, computer, etc.) with known dates
- [ ] Return null if no anachronism detected
- Verification: Detects "Segunda Guerra Mundial" as anachronism for Zapata (died 1919)

### Step 4: Implement ResponseGenerator
- [ ] Create ResponseGenerator class
- [ ] Implement `buildSystemPrompt(character, expandedContext?)` matching PRD FR-2.3
- [ ] Compose: personality template + context files + expanded context + standard instructions
- [ ] Standard instructions include: first person, authentic language, no "files" mentions, era-appropriate language
- [ ] Implement `generateIntroduction(character)` for opening greeting
- [ ] Implement `generateConfusedResponse(anachronism, character)` for in-character confusion
- Verification: System prompt matches expected format from PRD

### Step 5: Implement ConversationEngine
- [ ] Create ConversationEngine class that ties everything together
- [ ] Constructor takes ClaudeClient and optional dependencies
- [ ] Implement `startConversation(character)` that generates character introduction
- [ ] Implement `generateResponse(userMessage, context)` main method:
  1. Check anachronisms first
  2. Build system prompt with character context
  3. Call Claude with streaming (system prompt + history + user message)
  4. Return stream and metadata
- [ ] Maintain conversation history (Message[]) throughout session
- [ ] Track token usage per turn
- [ ] Handle errors gracefully (API failures return error messages, don't crash)
- Verification: Full conversation flow works: intro → user message → streaming response

### Step 6: Create barrel exports
- [ ] Create src/services/claude/index.ts
- [ ] Create src/core/conversation/index.ts
- Verification: Imports work from both modules

### Step 7: Write unit tests
- [ ] Test AnachronismDetector with various temporal references
- [ ] Test ResponseGenerator system prompt building
- [ ] Test StreamProcessor sentence detection
- [ ] Mock ClaudeClient for ConversationEngine tests
- [ ] Test conversation flow: start → respond → respond with history
- Verification: `npm test -- --testPathPattern=conversation` passes

## Acceptance Criteria
- [ ] ClaudeClient successfully calls Claude API with streaming
- [ ] StreamProcessor yields text chunks and detects sentence boundaries
- [ ] AnachronismDetector catches post-death references (e.g., WWII for Zapata)
- [ ] ConversationEngine generates character introductions
- [ ] ConversationEngine processes user messages and returns streaming responses
- [ ] Full conversation history is maintained across turns
- [ ] System prompt follows PRD format with character context + instructions
- [ ] API errors are handled gracefully without crashes
- [ ] All unit tests pass

## Validation Steps

### Functional Validation
```bash
# Quick integration test (requires ANTHROPIC_API_KEY in .env)
npx ts-node -e "
const { ClaudeClient } = require('./src/services/claude');
const client = new ClaudeClient();
async function test() {
  const stream = client.streamMessage({
    system: 'Respond briefly in Spanish.',
    messages: [{ role: 'user', content: 'Hola, ¿cómo estás?' }],
    max_tokens: 100
  });
  for await (const chunk of stream) {
    process.stdout.write(chunk);
  }
  console.log();
}
test();
"
```

### Structure Validation
```bash
ls src/services/claude/ClaudeClient.ts src/services/claude/StreamProcessor.ts
ls src/core/conversation/ConversationEngine.ts src/core/conversation/AnachronismDetector.ts src/core/conversation/ResponseGenerator.ts
```

### Unit Tests
```bash
npm test -- --testPathPattern=conversation
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "@anthropic-ai/sdk"`
- `context7 query-docs "/anthropics/anthropic-sdk-typescript" "streaming messages"`
- `context7 query-docs "/anthropics/anthropic-sdk-typescript" "error handling rate limits"`

## Important Notes
- Use `claude-opus-4-20251101` as the model ID for main conversations per PRD
- The streaming API uses `client.messages.stream()` which returns an async iterable
- AnachronismDetector should be simple and rule-based (keyword matching with known dates), not LLM-based
- ConversationEngine should be designed to accept a ContextExpander dependency later (Story 10)
- The ResponseGenerator must handle the case where expandedContext is undefined (no research yet)

## Identified Risks
- **Risk:** Claude API rate limits during development/testing
  - **Mitigation:** Use exponential backoff, consider using Haiku for tests
- **Risk:** Streaming API interface changes
  - **Mitigation:** Abstract behind ClaudeClient wrapper, use Context7 for latest docs

## Next Story
After completing this story, proceed with: **Story 06: Session Management**
