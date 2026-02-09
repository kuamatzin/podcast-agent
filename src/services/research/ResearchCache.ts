import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import type { ResearchResult } from '../../types/conversation.types';
import { readJSON, writeJSON, ensureDirectory } from '../../utils/fileSystem';
import { getProjectRoot } from '../../utils/fileSystem';
import { logger } from '../../utils/logger';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Wrapper around a cached ResearchResult with metadata. */
interface CacheEntry {
  characterId: string;
  topicsHash: string;
  result: ResearchResult;
  created_at: string;
  last_used: string;
  hit_count: number;
  expires_at: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Default cache expiration in milliseconds (30 days). */
const DEFAULT_EXPIRATION_MS = 30 * 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// ResearchCache
// ---------------------------------------------------------------------------

/**
 * File-system-based cache for web research results.
 *
 * Stores cached research as JSON files in `cache/research-cache/`.
 * Each entry is keyed by character ID + a hash of the sorted topics array.
 */
export class ResearchCache {
  private readonly cacheDir: string;
  private readonly expirationMs: number;

  /**
   * @param cacheDir - Directory for cache files. Defaults to `{projectRoot}/cache/research-cache/`.
   * @param expirationMs - Cache entry lifetime in milliseconds. Defaults to 30 days.
   */
  constructor(cacheDir?: string, expirationMs?: number) {
    this.cacheDir = cacheDir ?? path.join(getProjectRoot(), 'cache', 'research-cache');
    this.expirationMs = expirationMs ?? DEFAULT_EXPIRATION_MS;
  }

  /**
   * Retrieve a cached research result for the given character and topics.
   *
   * Returns null if not found or expired. On a cache hit, updates
   * `hit_count` and `last_used` metadata.
   *
   * @param characterId - The character identifier.
   * @param topics - Array of research topics.
   * @returns The cached ResearchResult or null.
   */
  async get(characterId: string, topics: string[]): Promise<ResearchResult | null> {
    const filePath = this.getCacheFilePath(characterId, topics);

    const entry = await readJSON<CacheEntry>(filePath);
    if (!entry) {
      logger.debug(`Cache miss para ${characterId}: ${topics.join(', ')}`);
      return null;
    }

    // Check expiration
    const expiresAt = new Date(entry.expires_at).getTime();
    if (Date.now() > expiresAt) {
      logger.debug(`Cache expirado para ${characterId}: ${topics.join(', ')}`);
      // Remove expired entry
      try {
        await fs.promises.unlink(filePath);
      } catch {
        // Ignore removal errors
      }
      return null;
    }

    // Update hit metadata
    entry.hit_count += 1;
    entry.last_used = new Date().toISOString();
    await writeJSON(filePath, entry);

    logger.debug(
      `Cache hit (#${entry.hit_count}) para ${characterId}: ${topics.join(', ')}`,
    );

    // Return the result with cached flag set
    return { ...entry.result, cached: true };
  }

  /**
   * Store a research result in the cache.
   *
   * @param characterId - The character identifier.
   * @param topics - Array of research topics used as part of the cache key.
   * @param result - The research result to cache.
   */
  async set(
    characterId: string,
    topics: string[],
    result: ResearchResult,
  ): Promise<void> {
    await ensureDirectory(this.cacheDir);

    const now = new Date();
    const entry: CacheEntry = {
      characterId,
      topicsHash: this.hashTopics(topics),
      result,
      created_at: now.toISOString(),
      last_used: now.toISOString(),
      hit_count: 0,
      expires_at: new Date(now.getTime() + this.expirationMs).toISOString(),
    };

    const filePath = this.getCacheFilePath(characterId, topics);
    await writeJSON(filePath, entry);

    logger.debug(`Resultado almacenado en cache para ${characterId}: ${topics.join(', ')}`);
  }

  /**
   * Clear cached research results.
   *
   * @param characterId - If provided, only clears cache for this character.
   *                       If omitted, clears the entire research cache.
   */
  async clear(characterId?: string): Promise<void> {
    try {
      if (!characterId) {
        // Clear all cache files
        await fs.promises.rm(this.cacheDir, { recursive: true, force: true });
        await ensureDirectory(this.cacheDir);
        logger.info('Cache de investigacion limpiado completamente.');
        return;
      }

      // Clear only files for the specified character
      const files = await this.listCacheFiles();
      const prefix = `${characterId}-`;
      let removedCount = 0;

      for (const file of files) {
        if (file.startsWith(prefix)) {
          await fs.promises.unlink(path.join(this.cacheDir, file));
          removedCount++;
        }
      }

      logger.info(
        `Cache limpiado para ${characterId}: ${removedCount} entradas eliminadas.`,
      );
    } catch (error) {
      logger.error('Error al limpiar cache de investigacion:', error);
    }
  }

  /**
   * Generates the cache file path for a given character + topics combination.
   */
  private getCacheFilePath(characterId: string, topics: string[]): string {
    const hash = this.hashTopics(topics);
    const fileName = `${characterId}-${hash}.json`;
    return path.join(this.cacheDir, fileName);
  }

  /**
   * Creates a deterministic MD5 hash of the sorted topics array.
   */
  private hashTopics(topics: string[]): string {
    const sorted = [...topics].sort().join('|');
    return crypto.createHash('md5').update(sorted).digest('hex');
  }

  /**
   * Lists all JSON files in the cache directory.
   */
  private async listCacheFiles(): Promise<string[]> {
    try {
      const entries = await fs.promises.readdir(this.cacheDir);
      return entries.filter((e) => e.endsWith('.json'));
    } catch {
      return [];
    }
  }
}
