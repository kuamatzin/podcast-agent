import fs from 'fs';
import path from 'path';
import { CharacterMetadata, CharacterMetadataSchema } from '../../types';
import { readJSON, fileExists } from '../../utils/fileSystem';
import { logger } from '../../utils/logger';
import { Character } from './Character';

/**
 * Summary returned by {@link CharacterManager.listCharacters}.
 */
export interface CharacterSummary {
  id: string;
  display_name: string;
  full_name: string;
  category: string;
  nationality: string;
  language: string;
  total_context_words: number;
}

/**
 * Manages the collection of character directories.
 *
 * Responsible for scanning the characters root directory, listing available
 * characters, loading individual characters, and checking existence.
 */
export class CharacterManager {
  constructor(private readonly charactersDir: string) {}

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Scans the characters root directory and returns a metadata summary for
   * each valid character found.
   *
   * Directories that lack a valid `metadata.json` are logged as warnings and
   * skipped.
   */
  async listCharacters(): Promise<CharacterSummary[]> {
    const summaries: CharacterSummary[] = [];

    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(this.charactersDir, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        logger.warn(`Characters directory not found: ${this.charactersDir}`);
        return [];
      }
      logger.error(`Failed to read characters directory: ${this.charactersDir}`, error);
      return [];
    }

    const dirs = entries.filter((e) => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));

    for (const dir of dirs) {
      const metadataPath = path.join(this.charactersDir, dir.name, 'metadata.json');
      const raw = await readJSON(metadataPath);

      if (raw === null) {
        logger.debug(`Skipping directory without metadata.json: ${dir.name}`);
        continue;
      }

      const result = CharacterMetadataSchema.safeParse(raw);
      if (!result.success) {
        logger.warn(`Invalid metadata.json in ${dir.name}: ${result.error.message}`);
        continue;
      }

      const meta: CharacterMetadata = result.data;
      summaries.push({
        id: meta.id,
        display_name: meta.display_name,
        full_name: meta.full_name,
        category: meta.category,
        nationality: meta.nationality,
        language: meta.language,
        total_context_words: meta.total_context_words,
      });
    }

    return summaries;
  }

  /**
   * Creates and loads a {@link Character} instance for the given character ID.
   *
   * @param characterId The directory name / ID of the character.
   * @returns The fully loaded Character.
   * @throws If the character directory does not exist or loading fails.
   */
  async loadCharacter(characterId: string): Promise<Character> {
    const charDir = path.join(this.charactersDir, characterId);

    const exists = await fileExists(charDir);
    if (!exists) {
      throw new Error(`Character directory not found: ${charDir}`);
    }

    const character = new Character(charDir);
    await character.load();
    return character;
  }

  /**
   * Checks whether a character directory exists and contains a metadata.json.
   */
  async characterExists(characterId: string): Promise<boolean> {
    const charDir = path.join(this.charactersDir, characterId);
    const metadataPath = path.join(charDir, 'metadata.json');
    return fileExists(metadataPath);
  }
}
