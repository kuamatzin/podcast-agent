import fs from 'fs';
import path from 'path';
import Anthropic from '@anthropic-ai/sdk';
import { CharacterCategory, PersonalityConfig, CharacterMetadata, VoiceConfig, ContextSource } from '../../types';
import { WebSearchClient, SearchResult } from '../../services/research/WebSearchClient';
import { ContentExtractor } from '../../services/research/ContentExtractor';
import { SourceValidator } from '../../services/research/SourceValidator';
import { ensureDirectory, writeJSON, getProjectRoot } from '../../utils/fileSystem';
import { logger } from '../../utils/logger';
import { config } from '../../utils/config';
import { Character } from './Character';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Input data needed to create a new character from scratch. */
export interface NewCharacterInput {
  name: string;
  birth_year: number;
  death_year: number;
  category: CharacterCategory;
  source_url?: string;
}

/** Callback invoked to report progress during character creation. */
export type ProgressCallback = (step: string, detail?: string) => void;

/** Internal representation of a gathered source with extracted content. */
interface GatheredSource {
  url: string;
  title: string;
  content: string;
  reliability: string;
}

/** Category-specific context directory mappings. */
const CATEGORY_DIRECTORIES: Record<CharacterCategory, string[]> = {
  'política': ['01-biografia', '02-movimiento', '03-legado'],
  'ciencia': ['01-biografia', '02-descubrimientos', '03-legado'],
  'arte': ['01-biografia', '02-obra', '03-legado'],
  'filosofía': ['01-biografia', '02-pensamiento', '03-legado'],
  'tecnología': ['01-biografia', '02-innovaciones', '03-legado'],
};

/** Default nationality inference tags based on category. */
const CATEGORY_TAGS: Record<CharacterCategory, string[]> = {
  'política': ['historia', 'política', 'gobierno', 'liderazgo'],
  'ciencia': ['ciencia', 'investigación', 'descubrimiento'],
  'arte': ['arte', 'cultura', 'creatividad'],
  'filosofía': ['filosofía', 'pensamiento', 'ideas'],
  'tecnología': ['tecnología', 'innovación', 'invención'],
};

/** Minimum total word count across all context files. */
const MIN_CONTEXT_WORDS = 3000;

// ---------------------------------------------------------------------------
// CharacterCreator
// ---------------------------------------------------------------------------

/**
 * Automatically researches and creates new historical characters with complete
 * context files, personality config, and metadata.
 *
 * Orchestrates web search, content extraction, source validation, and
 * Claude-based generation to produce a fully loadable character directory.
 */
export class CharacterCreator {
  private readonly webSearch: WebSearchClient;
  private readonly contentExtractor: ContentExtractor;
  private readonly sourceValidator: SourceValidator;
  private readonly anthropicApiKey: string | undefined;

  constructor(
    webSearch: WebSearchClient,
    contentExtractor: ContentExtractor,
    sourceValidator: SourceValidator,
    anthropicApiKey?: string,
  ) {
    this.webSearch = webSearch;
    this.contentExtractor = contentExtractor;
    this.sourceValidator = sourceValidator;
    this.anthropicApiKey = anthropicApiKey ?? config.ANTHROPIC_API_KEY;
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Full pipeline to create a new historical character from scratch.
   *
   * Steps:
   * 1. Validate input
   * 2. Generate character ID
   * 3. Gather sources via web search
   * 4. Extract and organize information
   * 5. Generate context files
   * 6. Generate personality config
   * 7. Generate metadata
   * 8. Generate voice config
   * 9. Validate sufficiency
   * 10. Load and return Character
   *
   * @param input - Basic information about the character to create.
   * @param onProgress - Optional callback for progress reporting.
   * @returns The fully loaded Character instance.
   */
  async createFromScratch(
    input: NewCharacterInput,
    onProgress?: ProgressCallback,
  ): Promise<Character> {
    // 1. Validate input
    this.validateInput(input);

    // 2. Generate character ID
    const id = this.slugify(input.name);
    const charDir = path.join(getProjectRoot(), 'characters', id);

    logger.info(`Creando personaje: ${input.name} (${id})`);

    // 3. Gather sources
    onProgress?.('Buscando fuentes confiables...', `Investigando sobre ${input.name}`);
    const sources = await this.gatherSources(input);

    if (sources.length === 0) {
      throw new Error(
        `No se encontraron fuentes confiables para "${input.name}". Verifique el nombre e intente de nuevo.`,
      );
    }

    logger.info(`Fuentes recopiladas: ${sources.length}`);

    // 4. Extract and organize information
    onProgress?.('Extrayendo información biográfica...', `Procesando ${sources.length} fuentes`);

    // 5. Generate context files
    onProgress?.('Generando archivos de contexto...', `Creando estructura en characters/${id}/`);
    await this.generateContextFiles(sources, input, charDir);

    // 6. Generate personality config
    onProgress?.('Generando perfil de personalidad...', `Analizando personalidad de ${input.name}`);
    await this.generatePersonality(sources, input, charDir);

    // 7. Generate metadata
    onProgress?.('Generando metadatos...', `Registrando fuentes y estadísticas`);
    await this.generateMetadata(input, sources, charDir);

    // 8. Generate voice config
    onProgress?.('Generando configuración de voz...', `Configuración TTS para ${input.name}`);
    await this.generateVoiceConfig(input, charDir);

    // 9. Validate sufficiency
    const totalWords = await this.countContextWords(charDir);
    if (totalWords < MIN_CONTEXT_WORDS) {
      logger.warn(
        `Contenido insuficiente: ${totalWords} palabras (mínimo ${MIN_CONTEXT_WORDS}). ` +
        `El personaje puede necesitar enriquecimiento manual.`,
      );
    }

    // 10. Load and return Character
    onProgress?.('Cargando personaje...', `Verificando estructura completa`);
    const character = new Character(charDir);
    await character.load();

    logger.success(`Personaje creado exitosamente: ${input.name} (${id})`);
    return character;
  }

  // ---------------------------------------------------------------------------
  // Source gathering
  // ---------------------------------------------------------------------------

  /**
   * Searches the web and extracts content from reliable sources.
   *
   * Strategy:
   * 1. Search Wikipedia (Spanish) for the character
   * 2. If a source_url was provided, extract it too
   * 3. Perform additional biography searches
   * 4. Filter to reliable sources via SourceValidator
   * 5. Take top 3-5 sources
   * 6. Extract full content from each via ContentExtractor
   */
  private async gatherSources(input: NewCharacterInput): Promise<GatheredSource[]> {
    const allSearchResults: SearchResult[] = [];

    // Search Wikipedia (Spanish)
    const wikiQuery = `${input.name} site:es.wikipedia.org`;
    const wikiResults = await this.webSearch.search(wikiQuery, 3);
    allSearchResults.push(...wikiResults);

    // Additional biography searches
    const bioQuery = `${input.name} biography ${input.birth_year}`;
    const bioResults = await this.webSearch.search(bioQuery, 5);
    allSearchResults.push(...bioResults);

    // Deduplicate by URL
    const uniqueUrls = new Map<string, SearchResult>();
    for (const result of allSearchResults) {
      if (!uniqueUrls.has(result.url)) {
        uniqueUrls.set(result.url, result);
      }
    }

    // Filter to reliable sources
    const reliableResults = Array.from(uniqueUrls.values()).filter((r) =>
      this.sourceValidator.isReliableSource(r.url),
    );

    // If user provided a source URL, include it
    if (input.source_url) {
      const hasUserUrl = reliableResults.some((r) => r.url === input.source_url);
      if (!hasUserUrl) {
        reliableResults.unshift({
          url: input.source_url,
          title: input.name,
          description: '',
        });
      }
    }

    // Take top 5 sources
    const topResults = reliableResults.slice(0, 5);

    // Extract content from each source
    const gathered: GatheredSource[] = [];
    for (const result of topResults) {
      const extracted = await this.contentExtractor.extractFromUrl(result.url);
      if (extracted.content.trim().length > 0) {
        gathered.push({
          url: result.url,
          title: extracted.title || result.title,
          content: extracted.content,
          reliability: this.sourceValidator.scoreReliability(result.url),
        });
      }
    }

    return gathered;
  }

  // ---------------------------------------------------------------------------
  // Context file generation
  // ---------------------------------------------------------------------------

  /**
   * Uses Claude Sonnet to analyze gathered source material and generate
   * organized context markdown files.
   *
   * Creates a directory structure based on the character's category:
   * - politicians: 01-biografia/, 02-movimiento/, 03-legado/
   * - scientists: 01-biografia/, 02-descubrimientos/, 03-legado/
   * - artists: 01-biografia/, 02-obra/, 03-legado/
   * etc.
   *
   * Each file should be 300-800 words. Total must exceed 3000 words.
   */
  private async generateContextFiles(
    sources: GatheredSource[],
    input: NewCharacterInput,
    charDir: string,
  ): Promise<void> {
    const contextDir = path.join(charDir, 'context');
    const categories = CATEGORY_DIRECTORIES[input.category];
    const combinedContent = sources.map((s) => `[Fuente: ${s.title}]\n${s.content}`).join('\n\n---\n\n');

    for (const category of categories) {
      const categoryDir = path.join(contextDir, category);
      await ensureDirectory(categoryDir);

      const categoryLabel = category.replace(/^\d+-/, '');
      const prompt = this.buildContextPrompt(input, categoryLabel, combinedContent);

      const content = await this.callClaude(prompt);
      const filePath = path.join(categoryDir, `${categoryLabel}.md`);
      await fs.promises.writeFile(filePath, content, 'utf-8');

      logger.debug(`Archivo de contexto generado: ${filePath}`);
    }
  }

  /**
   * Builds the prompt for generating a single context category file.
   */
  private buildContextPrompt(
    input: NewCharacterInput,
    category: string,
    sourceContent: string,
  ): string {
    return `Eres un historiador experto. Analiza el siguiente material de investigacion sobre ${input.name} (${input.birth_year}-${input.death_year}), una figura historica en la categoria de ${input.category}.

Genera un archivo de contexto en espanol sobre el tema: "${category}".

Requisitos:
- El contenido debe tener entre 500 y 800 palabras
- Incluir fechas especificas, eventos, citas cuando esten disponibles
- Organizar con encabezados markdown (## y ###)
- Escribir en tercera persona, como referencia historica
- Incluir detalles concretos y verificables
- NO inventar informacion que no este en las fuentes
- Si no hay suficiente informacion sobre el tema, complementa con conocimiento historico general sobre el personaje

Material de investigacion:
${sourceContent}

Genera SOLO el contenido markdown, sin explicaciones adicionales.`;
  }

  // ---------------------------------------------------------------------------
  // Personality generation
  // ---------------------------------------------------------------------------

  /**
   * Uses Claude Sonnet to analyze source material and infer the character's
   * personality, generating a complete PersonalityConfig.
   */
  private async generatePersonality(
    sources: GatheredSource[],
    input: NewCharacterInput,
    charDir: string,
  ): Promise<PersonalityConfig> {
    const combinedContent = sources.map((s) => s.content).join('\n\n');

    const prompt = `Eres un experto en psicologia historica y creacion de personajes. Analiza el siguiente material sobre ${input.name} (${input.birth_year}-${input.death_year}), una figura de la categoria "${input.category}".

Genera un perfil de personalidad en formato JSON para simular conversaciones como este personaje historico.

El JSON debe tener EXACTAMENTE esta estructura:
{
  "character_name": "${input.name}",
  "base_tone": "formal" | "colloquial" | "mixed",
  "emotion_range": {
    "passion": 0.0-1.0,
    "formality": 0.0-1.0,
    "skepticism": 0.0-1.0,
    "warmth": 0.0-1.0
  },
  "speech_patterns": {
    "uses_usted": true/false,
    "regional_expressions": ["expresion1", "expresion2", ...],
    "avoids": ["palabra1", "palabra2", ...]
  },
  "knowledge_attitudes": {
    "confident_about": ["tema1", "tema2", ...],
    "uncertain_about": ["tema1", "tema2", ...],
    "passionate_about": ["tema1", "tema2", ...],
    "distrustful_of": ["tema1", "tema2", ...]
  },
  "system_prompt_template": "Un prompt detallado de 200-500 palabras que defina como habla y piensa el personaje..."
}

Notas para el system_prompt_template:
- Debe estar en espanol
- Debe incluir rasgos especificos de personalidad del personaje
- Debe mencionar su epoca, contexto historico y forma de hablar
- Debe indicar temas sobre los que el personaje tiene opiniones fuertes
- Debe ser detallado y especifico, no generico
- Debe estar en primera persona, como instrucciones para el personaje

Material de investigacion:
${combinedContent}

Responde UNICAMENTE con el JSON valido, sin explicaciones ni bloques de codigo.`;

    const responseText = await this.callClaude(prompt);
    const personality = this.parseJSON<PersonalityConfig>(responseText);

    // Ensure required fields are present with fallbacks
    const validated: PersonalityConfig = {
      character_name: personality.character_name || input.name,
      base_tone: personality.base_tone || 'mixed',
      emotion_range: {
        passion: this.clamp(personality.emotion_range?.passion ?? 0.5),
        formality: this.clamp(personality.emotion_range?.formality ?? 0.5),
        skepticism: this.clamp(personality.emotion_range?.skepticism ?? 0.5),
        warmth: this.clamp(personality.emotion_range?.warmth ?? 0.5),
      },
      speech_patterns: {
        uses_usted: personality.speech_patterns?.uses_usted ?? true,
        regional_expressions: personality.speech_patterns?.regional_expressions ?? [],
        avoids: personality.speech_patterns?.avoids ?? [],
      },
      knowledge_attitudes: {
        confident_about: personality.knowledge_attitudes?.confident_about ?? [],
        uncertain_about: personality.knowledge_attitudes?.uncertain_about ?? [],
        passionate_about: personality.knowledge_attitudes?.passionate_about ?? [],
        distrustful_of: personality.knowledge_attitudes?.distrustful_of ?? [],
      },
      system_prompt_template:
        personality.system_prompt_template ||
        `Eres ${input.name}, una figura historica. Responde como si fueras esta persona.`,
    };

    await writeJSON(path.join(charDir, 'personality.json'), validated);
    logger.debug(`Personalidad generada para ${input.name}`);

    return validated;
  }

  // ---------------------------------------------------------------------------
  // Metadata generation
  // ---------------------------------------------------------------------------

  /**
   * Generates metadata.json with all required fields, including source tracking
   * and word counts.
   */
  private async generateMetadata(
    input: NewCharacterInput,
    sources: GatheredSource[],
    charDir: string,
  ): Promise<CharacterMetadata> {
    const id = this.slugify(input.name);
    const now = new Date().toISOString();
    const totalWords = await this.countContextWords(charDir);

    const contextSources: ContextSource[] = sources.map((s) => ({
      url: s.url,
      type: this.mapSourceType(s.url),
      reliability: s.reliability as 'high' | 'medium' | 'low',
      date_accessed: now,
    }));

    const tags = [...CATEGORY_TAGS[input.category]];

    const metadata: CharacterMetadata = {
      id,
      display_name: input.name,
      full_name: input.name,
      birth_year: input.birth_year,
      death_year: input.death_year,
      category: input.category,
      nationality: 'Desconocida',
      language: 'es',
      context_sources: contextSources,
      created_at: now,
      last_updated: now,
      total_context_words: totalWords,
      verified_by_human: false,
      tags,
    };

    await writeJSON(path.join(charDir, 'metadata.json'), metadata);
    logger.debug(`Metadatos generados para ${input.name}`);

    return metadata;
  }

  // ---------------------------------------------------------------------------
  // Voice config generation
  // ---------------------------------------------------------------------------

  /**
   * Generates voice_config.json with sensible defaults for TTS synthesis.
   */
  private async generateVoiceConfig(
    input: NewCharacterInput,
    charDir: string,
  ): Promise<VoiceConfig> {
    const voiceConfig: VoiceConfig = {
      tts_model: 'xtts_v2',
      speaker_wav: 'voice-samples/default.wav',
      language: 'es',
      speed: 1.0,
      temperature: 0.7,
      emotion_strength: 0.6,
    };

    await writeJSON(path.join(charDir, 'voice_config.json'), voiceConfig);
    logger.debug(`Configuracion de voz generada para ${input.name}`);

    return voiceConfig;
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Converts a character name to a URL-friendly slug.
   * Removes accents, lowercases, and replaces spaces with hyphens.
   *
   * @example slugify("Frida Kahlo") // "frida-kahlo"
   * @example slugify("José María Morelos") // "jose-maria-morelos"
   */
  slugify(name: string): string {
    return name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Validates the input fields for character creation.
   */
  private validateInput(input: NewCharacterInput): void {
    if (!input.name || input.name.trim().length === 0) {
      throw new Error('El nombre del personaje es requerido.');
    }

    if (!input.birth_year || !input.death_year) {
      throw new Error('Los anos de nacimiento y muerte son requeridos.');
    }

    if (input.birth_year >= input.death_year) {
      throw new Error(
        `Rango de fechas invalido: nacimiento (${input.birth_year}) debe ser anterior a muerte (${input.death_year}).`,
      );
    }

    const validCategories: CharacterCategory[] = ['política', 'ciencia', 'arte', 'filosofía', 'tecnología'];
    if (!validCategories.includes(input.category)) {
      throw new Error(
        `Categoria invalida: "${input.category}". Categorias validas: ${validCategories.join(', ')}`,
      );
    }
  }

  /**
   * Calls Claude Sonnet to generate text content.
   */
  private async callClaude(prompt: string): Promise<string> {
    if (!this.anthropicApiKey) {
      throw new Error(
        'ANTHROPIC_API_KEY no configurada. Se requiere para la generacion de personajes.',
      );
    }

    const client = new Anthropic({ apiKey: this.anthropicApiKey });

    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = response.content.find((b) => b.type === 'text')?.text ?? '';
    return text.trim();
  }

  /**
   * Counts the total number of words across all context .md files.
   */
  private async countContextWords(charDir: string): Promise<number> {
    const contextDir = path.join(charDir, 'context');

    try {
      await fs.promises.access(contextDir);
    } catch {
      return 0;
    }

    return this.countWordsRecursive(contextDir);
  }

  /**
   * Recursively counts words in all .md files within a directory.
   */
  private async countWordsRecursive(dir: string): Promise<number> {
    let total = 0;

    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return 0;
    }

    for (const entry of entries) {
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        total += await this.countWordsRecursive(entryPath);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        const content = await fs.promises.readFile(entryPath, 'utf-8');
        total += content.split(/\s+/).filter((w) => w.length > 0).length;
      }
    }

    return total;
  }

  /**
   * Parses a JSON string, stripping markdown code fences if present.
   */
  private parseJSON<T>(text: string): T {
    // Strip markdown code fences if present
    let cleaned = text.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.slice(7);
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.slice(3);
    }
    if (cleaned.endsWith('```')) {
      cleaned = cleaned.slice(0, -3);
    }
    cleaned = cleaned.trim();

    try {
      return JSON.parse(cleaned) as T;
    } catch (error) {
      throw new Error(
        `Error al parsear respuesta JSON de Claude: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Clamps a value between 0 and 1.
   */
  private clamp(value: number): number {
    return Math.max(0, Math.min(1, value));
  }

  /**
   * Maps a URL to a ContextSource type using the SourceValidator.
   */
  private mapSourceType(url: string): ContextSource['type'] {
    const classification = this.sourceValidator.classifySource(url);
    switch (classification) {
      case 'wikipedia':
        return 'wikipedia';
      case 'academic':
        return 'academic';
      case 'encyclopedia':
      case 'news':
        return 'biography';
      default:
        return 'biography';
    }
  }
}
