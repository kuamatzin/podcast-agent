import axios, { AxiosInstance } from 'axios';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single result returned from the Brave Web Search API. */
export interface SearchResult {
  url: string;
  title: string;
  description: string;
  age?: string;
}

/** Raw shape of a single web result from the Brave API response. */
interface BraveWebResult {
  url?: string;
  title?: string;
  description?: string;
  age?: string;
}

/** Top-level shape of the Brave Web Search API JSON response. */
interface BraveSearchResponse {
  web?: {
    results?: BraveWebResult[];
  };
}

// ---------------------------------------------------------------------------
// WebSearchClient
// ---------------------------------------------------------------------------

/**
 * Client for the Brave Web Search API.
 *
 * Initializes with the BRAVE_SEARCH_API_KEY from the project config.
 * Provides methods to search the web for historical research information.
 */
export class WebSearchClient {
  private readonly apiKey: string | undefined;
  private readonly client: AxiosInstance;

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? config.BRAVE_SEARCH_API_KEY;

    if (!this.apiKey) {
      logger.warn(
        'BRAVE_SEARCH_API_KEY no configurada. Las funciones de busqueda web no estaran disponibles.',
      );
    }

    this.client = axios.create({
      baseURL: 'https://api.search.brave.com/res/v1',
      timeout: 15_000,
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip',
        ...(this.apiKey ? { 'X-Subscription-Token': this.apiKey } : {}),
      },
    });
  }

  /**
   * Execute a single web search query via the Brave Search API.
   *
   * @param query - The search query string.
   * @param count - Number of results to request (default 5, max 20).
   * @returns Array of {@link SearchResult} items.
   */
  async search(query: string, count = 5): Promise<SearchResult[]> {
    if (!this.apiKey) {
      logger.warn('Busqueda omitida: BRAVE_SEARCH_API_KEY no configurada.');
      return [];
    }

    try {
      logger.debug(`Buscando: "${query}" (count=${count})`);

      const response = await this.client.get<BraveSearchResponse>('/web/search', {
        params: { q: query, count: Math.min(count, 20) },
      });

      const rawResults = response.data?.web?.results ?? [];

      const results: SearchResult[] = rawResults
        .filter((r): r is Required<Pick<BraveWebResult, 'url' | 'title'>> & BraveWebResult =>
          Boolean(r.url && r.title),
        )
        .map((r) => ({
          url: r.url,
          title: r.title,
          description: r.description ?? '',
          ...(r.age ? { age: r.age } : {}),
        }));

      logger.debug(`Busqueda completada: ${results.length} resultados para "${query}"`);
      return results;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        if (status === 429) {
          logger.warn('Limite de tasa alcanzado en Brave Search API. Reintente mas tarde.');
        } else if (status === 401 || status === 403) {
          logger.error('Clave de API de Brave Search invalida o sin permisos.');
        } else {
          logger.error(`Error en busqueda web (HTTP ${status ?? 'N/A'}): ${error.message}`);
        }
      } else {
        logger.error('Error inesperado en busqueda web:', error);
      }
      return [];
    }
  }

  /**
   * Execute multiple search queries sequentially with a delay between each
   * to respect Brave Search API rate limits.
   *
   * @param queries - Array of search query strings.
   * @param delayMs - Milliseconds to wait between queries (default 500).
   * @returns Array of result arrays, one per query.
   */
  async searchMultiple(queries: string[], delayMs = 500): Promise<SearchResult[][]> {
    const allResults: SearchResult[][] = [];

    for (let i = 0; i < queries.length; i++) {
      const results = await this.search(queries[i]);
      allResults.push(results);

      // Delay between queries (skip after the last one)
      if (i < queries.length - 1) {
        await this.delay(delayMs);
      }
    }

    return allResults;
  }

  /**
   * Simple async delay utility.
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
