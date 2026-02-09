# Story 12: Character Auto-Creator

**ID:** story-12
**Priority:** P1
**Estimated:** 3 hours
**Dependencies:** story-03, story-10

## Description
Implement the CharacterCreator that automatically researches and creates new historical characters with complete context files, personality config, and metadata. Integrate with the CLI's "+" option for adding new characters.

## Objectives
- [ ] Implement CharacterCreator class with full auto-research pipeline
- [ ] Auto-generate context files organized by biographical categories
- [ ] Auto-generate personality.json with inferred speech patterns and attitudes
- [ ] Auto-generate metadata.json with source tracking
- [ ] Auto-generate voice_config.json with sensible defaults
- [ ] Validate generated character meets minimum quality threshold
- [ ] Integrate with CLI character selector "+" option
- [ ] Show progress indicators during creation process

## Technical Context
- Framework/Library: TypeScript, @anthropic-ai/sdk (Claude Sonnet for generation)
- NPM Dependencies: Already installed
- Project structure: src/core/character/, src/cli/
- External APIs: Claude API (Sonnet), Brave Search (via WebSearchClient)

## Files to Create/Modify
- `src/core/character/CharacterCreator.ts` (CREATE)
- `src/core/character/index.ts` (MODIFY - add CharacterCreator export)
- `src/cli/commands.ts` (MODIFY - add character creation flow)
- `src/cli/ui.ts` (MODIFY - add creation progress display)
- `tests/unit/character-creator.test.ts` (CREATE)

## Implementation Steps

### Step 1: Implement source gathering
- [ ] In CharacterCreator, implement `gatherSources(input: NewCharacterInput): Promise<Source[]>`
- [ ] Input includes: name, birth_year, death_year, category, optional source_url
- [ ] Search Wikipedia (es.wikipedia.org) for the character
- [ ] If user provided source_url, fetch and extract that too
- [ ] Perform additional web searches: "{name} biography {birth_year}"
- [ ] Filter to reliable sources only (via SourceValidator)
- [ ] Take top 3-5 sources
- [ ] Extract full content from each source page
- Verification: Gathers multiple reliable sources for a known historical figure

### Step 2: Implement context file generation
- [ ] Implement `generateContextFiles(sources: Source[], characterInput: NewCharacterInput): Promise<void>`
- [ ] Use Claude Sonnet to analyze all gathered source material and generate:
  - 01-biografia/: infancia-familia.md, formacion-carrera.md, personalidad.md
  - 02-obra/ (or era-appropriate name): 2-3 files covering main achievements
  - 03-legado/: impacto.md, frases-celebres.md
- [ ] Each markdown file should be 300-800 words of well-organized content
- [ ] Total across all files must exceed 3000 words
- [ ] Include specific dates, events, quotes where available
- [ ] Create directory structure: characters/{id}/context/{category}/
- Verification: Generated files are coherent, historically accurate, and well-organized

### Step 3: Implement personality inference
- [ ] Implement `inferPersonality(sources: Source[], characterInput: NewCharacterInput): Promise<PersonalityConfig>`
- [ ] Use Claude Sonnet to analyze source material and infer:
  - base_tone (formal, colloquial, mixed) based on character's known communication style
  - emotion_range values based on documented temperament
  - speech_patterns: regional expressions, uses_usted, words to avoid
  - knowledge_attitudes: confident_about, uncertain_about, passionate_about, distrustful_of
  - system_prompt_template: full prompt instructing Claude to embody this character
- [ ] The system_prompt_template should be detailed (200-500 words) with specific character traits
- Verification: Generated personality produces distinctive, authentic character voice

### Step 4: Implement metadata and voice config generation
- [ ] Generate metadata.json with:
  - Slugified ID from character name
  - All source URLs tracked with reliability scores
  - Total context word count
  - Created_at timestamp
  - Tags inferred from content
  - verified_by_human: false
- [ ] Generate voice_config.json with sensible defaults:
  - Language from nationality/region
  - Default speed: 1.0, temperature: 0.7
  - speaker_wav: path to closest matching default voice sample
  - Or document that custom voice sample is recommended
- Verification: Valid JSON files matching schema

### Step 5: Implement validation and quality check
- [ ] After generation, run CharacterValidator
- [ ] Check minimum 3000 words of context
- [ ] Check all required JSON files exist and are valid
- [ ] Check system_prompt_template is coherent
- [ ] If validation fails, attempt to supplement with additional research
- [ ] If still insufficient after retry, throw InsufficientContextError with details
- Verification: Only passes characters with sufficient quality

### Step 6: Implement full createFromScratch pipeline
- [ ] Implement `createFromScratch(input: NewCharacterInput): Promise<Character>` matching PRD FR-1.4:
  1. Validate input
  2. Gather sources (web search)
  3. Extract and organize information
  4. Generate context files
  5. Generate personality config
  6. Generate metadata
  7. Generate voice config
  8. Validate sufficiency
  9. Return new Character instance
- [ ] Each step should report progress for CLI display
- [ ] Total process should complete in < 30 seconds (PRD US-1.2)
- Verification: Full pipeline creates a complete, valid character

### Step 7: Integrate with CLI
- [ ] Modify character selector to handle "+" option
- [ ] Create interactive prompts (matching PRD Section 6.2):
  - "Nombre completo:" (text input)
  - "Años de vida (YYYY-YYYY):" (text input, parse to birth/death year)
  - "Categoría:" (numbered list: Política, Ciencia, Arte, Filosofía, Tecnología)
  - "URL de fuente principal (opcional):" (text input, can be empty)
- [ ] Show progress during creation:
  - "Investigando y preparando contexto..."
  - "Buscando fuentes confiables..." with checklist
  - "Extrayendo información biográfica..." with progress bar
  - "Generando perfil de personalidad..."
  - "Validando suficiencia de contexto..."
- [ ] On success: show file tree of generated files
- [ ] Ask "¿Comenzar conversación ahora? [S/n]"
- Verification: Full CLI creation flow matches PRD Section 6.2

### Step 8: Write tests
- [ ] Test source gathering with mocked web search
- [ ] Test context file generation with sample source material
- [ ] Test personality inference output format
- [ ] Test metadata generation
- [ ] Test validation catches insufficient content
- [ ] Test full pipeline end-to-end with mocks
- Verification: `npm test -- --testPathPattern=character-creator` passes

## Acceptance Criteria
- [ ] "+" in character selector opens creation wizard
- [ ] Creation collects: name, years, category, optional URL
- [ ] System researches character from web sources automatically
- [ ] Generates minimum 5 context .md files organized by category
- [ ] Generates valid personality.json with distinctive character traits
- [ ] Generates valid metadata.json with source tracking
- [ ] Generates voice_config.json with appropriate defaults
- [ ] Total context exceeds 3000 words
- [ ] Process completes in < 30 seconds
- [ ] Progress indicators show throughout creation
- [ ] Created character passes CharacterValidator
- [ ] Can immediately start conversation with new character
- [ ] All tests pass

## Validation Steps

### Functional Validation
```bash
# Test character creation via CLI
npm run dev
# Select "+"
# Enter: Frida Kahlo
# Enter: 1907-1954
# Select: Arte
# Enter URL or skip

# Verify created character
ls -R characters/frida-kahlo/
cat characters/frida-kahlo/metadata.json | python3 -m json.tool
cat characters/frida-kahlo/personality.json | python3 -m json.tool

# Count context words
find characters/frida-kahlo/context -name "*.md" -exec wc -w {} + | tail -1
```

### Structure Validation
```bash
ls src/core/character/CharacterCreator.ts
```

### Unit Tests
```bash
npm test -- --testPathPattern=character-creator
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "@anthropic-ai/sdk"`
- `context7 query-docs "/anthropics/anthropic-sdk-typescript" "messages create"`

## Important Notes
- Use Claude Sonnet (claude-sonnet-4-5-20250929) for all generation steps - faster than Opus
- The system_prompt_template is the most critical piece - it defines how the character "sounds"
- Generated content should be in Spanish (system language)
- Source URLs should be logged in metadata for transparency
- Character ID is slugified from name: "Frida Kahlo" → "frida-kahlo"
- Context categories should be dynamically chosen based on character type (scientist vs politician vs artist)
- Progress callbacks should be used so CLI can display real-time status

## Identified Risks
- **Risk:** Insufficient web sources for obscure historical figures
  - **Mitigation:** Validate minimum source count, warn user if figure is too obscure
- **Risk:** Generated personality is generic, not distinctive
  - **Mitigation:** Include specific quotes and speech patterns from sources in the prompt
- **Risk:** 30-second time limit too tight for thorough research
  - **Mitigation:** Parallelize web requests, limit to 3-5 sources, cache aggressively

## Next Story
After completing this story, proceed with: **Story 13: End-to-End Testing & Polish**
