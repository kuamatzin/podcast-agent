import { z } from 'zod';
import type { CharacterMetadata } from './character.types';
import type { ConversationTurn } from './conversation.types';

// ---------------------------------------------------------------------------
// Session status
// ---------------------------------------------------------------------------

/** Possible lifecycle states for a conversation session. */
export type SessionStatus = 'active' | 'paused' | 'completed';

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

/** A persisted conversation session with a single character. */
export interface Session {
  id: string;
  character: CharacterMetadata;
  turns: ConversationTurn[];
  status: SessionStatus;
  created_at: string;
  updated_at: string;
  completed_at?: string;
}

// ---------------------------------------------------------------------------
// Session info (summary for listings)
// ---------------------------------------------------------------------------

/** Lightweight summary of a session for display in list views. */
export interface SessionInfo {
  id: string;
  character: {
    id: string;
    name: string;
    period: string;
    category: string;
  };
  duration_minutes: number;
  message_count: number;
  start_time: string;
  end_time?: string;
  status: SessionStatus;
}

// ---------------------------------------------------------------------------
// Conversation insights
// ---------------------------------------------------------------------------

/** A single fact the user learned during a conversation. */
export interface FactLearned {
  fact: string;
  source: string;
  confidence: 'verified' | 'interpretation';
  turn: number;
  category: string;
}

/** Aggregate insights extracted from a completed conversation. */
export interface ConversationInsights {
  topics_discussed: string[];
  historical_periods_mentioned: string[];
  key_quotes: string[];
  facts_learned: FactLearned[];
  context_expansions: number;
}

// ---------------------------------------------------------------------------
// Export metadata
// ---------------------------------------------------------------------------

/** Metadata about resource consumption and generation for a conversation export. */
export interface ExportMetadata {
  total_tokens_used: number;
  research_queries: string[];
  audio_files: string[];
  model_used: string;
  export_date: string;
}

// ---------------------------------------------------------------------------
// Conversation export (full export bundle)
// ---------------------------------------------------------------------------

/** Complete export of a conversation session including insights and metadata. */
export interface ConversationExport {
  session: SessionInfo;
  conversation: ConversationTurn[];
  insights: ConversationInsights;
  metadata: ExportMetadata;
}

// ---------------------------------------------------------------------------
// Zod schemas for session JSON validation
// ---------------------------------------------------------------------------

/** Zod schema for {@link SessionStatus}. */
export const SessionStatusSchema = z.enum(['active', 'paused', 'completed']);

/** Zod schema for {@link FactLearned}. */
export const FactLearnedSchema = z.object({
  fact: z.string(),
  source: z.string(),
  confidence: z.enum(['verified', 'interpretation']),
  turn: z.number().int().min(1),
  category: z.string(),
});

/** Zod schema for {@link ConversationInsights}. */
export const ConversationInsightsSchema = z.object({
  topics_discussed: z.array(z.string()),
  historical_periods_mentioned: z.array(z.string()),
  key_quotes: z.array(z.string()),
  facts_learned: z.array(FactLearnedSchema),
  context_expansions: z.number().int().min(0),
});

/** Zod schema for {@link TurnMetadata} (conversation.types). */
const TurnMetadataSchema = z.object({
  tokens: z.number().int().min(0),
  latency_ms: z.number().min(0),
  context_expanded: z.boolean(),
  research_sources: z.array(z.string()).optional(),
  sentences_generated: z.number().int().min(0).optional(),
});

/** Zod schema for {@link ConversationTurn} (conversation.types). */
export const ConversationTurnSchema = z.object({
  turn: z.number().int().min(1),
  speaker: z.string().min(1),
  text: z.string(),
  timestamp: z.string(),
  audio_files: z.array(z.string()).optional(),
  metadata: TurnMetadataSchema.optional(),
});

/** Zod schema for {@link ExportMetadata}. */
export const ExportMetadataSchema = z.object({
  total_tokens_used: z.number().int().min(0),
  research_queries: z.array(z.string()),
  audio_files: z.array(z.string()),
  model_used: z.string().min(1),
  export_date: z.string(),
});

/** Zod schema for the character summary inside {@link SessionInfo}. */
const SessionCharacterSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  period: z.string(),
  category: z.string(),
});

/** Zod schema for {@link SessionInfo}. */
export const SessionInfoSchema = z.object({
  id: z.string().min(1),
  character: SessionCharacterSummarySchema,
  duration_minutes: z.number().min(0),
  message_count: z.number().int().min(0),
  start_time: z.string(),
  end_time: z.string().optional(),
  status: SessionStatusSchema,
});

/** Zod schema for {@link ConversationExport}. */
export const ConversationExportSchema = z.object({
  session: SessionInfoSchema,
  conversation: z.array(ConversationTurnSchema),
  insights: ConversationInsightsSchema,
  metadata: ExportMetadataSchema,
});

/**
 * Zod schema for {@link Session} (persisted session JSON).
 * Uses CharacterMetadataSchema from character.types for the character field.
 */
import { CharacterMetadataSchema } from './character.types';

export const SessionSchema = z.object({
  id: z.string().min(1),
  character: CharacterMetadataSchema,
  turns: z.array(ConversationTurnSchema),
  status: SessionStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
  completed_at: z.string().optional(),
});
