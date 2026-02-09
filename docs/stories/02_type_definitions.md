# Story 02: TypeScript Type Definitions

**ID:** story-02
**Priority:** P0
**Estimated:** 1.5 hours
**Dependencies:** story-01

## Description
Create all TypeScript interfaces, types, and enums as defined in PRD Section 5.5. These types form the foundation for every other module in the system.

## Objectives
- [ ] Define character types (Character, CharacterMetadata, PersonalityConfig, VoiceConfig)
- [ ] Define conversation types (ConversationContext, Message, ConversationTurn, TurnMetadata, ResearchResult, AnachronismResult)
- [ ] Define session types (Session, SessionStatus, ConversationExport, SessionInfo, ConversationInsights, FactLearned, ExportMetadata)
- [ ] Define audio types (TTSConfig, AudioPlayerConfig)
- [ ] Add Zod schemas for runtime validation of JSON files

## Technical Context
- Framework/Library: TypeScript 5.0+, Zod 3.22+
- NPM Dependencies: zod (already installed from story-01)
- Project structure: src/types/ directory
- External APIs: None

## Files to Create/Modify
- `src/types/character.types.ts` (CREATE)
- `src/types/conversation.types.ts` (CREATE)
- `src/types/session.types.ts` (CREATE)
- `src/types/audio.types.ts` (CREATE)
- `src/types/index.ts` (CREATE)

## Implementation Steps

### Step 1: Create character types
- [ ] Define `CharacterCategory` type: 'política' | 'ciencia' | 'arte' | 'filosofía' | 'tecnología'
- [ ] Define `LanguageCode` type: 'es' | 'en' | 'fr'
- [ ] Define `ContextSource` interface with url, type, reliability, date_accessed
- [ ] Define `CharacterMetadata` interface with id, display_name, full_name, birth_year, death_year, category, subcategory, nationality, language, context_sources, created_at, last_updated, total_context_words, verified_by_human, tags
- [ ] Define `EmotionRange` interface with passion, formality, skepticism, warmth (all 0-1)
- [ ] Define `SpeechPatterns` interface with uses_usted, regional_expressions, avoids
- [ ] Define `KnowledgeAttitudes` interface with confident_about, uncertain_about, passionate_about, distrustful_of
- [ ] Define `PersonalityConfig` interface with character_name, base_tone, emotion_range, speech_patterns, knowledge_attitudes, system_prompt_template
- [ ] Define `VoiceConfig` interface with tts_model, speaker_wav, language, speed, temperature, emotion_strength
- [ ] Define `Character` interface combining metadata, personality, voiceConfig, contextFiles
- [ ] Create Zod schemas for CharacterMetadata, PersonalityConfig, VoiceConfig for JSON validation
- Verification: `npx tsc --noEmit` passes

### Step 2: Create conversation types
- [ ] Define `Message` interface with role ('user' | 'assistant'), content
- [ ] Define `TurnMetadata` interface with tokens, latency_ms, context_expanded, research_sources, sentences_generated
- [ ] Define `ConversationTurn` interface with turn, speaker, text, timestamp, audio_files, metadata
- [ ] Define `ConversationContext` interface with character, history, availableContext, researchCache, expandedContext
- [ ] Define `ResearchSource` interface with url, title, type, reliability
- [ ] Define `ResearchResult` interface with topics, content, sources, timestamp, cached
- [ ] Define `AnachronismResult` interface with detected, type, entity, characterDeathYear, entityYear, educationalNote, suggestion
- [ ] Define `ExpandedContext` interface with needsExpansion, source, additionalContext, sources
- Verification: `npx tsc --noEmit` passes

### Step 3: Create session types
- [ ] Define `SessionStatus` type: 'active' | 'paused' | 'completed'
- [ ] Define `Session` interface with id, character, turns, status, created_at, updated_at, completed_at
- [ ] Define `SessionInfo` interface with id, character summary, duration_minutes, message_count, start_time, end_time, status
- [ ] Define `FactLearned` interface with fact, source, confidence, turn, category
- [ ] Define `ConversationInsights` interface with topics_discussed, historical_periods_mentioned, key_quotes, facts_learned, context_expansions
- [ ] Define `ExportMetadata` interface with total_tokens_used, research_queries, audio_files, model_used, export_date
- [ ] Define `ConversationExport` interface with session, conversation, insights, metadata
- [ ] Create Zod schemas for session JSON validation
- Verification: `npx tsc --noEmit` passes

### Step 4: Create audio types
- [ ] Define `TTSDevice` type: 'cuda' | 'cpu'
- [ ] Define `TTSConfig` interface with model, device, speaker_wav, language, speed, temperature, length_penalty, repetition_penalty, top_k, top_p
- [ ] Define `AudioPlayerConfig` interface with sample_rate and other audio settings
- [ ] Define `AudioSegment` interface for tracking individual audio file outputs
- Verification: `npx tsc --noEmit` passes

### Step 5: Create barrel export
- [ ] Create src/types/index.ts re-exporting all types from all type files
- Verification: `import { Character, Session, ConversationTurn } from './types'` works

## Acceptance Criteria
- [ ] All TypeScript interfaces match PRD Section 5.5 specifications exactly
- [ ] `npx tsc --noEmit` passes with zero errors
- [ ] Zod schemas validate correct JSON and reject invalid JSON
- [ ] All types are exported from src/types/index.ts barrel file
- [ ] Types cover: characters, conversations, sessions, audio

## Validation Steps

### Functional Validation
```bash
# TypeScript compiles without errors
npx tsc --noEmit
```

### Structure Validation
```bash
# Verify all type files exist
ls src/types/character.types.ts src/types/conversation.types.ts src/types/session.types.ts src/types/audio.types.ts src/types/index.ts
```

### Unit Tests
```bash
# Test zod schemas with valid and invalid data
npm test -- --testPathPattern=types
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "zod"`
- `context7 query-docs "/colinhacks/zod" "object schema inference"`

## Important Notes
- Match the PRD type definitions exactly - these interfaces are referenced throughout all other stories
- Zod schemas are important for validating character JSON files loaded from disk
- Use `z.infer<typeof schema>` pattern to derive TypeScript types from Zod schemas where possible

## Identified Risks
- **Risk:** Types may need minor adjustments as implementation progresses
  - **Mitigation:** Keep types flexible with optional fields where noted, update as needed

## Next Story
After completing this story, proceed with: **Story 03: Character System Core**
