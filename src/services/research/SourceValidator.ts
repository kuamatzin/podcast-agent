import { logger } from '../../utils/logger';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Domains considered highly reliable for historical research. */
const HIGH_RELIABILITY_DOMAINS = [
  '.edu',
  '.gob.mx',
  'jstor.org',
  'archive.org',
  'scholar.google.com',
];

/** Domains considered moderately reliable for historical research. */
const MEDIUM_RELIABILITY_DOMAINS = [
  'wikipedia.org',
  'britannica.com',
  'biography.com',
  'bbc.com',
  'history.com',
  'worldhistory.org',
];

/** Combined whitelist of reliable domains. */
const WHITELIST_DOMAINS = [...HIGH_RELIABILITY_DOMAINS, ...MEDIUM_RELIABILITY_DOMAINS];

/** Domains to always reject (social media, forums, commercial). */
const BLACKLIST_DOMAINS = [
  'facebook.com',
  'twitter.com',
  'x.com',
  'instagram.com',
  'tiktok.com',
  'reddit.com',
  'quora.com',
  'yahoo.com/answers',
  'pinterest.com',
  'tumblr.com',
  'linkedin.com',
  'youtube.com',
  'amazon.com',
  'ebay.com',
  'alibaba.com',
];

/** Map of domain patterns to source type classifications. */
const DOMAIN_CLASSIFICATIONS: Array<{ pattern: string; type: string }> = [
  { pattern: 'wikipedia.org', type: 'wikipedia' },
  { pattern: 'britannica.com', type: 'encyclopedia' },
  { pattern: 'worldhistory.org', type: 'encyclopedia' },
  { pattern: '.edu', type: 'academic' },
  { pattern: 'jstor.org', type: 'academic' },
  { pattern: 'scholar.google.com', type: 'academic' },
  { pattern: 'archive.org', type: 'academic' },
  { pattern: '.gob.mx', type: 'government' },
  { pattern: '.gov', type: 'government' },
  { pattern: 'bbc.com', type: 'news' },
  { pattern: 'history.com', type: 'news' },
  { pattern: 'biography.com', type: 'news' },
];

// ---------------------------------------------------------------------------
// SourceValidator
// ---------------------------------------------------------------------------

/**
 * Validates and classifies web sources for historical research reliability.
 *
 * Uses whitelists and blacklists of known domains to determine whether a
 * source is suitable for providing historical context to characters.
 */
export class SourceValidator {
  /**
   * Checks whether a URL belongs to a reliable source for historical research.
   *
   * A source is considered reliable if:
   * - It matches a whitelisted domain, OR
   * - It does NOT match any blacklisted domain.
   *
   * @param url - The URL to check.
   * @returns true if the source is considered reliable.
   */
  isReliableSource(url: string): boolean {
    const hostname = this.extractHostname(url);

    if (!hostname) {
      logger.debug(`URL invalida para validacion: ${url}`);
      return false;
    }

    // Check blacklist first
    if (this.matchesDomainList(hostname, BLACKLIST_DOMAINS)) {
      logger.debug(`Fuente en lista negra: ${hostname}`);
      return false;
    }

    // Check whitelist
    if (this.matchesDomainList(hostname, WHITELIST_DOMAINS)) {
      return true;
    }

    // Sources not in either list are considered unreliable by default
    return false;
  }

  /**
   * Classifies a source URL into a category.
   *
   * @param url - The URL to classify.
   * @returns The source type: 'wikipedia', 'encyclopedia', 'academic',
   *          'government', 'news', or 'other'.
   */
  classifySource(url: string): string {
    const hostname = this.extractHostname(url);

    if (!hostname) {
      return 'other';
    }

    for (const { pattern, type } of DOMAIN_CLASSIFICATIONS) {
      if (hostname.includes(pattern) || hostname.endsWith(pattern)) {
        return type;
      }
    }

    return 'other';
  }

  /**
   * Scores the reliability of a source URL.
   *
   * @param url - The URL to score.
   * @returns 'high', 'medium', or 'low' reliability rating.
   */
  scoreReliability(url: string): 'high' | 'medium' | 'low' {
    const hostname = this.extractHostname(url);

    if (!hostname) {
      return 'low';
    }

    // Check high reliability domains
    if (this.matchesDomainList(hostname, HIGH_RELIABILITY_DOMAINS)) {
      return 'high';
    }

    // Check medium reliability domains
    if (this.matchesDomainList(hostname, MEDIUM_RELIABILITY_DOMAINS)) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Extracts the hostname from a URL string, handling edge cases.
   */
  private extractHostname(url: string): string | null {
    try {
      const parsed = new URL(url);
      return parsed.hostname.toLowerCase();
    } catch {
      // Try adding https:// if missing
      try {
        const parsed = new URL(`https://${url}`);
        return parsed.hostname.toLowerCase();
      } catch {
        return null;
      }
    }
  }

  /**
   * Checks if a hostname matches any domain in a list.
   * Handles both exact matches and suffix matches (e.g., .edu).
   */
  private matchesDomainList(hostname: string, domains: string[]): boolean {
    return domains.some((domain) => {
      if (domain.startsWith('.')) {
        // Suffix match (e.g., .edu, .gob.mx)
        return hostname.endsWith(domain);
      }
      // Exact or subdomain match
      return hostname === domain || hostname.endsWith(`.${domain}`);
    });
  }
}
