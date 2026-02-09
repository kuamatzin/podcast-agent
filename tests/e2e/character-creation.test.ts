import fs from 'fs';
import path from 'path';
import os from 'os';
import { CharacterCreator, NewCharacterInput } from '../../src/core/character/CharacterCreator';
import { CharacterManager } from '../../src/core/character/CharacterManager';
import { WebSearchClient } from '../../src/services/research/WebSearchClient';
import { ContentExtractor } from '../../src/services/research/ContentExtractor';
import { SourceValidator } from '../../src/services/research/SourceValidator';
import type { CharacterCategory } from '../../src/types';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

// Mock the Anthropic SDK
jest.mock('@anthropic-ai/sdk', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn(),
      },
    })),
  };
});

// Mock config
jest.mock('../../src/utils/config', () => ({
  config: {
    ANTHROPIC_API_KEY: 'test-anthropic-key',
    BRAVE_SEARCH_API_KEY: 'test-brave-key',
    LOG_LEVEL: 'error',
    TTS_SERVER_URL: 'http://localhost:8000',
    NODE_ENV: 'test',
  },
  configWarnings: [],
}));

// Suppress logger output
jest.mock('../../src/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    success: jest.fn(),
  },
}));

// Mock getProjectRoot to use temp dir
let mockProjectRoot = '';
jest.mock('../../src/utils/fileSystem', () => {
  const actual = jest.requireActual('../../src/utils/fileSystem');
  return {
    ...actual,
    getProjectRoot: () => mockProjectRoot,
  };
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function createTempDir(): Promise<string> {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'e2e-charcreate-'));
}

async function removeTempDir(dir: string): Promise<void> {
  await fs.promises.rm(dir, { recursive: true, force: true });
}

/** Generates context text with approximately the given number of words. */
function generateContextText(wordCount: number): string {
  const words = [
    'historia', 'revolucion', 'pueblo', 'tierra', 'libertad', 'lucha',
    'gobierno', 'nacion', 'patria', 'justicia', 'derecho', 'reforma',
    'movimiento', 'sociedad', 'cultura', 'educacion', 'progreso', 'cambio',
    'lider', 'heroe', 'batalla', 'victoria', 'derrota', 'sacrificio',
  ];
  const result: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    result.push(words[i % words.length]);
  }
  return result.join(' ');
}

// ===========================================================================
// E2E: Character Creation (Mock-based)
// ===========================================================================

describe('E2E: Character Creation', () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = await createTempDir();
    mockProjectRoot = tmpDir;

    // Create the characters directory
    await fs.promises.mkdir(path.join(tmpDir, 'characters'), { recursive: true });
  });

  afterAll(async () => {
    await removeTempDir(tmpDir);
  });

  // -------------------------------------------------------------------------
  // Test: Verify existing character directory structure
  // -------------------------------------------------------------------------

  describe('existing character structure validation', () => {
    const PROJECT_ROOT = path.resolve(__dirname, '../..');
    const CHARACTERS_DIR = path.join(PROJECT_ROOT, 'characters');

    it('should verify emiliano-zapata has correct directory structure', async () => {
      const zapataDir = path.join(CHARACTERS_DIR, 'emiliano-zapata');

      // Required files
      const metadataExists = await fs.promises.stat(path.join(zapataDir, 'metadata.json'));
      expect(metadataExists.isFile()).toBe(true);

      const personalityExists = await fs.promises.stat(path.join(zapataDir, 'personality.json'));
      expect(personalityExists.isFile()).toBe(true);

      const voiceExists = await fs.promises.stat(path.join(zapataDir, 'voice_config.json'));
      expect(voiceExists.isFile()).toBe(true);

      // Context directory
      const contextDir = await fs.promises.stat(path.join(zapataDir, 'context'));
      expect(contextDir.isDirectory()).toBe(true);

      // Context subdirectories
      const contextEntries = await fs.promises.readdir(path.join(zapataDir, 'context'));
      expect(contextEntries.length).toBeGreaterThan(0);
    });

    it('should verify marie-curie has correct directory structure', async () => {
      const curieDir = path.join(CHARACTERS_DIR, 'marie-curie');

      const metadataExists = await fs.promises.stat(path.join(curieDir, 'metadata.json'));
      expect(metadataExists.isFile()).toBe(true);

      const personalityExists = await fs.promises.stat(path.join(curieDir, 'personality.json'));
      expect(personalityExists.isFile()).toBe(true);

      const voiceExists = await fs.promises.stat(path.join(curieDir, 'voice_config.json'));
      expect(voiceExists.isFile()).toBe(true);
    });

    it('should verify nikola-tesla has correct directory structure', async () => {
      const teslaDir = path.join(CHARACTERS_DIR, 'nikola-tesla');

      const metadataExists = await fs.promises.stat(path.join(teslaDir, 'metadata.json'));
      expect(metadataExists.isFile()).toBe(true);

      const personalityExists = await fs.promises.stat(path.join(teslaDir, 'personality.json'));
      expect(personalityExists.isFile()).toBe(true);

      const voiceExists = await fs.promises.stat(path.join(teslaDir, 'voice_config.json'));
      expect(voiceExists.isFile()).toBe(true);
    });

    it('should list all three characters via CharacterManager', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);
      const characters = await manager.listCharacters();

      expect(characters.length).toBe(3);

      const ids = characters.map((c) => c.id);
      expect(ids).toContain('emiliano-zapata');
      expect(ids).toContain('marie-curie');
      expect(ids).toContain('nikola-tesla');
    });

    it('should load each character successfully', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);

      const zapata = await manager.loadCharacter('emiliano-zapata');
      expect(zapata.isLoaded).toBe(true);
      expect(zapata.metadata.category).toBe('política');

      const curie = await manager.loadCharacter('marie-curie');
      expect(curie.isLoaded).toBe(true);
      expect(curie.metadata.category).toBe('ciencia');

      const tesla = await manager.loadCharacter('nikola-tesla');
      expect(tesla.isLoaded).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // Test: Manually created character directory structure
  // -------------------------------------------------------------------------

  describe('manual character directory creation', () => {
    it('should create a character directory structure and load it', async () => {
      const charId = 'test-historical-figure';
      const charDir = path.join(tmpDir, 'characters', charId);

      // Create directory structure
      await fs.promises.mkdir(charDir, { recursive: true });
      await fs.promises.mkdir(path.join(charDir, 'context', '01-biografia'), { recursive: true });

      // Write metadata.json
      const metadata = {
        id: charId,
        display_name: 'Test Historical Figure',
        full_name: 'Test Historical Figure III',
        birth_year: 1800,
        death_year: 1870,
        category: 'ciencia',
        nationality: 'britanica',
        language: 'es',
        context_sources: [
          {
            url: 'https://example.com/test',
            type: 'wikipedia',
            reliability: 'medium',
            date_accessed: '2026-01-01',
          },
        ],
        created_at: '2026-01-01T00:00:00Z',
        last_updated: '2026-01-01T00:00:00Z',
        total_context_words: 500,
        verified_by_human: false,
        tags: ['test', 'science'],
      };

      await fs.promises.writeFile(
        path.join(charDir, 'metadata.json'),
        JSON.stringify(metadata, null, 2),
      );

      // Write personality.json
      const personality = {
        character_name: 'Test Historical Figure',
        base_tone: 'formal',
        emotion_range: {
          passion: 0.5,
          formality: 0.8,
          skepticism: 0.3,
          warmth: 0.6,
        },
        speech_patterns: {
          uses_usted: true,
          regional_expressions: ['indubitably'],
          avoids: ['slang'],
        },
        knowledge_attitudes: {
          confident_about: ['science'],
          uncertain_about: ['politics'],
          passionate_about: ['discovery'],
          distrustful_of: ['charlatans'],
        },
        system_prompt_template: 'You are Test Historical Figure, a renowned scientist of the 19th century.',
      };

      await fs.promises.writeFile(
        path.join(charDir, 'personality.json'),
        JSON.stringify(personality, null, 2),
      );

      // Write voice_config.json
      const voiceConfig = {
        tts_model: 'xtts_v2',
        speaker_wav: 'test-figure.wav',
        language: 'es',
        speed: 1.0,
        temperature: 0.7,
        emotion_strength: 0.6,
      };

      await fs.promises.writeFile(
        path.join(charDir, 'voice_config.json'),
        JSON.stringify(voiceConfig, null, 2),
      );

      // Write context file
      await fs.promises.writeFile(
        path.join(charDir, 'context', '01-biografia', '01_early_life.md'),
        '# Early Life\n\nTest Historical Figure was born in 1800 in London.',
      );

      // Verify we can load it with CharacterManager
      const manager = new CharacterManager(path.join(tmpDir, 'characters'));
      const characters = await manager.listCharacters();
      const found = characters.find((c) => c.id === charId);
      expect(found).toBeDefined();
      expect(found!.display_name).toBe('Test Historical Figure');

      // Load the full character
      const character = await manager.loadCharacter(charId);
      expect(character.isLoaded).toBe(true);
      expect(character.metadata.id).toBe(charId);
      expect(character.metadata.birth_year).toBe(1800);
      expect(character.metadata.death_year).toBe(1870);
      expect(character.personality.base_tone).toBe('formal');
      expect(character.voiceConfig.tts_model).toBe('xtts_v2');
      expect(character.contextContent).toContain('Early Life');
      expect(character.contextFiles.length).toBeGreaterThan(0);

      // Verify system prompt can be built
      const prompt = character.buildSystemPrompt();
      expect(prompt).toContain('Test Historical Figure');
      expect(prompt).toContain('INSTRUCCIONES');
    });

    it('should fail to load a character with missing metadata.json', async () => {
      const badId = 'missing-metadata-char';
      const badDir = path.join(tmpDir, 'characters', badId);
      await fs.promises.mkdir(badDir, { recursive: true });

      const manager = new CharacterManager(path.join(tmpDir, 'characters'));

      await expect(manager.loadCharacter(badId)).rejects.toThrow();
    });

    it('should fail to load a character with invalid metadata schema', async () => {
      const badId = 'bad-schema-char';
      const badDir = path.join(tmpDir, 'characters', badId);
      await fs.promises.mkdir(badDir, { recursive: true });

      // Write metadata with missing required fields
      await fs.promises.writeFile(
        path.join(badDir, 'metadata.json'),
        JSON.stringify({ id: badId, display_name: 'Bad' }),
      );

      const manager = new CharacterManager(path.join(tmpDir, 'characters'));

      await expect(manager.loadCharacter(badId)).rejects.toThrow();
    });
  });

  // -------------------------------------------------------------------------
  // Test: Character metadata validation
  // -------------------------------------------------------------------------

  describe('character metadata validation', () => {
    const PROJECT_ROOT = path.resolve(__dirname, '../..');
    const CHARACTERS_DIR = path.join(PROJECT_ROOT, 'characters');

    it('should have valid date ranges for all characters', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);
      const characters = await manager.listCharacters();

      for (const summary of characters) {
        const char = await manager.loadCharacter(summary.id);
        expect(char.metadata.birth_year).toBeLessThan(char.metadata.death_year);
        expect(char.metadata.birth_year).toBeGreaterThan(0);
        expect(char.metadata.death_year).toBeLessThan(2100);
      }
    });

    it('should have non-empty context for all characters', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);
      const characters = await manager.listCharacters();

      for (const summary of characters) {
        const char = await manager.loadCharacter(summary.id);
        expect(char.contextContent.length).toBeGreaterThan(0);
        expect(char.contextFiles.length).toBeGreaterThan(0);
        expect(summary.total_context_words).toBeGreaterThan(0);
      }
    });

    it('should have valid personality configs for all characters', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);
      const characters = await manager.listCharacters();

      for (const summary of characters) {
        const char = await manager.loadCharacter(summary.id);
        expect(char.personality.character_name).toBeTruthy();
        expect(char.personality.system_prompt_template).toBeTruthy();
        expect(char.personality.emotion_range.passion).toBeGreaterThanOrEqual(0);
        expect(char.personality.emotion_range.passion).toBeLessThanOrEqual(1);
        expect(char.personality.emotion_range.formality).toBeGreaterThanOrEqual(0);
        expect(char.personality.emotion_range.formality).toBeLessThanOrEqual(1);
      }
    });

    it('should have valid voice configs for all characters', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);
      const characters = await manager.listCharacters();

      for (const summary of characters) {
        const char = await manager.loadCharacter(summary.id);
        expect(char.voiceConfig.tts_model).toBe('xtts_v2');
        expect(char.voiceConfig.speaker_wav).toBeTruthy();
        expect(char.voiceConfig.speed).toBeGreaterThan(0);
      }
    });
  });

  // -------------------------------------------------------------------------
  // Test: Character existence checks
  // -------------------------------------------------------------------------

  describe('character existence', () => {
    const PROJECT_ROOT = path.resolve(__dirname, '../..');
    const CHARACTERS_DIR = path.join(PROJECT_ROOT, 'characters');

    it('should confirm existing characters exist', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);

      expect(await manager.characterExists('emiliano-zapata')).toBe(true);
      expect(await manager.characterExists('marie-curie')).toBe(true);
      expect(await manager.characterExists('nikola-tesla')).toBe(true);
    });

    it('should report non-existing characters as false', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);

      expect(await manager.characterExists('napoleon-bonaparte')).toBe(false);
      expect(await manager.characterExists('nonexistent-person')).toBe(false);
    });

    it('should throw when loading a non-existent character', async () => {
      const manager = new CharacterManager(CHARACTERS_DIR);

      await expect(manager.loadCharacter('nonexistent-person')).rejects.toThrow(
        'Character directory not found',
      );
    });

    it('should return empty list for non-existent characters directory', async () => {
      const manager = new CharacterManager('/tmp/nonexistent-chars-dir');
      const characters = await manager.listCharacters();
      expect(characters).toEqual([]);
    });
  });
});
