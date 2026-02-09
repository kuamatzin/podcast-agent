import fs from 'fs';
import path from 'path';
import {
  CharacterMetadata,
  CharacterMetadataSchema,
  PersonalityConfig,
  PersonalityConfigSchema,
  VoiceConfig,
  VoiceConfigSchema,
} from '../../types';
import { readJSON } from '../../utils/fileSystem';
import { logger } from '../../utils/logger';

/**
 * Represents a single historical character loaded from a directory on disk.
 *
 * A character directory is expected to have the following layout:
 * ```
 * characters/{id}/
 *   metadata.json
 *   personality.json
 *   voice_config.json
 *   context/
 *     01_biografia.md
 *     02_logros.md
 *     ...
 * ```
 */
export class Character {
  private _metadata: CharacterMetadata | null = null;
  private _personality: PersonalityConfig | null = null;
  private _voiceConfig: VoiceConfig | null = null;
  private _contextFiles: string[] = [];
  private _contextContent: string = '';
  private _loaded = false;

  constructor(private readonly dirPath: string) {}

  // ---------------------------------------------------------------------------
  // Public getters
  // ---------------------------------------------------------------------------

  /** Character display name (e.g. "Emiliano Zapata"). Throws if not loaded. */
  get display_name(): string {
    this.ensureLoaded();
    return this._metadata!.display_name;
  }

  /** Full character metadata. Throws if not loaded. */
  get metadata(): CharacterMetadata {
    this.ensureLoaded();
    return this._metadata!;
  }

  /** Personality / tone configuration. Throws if not loaded. */
  get personality(): PersonalityConfig {
    this.ensureLoaded();
    return this._personality!;
  }

  /** TTS voice configuration. Throws if not loaded. */
  get voiceConfig(): VoiceConfig {
    this.ensureLoaded();
    return this._voiceConfig!;
  }

  /** List of context file paths (relative to the character directory). */
  get contextFiles(): string[] {
    return [...this._contextFiles];
  }

  /** The concatenated context string built from all .md files. */
  get contextContent(): string {
    return this._contextContent;
  }

  /** Whether `load()` has been called successfully. */
  get isLoaded(): boolean {
    return this._loaded;
  }

  // ---------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------

  /**
   * Loads all character data from disk: metadata, personality, voice config,
   * and all context .md files.
   *
   * @throws If any required JSON file is missing or fails Zod validation.
   */
  async load(): Promise<void> {
    logger.debug(`Loading character from ${this.dirPath}`);

    this._metadata = await this.loadAndValidate<CharacterMetadata>(
      'metadata.json',
      CharacterMetadataSchema,
    );

    this._personality = await this.loadAndValidate<PersonalityConfig>(
      'personality.json',
      PersonalityConfigSchema,
    );

    this._voiceConfig = await this.loadAndValidate<VoiceConfig>(
      'voice_config.json',
      VoiceConfigSchema,
    );

    await this.loadAllContext();

    this._loaded = true;
    logger.success(`Character loaded: ${this._metadata.display_name}`);
  }

  // ---------------------------------------------------------------------------
  // Context loading
  // ---------------------------------------------------------------------------

  /**
   * Reads all `.md` files from the `context/` subdirectory recursively and
   * concatenates them into a single string, organised by subfolder.
   */
  async loadAllContext(): Promise<string> {
    const contextDir = path.join(this.dirPath, 'context');
    this._contextFiles = [];
    this._contextContent = '';

    try {
      await fs.promises.access(contextDir);
    } catch {
      logger.warn(`No context/ directory found for character at ${this.dirPath}`);
      return '';
    }

    const sections = await this.readContextRecursive(contextDir, '');

    this._contextContent = sections.join('\n\n');
    return this._contextContent;
  }

  // ---------------------------------------------------------------------------
  // System prompt builder
  // ---------------------------------------------------------------------------

  /**
   * Composes the full system prompt for the character.
   *
   * The prompt is built from:
   * 1. The personality `system_prompt_template`
   * 2. All context files concatenated
   * 3. Standard character instructions
   * 4. Optionally appended expanded research context
   *
   * @param expandedContext Additional context from research to append.
   */
  buildSystemPrompt(expandedContext?: string): string {
    this.ensureLoaded();

    const parts: string[] = [];

    // 1. Personality template
    parts.push(this._personality!.system_prompt_template);

    // 2. Context files
    if (this._contextContent.length > 0) {
      parts.push('--- CONTEXTO HISTORICO ---');
      parts.push(this._contextContent);
    }

    // 3. Standard instructions
    parts.push('--- INSTRUCCIONES ---');
    parts.push(
      [
        'Siempre habla en primera persona, como si fueras el personaje.',
        'Utiliza lenguaje autentico y coherente con la epoca y region del personaje.',
        'Nunca menciones "archivos", "documentos" ni "fuentes" directamente.',
        'Responde basandote en tu conocimiento historico y contexto proporcionado.',
        'Si te preguntan sobre eventos posteriores a tu muerte, indica que no los conoces.',
      ].join('\n'),
    );

    // 4. Expanded context (optional)
    if (expandedContext) {
      parts.push('--- CONTEXTO ADICIONAL DE INVESTIGACION ---');
      parts.push(expandedContext);
    }

    return parts.join('\n\n');
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /**
   * Loads a JSON file relative to the character directory and validates it
   * against the provided Zod schema.
   */
  private async loadAndValidate<T>(
    fileName: string,
    schema: { parse: (data: unknown) => T },
  ): Promise<T> {
    const filePath = path.join(this.dirPath, fileName);
    const raw = await readJSON(filePath);

    if (raw === null) {
      throw new Error(`Required character file not found or invalid JSON: ${filePath}`);
    }

    try {
      return schema.parse(raw);
    } catch (error) {
      throw new Error(
        `Validation failed for ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Recursively reads `.md` files from a directory, collecting their contents
   * as labelled sections.
   */
  private async readContextRecursive(
    currentDir: string,
    relativePath: string,
  ): Promise<string[]> {
    const sections: string[] = [];

    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(currentDir, { withFileTypes: true });
    } catch {
      return sections;
    }

    // Sort entries alphabetically so order is deterministic (01_, 02_, ...)
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const entryPath = path.join(currentDir, entry.name);
      const entryRelative = relativePath ? `${relativePath}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        const sub = await this.readContextRecursive(entryPath, entryRelative);
        sections.push(...sub);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        try {
          const content = await fs.promises.readFile(entryPath, 'utf-8');
          this._contextFiles.push(entryRelative);
          sections.push(`[${entryRelative}]\n${content.trim()}`);
        } catch (error) {
          logger.warn(`Failed to read context file: ${entryPath}`, error);
        }
      }
    }

    return sections;
  }

  /** Throws if the character has not been loaded yet. */
  private ensureLoaded(): void {
    if (!this._loaded) {
      throw new Error(
        'Character has not been loaded. Call load() before accessing properties.',
      );
    }
  }
}
