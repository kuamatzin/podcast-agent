# Story 04: Base Character Data (Zapata, Curie, Tesla)

**ID:** story-04
**Priority:** P0
**Estimated:** 3 hours
**Dependencies:** story-02, story-03

## Description
Create the three initial characters with complete context files, personality configs, metadata, and voice configs. Emiliano Zapata gets full detailed context; Marie Curie and Nikola Tesla get solid basic context.

## Objectives
- [ ] Create Emiliano Zapata character with full detailed context (~5000+ words)
- [ ] Create Marie Curie character with solid context (~3500+ words)
- [ ] Create Nikola Tesla character with solid context (~3500+ words)
- [ ] Each character has valid metadata.json, personality.json, voice_config.json
- [ ] All characters pass CharacterValidator validation

## Technical Context
- Framework/Library: None (pure data files)
- NPM Dependencies: None
- Project structure: characters/ directory
- External APIs: None (manual research-based content)

## Files to Create/Modify
- `characters/emiliano-zapata/metadata.json` (CREATE)
- `characters/emiliano-zapata/personality.json` (CREATE)
- `characters/emiliano-zapata/voice_config.json` (CREATE)
- `characters/emiliano-zapata/context/01-biografia/infancia-familia.md` (CREATE)
- `characters/emiliano-zapata/context/01-biografia/formacion-juventud.md` (CREATE)
- `characters/emiliano-zapata/context/01-biografia/caracter-personalidad.md` (CREATE)
- `characters/emiliano-zapata/context/02-revolucion/inicio-1910.md` (CREATE)
- `characters/emiliano-zapata/context/02-revolucion/plan-ayala-1911.md` (CREATE)
- `characters/emiliano-zapata/context/02-revolucion/alianzas.md` (CREATE)
- `characters/emiliano-zapata/context/02-revolucion/rupturas.md` (CREATE)
- `characters/emiliano-zapata/context/03-batallas/principales-victorias.md` (CREATE)
- `characters/emiliano-zapata/context/03-batallas/derrotas-aprendizajes.md` (CREATE)
- `characters/emiliano-zapata/context/04-documentos/plan-ayala-completo.md` (CREATE)
- `characters/emiliano-zapata/context/04-documentos/cartas-selectas.md` (CREATE)
- `characters/emiliano-zapata/context/04-documentos/proclamas.md` (CREATE)
- `characters/emiliano-zapata/context/05-legado/muerte-traicion.md` (CREATE)
- `characters/emiliano-zapata/context/05-legado/impacto-historico.md` (CREATE)
- `characters/emiliano-zapata/context/05-legado/frases-celebres.md` (CREATE)
- `characters/marie-curie/metadata.json` (CREATE)
- `characters/marie-curie/personality.json` (CREATE)
- `characters/marie-curie/voice_config.json` (CREATE)
- `characters/marie-curie/context/01-biografia/*.md` (CREATE, 3+ files)
- `characters/marie-curie/context/02-ciencia/*.md` (CREATE, 3+ files)
- `characters/marie-curie/context/03-legado/*.md` (CREATE, 2+ files)
- `characters/nikola-tesla/metadata.json` (CREATE)
- `characters/nikola-tesla/personality.json` (CREATE)
- `characters/nikola-tesla/voice_config.json` (CREATE)
- `characters/nikola-tesla/context/01-biografia/*.md` (CREATE, 3+ files)
- `characters/nikola-tesla/context/02-inventos/*.md` (CREATE, 3+ files)
- `characters/nikola-tesla/context/03-legado/*.md` (CREATE, 2+ files)

## Implementation Steps

### Step 1: Create Emiliano Zapata - JSON configs
- [ ] Create metadata.json following CharacterMetadata schema:
  - id: "emiliano-zapata", display_name: "Emiliano Zapata"
  - full_name: "Emiliano Zapata Salazar"
  - birth_year: 1879, death_year: 1919
  - category: "política", subcategory: "Revolución Mexicana"
  - nationality: "mexicano", language: "es"
  - tags: ["méxico", "revolución", "reforma agraria", "plan de ayala"]
- [ ] Create personality.json matching PRD example (Section FR-1.2):
  - base_tone: "mixed", passion: 0.85, formality: 0.6
  - Regional expressions: "compañero", "mire usted", etc.
  - Avoids: "internet", "tecnología", "globalización"
  - System prompt template for Zapata's character
- [ ] Create voice_config.json with default Mexican male voice settings
- Verification: JSON files are valid and match Zod schemas

### Step 2: Create Emiliano Zapata - Context files
- [ ] Create context directory structure as per PRD FR-1.1
- [ ] Write 01-biografia/ files: infancia-familia.md, formacion-juventud.md, caracter-personalidad.md
- [ ] Write 02-revolucion/ files: inicio-1910.md, plan-ayala-1911.md, alianzas.md, rupturas.md
- [ ] Write 03-batallas/ files: principales-victorias.md, derrotas-aprendizajes.md
- [ ] Write 04-documentos/ files: plan-ayala-completo.md, cartas-selectas.md, proclamas.md
- [ ] Write 05-legado/ files: muerte-traicion.md, impacto-historico.md, frases-celebres.md
- [ ] Ensure total word count > 5000 words
- Verification: `wc -w characters/emiliano-zapata/context/**/*.md` > 5000

### Step 3: Create Marie Curie - Complete character
- [ ] Create metadata.json: id: "marie-curie", birth_year: 1867, death_year: 1934, category: "ciencia"
- [ ] Create personality.json: formal tone, high passion for science, modest personality, French-Polish background
  - System prompt template reflecting Curie's character
- [ ] Create voice_config.json with default French female voice settings
- [ ] Create context files covering:
  - 01-biografia/: childhood in Poland, education in Paris, personal life
  - 02-ciencia/: radioactivity discovery, Nobel prizes, radium research
  - 03-legado/: impact on science, women in STEM legacy
- [ ] Total > 3500 words
- Verification: Character loads and validates successfully

### Step 4: Create Nikola Tesla - Complete character
- [ ] Create metadata.json: id: "nikola-tesla", birth_year: 1856, death_year: 1943, category: "tecnología"
- [ ] Create personality.json: eccentric, passionate inventor, visionary, competitive with Edison
  - System prompt template reflecting Tesla's character
- [ ] Create voice_config.json with default Serbian male voice settings
- [ ] Create context files covering:
  - 01-biografia/: early life in Serbia/Croatia, education, immigration to USA
  - 02-inventos/: AC motor, Tesla coil, radio, wireless energy
  - 03-legado/: war of currents, later life, posthumous recognition
- [ ] Total > 3500 words
- Verification: Character loads and validates successfully

### Step 5: Validate all characters
- [ ] Run CharacterValidator on all three characters
- [ ] Verify all JSON files pass Zod schema validation
- [ ] Verify minimum word count requirements are met
- [ ] Test that Character.loadAllContext() works for each
- Verification: All 3 characters pass validation

## Acceptance Criteria
- [ ] Three character directories exist with complete file structures
- [ ] All metadata.json files pass Zod schema validation
- [ ] All personality.json files pass Zod schema validation
- [ ] All voice_config.json files pass Zod schema validation
- [ ] Zapata has 15+ context markdown files covering 5 categories
- [ ] Curie has 6+ context markdown files covering 3 categories
- [ ] Tesla has 6+ context markdown files covering 3 categories
- [ ] All characters pass CharacterValidator (minimum 3000 words each)
- [ ] Context is historically accurate and detailed enough for authentic conversation
- [ ] System prompt templates produce coherent character personas

## Validation Steps

### Functional Validation
```bash
# Validate all character data loads correctly
npx ts-node -e "
const { CharacterManager } = require('./src/core/character');
const mgr = new CharacterManager('./characters');
async function validate() {
  const chars = await mgr.listCharacters();
  console.log('Characters:', chars.map(c => c.display_name));
  for (const c of chars) {
    const char = await mgr.loadCharacter(c.id);
    console.log(c.id, '- context words:', char.contextWordCount);
  }
}
validate();
"
```

### Structure Validation
```bash
# Verify directory structures
ls -R characters/emiliano-zapata/
ls -R characters/marie-curie/
ls -R characters/nikola-tesla/

# Word counts
find characters/ -name "*.md" -exec wc -w {} + | tail -1
```

### Unit Tests
```bash
npm test -- --testPathPattern=character
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- No specific library docs needed - this is historical content creation

## Important Notes
- ALL content must be written in Spanish as the PRD specifies language: "es" and the system is Spanish-only in Phase 1
- Historical accuracy is critical - do not invent events or dates
- Personality configs should produce distinctive, authentic voices for each character
- The system_prompt_template should instruct Claude to respond in first person as the character
- Voice config speaker_wav paths point to files that will exist in voice-samples/ (actual wav files will come in audio story)

## Identified Risks
- **Risk:** Historical inaccuracies in context files
  - **Mitigation:** Use well-documented facts, mark interpretations as such
- **Risk:** Personality prompt too generic, characters sound similar
  - **Mitigation:** Include specific speech patterns, regional expressions, and attitude differences

## Next Story
After completing this story, proceed with: **Story 05: Claude API Integration & Conversation Engine**
