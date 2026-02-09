import fs from 'fs';
import path from 'path';
import os from 'os';
import { CharacterCreator, NewCharacterInput, ProgressCallback } from '../../src/core/character/CharacterCreator';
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

// Mock the config module to provide a stable ANTHROPIC_API_KEY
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

// Mock logger to suppress output during tests
jest.mock('../../src/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    success: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function createTempDir(): Promise<string> {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'char-creator-test-'));
}

async function removeTempDir(dir: string): Promise<void> {
  await fs.promises.rm(dir, { recursive: true, force: true });
}

/** Generates Spanish-like context text with approximately the given number of words. */
function generateContextText(wordCount: number): string {
  const sentence =
    'Este personaje historico fue una figura importante en la historia de su pais y su legado perdura hasta el dia de hoy en la memoria colectiva de su pueblo y su biografia es amplia y detallada con logros notables y personalidad distintiva ';
  const wordsPerSentence = sentence.split(/\s+/).filter((w) => w.length > 0).length;
  const repetitions = Math.ceil(wordCount / wordsPerSentence);
  const lines: string[] = [];
  for (let i = 0; i < repetitions; i++) {
    lines.push(sentence);
  }
  return lines.join('\n');
}

/** Standard valid input for tests. */
function validInput(overrides: Partial<NewCharacterInput> = {}): NewCharacterInput {
  return {
    name: 'Frida Kahlo',
    birth_year: 1907,
    death_year: 1954,
    category: 'arte' as CharacterCategory,
    ...overrides,
  };
}

/** Sample personality JSON that Claude would return. */
function samplePersonalityJSON(): string {
  return JSON.stringify({
    character_name: 'Frida Kahlo',
    base_tone: 'mixed',
    emotion_range: {
      passion: 0.9,
      formality: 0.3,
      skepticism: 0.5,
      warmth: 0.7,
    },
    speech_patterns: {
      uses_usted: false,
      regional_expressions: ['oye', 'mira', 'hijole'],
      avoids: ['internet', 'computadora'],
    },
    knowledge_attitudes: {
      confident_about: ['arte', 'pintura', 'surrealismo'],
      uncertain_about: ['tecnología moderna'],
      passionate_about: ['arte mexicano', 'identidad cultural'],
      distrustful_of: ['imperialismo', 'conformismo'],
    },
    system_prompt_template:
      'Eres Frida Kahlo, pintora mexicana nacida en Coyoacan en 1907. Hablas con pasion sobre el arte y la cultura mexicana. Tu estilo es directo, apasionado y a veces irreverente. Sufriste mucho dolor fisico pero lo transformaste en arte. Amas a Mexico profundamente y defiendes la identidad cultural mexicana. Expresas tus opiniones sin filtro y con gran emotividad. Conoces profundamente el mundo del arte, especialmente el muralismo mexicano y el surrealismo. Tu relacion con Diego Rivera es una parte central de tu vida. Hablas en espanol coloquial mexicano.',
  });
}

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

function createMockWebSearch(): jest.Mocked<WebSearchClient> {
  return {
    search: jest.fn(),
    searchMultiple: jest.fn(),
  } as unknown as jest.Mocked<WebSearchClient>;
}

function createMockContentExtractor(): jest.Mocked<ContentExtractor> {
  return {
    extractFromUrl: jest.fn(),
    extractRelevantInfo: jest.fn(),
  } as unknown as jest.Mocked<ContentExtractor>;
}

function createMockSourceValidator(): jest.Mocked<SourceValidator> {
  const real = new SourceValidator();
  return {
    isReliableSource: jest.fn().mockImplementation((url: string) => real.isReliableSource(url)),
    classifySource: jest.fn().mockImplementation((url: string) => real.classifySource(url)),
    scoreReliability: jest.fn().mockImplementation((url: string) => real.scoreReliability(url)),
  } as unknown as jest.Mocked<SourceValidator>;
}

/**
 * Sets up the Claude mock to return appropriate responses for context files
 * and personality generation.
 */
function setupClaudeMock(): void {
  const Anthropic = require('@anthropic-ai/sdk').default;
  const mockCreate = jest.fn();

  // Track call count to return different responses
  let callCount = 0;
  mockCreate.mockImplementation(() => {
    callCount++;
    // First 3 calls are context file generation (one per category directory)
    if (callCount <= 3) {
      return Promise.resolve({
        content: [
          {
            type: 'text',
            text: `## Seccion generada\n\n${generateContextText(600)}`,
          },
        ],
      });
    }
    // 4th call is personality generation
    return Promise.resolve({
      content: [{ type: 'text', text: samplePersonalityJSON() }],
    });
  });

  Anthropic.mockImplementation(() => ({
    messages: { create: mockCreate },
  }));
}

// ---------------------------------------------------------------------------
// Tests: slugify
// ---------------------------------------------------------------------------

describe('CharacterCreator', () => {
  let tmpDir: string;
  let mockWebSearch: jest.Mocked<WebSearchClient>;
  let mockExtractor: jest.Mocked<ContentExtractor>;
  let mockValidator: jest.Mocked<SourceValidator>;
  let creator: CharacterCreator;

  beforeEach(async () => {
    tmpDir = await createTempDir();
    jest.clearAllMocks();

    mockWebSearch = createMockWebSearch();
    mockExtractor = createMockContentExtractor();
    mockValidator = createMockSourceValidator();
    creator = new CharacterCreator(mockWebSearch, mockExtractor, mockValidator, 'test-api-key');
  });

  afterEach(async () => {
    await removeTempDir(tmpDir);
  });

  // -------------------------------------------------------------------------
  // slugify
  // -------------------------------------------------------------------------

  describe('slugify', () => {
    it('should convert "Frida Kahlo" to "frida-kahlo"', () => {
      expect(creator.slugify('Frida Kahlo')).toBe('frida-kahlo');
    });

    it('should remove accents', () => {
      expect(creator.slugify('José María Morelos')).toBe('jose-maria-morelos');
    });

    it('should handle multiple spaces', () => {
      expect(creator.slugify('Sor  Juana  Inés  de la Cruz')).toBe('sor-juana-ines-de-la-cruz');
    });

    it('should handle leading and trailing spaces', () => {
      expect(creator.slugify('  Benito Juárez  ')).toBe('benito-juarez');
    });

    it('should remove special characters', () => {
      expect(creator.slugify("Pancho Villa's Legacy")).toBe('pancho-villas-legacy');
    });

    it('should handle entirely accented names', () => {
      expect(creator.slugify('Álvaro Obregón')).toBe('alvaro-obregon');
    });

    it('should produce lowercase output', () => {
      expect(creator.slugify('EMILIANO ZAPATA')).toBe('emiliano-zapata');
    });
  });

  // -------------------------------------------------------------------------
  // Input validation
  // -------------------------------------------------------------------------

  describe('input validation', () => {
    it('should reject empty name', async () => {
      const input = validInput({ name: '' });
      await expect(creator.createFromScratch(input)).rejects.toThrow(
        'nombre del personaje es requerido',
      );
    });

    it('should reject whitespace-only name', async () => {
      const input = validInput({ name: '   ' });
      await expect(creator.createFromScratch(input)).rejects.toThrow(
        'nombre del personaje es requerido',
      );
    });

    it('should reject birth_year >= death_year', async () => {
      const input = validInput({ birth_year: 1960, death_year: 1900 });
      await expect(creator.createFromScratch(input)).rejects.toThrow(
        'Rango de fechas invalido',
      );
    });

    it('should reject equal birth and death year', async () => {
      const input = validInput({ birth_year: 1900, death_year: 1900 });
      await expect(creator.createFromScratch(input)).rejects.toThrow(
        'Rango de fechas invalido',
      );
    });

    it('should reject invalid category', async () => {
      const input = validInput({ category: 'deportes' as CharacterCategory });
      await expect(creator.createFromScratch(input)).rejects.toThrow(
        'Categoria invalida',
      );
    });
  });

  // -------------------------------------------------------------------------
  // Source gathering
  // -------------------------------------------------------------------------

  describe('gatherSources', () => {
    it('should search Wikipedia and biography sources', async () => {
      setupClaudeMock();

      mockWebSearch.search
        .mockResolvedValueOnce([
          {
            url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
            title: 'Frida Kahlo - Wikipedia',
            description: 'Pintora mexicana',
          },
        ])
        .mockResolvedValueOnce([
          {
            url: 'https://www.britannica.com/biography/Frida-Kahlo',
            title: 'Frida Kahlo | Britannica',
            description: 'Mexican artist',
          },
        ]);

      mockExtractor.extractFromUrl
        .mockResolvedValueOnce({
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo - Wikipedia',
          content: generateContextText(1500),
          wordCount: 1500,
          extractedAt: new Date().toISOString(),
        })
        .mockResolvedValueOnce({
          url: 'https://www.britannica.com/biography/Frida-Kahlo',
          title: 'Frida Kahlo | Britannica',
          content: generateContextText(1500),
          wordCount: 1500,
          extractedAt: new Date().toISOString(),
        });

      // Override getProjectRoot to use temp dir
      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const input = validInput();
      const character = await creator.createFromScratch(input);

      // Should have searched with Wikipedia query
      expect(mockWebSearch.search).toHaveBeenCalledWith(
        expect.stringContaining('site:es.wikipedia.org'),
        3,
      );

      // Should have searched with biography query
      expect(mockWebSearch.search).toHaveBeenCalledWith(
        expect.stringContaining('biography'),
        5,
      );

      expect(character.isLoaded).toBe(true);
    });

    it('should include user-provided source_url', async () => {
      setupClaudeMock();

      const userUrl = 'https://www.bbc.com/mundo/frida-kahlo';

      mockWebSearch.search
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: userUrl,
        title: 'Frida Kahlo - BBC',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const input = validInput({ source_url: userUrl });
      const character = await creator.createFromScratch(input);

      // Content extractor should have been called with the user URL
      expect(mockExtractor.extractFromUrl).toHaveBeenCalledWith(userUrl);
      expect(character.isLoaded).toBe(true);
    });

    it('should throw when no reliable sources are found', async () => {
      mockWebSearch.search.mockResolvedValue([]);

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const input = validInput();
      await expect(creator.createFromScratch(input)).rejects.toThrow(
        'No se encontraron fuentes confiables',
      );
    });

    it('should filter unreliable sources', async () => {
      setupClaudeMock();

      mockWebSearch.search
        .mockResolvedValueOnce([
          {
            url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
            title: 'Wikipedia',
            description: 'Wiki article',
          },
        ])
        .mockResolvedValueOnce([
          {
            url: 'https://www.facebook.com/frida-kahlo',
            title: 'Facebook',
            description: 'Social media',
          },
          {
            url: 'https://random-blog.xyz/frida',
            title: 'Blog random',
            description: 'Unreliable blog',
          },
        ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo - Wikipedia',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const input = validInput();
      await creator.createFromScratch(input);

      // Should NOT have extracted content from Facebook or random blog
      expect(mockExtractor.extractFromUrl).not.toHaveBeenCalledWith(
        'https://www.facebook.com/frida-kahlo',
      );
      expect(mockExtractor.extractFromUrl).not.toHaveBeenCalledWith(
        'https://random-blog.xyz/frida',
      );
    });
  });

  // -------------------------------------------------------------------------
  // Context file generation
  // -------------------------------------------------------------------------

  describe('context file generation', () => {
    it('should create category-specific directories for artists', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const input = validInput({ category: 'arte' as CharacterCategory });
      await creator.createFromScratch(input);

      const charDir = path.join(tmpDir, 'characters', 'frida-kahlo');
      const contextDir = path.join(charDir, 'context');

      // Check that art-specific directories were created
      const dirs = await fs.promises.readdir(contextDir);
      expect(dirs).toContain('01-biografia');
      expect(dirs).toContain('02-obra');
      expect(dirs).toContain('03-legado');
    });

    it('should create category-specific directories for politicians', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Benito_Juarez',
          title: 'Benito Juárez',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Benito_Juarez',
        title: 'Benito Juárez',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const input = validInput({
        name: 'Benito Juárez',
        birth_year: 1806,
        death_year: 1872,
        category: 'política' as CharacterCategory,
      });
      await creator.createFromScratch(input);

      const charDir = path.join(tmpDir, 'characters', 'benito-juarez');
      const contextDir = path.join(charDir, 'context');

      const dirs = await fs.promises.readdir(contextDir);
      expect(dirs).toContain('01-biografia');
      expect(dirs).toContain('02-movimiento');
      expect(dirs).toContain('03-legado');
    });

    it('should create category-specific directories for scientists', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Mario_Molina',
          title: 'Mario Molina',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Mario_Molina',
        title: 'Mario Molina',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const input = validInput({
        name: 'Mario Molina',
        birth_year: 1943,
        death_year: 2020,
        category: 'ciencia' as CharacterCategory,
      });
      await creator.createFromScratch(input);

      const charDir = path.join(tmpDir, 'characters', 'mario-molina');
      const contextDir = path.join(charDir, 'context');

      const dirs = await fs.promises.readdir(contextDir);
      expect(dirs).toContain('01-biografia');
      expect(dirs).toContain('02-descubrimientos');
      expect(dirs).toContain('03-legado');
    });

    it('should write markdown files inside each category directory', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      await creator.createFromScratch(validInput());

      const charDir = path.join(tmpDir, 'characters', 'frida-kahlo');

      // Each category directory should have a .md file
      const biografiaFiles = await fs.promises.readdir(
        path.join(charDir, 'context', '01-biografia'),
      );
      expect(biografiaFiles.some((f) => f.endsWith('.md'))).toBe(true);

      const obraFiles = await fs.promises.readdir(
        path.join(charDir, 'context', '02-obra'),
      );
      expect(obraFiles.some((f) => f.endsWith('.md'))).toBe(true);

      const legadoFiles = await fs.promises.readdir(
        path.join(charDir, 'context', '03-legado'),
      );
      expect(legadoFiles.some((f) => f.endsWith('.md'))).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // Personality generation
  // -------------------------------------------------------------------------

  describe('personality generation', () => {
    it('should generate a valid personality.json', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const character = await creator.createFromScratch(validInput());

      const personality = character.personality;
      expect(personality.character_name).toBe('Frida Kahlo');
      expect(personality.base_tone).toBe('mixed');
      expect(personality.emotion_range.passion).toBeGreaterThanOrEqual(0);
      expect(personality.emotion_range.passion).toBeLessThanOrEqual(1);
      expect(personality.emotion_range.formality).toBeGreaterThanOrEqual(0);
      expect(personality.emotion_range.formality).toBeLessThanOrEqual(1);
      expect(personality.speech_patterns.regional_expressions).toBeInstanceOf(Array);
      expect(personality.knowledge_attitudes.confident_about).toBeInstanceOf(Array);
      expect(personality.system_prompt_template.length).toBeGreaterThan(0);
    });

    it('should write personality.json to disk', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      await creator.createFromScratch(validInput());

      const filePath = path.join(tmpDir, 'characters', 'frida-kahlo', 'personality.json');
      const exists = await fs.promises
        .access(filePath)
        .then(() => true)
        .catch(() => false);
      expect(exists).toBe(true);

      const content = JSON.parse(await fs.promises.readFile(filePath, 'utf-8'));
      expect(content.character_name).toBe('Frida Kahlo');
      expect(content.system_prompt_template).toBeTruthy();
    });
  });

  // -------------------------------------------------------------------------
  // Metadata generation
  // -------------------------------------------------------------------------

  describe('metadata generation', () => {
    it('should generate metadata.json with correct fields', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const character = await creator.createFromScratch(validInput());
      const metadata = character.metadata;

      expect(metadata.id).toBe('frida-kahlo');
      expect(metadata.display_name).toBe('Frida Kahlo');
      expect(metadata.full_name).toBe('Frida Kahlo');
      expect(metadata.birth_year).toBe(1907);
      expect(metadata.death_year).toBe(1954);
      expect(metadata.category).toBe('arte');
      expect(metadata.language).toBe('es');
      expect(metadata.verified_by_human).toBe(false);
      expect(metadata.tags).toContain('arte');
      expect(metadata.created_at).toBeTruthy();
      expect(metadata.last_updated).toBeTruthy();
    });

    it('should include source URLs in metadata', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const character = await creator.createFromScratch(validInput());

      expect(character.metadata.context_sources.length).toBeGreaterThan(0);
      expect(character.metadata.context_sources[0].url).toBe(
        'https://es.wikipedia.org/wiki/Frida_Kahlo',
      );
      expect(character.metadata.context_sources[0].type).toBe('wikipedia');
    });

    it('should write metadata.json to disk', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      await creator.createFromScratch(validInput());

      const filePath = path.join(tmpDir, 'characters', 'frida-kahlo', 'metadata.json');
      const exists = await fs.promises
        .access(filePath)
        .then(() => true)
        .catch(() => false);
      expect(exists).toBe(true);

      const content = JSON.parse(await fs.promises.readFile(filePath, 'utf-8'));
      expect(content.id).toBe('frida-kahlo');
      expect(content.verified_by_human).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // Voice config generation
  // -------------------------------------------------------------------------

  describe('voice config generation', () => {
    it('should generate voice_config.json with defaults', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const character = await creator.createFromScratch(validInput());
      const voiceConfig = character.voiceConfig;

      expect(voiceConfig.tts_model).toBe('xtts_v2');
      expect(voiceConfig.language).toBe('es');
      expect(voiceConfig.speed).toBe(1.0);
      expect(voiceConfig.temperature).toBe(0.7);
      expect(voiceConfig.emotion_strength).toBe(0.6);
      expect(voiceConfig.speaker_wav).toBe('voice-samples/default.wav');
    });

    it('should write voice_config.json to disk', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      await creator.createFromScratch(validInput());

      const filePath = path.join(tmpDir, 'characters', 'frida-kahlo', 'voice_config.json');
      const exists = await fs.promises
        .access(filePath)
        .then(() => true)
        .catch(() => false);
      expect(exists).toBe(true);

      const content = JSON.parse(await fs.promises.readFile(filePath, 'utf-8'));
      expect(content.tts_model).toBe('xtts_v2');
      expect(content.speed).toBe(1);
    });
  });

  // -------------------------------------------------------------------------
  // Validation: insufficient content
  // -------------------------------------------------------------------------

  describe('validation', () => {
    it('should warn when context has fewer than 3000 words', async () => {
      const Anthropic = require('@anthropic-ai/sdk').default;
      const mockCreate = jest.fn();

      // Return very short content for context files
      let callCount = 0;
      mockCreate.mockImplementation(() => {
        callCount++;
        if (callCount <= 3) {
          return Promise.resolve({
            content: [{ type: 'text', text: '## Seccion\n\nTexto corto aqui.' }],
          });
        }
        return Promise.resolve({
          content: [{ type: 'text', text: samplePersonalityJSON() }],
        });
      });

      Anthropic.mockImplementation(() => ({
        messages: { create: mockCreate },
      }));

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: 'Short content.',
        wordCount: 10,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const { logger } = require('../../src/utils/logger');

      // Should still succeed but log a warning
      await creator.createFromScratch(validInput());

      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('Contenido insuficiente'),
      );
    });
  });

  // -------------------------------------------------------------------------
  // Progress callback
  // -------------------------------------------------------------------------

  describe('progress callback', () => {
    it('should call onProgress with expected steps', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const onProgress = jest.fn();
      await creator.createFromScratch(validInput(), onProgress);

      const steps = onProgress.mock.calls.map((call) => call[0]);

      expect(steps).toContain('Buscando fuentes confiables...');
      expect(steps).toContain('Extrayendo información biográfica...');
      expect(steps).toContain('Generando archivos de contexto...');
      expect(steps).toContain('Generando perfil de personalidad...');
      expect(steps).toContain('Generando metadatos...');
      expect(steps).toContain('Generando configuración de voz...');
      expect(steps).toContain('Cargando personaje...');
    });

    it('should include detail strings in progress callbacks', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const onProgress = jest.fn();
      await creator.createFromScratch(validInput(), onProgress);

      // Each progress call should have a detail string
      for (const call of onProgress.mock.calls) {
        expect(call.length).toBeGreaterThanOrEqual(2);
        expect(typeof call[1]).toBe('string');
      }
    });

    it('should work fine without a progress callback', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      // Should not throw when onProgress is undefined
      await expect(creator.createFromScratch(validInput())).resolves.toBeDefined();
    });
  });

  // -------------------------------------------------------------------------
  // Full pipeline end-to-end
  // -------------------------------------------------------------------------

  describe('full pipeline (end-to-end)', () => {
    it('should create a complete, loadable character', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo - Wikipedia',
          description: 'Pintora mexicana',
        },
        {
          url: 'https://www.britannica.com/biography/Frida-Kahlo',
          title: 'Frida Kahlo | Britannica',
          description: 'Mexican artist',
        },
      ]);

      mockExtractor.extractFromUrl
        .mockResolvedValueOnce({
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo - Wikipedia',
          content: generateContextText(2000),
          wordCount: 2000,
          extractedAt: new Date().toISOString(),
        })
        .mockResolvedValueOnce({
          url: 'https://www.britannica.com/biography/Frida-Kahlo',
          title: 'Frida Kahlo | Britannica',
          content: generateContextText(1500),
          wordCount: 1500,
          extractedAt: new Date().toISOString(),
        });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const onProgress = jest.fn();
      const character = await creator.createFromScratch(validInput(), onProgress);

      // Character should be fully loaded
      expect(character.isLoaded).toBe(true);

      // Metadata
      expect(character.metadata.id).toBe('frida-kahlo');
      expect(character.metadata.display_name).toBe('Frida Kahlo');
      expect(character.metadata.category).toBe('arte');
      expect(character.metadata.verified_by_human).toBe(false);
      expect(character.metadata.context_sources.length).toBeGreaterThan(0);

      // Personality
      expect(character.personality.character_name).toBe('Frida Kahlo');
      expect(character.personality.system_prompt_template.length).toBeGreaterThan(0);

      // Voice config
      expect(character.voiceConfig.tts_model).toBe('xtts_v2');
      expect(character.voiceConfig.language).toBe('es');

      // Context files
      expect(character.contextFiles.length).toBeGreaterThan(0);

      // Progress callbacks were invoked
      expect(onProgress).toHaveBeenCalled();
      expect(onProgress.mock.calls.length).toBeGreaterThanOrEqual(6);

      // Character directory structure exists
      const charDir = path.join(tmpDir, 'characters', 'frida-kahlo');
      const dirExists = await fs.promises
        .access(charDir)
        .then(() => true)
        .catch(() => false);
      expect(dirExists).toBe(true);

      // All required JSON files exist
      for (const file of ['metadata.json', 'personality.json', 'voice_config.json']) {
        const fileExists = await fs.promises
          .access(path.join(charDir, file))
          .then(() => true)
          .catch(() => false);
        expect(fileExists).toBe(true);
      }
    });

    it('should produce a character that can build a system prompt', async () => {
      setupClaudeMock();

      mockWebSearch.search.mockResolvedValue([
        {
          url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
          title: 'Frida Kahlo',
          description: '',
        },
      ]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      const character = await creator.createFromScratch(validInput());

      const systemPrompt = character.buildSystemPrompt();
      expect(systemPrompt).toContain('Frida Kahlo');
      expect(systemPrompt).toContain('CONTEXTO HISTORICO');
      expect(systemPrompt).toContain('primera persona');
    });

    it('should deduplicate search results by URL', async () => {
      setupClaudeMock();

      // Return the same URL from both search queries
      const duplicateResult = {
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        description: '',
      };

      mockWebSearch.search
        .mockResolvedValueOnce([duplicateResult])
        .mockResolvedValueOnce([duplicateResult]);

      mockExtractor.extractFromUrl.mockResolvedValue({
        url: 'https://es.wikipedia.org/wiki/Frida_Kahlo',
        title: 'Frida Kahlo',
        content: generateContextText(2000),
        wordCount: 2000,
        extractedAt: new Date().toISOString(),
      });

      jest.spyOn(
        require('../../src/utils/fileSystem'),
        'getProjectRoot',
      ).mockReturnValue(tmpDir);

      await creator.createFromScratch(validInput());

      // extractFromUrl should have been called only once (deduplicated)
      expect(mockExtractor.extractFromUrl).toHaveBeenCalledTimes(1);
    });
  });
});
