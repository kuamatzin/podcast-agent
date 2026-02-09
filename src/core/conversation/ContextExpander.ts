import Anthropic from '@anthropic-ai/sdk';
import type { WebSearchClient } from '../../services/research/WebSearchClient';
import type { ContentExtractor } from '../../services/research/ContentExtractor';
import type { SourceValidator } from '../../services/research/SourceValidator';
import type { ResearchCache } from '../../services/research/ResearchCache';
import type {
  ConversationContext,
  ExpandedContext,
  ResearchSource,
  ResearchResult,
} from '../../types/conversation.types';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single entry in the research log. */
export interface ResearchLogEntry {
  query: string;
  timestamp: string;
  cached: boolean;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum time allowed for a single detectAndExpand call (ms). */
const RESEARCH_TIMEOUT_MS = 5_000;

/** Claude model used for lightweight topic extraction. */
const TOPIC_EXTRACTION_MODEL = 'claude-sonnet-4-5-20250929';

// ---------------------------------------------------------------------------
// ContextExpander
// ---------------------------------------------------------------------------

/**
 * Detects knowledge gaps in user questions and automatically performs web
 * research to expand the character's conversational context without breaking
 * immersion.
 *
 * Follows PRD FR-2.1 for real-time context expansion.
 */
export class ContextExpander {
  private readonly webSearchClient: WebSearchClient;
  private readonly contentExtractor: ContentExtractor;
  private readonly sourceValidator: SourceValidator;
  private readonly researchCache: ResearchCache;
  private readonly anthropicApiKey: string | undefined;
  private readonly researchLog: ResearchLogEntry[] = [];

  constructor(
    webSearchClient: WebSearchClient,
    contentExtractor: ContentExtractor,
    sourceValidator: SourceValidator,
    researchCache: ResearchCache,
    anthropicApiKey?: string,
  ) {
    this.webSearchClient = webSearchClient;
    this.contentExtractor = contentExtractor;
    this.sourceValidator = sourceValidator;
    this.researchCache = researchCache;
    this.anthropicApiKey = anthropicApiKey ?? config.ANTHROPIC_API_KEY;
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * Analyses a user question using Claude Sonnet and extracts named entities,
   * historical periods, and concepts as search-friendly topic strings.
   *
   * @param userQuestion - The raw user question.
   * @returns Array of topic strings suitable for web search queries.
   */
  async extractTopics(userQuestion: string): Promise<string[]> {
    if (!this.anthropicApiKey) {
      logger.warn('ANTHROPIC_API_KEY no configurada. No se pueden extraer temas.');
      return [];
    }

    try {
      const client = new Anthropic({ apiKey: this.anthropicApiKey });

      const prompt =
        `Analiza la siguiente pregunta y extrae los temas principales como frases cortas ` +
        `para busqueda web. Devuelve SOLO un JSON array de strings, sin explicacion.\n\n` +
        `Pregunta: "${userQuestion}"\n\n` +
        `Ejemplo de formato: ["Batalla de Cuautla", "sitio de Cuautla"]`;

      const response = await client.messages.create({
        model: TOPIC_EXTRACTION_MODEL,
        max_tokens: 256,
        messages: [{ role: 'user', content: prompt }],
      });

      const textBlock = response.content.find((block) => block.type === 'text');
      const raw = textBlock?.text?.trim() ?? '[]';

      // Parse the JSON array from the response.
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
        return parsed as string[];
      }

      logger.warn('Respuesta de extraccion de temas no es un array valido:', raw);
      return [];
    } catch (error) {
      logger.error('Error al extraer temas con Claude:', error);
      return [];
    }
  }

  /**
   * Quick check whether the loaded character context already covers the
   * topics raised by the user question.
   *
   * Uses simple keyword matching: if every significant word from the question
   * appears somewhere in the available context, we consider it sufficient.
   *
   * @param question - The user's question.
   * @param availableContext - Array of loaded context file contents.
   * @returns true if the existing context is likely sufficient.
   */
  async checkExistingContext(
    question: string,
    availableContext: string[],
  ): Promise<boolean> {
    if (availableContext.length === 0) {
      return false;
    }

    // Build a single lowercased string from all available context.
    const contextText = availableContext.join(' ').toLowerCase();

    // Extract significant words from the question (skip short/common words).
    const stopWords = new Set([
      'que', 'qué', 'como', 'cómo', 'cual', 'cuál', 'donde', 'dónde',
      'cuando', 'cuándo', 'por', 'para', 'con', 'sin', 'los', 'las',
      'del', 'una', 'uno', 'unos', 'unas', 'el', 'la', 'de', 'en',
      'es', 'fue', 'era', 'son', 'hay', 'tu', 'tú', 'su', 'sus',
      'mi', 'mis', 'te', 'se', 'le', 'lo', 'nos', 'me', 'al', 'y',
      'o', 'a', 'no', 'si', 'sí', 'mas', 'más', 'muy', 'bien',
      'sobre', 'esto', 'esta', 'ese', 'esa', 'eso',
    ]);

    // Clean the question of punctuation and split into words.
    const words = question
      .toLowerCase()
      .replace(/[¿?¡!.,;:()]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    if (words.length === 0) {
      // Very short question -- assume context is enough.
      return true;
    }

    // Check how many significant words appear in the context.
    const matches = words.filter((w) => contextText.includes(w));
    const ratio = matches.length / words.length;

    // If 70%+ of significant words are found, context is likely sufficient.
    // If ambiguous (< 70%), return false to trigger expansion.
    return ratio >= 0.7;
  }

  /**
   * Main context expansion method (PRD FR-2.1).
   *
   * 1. Quick-check existing context.
   * 2. Extract topics from the user question.
   * 3. Check the research cache.
   * 4. If not cached, perform web research within a 5-second timeout.
   * 5. Filter sources, extract relevant info, cache, and return.
   *
   * @param userQuestion - The user's question.
   * @param context - The current conversation context.
   * @returns An ExpandedContext indicating whether expansion occurred.
   */
  async detectAndExpand(
    userQuestion: string,
    context: ConversationContext,
  ): Promise<ExpandedContext> {
    // 1. Quick check existing context.
    const sufficient = await this.checkExistingContext(
      userQuestion,
      context.availableContext,
    );
    if (sufficient) {
      return { needsExpansion: false };
    }

    // Wrap the remaining work in a timeout.
    return this.withTimeout(
      this.performExpansion(userQuestion, context),
      RESEARCH_TIMEOUT_MS,
    );
  }

  /**
   * Returns the session research log.
   */
  getResearchLog(): ResearchLogEntry[] {
    return [...this.researchLog];
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  /**
   * Core expansion logic, separated from the timeout wrapper.
   */
  private async performExpansion(
    userQuestion: string,
    context: ConversationContext,
  ): Promise<ExpandedContext> {
    // 2. Extract topics.
    const topics = await this.extractTopics(userQuestion);
    if (topics.length === 0) {
      return { needsExpansion: false };
    }

    const characterId = context.character.metadata.id;

    // 3. Check research cache.
    const cached = await this.researchCache.get(characterId, topics);
    if (cached) {
      this.researchLog.push({
        query: topics.join(', '),
        timestamp: new Date().toISOString(),
        cached: true,
      });

      const additionalContext = this.formatContext(cached.content, cached.sources);
      return {
        needsExpansion: true,
        source: 'cache',
        additionalContext,
        sources: cached.sources,
      };
    }

    // 4. Build search queries scoped to the character's lifetime.
    const characterName = context.character.metadata.full_name;
    const birthYear = context.character.metadata.birth_year;
    const deathYear = context.character.metadata.death_year;

    const queries = topics.map(
      (topic) => `${characterName} ${topic} ${birthYear}-${deathYear}`,
    );

    // 5. Perform web research.
    const searchResultSets = await this.webSearchClient.searchMultiple(queries, 200);
    const allResults = searchResultSets.flat();

    // 6. Filter to reliable sources.
    const reliableResults = allResults.filter((r) =>
      this.sourceValidator.isReliableSource(r.url),
    );

    if (reliableResults.length === 0) {
      this.researchLog.push({
        query: queries.join(' | '),
        timestamp: new Date().toISOString(),
        cached: false,
      });
      return { needsExpansion: false };
    }

    // 7. Extract content from the top 2 reliable URLs.
    const topUrls = reliableResults.slice(0, 2);
    const extractedParts: string[] = [];
    const sources: ResearchSource[] = [];

    for (const result of topUrls) {
      const extracted = await this.contentExtractor.extractFromUrl(result.url);
      if (extracted.content) {
        const relevant = await this.contentExtractor.extractRelevantInfo(
          extracted.content,
          topics,
          characterName,
        );
        if (relevant) {
          extractedParts.push(relevant);
        }
      }

      sources.push({
        url: result.url,
        title: result.title,
        type: this.sourceValidator.classifySource(result.url),
        reliability: this.sourceValidator.scoreReliability(result.url),
      });
    }

    const combinedContent = extractedParts.join('\n\n');

    // 8. Cache the result.
    const researchResult: ResearchResult = {
      topics,
      content: combinedContent,
      sources,
      timestamp: new Date().toISOString(),
      cached: false,
    };
    await this.researchCache.set(characterId, topics, researchResult);

    // 9. Log the research query.
    this.researchLog.push({
      query: queries.join(' | '),
      timestamp: new Date().toISOString(),
      cached: false,
    });

    // 10. Format and return.
    const additionalContext = this.formatContext(combinedContent, sources);

    return {
      needsExpansion: true,
      source: 'web_research',
      additionalContext,
      sources,
    };
  }

  /**
   * Formats the expanded context for injection into the system prompt.
   */
  private formatContext(content: string, sources: ResearchSource[]): string {
    const parts: string[] = [];
    parts.push('INFORMACION ADICIONAL RELEVANTE:');

    if (content) {
      parts.push(content);
    }

    if (sources.length > 0) {
      const sourceList = sources
        .map((s) => `- ${s.title} (${s.type}, confiabilidad: ${s.reliability})`)
        .join('\n');
      parts.push(`\nFuentes consultadas:\n${sourceList}`);
    }

    return parts.join('\n\n');
  }

  /**
   * Wraps a promise with a timeout. If the promise does not resolve within
   * the specified duration, returns a fallback "no expansion" result.
   */
  private async withTimeout(
    promise: Promise<ExpandedContext>,
    timeoutMs: number,
  ): Promise<ExpandedContext> {
    return new Promise<ExpandedContext>((resolve) => {
      const timer = setTimeout(() => {
        logger.warn(`Context expansion timed out after ${timeoutMs}ms`);
        resolve({ needsExpansion: false });
      }, timeoutMs);

      promise
        .then((result) => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch((error) => {
          clearTimeout(timer);
          logger.error('Error during context expansion:', error);
          resolve({ needsExpansion: false });
        });
    });
  }
}
