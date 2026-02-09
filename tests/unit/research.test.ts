import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import axios from 'axios';
import { WebSearchClient } from '../../src/services/research/WebSearchClient';
import { ContentExtractor } from '../../src/services/research/ContentExtractor';
import { SourceValidator } from '../../src/services/research/SourceValidator';
import { ResearchCache } from '../../src/services/research/ResearchCache';
import type { ResearchResult } from '../../src/types/conversation.types';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock the Anthropic SDK
jest.mock('@anthropic-ai/sdk', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn().mockResolvedValue({
          content: [{ type: 'text', text: 'Informacion historica relevante extraida.' }],
        }),
      },
    })),
  };
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function createTempDir(): Promise<string> {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'research-test-'));
}

async function removeTempDir(dir: string): Promise<void> {
  await fs.promises.rm(dir, { recursive: true, force: true });
}

function hashTopics(topics: string[]): string {
  const sorted = [...topics].sort().join('|');
  return crypto.createHash('md5').update(sorted).digest('hex');
}

/** Sample HTML page for content extraction tests. */
const SAMPLE_HTML = `
<!DOCTYPE html>
<html>
<head>
  <title>Emiliano Zapata - Biografia</title>
  <script>alert('malicious');</script>
  <style>body { color: red; }</style>
</head>
<body>
  <nav><a href="/">Home</a><a href="/about">About</a></nav>
  <header><h1>Site Header</h1></header>
  <main>
    <article>
      <h1>Emiliano Zapata</h1>
      <p>Emiliano Zapata Salazar fue un lider de la Revolucion Mexicana, nacido el 8 de agosto de 1879 en Anenecuilco, Morelos, Mexico.</p>
      <p>Es conocido como el Caudillo del Sur y fue una figura clave en la lucha agraria por la redistribucion de tierras.</p>
      <h2>Plan de Ayala</h2>
      <p>El Plan de Ayala fue un manifiesto politico proclamado el 28 de noviembre de 1911 en el que se desconocia al gobierno de Francisco I. Madero.</p>
    </article>
  </main>
  <aside class="sidebar"><p>Related articles</p></aside>
  <footer><p>Copyright 2024</p></footer>
  <div class="ads"><p>Buy something!</p></div>
</body>
</html>
`;

// ---------------------------------------------------------------------------
// WebSearchClient
// ---------------------------------------------------------------------------

describe('WebSearchClient', () => {
  let client: WebSearchClient;

  beforeEach(() => {
    jest.clearAllMocks();

    // Create a mock axios instance
    const mockAxiosInstance = {
      get: jest.fn(),
      defaults: { headers: { common: {} } },
    };

    mockedAxios.create.mockReturnValue(mockAxiosInstance as any);

    client = new WebSearchClient('test-api-key');
  });

  it('should return search results from Brave API response', async () => {
    const mockResponse = {
      data: {
        web: {
          results: [
            {
              url: 'https://es.wikipedia.org/wiki/Emiliano_Zapata',
              title: 'Emiliano Zapata - Wikipedia',
              description: 'Lider de la Revolucion Mexicana',
              age: '2 days ago',
            },
            {
              url: 'https://www.britannica.com/biography/Emiliano-Zapata',
              title: 'Emiliano Zapata | Biography & Facts',
              description: 'Mexican revolutionary and champion of agrarianism',
            },
          ],
        },
      },
    };

    const axiosInstance = mockedAxios.create.mock.results[0].value;
    axiosInstance.get.mockResolvedValue(mockResponse);

    const results = await client.search('Emiliano Zapata historia');

    expect(results).toHaveLength(2);
    expect(results[0].url).toBe('https://es.wikipedia.org/wiki/Emiliano_Zapata');
    expect(results[0].title).toBe('Emiliano Zapata - Wikipedia');
    expect(results[0].description).toBe('Lider de la Revolucion Mexicana');
    expect(results[0].age).toBe('2 days ago');
    expect(results[1].age).toBeUndefined();
  });

  it('should return empty array when API key is not configured', async () => {
    const noKeyClient = new WebSearchClient('');

    // Re-create with empty string simulating no key
    // The constructor checks truthiness, so empty string means no key
    const clientWithoutKey = new WebSearchClient(undefined);
    // Since config.BRAVE_SEARCH_API_KEY may or may not be set in test env,
    // we test with an explicit empty-string-like value by overriding
    const results = await noKeyClient.search('test query');

    // Empty API key -> empty results
    expect(results).toEqual([]);
  });

  it('should handle empty API response gracefully', async () => {
    const mockResponse = { data: { web: { results: [] } } };
    const axiosInstance = mockedAxios.create.mock.results[0].value;
    axiosInstance.get.mockResolvedValue(mockResponse);

    const results = await client.search('nonexistent historical person');

    expect(results).toEqual([]);
  });

  it('should handle missing web.results in response', async () => {
    const mockResponse = { data: {} };
    const axiosInstance = mockedAxios.create.mock.results[0].value;
    axiosInstance.get.mockResolvedValue(mockResponse);

    const results = await client.search('test');

    expect(results).toEqual([]);
  });

  it('should filter out results without url or title', async () => {
    const mockResponse = {
      data: {
        web: {
          results: [
            { url: 'https://example.com', title: 'Valid', description: 'desc' },
            { url: '', title: 'No URL', description: 'desc' },
            { url: 'https://example.com/2', title: '', description: 'desc' },
            { url: null, title: null, description: 'desc' },
          ],
        },
      },
    };
    const axiosInstance = mockedAxios.create.mock.results[0].value;
    axiosInstance.get.mockResolvedValue(mockResponse);

    const results = await client.search('test');

    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Valid');
  });

  it('should handle network errors gracefully', async () => {
    const axiosInstance = mockedAxios.create.mock.results[0].value;
    const error = new Error('Network Error');
    (error as any).isAxiosError = true;
    (error as any).response = undefined;
    (error as any).code = 'ECONNREFUSED';

    // Mock axios.isAxiosError to return true for this error
    mockedAxios.isAxiosError.mockReturnValue(true);

    axiosInstance.get.mockRejectedValue(error);

    const results = await client.search('test');

    expect(results).toEqual([]);
  });

  it('should handle rate limit (429) errors gracefully', async () => {
    const axiosInstance = mockedAxios.create.mock.results[0].value;
    const error = new Error('Rate Limited');
    (error as any).response = { status: 429 };

    mockedAxios.isAxiosError.mockReturnValue(true);
    axiosInstance.get.mockRejectedValue(error);

    const results = await client.search('test');

    expect(results).toEqual([]);
  });

  it('should execute multiple searches sequentially', async () => {
    const axiosInstance = mockedAxios.create.mock.results[0].value;

    const makeResponse = (title: string) => ({
      data: {
        web: {
          results: [{ url: `https://example.com/${title}`, title, description: '' }],
        },
      },
    });

    axiosInstance.get
      .mockResolvedValueOnce(makeResponse('result1'))
      .mockResolvedValueOnce(makeResponse('result2'));

    const results = await client.searchMultiple(['query1', 'query2'], 10); // Short delay for test speed

    expect(results).toHaveLength(2);
    expect(results[0]).toHaveLength(1);
    expect(results[0][0].title).toBe('result1');
    expect(results[1]).toHaveLength(1);
    expect(results[1][0].title).toBe('result2');

    // Verify both queries were called
    expect(axiosInstance.get).toHaveBeenCalledTimes(2);
  });
});

// ---------------------------------------------------------------------------
// ContentExtractor
// ---------------------------------------------------------------------------

describe('ContentExtractor', () => {
  let extractor: ContentExtractor;

  beforeEach(() => {
    jest.clearAllMocks();
    extractor = new ContentExtractor('test-anthropic-key');
  });

  it('should extract main content from HTML, removing scripts/nav/footer/ads', async () => {
    mockedAxios.get.mockResolvedValue({ data: SAMPLE_HTML });

    const result = await extractor.extractFromUrl('https://example.com/zapata');

    expect(result.url).toBe('https://example.com/zapata');
    expect(result.title).toBe('Emiliano Zapata - Biografia');
    expect(result.wordCount).toBeGreaterThan(0);

    // Should contain main content
    expect(result.content).toContain('Emiliano Zapata');
    expect(result.content).toContain('Revolucion Mexicana');
    expect(result.content).toContain('Plan de Ayala');

    // Should NOT contain removed elements
    expect(result.content).not.toContain('alert(');
    expect(result.content).not.toContain('Buy something');
    expect(result.content).not.toContain('Copyright 2024');

    // Should have a timestamp
    expect(result.extractedAt).toBeTruthy();
  });

  it('should handle 404 errors gracefully', async () => {
    const error = new Error('Not Found');
    (error as any).response = { status: 404 };
    (error as any).isAxiosError = true;
    mockedAxios.isAxiosError.mockReturnValue(true);
    mockedAxios.get.mockRejectedValue(error);

    const result = await extractor.extractFromUrl('https://example.com/notfound');

    expect(result.content).toBe('');
    expect(result.wordCount).toBe(0);
    expect(result.url).toBe('https://example.com/notfound');
  });

  it('should handle timeout errors gracefully', async () => {
    const error = new Error('Timeout');
    (error as any).code = 'ECONNABORTED';
    (error as any).isAxiosError = true;
    mockedAxios.isAxiosError.mockReturnValue(true);
    mockedAxios.get.mockRejectedValue(error);

    const result = await extractor.extractFromUrl('https://slow-site.com');

    expect(result.content).toBe('');
    expect(result.wordCount).toBe(0);
  });

  it('should limit content to 5000 words maximum', async () => {
    // Generate HTML with way more than 5000 words
    const longText = Array(6000).fill('palabra').join(' ');
    const html = `<html><body><main><p>${longText}</p></main></body></html>`;
    mockedAxios.get.mockResolvedValue({ data: html });

    const result = await extractor.extractFromUrl('https://example.com/long');

    expect(result.wordCount).toBeLessThanOrEqual(5000);
  });

  it('should extract relevant info using Claude when API key is available', async () => {
    const result = await extractor.extractRelevantInfo(
      'Emiliano Zapata fue un lider revolucionario mexicano.',
      ['revolucion', 'agrarismo'],
      'Emiliano Zapata',
    );

    expect(result).toBe('Informacion historica relevante extraida.');
  });

  it('should return content unchanged when ANTHROPIC_API_KEY is not set', async () => {
    const extractorNoKey = new ContentExtractor('');
    const content = 'Some historical content here.';

    // Empty API key -> returns content as-is
    const result = await extractorNoKey.extractRelevantInfo(
      content,
      ['topic'],
      'Character',
    );

    expect(result).toBe(content);
  });

  it('should return empty string for empty content', async () => {
    const result = await extractor.extractRelevantInfo(
      '',
      ['topic'],
      'Character',
    );

    expect(result).toBe('');
  });
});

// ---------------------------------------------------------------------------
// SourceValidator
// ---------------------------------------------------------------------------

describe('SourceValidator', () => {
  const validator = new SourceValidator();

  // -------------------------------------------------------------------------
  // isReliableSource
  // -------------------------------------------------------------------------

  describe('isReliableSource', () => {
    it('should accept wikipedia.org as reliable', () => {
      expect(validator.isReliableSource('https://es.wikipedia.org/wiki/Zapata')).toBe(true);
    });

    it('should accept britannica.com as reliable', () => {
      expect(validator.isReliableSource('https://www.britannica.com/biography/Zapata')).toBe(true);
    });

    it('should accept .edu domains as reliable', () => {
      expect(validator.isReliableSource('https://www.harvard.edu/history/zapata')).toBe(true);
    });

    it('should accept jstor.org as reliable', () => {
      expect(validator.isReliableSource('https://www.jstor.org/stable/12345')).toBe(true);
    });

    it('should accept archive.org as reliable', () => {
      expect(validator.isReliableSource('https://archive.org/details/zapata')).toBe(true);
    });

    it('should accept .gob.mx domains as reliable', () => {
      expect(validator.isReliableSource('https://www.gob.mx/cultura/zapata')).toBe(true);
    });

    it('should accept bbc.com as reliable', () => {
      expect(validator.isReliableSource('https://www.bbc.com/history/zapata')).toBe(true);
    });

    it('should accept history.com as reliable', () => {
      expect(validator.isReliableSource('https://www.history.com/topics/zapata')).toBe(true);
    });

    it('should accept biography.com as reliable', () => {
      expect(validator.isReliableSource('https://www.biography.com/political-figure/zapata')).toBe(true);
    });

    it('should reject facebook.com as unreliable', () => {
      expect(validator.isReliableSource('https://www.facebook.com/zapata')).toBe(false);
    });

    it('should reject twitter.com as unreliable', () => {
      expect(validator.isReliableSource('https://twitter.com/zapata')).toBe(false);
    });

    it('should reject instagram.com as unreliable', () => {
      expect(validator.isReliableSource('https://www.instagram.com/zapata')).toBe(false);
    });

    it('should reject tiktok.com as unreliable', () => {
      expect(validator.isReliableSource('https://www.tiktok.com/@zapata')).toBe(false);
    });

    it('should reject reddit.com as unreliable', () => {
      expect(validator.isReliableSource('https://www.reddit.com/r/history')).toBe(false);
    });

    it('should reject unknown domains as unreliable', () => {
      expect(validator.isReliableSource('https://random-blog.com/zapata')).toBe(false);
    });

    it('should handle invalid URLs gracefully', () => {
      expect(validator.isReliableSource('')).toBe(false);
      expect(validator.isReliableSource('not-a-url')).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // classifySource
  // -------------------------------------------------------------------------

  describe('classifySource', () => {
    it('should classify wikipedia.org as "wikipedia"', () => {
      expect(validator.classifySource('https://es.wikipedia.org/wiki/Zapata')).toBe('wikipedia');
    });

    it('should classify britannica.com as "encyclopedia"', () => {
      expect(validator.classifySource('https://www.britannica.com/topic/test')).toBe('encyclopedia');
    });

    it('should classify .edu domains as "academic"', () => {
      expect(validator.classifySource('https://stanford.edu/research/paper')).toBe('academic');
    });

    it('should classify jstor.org as "academic"', () => {
      expect(validator.classifySource('https://www.jstor.org/stable/123')).toBe('academic');
    });

    it('should classify .gob.mx as "government"', () => {
      expect(validator.classifySource('https://www.gob.mx/cultura')).toBe('government');
    });

    it('should classify bbc.com as "news"', () => {
      expect(validator.classifySource('https://www.bbc.com/history')).toBe('news');
    });

    it('should classify history.com as "news"', () => {
      expect(validator.classifySource('https://www.history.com/topics')).toBe('news');
    });

    it('should classify unknown domains as "other"', () => {
      expect(validator.classifySource('https://random-site.com/page')).toBe('other');
    });

    it('should classify invalid URLs as "other"', () => {
      expect(validator.classifySource('')).toBe('other');
    });
  });

  // -------------------------------------------------------------------------
  // scoreReliability
  // -------------------------------------------------------------------------

  describe('scoreReliability', () => {
    it('should score .edu domains as "high"', () => {
      expect(validator.scoreReliability('https://mit.edu/history')).toBe('high');
    });

    it('should score .gob.mx as "high"', () => {
      expect(validator.scoreReliability('https://www.gob.mx/cultura')).toBe('high');
    });

    it('should score jstor.org as "high"', () => {
      expect(validator.scoreReliability('https://www.jstor.org/stable/123')).toBe('high');
    });

    it('should score archive.org as "high"', () => {
      expect(validator.scoreReliability('https://archive.org/details/test')).toBe('high');
    });

    it('should score wikipedia.org as "medium"', () => {
      expect(validator.scoreReliability('https://en.wikipedia.org/wiki/Test')).toBe('medium');
    });

    it('should score britannica.com as "medium"', () => {
      expect(validator.scoreReliability('https://www.britannica.com/topic/test')).toBe('medium');
    });

    it('should score biography.com as "medium"', () => {
      expect(validator.scoreReliability('https://www.biography.com/person/test')).toBe('medium');
    });

    it('should score bbc.com as "medium"', () => {
      expect(validator.scoreReliability('https://www.bbc.com/history')).toBe('medium');
    });

    it('should score unknown domains as "low"', () => {
      expect(validator.scoreReliability('https://random-blog.com/page')).toBe('low');
    });

    it('should score invalid URLs as "low"', () => {
      expect(validator.scoreReliability('')).toBe('low');
    });
  });
});

// ---------------------------------------------------------------------------
// ResearchCache
// ---------------------------------------------------------------------------

describe('ResearchCache', () => {
  let tmpDir: string;
  let cache: ResearchCache;

  const sampleResult: ResearchResult = {
    topics: ['revolucion', 'agrarismo'],
    content: 'Emiliano Zapata fue un lider de la Revolucion Mexicana.',
    sources: [
      {
        url: 'https://es.wikipedia.org/wiki/Emiliano_Zapata',
        title: 'Emiliano Zapata - Wikipedia',
        type: 'wikipedia',
        reliability: 'medium',
      },
    ],
    timestamp: new Date().toISOString(),
    cached: false,
  };

  beforeEach(async () => {
    tmpDir = await createTempDir();
    cache = new ResearchCache(tmpDir);
  });

  afterEach(async () => {
    await removeTempDir(tmpDir);
  });

  it('should store and retrieve a research result', async () => {
    await cache.set('zapata', ['revolucion', 'agrarismo'], sampleResult);

    const retrieved = await cache.get('zapata', ['revolucion', 'agrarismo']);

    expect(retrieved).not.toBeNull();
    expect(retrieved!.content).toBe(sampleResult.content);
    expect(retrieved!.topics).toEqual(sampleResult.topics);
    expect(retrieved!.cached).toBe(true);
  });

  it('should return null for non-existent cache entry', async () => {
    const result = await cache.get('nonexistent', ['topic']);

    expect(result).toBeNull();
  });

  it('should return null for expired cache entry', async () => {
    // Create cache with very short expiration (1ms)
    const shortCache = new ResearchCache(tmpDir, 1);
    await shortCache.set('zapata', ['revolucion'], sampleResult);

    // Wait a bit to ensure expiration
    await new Promise((resolve) => setTimeout(resolve, 10));

    const result = await shortCache.get('zapata', ['revolucion']);

    expect(result).toBeNull();
  });

  it('should update hit_count and last_used on cache hit', async () => {
    await cache.set('zapata', ['revolucion'], sampleResult);

    // First hit
    await cache.get('zapata', ['revolucion']);
    // Second hit
    await cache.get('zapata', ['revolucion']);

    // Read the raw file to check metadata
    const hash = hashTopics(['revolucion']);
    const filePath = path.join(tmpDir, `zapata-${hash}.json`);
    const raw = JSON.parse(await fs.promises.readFile(filePath, 'utf-8'));

    expect(raw.hit_count).toBe(2);
    expect(raw.last_used).toBeTruthy();
  });

  it('should generate consistent cache keys regardless of topic order', async () => {
    await cache.set('zapata', ['agrarismo', 'revolucion'], sampleResult);

    // Get with different order
    const result = await cache.get('zapata', ['revolucion', 'agrarismo']);

    expect(result).not.toBeNull();
    expect(result!.content).toBe(sampleResult.content);
  });

  it('should clear all cache when no characterId is specified', async () => {
    await cache.set('zapata', ['revolucion'], sampleResult);
    await cache.set('curie', ['ciencia'], sampleResult);

    await cache.clear();

    const result1 = await cache.get('zapata', ['revolucion']);
    const result2 = await cache.get('curie', ['ciencia']);

    expect(result1).toBeNull();
    expect(result2).toBeNull();
  });

  it('should clear only character-specific cache when characterId is provided', async () => {
    await cache.set('zapata', ['revolucion'], sampleResult);
    await cache.set('curie', ['ciencia'], sampleResult);

    await cache.clear('zapata');

    const result1 = await cache.get('zapata', ['revolucion']);
    const result2 = await cache.get('curie', ['ciencia']);

    expect(result1).toBeNull();
    expect(result2).not.toBeNull();
  });

  it('should differentiate cache entries by character', async () => {
    const curieResult: ResearchResult = {
      ...sampleResult,
      content: 'Marie Curie descubrio el radio.',
    };

    await cache.set('zapata', ['revolucion'], sampleResult);
    await cache.set('curie', ['revolucion'], curieResult);

    const zapataResult = await cache.get('zapata', ['revolucion']);
    const curieRetrieved = await cache.get('curie', ['revolucion']);

    expect(zapataResult!.content).toBe(sampleResult.content);
    expect(curieRetrieved!.content).toBe(curieResult.content);
  });

  it('should handle clearing non-existent cache directory gracefully', async () => {
    const emptyCache = new ResearchCache(path.join(tmpDir, 'nonexistent'));

    // Should not throw
    await expect(emptyCache.clear()).resolves.not.toThrow();
  });
});
