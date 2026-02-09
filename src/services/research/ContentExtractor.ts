import axios from 'axios';
import * as cheerio from 'cheerio';
import TurndownService from 'turndown';
import Anthropic from '@anthropic-ai/sdk';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Content extracted and cleaned from a web page. */
export interface ExtractedContent {
  url: string;
  title: string;
  content: string;
  wordCount: number;
  extractedAt: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_WORDS = 5_000;
const FETCH_TIMEOUT_MS = 10_000;
const USER_AGENT =
  'Mozilla/5.0 (compatible; HistoricalConversationsBot/1.0; +https://github.com/kuamatzin/podcast)';

/** HTML elements to remove before extracting content. */
const REMOVE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'iframe',
  'nav',
  'footer',
  'header',
  'aside',
  '.sidebar',
  '.ad',
  '.ads',
  '.advertisement',
  '.social-share',
  '.comments',
  '.cookie-banner',
  '#cookie-banner',
  '.popup',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
];

// ---------------------------------------------------------------------------
// ContentExtractor
// ---------------------------------------------------------------------------

/**
 * Extracts and cleans text content from web pages.
 *
 * Uses cheerio for HTML parsing and Turndown for markdown conversion.
 * Optionally uses Claude Sonnet for intelligent content filtering.
 */
export class ContentExtractor {
  private readonly turndown: TurndownService;
  private readonly anthropicApiKey: string | undefined;

  constructor(anthropicApiKey?: string) {
    this.anthropicApiKey = anthropicApiKey ?? config.ANTHROPIC_API_KEY;

    this.turndown = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
    });

    // Remove images and links in markdown output for cleaner text
    this.turndown.addRule('removeImages', {
      filter: 'img',
      replacement: () => '',
    });
  }

  /**
   * Fetch a web page and extract its main text content.
   *
   * @param url - The URL to fetch and parse.
   * @returns Extracted content with metadata, or content with empty string on failure.
   */
  async extractFromUrl(url: string): Promise<ExtractedContent> {
    const emptyResult: ExtractedContent = {
      url,
      title: '',
      content: '',
      wordCount: 0,
      extractedAt: new Date().toISOString(),
    };

    try {
      logger.debug(`Extrayendo contenido de: ${url}`);

      const response = await axios.get<string>(url, {
        timeout: FETCH_TIMEOUT_MS,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'es-MX,es;q=0.9,en;q=0.5',
        },
        responseType: 'text',
        maxRedirects: 5,
      });

      const html = response.data;
      const $ = cheerio.load(html);

      // Extract title
      const title = $('title').first().text().trim() || $('h1').first().text().trim() || '';

      // Remove unwanted elements
      for (const selector of REMOVE_SELECTORS) {
        $(selector).remove();
      }

      // Try to find main content area
      let mainContent = $('main, article, [role="main"], .content, #content, .post-content');
      if (mainContent.length === 0) {
        mainContent = $('body');
      }

      // Convert to markdown
      const htmlContent = mainContent.first().html() || '';
      let markdown = this.turndown.turndown(htmlContent);

      // Clean up the markdown
      markdown = this.cleanMarkdown(markdown);

      // Limit word count
      const words = markdown.split(/\s+/).filter((w) => w.length > 0);
      if (words.length > MAX_WORDS) {
        markdown = words.slice(0, MAX_WORDS).join(' ');
      }

      const wordCount = Math.min(words.length, MAX_WORDS);

      logger.debug(`Contenido extraido: ${wordCount} palabras de ${url}`);

      return {
        url,
        title,
        content: markdown,
        wordCount,
        extractedAt: new Date().toISOString(),
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        if (status === 404) {
          logger.warn(`Pagina no encontrada (404): ${url}`);
        } else if (status === 403) {
          logger.warn(`Acceso bloqueado (403): ${url}`);
        } else if (error.code === 'ECONNABORTED') {
          logger.warn(`Tiempo de espera agotado para: ${url}`);
        } else {
          logger.warn(`Error al obtener ${url}: ${error.message}`);
        }
      } else {
        logger.error(`Error inesperado al extraer contenido de ${url}:`, error);
      }

      return emptyResult;
    }
  }

  /**
   * Use Claude Sonnet to extract historically relevant information from content.
   *
   * @param content - The raw extracted text content.
   * @param topics - Topics of interest for filtering.
   * @param characterName - The historical character being researched.
   * @returns Filtered, relevant text in Spanish.
   */
  async extractRelevantInfo(
    content: string,
    topics: string[],
    characterName: string,
  ): Promise<string> {
    if (!this.anthropicApiKey) {
      logger.warn(
        'ANTHROPIC_API_KEY no configurada. Retornando contenido sin filtrar.',
      );
      return content;
    }

    if (!content.trim()) {
      return '';
    }

    try {
      const client = new Anthropic({ apiKey: this.anthropicApiKey });

      const topicsStr = topics.join(', ');
      const prompt = `Extrae informacion historicamente relevante sobre los siguientes temas: ${topicsStr}, relacionados con ${characterName}, del siguiente contenido. Retorna solo hechos relevantes en espanol. Si no hay informacion relevante, retorna una cadena vacia.

Contenido:
${content}`;

      const response = await client.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 2048,
        messages: [{ role: 'user', content: prompt }],
      });

      const textBlock = response.content.find((block) => block.type === 'text');
      return textBlock?.text?.trim() ?? '';
    } catch (error) {
      logger.error('Error al extraer informacion relevante con Claude:', error);
      return content;
    }
  }

  /**
   * Cleans up markdown output by removing excessive whitespace and artifacts.
   */
  private cleanMarkdown(markdown: string): string {
    return (
      markdown
        // Remove multiple consecutive blank lines
        .replace(/\n{3,}/g, '\n\n')
        // Remove lines that are just dashes or equals signs (separators)
        .replace(/^[-=]{3,}$/gm, '')
        // Remove excessive spaces
        .replace(/ {3,}/g, '  ')
        // Trim leading/trailing whitespace
        .trim()
    );
  }
}
