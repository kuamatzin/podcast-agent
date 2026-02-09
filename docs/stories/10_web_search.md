# Story 10: Web Search & Content Extraction

**ID:** story-10
**Priority:** P1
**Estimated:** 2.5 hours
**Dependencies:** story-01, story-02

## Description
Implement the Brave Search API integration and web content extraction pipeline. This provides the foundation for both context expansion (Story 11) and character auto-creation (Story 12).

## Objectives
- [ ] Implement WebSearchClient using Brave Search API
- [ ] Implement ContentExtractor for extracting clean text from web pages
- [ ] Implement SourceValidator for filtering reliable historical sources
- [ ] Implement research cache system for storing and retrieving past searches
- [ ] Write unit tests

## Technical Context
- Framework/Library: axios (HTTP), cheerio (HTML parsing), turndown (HTML→Markdown)
- NPM Dependencies: axios, cheerio, turndown (all installed from Story 01)
- Project structure: src/services/research/
- External APIs: Brave Search API (v1)

## Files to Create/Modify
- `src/services/research/WebSearchClient.ts` (CREATE)
- `src/services/research/ContentExtractor.ts` (CREATE)
- `src/services/research/SourceValidator.ts` (CREATE)
- `src/services/research/ResearchCache.ts` (CREATE)
- `src/services/research/index.ts` (CREATE)
- `tests/unit/research.test.ts` (CREATE)

## Implementation Steps

### Step 1: Implement WebSearchClient
- [ ] Create WebSearchClient class
- [ ] Initialize with BRAVE_SEARCH_API_KEY from config
- [ ] Implement `search(query: string, count?: number): Promise<SearchResult[]>`
  - Call Brave Web Search API: GET https://api.search.brave.com/res/v1/web/search
  - Pass query, count (default 5), and language filter (es)
  - Parse results: url, title, snippet
  - Handle API errors (rate limits, invalid key)
- [ ] Implement `searchMultiple(queries: string[]): Promise<SearchResult[][]>`
  - Execute multiple searches in parallel with Promise.all
  - Respect rate limits (add small delay between requests if needed)
- [ ] Return structured SearchResult objects
- Verification: Can search Brave API and get results

### Step 2: Implement ContentExtractor
- [ ] Create ContentExtractor class
- [ ] Implement `extractFromUrl(url: string): Promise<ExtractedContent>`
  - Fetch page HTML with axios (set timeout, user-agent)
  - Parse with cheerio
  - Remove scripts, styles, navigation, ads
  - Convert remaining HTML to Markdown with turndown
  - Extract: title, main text content, publication date if available
  - Handle errors (404, timeout, blocked)
- [ ] Implement `extractRelevantInfo(content: string, topics: string[], characterMeta: CharacterMetadata): Promise<string>`
  - Use Claude Sonnet (fast model) to extract relevant historical info from raw content
  - Focus extraction on topics related to the character and time period
  - Return clean, relevant text
- [ ] Set reasonable limits: max 5000 words per page, timeout 10 seconds
- Verification: Can extract clean text from a Wikipedia article

### Step 3: Implement SourceValidator
- [ ] Create SourceValidator class
- [ ] Implement `isReliableSource(url: string): boolean`
  - Check against whitelist of reliable domains (from PRD FR-2.1):
    - wikipedia.org, britannica.com, jstor.org, archive.org
    - .edu domains, .gob.mx domains
    - biography.com
  - Return false for social media, forums, commercial sites
- [ ] Implement `classifySource(url: string): SourceType`
  - Return type: 'wikipedia', 'biography', 'primary_document', 'academic'
- [ ] Implement `scoreReliability(url: string): 'high' | 'medium' | 'low'`
  - high: .edu, .gob.mx, jstor, archive.org
  - medium: wikipedia, britannica, biography.com
  - low: everything else that passes basic filter
- Verification: Correctly classifies known URLs

### Step 4: Implement ResearchCache
- [ ] Create ResearchCache class
- [ ] Store cache as JSON files in cache/research-cache/ directory
- [ ] Cache key format: `{characterId}-{topic-hash}`
- [ ] Implement `get(characterId: string, topics: string[]): ResearchResult | null`
  - Check if cached result exists and is not expired
  - Default expiration: 30 days
  - Track hit_count and last_used
- [ ] Implement `set(characterId: string, topics: string[], result: ResearchResult): void`
  - Save to cache file
  - Include sources, content, timestamp, expiration
- [ ] Implement `clear(characterId?: string)` for cache cleanup
- [ ] Match PRD Section 7.2 cache schema
- Verification: Cache stores and retrieves research results, respects expiration

### Step 5: Create barrel export and tests
- [ ] Create src/services/research/index.ts
- [ ] Write unit tests:
  - WebSearchClient with mocked HTTP responses
  - ContentExtractor with sample HTML
  - SourceValidator classification logic
  - ResearchCache store/retrieve/expiration
- Verification: `npm test -- --testPathPattern=research` passes

## Acceptance Criteria
- [ ] WebSearchClient successfully queries Brave Search API
- [ ] ContentExtractor extracts clean markdown from web pages
- [ ] SourceValidator correctly identifies reliable sources
- [ ] ResearchCache stores and retrieves results with expiration
- [ ] Multiple parallel searches work correctly
- [ ] Relevant info extraction with Claude Sonnet works
- [ ] API errors are handled gracefully
- [ ] All unit tests pass

## Validation Steps

### Functional Validation
```bash
# Test web search (requires BRAVE_SEARCH_API_KEY in .env)
npx ts-node -e "
const { WebSearchClient } = require('./src/services/research');
const client = new WebSearchClient();
client.search('Emiliano Zapata Plan de Ayala').then(results => {
  results.forEach(r => console.log(r.title, r.url));
});
"

# Test content extraction
npx ts-node -e "
const { ContentExtractor } = require('./src/services/research');
const extractor = new ContentExtractor();
extractor.extractFromUrl('https://es.wikipedia.org/wiki/Plan_de_Ayala').then(content => {
  console.log('Title:', content.title);
  console.log('Words:', content.text.split(' ').length);
});
"
```

### Structure Validation
```bash
ls src/services/research/WebSearchClient.ts src/services/research/ContentExtractor.ts src/services/research/SourceValidator.ts src/services/research/ResearchCache.ts src/services/research/index.ts
```

### Unit Tests
```bash
npm test -- --testPathPattern=research
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "cheerio"`
- `context7 query-docs "/cheeriojs/cheerio" "parsing HTML"`
- `context7 resolve-library-id "turndown"`
- `context7 query-docs "/mixmark-io/turndown" "HTML to Markdown conversion"`
- `context7 resolve-library-id "axios"`
- `context7 query-docs "/axios/axios" "GET request with headers"`

## Important Notes
- Brave Search API key is required - document setup in .env.example
- The ContentExtractor uses Claude Sonnet for intelligent extraction - this costs API tokens
- Rate limiting: Brave free tier allows 1 query/second, 2000/month
- Wikipedia pages in Spanish (es.wikipedia.org) are primary reliable sources
- Research cache prevents redundant API calls across sessions
- All extracted content should be in Spanish (matching system language)

## Identified Risks
- **Risk:** Brave Search API rate limits exceeded
  - **Mitigation:** Cache aggressively, add delays between requests, track usage
- **Risk:** Web pages block scraping
  - **Mitigation:** Set reasonable user-agent, handle 403/blocked gracefully, skip to next source
- **Risk:** Extracted content quality varies widely
  - **Mitigation:** Claude Sonnet filters relevant info, SourceValidator scores reliability

## Next Story
After completing this story, proceed with: **Story 11: Context Expansion System**
