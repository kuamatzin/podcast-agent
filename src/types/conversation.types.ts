import type { Character } from './character.types';

// ---------------------------------------------------------------------------
// Message
// ---------------------------------------------------------------------------

/** A single message in the conversation history (for Claude API context). */
export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

// ---------------------------------------------------------------------------
// Turn metadata
// ---------------------------------------------------------------------------

/** Performance and context metadata attached to a single conversation turn. */
export interface TurnMetadata {
  /** Number of tokens consumed by this turn. */
  tokens: number;
  /** Response latency in milliseconds. */
  latency_ms: number;
  /** Whether context was expanded (via web research) for this turn. */
  context_expanded: boolean;
  /** URLs or identifiers of research sources consulted. */
  research_sources?: string[];
  /** Number of TTS sentences generated from the response text. */
  sentences_generated?: number;
}

// ---------------------------------------------------------------------------
// Conversation turn
// ---------------------------------------------------------------------------

/** A single turn in a conversation session (user question or character reply). */
export interface ConversationTurn {
  /** Sequential turn number (1-based). */
  turn: number;
  /** 'user' or the character id. */
  speaker: 'user' | string;
  /** The text content of the turn. */
  text: string;
  /** ISO-8601 timestamp of when the turn occurred. */
  timestamp: string;
  /** Paths to audio files generated for this turn. */
  audio_files?: string[];
  /** Performance metadata for this turn. */
  metadata?: TurnMetadata;
}

// ---------------------------------------------------------------------------
// Research types
// ---------------------------------------------------------------------------

/** A single source returned from web research. */
export interface ResearchSource {
  url: string;
  title: string;
  type: string;
  reliability: 'high' | 'medium' | 'low';
}

/** Result of a web research query. */
export interface ResearchResult {
  topics: string[];
  content: string;
  sources: ResearchSource[];
  timestamp: string;
  cached: boolean;
}

// ---------------------------------------------------------------------------
// Anachronism detection
// ---------------------------------------------------------------------------

/** Result of checking a user question for historical anachronisms. */
export interface AnachronismResult {
  /** Whether an anachronism was detected. */
  detected: boolean;
  /** The type of anachronism. */
  type: 'post_death' | 'too_ancient' | 'future_tech';
  /** The entity (person, technology, event) that caused the anachronism. */
  entity: string;
  /** The year the character died. */
  characterDeathYear: number;
  /** The year the anachronistic entity appeared. */
  entityYear: number;
  /** Educational note explaining the anachronism to the user. */
  educationalNote: string;
  /** Optional suggestion for how to rephrase the question. */
  suggestion?: string;
}

// ---------------------------------------------------------------------------
// Context expansion
// ---------------------------------------------------------------------------

/** Result of attempting to expand the character's context for a given question. */
export interface ExpandedContext {
  /** Whether the context needed expansion. */
  needsExpansion: boolean;
  /** Where the additional context came from ('cache' or 'web_research'). */
  source?: 'cache' | 'web_research';
  /** The additional context text to inject into the prompt. */
  additionalContext?: string;
  /** Sources used for the expansion. */
  sources?: ResearchSource[];
}

// ---------------------------------------------------------------------------
// Conversation context (runtime state)
// ---------------------------------------------------------------------------

/** Runtime conversation state passed to the conversation engine. */
export interface ConversationContext {
  /** The character being conversed with. */
  character: Character;
  /** Full message history for this session. */
  history: Message[];
  /** List of loaded context file contents (Markdown). */
  availableContext: string[];
  /** Cache of research results keyed by topic string. */
  researchCache: Map<string, ResearchResult>;
  /** Expanded context from the most recent turn, if any. */
  expandedContext?: string;
}
