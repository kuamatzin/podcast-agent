import fs from 'fs';
import path from 'path';
import os from 'os';
import { Character } from '../../src/core/character/Character';
import { CharacterManager } from '../../src/core/character/CharacterManager';
import { CharacterValidator } from '../../src/core/character/CharacterValidator';

// ---------------------------------------------------------------------------
// Fixture helpers
// ---------------------------------------------------------------------------

/** Creates a temporary directory for test fixtures. */
async function createTempDir(): Promise<string> {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'char-test-'));
}

/** Recursively removes a directory. */
async function removeTempDir(dir: string): Promise<void> {
  await fs.promises.rm(dir, { recursive: true, force: true });
}

/** Returns a valid metadata.json object. */
function validMetadata(overrides: Record<string, unknown> = {}) {
  return {
    id: 'test-character',
    display_name: 'Test Character',
    full_name: 'Test Historico Character',
    birth_year: 1879,
    death_year: 1919,
    category: 'política',
    nationality: 'Mexicana',
    language: 'es',
    context_sources: [
      {
        url: 'https://example.com/wiki',
        type: 'wikipedia',
        reliability: 'high',
        date_accessed: '2026-01-01',
      },
    ],
    created_at: '2026-01-01T00:00:00Z',
    last_updated: '2026-01-01T00:00:00Z',
    total_context_words: 5000,
    verified_by_human: false,
    tags: ['revolución', 'agrarismo'],
    ...overrides,
  };
}

/** Returns a valid personality.json object. */
function validPersonality(overrides: Record<string, unknown> = {}) {
  return {
    character_name: 'Test Character',
    base_tone: 'mixed',
    emotion_range: {
      passion: 0.9,
      formality: 0.3,
      skepticism: 0.7,
      warmth: 0.6,
    },
    speech_patterns: {
      uses_usted: false,
      regional_expressions: ['pues', 'mire'],
      avoids: ['internet'],
    },
    knowledge_attitudes: {
      confident_about: ['revolución', 'tierra'],
      uncertain_about: ['tecnología moderna'],
      passionate_about: ['justicia social'],
      distrustful_of: ['hacendados'],
    },
    system_prompt_template:
      'Eres Test Character, un personaje historico. Responde como si fueras esta persona.',
    ...overrides,
  };
}

/** Returns a valid voice_config.json object. */
function validVoiceConfig(overrides: Record<string, unknown> = {}) {
  return {
    tts_model: 'xtts_v2',
    speaker_wav: 'voice-samples/test.wav',
    language: 'es',
    speed: 1.0,
    temperature: 0.7,
    emotion_strength: 0.8,
    ...overrides,
  };
}

/**
 * Generates context text with approximately the given number of words.
 * Uses realistic-looking Spanish text to simulate actual context files.
 */
function generateContextText(wordCount: number): string {
  const sentence =
    'Este personaje historico fue una figura importante en la historia de su pais y su legado perdura hasta el dia de hoy en la memoria colectiva de su pueblo ';
  const wordsPerSentence = sentence.split(/\s+/).filter((w) => w.length > 0).length;
  const repetitions = Math.ceil(wordCount / wordsPerSentence);
  const lines: string[] = [];
  for (let i = 0; i < repetitions; i++) {
    lines.push(sentence);
  }
  return lines.join('\n');
}

/**
 * Creates a complete valid character directory structure inside the given
 * parent directory and returns the path to the character folder.
 */
async function createValidCharacterDir(
  parentDir: string,
  id = 'test-character',
  contextWords = 3500,
): Promise<string> {
  const charDir = path.join(parentDir, id);
  const contextDir = path.join(charDir, 'context');
  await fs.promises.mkdir(contextDir, { recursive: true });

  await fs.promises.writeFile(
    path.join(charDir, 'metadata.json'),
    JSON.stringify(validMetadata({ id })),
  );
  await fs.promises.writeFile(
    path.join(charDir, 'personality.json'),
    JSON.stringify(validPersonality()),
  );
  await fs.promises.writeFile(
    path.join(charDir, 'voice_config.json'),
    JSON.stringify(validVoiceConfig()),
  );

  // Split context across multiple files to hit required sections
  const wordsPerFile = Math.ceil(contextWords / 3);
  await fs.promises.writeFile(
    path.join(contextDir, '01_biografia.md'),
    `# Biografia\n\n${generateContextText(wordsPerFile)}`,
  );
  await fs.promises.writeFile(
    path.join(contextDir, '02_logros.md'),
    `# Logros\n\n${generateContextText(wordsPerFile)}`,
  );
  await fs.promises.writeFile(
    path.join(contextDir, '03_personalidad.md'),
    `# Personalidad\n\n${generateContextText(wordsPerFile)}`,
  );

  return charDir;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Character', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await createTempDir();
  });

  afterEach(async () => {
    await removeTempDir(tmpDir);
  });

  // -------------------------------------------------------------------------
  // Loading
  // -------------------------------------------------------------------------

  it('should load a valid character directory', async () => {
    const charDir = await createValidCharacterDir(tmpDir);
    const character = new Character(charDir);
    await character.load();

    expect(character.isLoaded).toBe(true);
    expect(character.display_name).toBe('Test Character');
    expect(character.metadata.id).toBe('test-character');
    expect(character.personality.character_name).toBe('Test Character');
    expect(character.voiceConfig.tts_model).toBe('xtts_v2');
    expect(character.contextFiles.length).toBe(3);
  });

  it('should throw when accessing properties before load()', () => {
    const character = new Character('/nonexistent');

    expect(() => character.display_name).toThrow('Character has not been loaded');
    expect(() => character.metadata).toThrow('Character has not been loaded');
    expect(() => character.personality).toThrow('Character has not been loaded');
    expect(() => character.voiceConfig).toThrow('Character has not been loaded');
  });

  it('should fail gracefully when metadata.json is missing', async () => {
    const charDir = path.join(tmpDir, 'missing-meta');
    await fs.promises.mkdir(charDir, { recursive: true });
    // Only create personality and voice config - no metadata
    await fs.promises.writeFile(
      path.join(charDir, 'personality.json'),
      JSON.stringify(validPersonality()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'voice_config.json'),
      JSON.stringify(validVoiceConfig()),
    );

    const character = new Character(charDir);
    await expect(character.load()).rejects.toThrow('Required character file not found');
  });

  it('should fail gracefully when personality.json is missing', async () => {
    const charDir = path.join(tmpDir, 'missing-personality');
    await fs.promises.mkdir(charDir, { recursive: true });
    await fs.promises.writeFile(
      path.join(charDir, 'metadata.json'),
      JSON.stringify(validMetadata()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'voice_config.json'),
      JSON.stringify(validVoiceConfig()),
    );

    const character = new Character(charDir);
    await expect(character.load()).rejects.toThrow('Required character file not found');
  });

  it('should fail gracefully when voice_config.json is missing', async () => {
    const charDir = path.join(tmpDir, 'missing-voice');
    await fs.promises.mkdir(charDir, { recursive: true });
    await fs.promises.writeFile(
      path.join(charDir, 'metadata.json'),
      JSON.stringify(validMetadata()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'personality.json'),
      JSON.stringify(validPersonality()),
    );

    const character = new Character(charDir);
    await expect(character.load()).rejects.toThrow('Required character file not found');
  });

  it('should fail when metadata.json has invalid data', async () => {
    const charDir = path.join(tmpDir, 'invalid-meta');
    await fs.promises.mkdir(charDir, { recursive: true });
    await fs.promises.writeFile(
      path.join(charDir, 'metadata.json'),
      JSON.stringify({ id: '' }), // id must be min(1) + missing required fields
    );
    await fs.promises.writeFile(
      path.join(charDir, 'personality.json'),
      JSON.stringify(validPersonality()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'voice_config.json'),
      JSON.stringify(validVoiceConfig()),
    );

    const character = new Character(charDir);
    await expect(character.load()).rejects.toThrow('Validation failed');
  });

  // -------------------------------------------------------------------------
  // Context loading
  // -------------------------------------------------------------------------

  it('should load context files in sorted order', async () => {
    const charDir = await createValidCharacterDir(tmpDir);
    const character = new Character(charDir);
    await character.load();

    const files = character.contextFiles;
    expect(files[0]).toBe('01_biografia.md');
    expect(files[1]).toBe('02_logros.md');
    expect(files[2]).toBe('03_personalidad.md');
  });

  it('should handle character with no context directory', async () => {
    const charDir = path.join(tmpDir, 'no-context');
    await fs.promises.mkdir(charDir, { recursive: true });

    await fs.promises.writeFile(
      path.join(charDir, 'metadata.json'),
      JSON.stringify(validMetadata()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'personality.json'),
      JSON.stringify(validPersonality()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'voice_config.json'),
      JSON.stringify(validVoiceConfig()),
    );

    const character = new Character(charDir);
    await character.load();

    expect(character.contextFiles).toEqual([]);
    expect(character.contextContent).toBe('');
  });

  it('should read context files from nested subdirectories', async () => {
    const charDir = await createValidCharacterDir(tmpDir, 'nested-ctx', 3500);
    const subDir = path.join(charDir, 'context', 'sub');
    await fs.promises.mkdir(subDir, { recursive: true });
    await fs.promises.writeFile(
      path.join(subDir, '04_extra.md'),
      '# Extra\n\nAdditional context here.',
    );

    const character = new Character(charDir);
    await character.load();

    expect(character.contextFiles).toContain('sub/04_extra.md');
    expect(character.contextContent).toContain('Additional context here.');
  });

  // -------------------------------------------------------------------------
  // System prompt
  // -------------------------------------------------------------------------

  it('should build a system prompt with all sections', async () => {
    const charDir = await createValidCharacterDir(tmpDir);
    const character = new Character(charDir);
    await character.load();

    const prompt = character.buildSystemPrompt();

    // Should include the personality template
    expect(prompt).toContain('Eres Test Character');
    // Should include context
    expect(prompt).toContain('CONTEXTO HISTORICO');
    expect(prompt).toContain('Biografia');
    // Should include standard instructions
    expect(prompt).toContain('primera persona');
    expect(prompt).toContain('lenguaje autentico');
  });

  it('should append expanded context when provided', async () => {
    const charDir = await createValidCharacterDir(tmpDir);
    const character = new Character(charDir);
    await character.load();

    const expanded = 'Additional research information about the character.';
    const prompt = character.buildSystemPrompt(expanded);

    expect(prompt).toContain('CONTEXTO ADICIONAL DE INVESTIGACION');
    expect(prompt).toContain(expanded);
  });

  it('should not include expanded context section when not provided', async () => {
    const charDir = await createValidCharacterDir(tmpDir);
    const character = new Character(charDir);
    await character.load();

    const prompt = character.buildSystemPrompt();

    expect(prompt).not.toContain('CONTEXTO ADICIONAL DE INVESTIGACION');
  });

  it('should throw when building system prompt before loading', () => {
    const character = new Character('/nonexistent');
    expect(() => character.buildSystemPrompt()).toThrow('Character has not been loaded');
  });
});

// ---------------------------------------------------------------------------
// CharacterManager
// ---------------------------------------------------------------------------

describe('CharacterManager', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await createTempDir();
  });

  afterEach(async () => {
    await removeTempDir(tmpDir);
  });

  it('should list characters with valid metadata', async () => {
    await createValidCharacterDir(tmpDir, 'char-a');
    await createValidCharacterDir(tmpDir, 'char-b');

    const manager = new CharacterManager(tmpDir);
    const characters = await manager.listCharacters();

    expect(characters).toHaveLength(2);
    expect(characters.map((c) => c.id).sort()).toEqual(['char-a', 'char-b']);
    expect(characters[0].display_name).toBe('Test Character');
  });

  it('should skip directories without metadata.json', async () => {
    await createValidCharacterDir(tmpDir, 'valid-char');

    // Create a directory without metadata
    const invalidDir = path.join(tmpDir, 'no-metadata');
    await fs.promises.mkdir(invalidDir, { recursive: true });
    await fs.promises.writeFile(path.join(invalidDir, 'notes.txt'), 'not a character');

    const manager = new CharacterManager(tmpDir);
    const characters = await manager.listCharacters();

    expect(characters).toHaveLength(1);
    expect(characters[0].id).toBe('valid-char');
  });

  it('should skip directories with invalid metadata', async () => {
    await createValidCharacterDir(tmpDir, 'valid-char');

    // Create a directory with invalid metadata
    const invalidDir = path.join(tmpDir, 'bad-meta');
    await fs.promises.mkdir(invalidDir, { recursive: true });
    await fs.promises.writeFile(
      path.join(invalidDir, 'metadata.json'),
      JSON.stringify({ id: '' }), // fails Zod
    );

    const manager = new CharacterManager(tmpDir);
    const characters = await manager.listCharacters();

    expect(characters).toHaveLength(1);
    expect(characters[0].id).toBe('valid-char');
  });

  it('should return empty array for non-existent directory', async () => {
    const manager = new CharacterManager(path.join(tmpDir, 'nonexistent'));
    const characters = await manager.listCharacters();
    expect(characters).toEqual([]);
  });

  it('should load a character by ID', async () => {
    await createValidCharacterDir(tmpDir, 'my-char');

    const manager = new CharacterManager(tmpDir);
    const character = await manager.loadCharacter('my-char');

    expect(character.isLoaded).toBe(true);
    expect(character.metadata.id).toBe('my-char');
  });

  it('should throw when loading a non-existent character', async () => {
    const manager = new CharacterManager(tmpDir);
    await expect(manager.loadCharacter('ghost')).rejects.toThrow(
      'Character directory not found',
    );
  });

  it('should check if character exists', async () => {
    await createValidCharacterDir(tmpDir, 'exists');

    const manager = new CharacterManager(tmpDir);

    expect(await manager.characterExists('exists')).toBe(true);
    expect(await manager.characterExists('nope')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// CharacterValidator
// ---------------------------------------------------------------------------

describe('CharacterValidator', () => {
  let tmpDir: string;
  const validator = new CharacterValidator();

  beforeEach(async () => {
    tmpDir = await createTempDir();
  });

  afterEach(async () => {
    await removeTempDir(tmpDir);
  });

  it('should accept a fully valid character', async () => {
    const charDir = await createValidCharacterDir(tmpDir, 'valid', 4000);
    const character = new Character(charDir);
    await character.load();

    const result = validator.validateContext(character);

    expect(result.valid).toBe(true);
    expect(result.errorCount).toBe(0);
  });

  it('should reject a character with insufficient context words', async () => {
    // Create character with very few words
    const charDir = path.join(tmpDir, 'few-words');
    const contextDir = path.join(charDir, 'context');
    await fs.promises.mkdir(contextDir, { recursive: true });

    await fs.promises.writeFile(
      path.join(charDir, 'metadata.json'),
      JSON.stringify(validMetadata()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'personality.json'),
      JSON.stringify(validPersonality()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'voice_config.json'),
      JSON.stringify(validVoiceConfig()),
    );

    await fs.promises.writeFile(
      path.join(contextDir, '01_biografia.md'),
      '# Biografia\n\nShort text about biografia.',
    );
    await fs.promises.writeFile(
      path.join(contextDir, '02_logros.md'),
      '# Logros\n\nShort text about logros.',
    );
    await fs.promises.writeFile(
      path.join(contextDir, '03_personalidad.md'),
      '# Personalidad\n\nShort text about personalidad.',
    );

    const character = new Character(charDir);
    await character.load();

    const result = validator.validateContext(character);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.message.includes('Insufficient context'))).toBe(true);
  });

  it('should reject a character with missing required sections', async () => {
    // Create character with enough words but no required section keywords
    const charDir = path.join(tmpDir, 'no-sections');
    const contextDir = path.join(charDir, 'context');
    await fs.promises.mkdir(contextDir, { recursive: true });

    await fs.promises.writeFile(
      path.join(charDir, 'metadata.json'),
      JSON.stringify(validMetadata()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'personality.json'),
      JSON.stringify(validPersonality()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'voice_config.json'),
      JSON.stringify(validVoiceConfig()),
    );

    // Write lots of words but without mentioning any required sections
    await fs.promises.writeFile(
      path.join(contextDir, '01_notes.md'),
      generateContextText(4000),
    );

    const character = new Character(charDir);
    await character.load();

    const result = validator.validateContext(character);

    expect(result.valid).toBe(false);
    // Should have errors for missing sections
    const sectionIssues = result.issues.filter((i) => i.message.includes('Required section'));
    expect(sectionIssues.length).toBeGreaterThan(0);
  });

  it('should reject a character with invalid date ranges', async () => {
    const charDir = path.join(tmpDir, 'bad-dates');
    const contextDir = path.join(charDir, 'context');
    await fs.promises.mkdir(contextDir, { recursive: true });

    // birth_year AFTER death_year
    await fs.promises.writeFile(
      path.join(charDir, 'metadata.json'),
      JSON.stringify(validMetadata({ birth_year: 1920, death_year: 1879 })),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'personality.json'),
      JSON.stringify(validPersonality()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'voice_config.json'),
      JSON.stringify(validVoiceConfig()),
    );

    await fs.promises.writeFile(
      path.join(contextDir, '01_biografia.md'),
      `# Biografia\n\n${generateContextText(1500)}`,
    );
    await fs.promises.writeFile(
      path.join(contextDir, '02_logros.md'),
      `# Logros\n\n${generateContextText(1500)}`,
    );
    await fs.promises.writeFile(
      path.join(contextDir, '03_personalidad.md'),
      `# Personalidad\n\n${generateContextText(1500)}`,
    );

    const character = new Character(charDir);
    await character.load();

    const result = validator.validateContext(character);

    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.message.includes('Invalid date range'))).toBe(true);
  });

  it('should report warning and error counts accurately', async () => {
    // Create a character that will fail multiple validations
    const charDir = path.join(tmpDir, 'multi-fail');
    const contextDir = path.join(charDir, 'context');
    await fs.promises.mkdir(contextDir, { recursive: true });

    await fs.promises.writeFile(
      path.join(charDir, 'metadata.json'),
      JSON.stringify(validMetadata({ birth_year: 2000, death_year: 1900 })),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'personality.json'),
      JSON.stringify(validPersonality()),
    );
    await fs.promises.writeFile(
      path.join(charDir, 'voice_config.json'),
      JSON.stringify(validVoiceConfig()),
    );

    // Few words, no sections
    await fs.promises.writeFile(
      path.join(contextDir, '01_notes.md'),
      'Just a few words here.',
    );

    const character = new Character(charDir);
    await character.load();

    const result = validator.validateContext(character);

    expect(result.valid).toBe(false);
    // At minimum: insufficient words + missing sections + invalid dates
    expect(result.errorCount).toBeGreaterThanOrEqual(3);
    expect(result.errorCount).toBe(result.issues.filter((i) => i.severity === 'error').length);
    expect(result.warningCount).toBe(result.issues.filter((i) => i.severity === 'warning').length);
  });
});
