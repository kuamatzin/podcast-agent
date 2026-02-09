import { z } from 'zod';

// ---------------------------------------------------------------------------
// Primitive types
// ---------------------------------------------------------------------------

/** Categories for historical characters. */
export type CharacterCategory = 'política' | 'ciencia' | 'arte' | 'filosofía' | 'tecnología';

/** Supported language codes for character speech and TTS. */
export type LanguageCode = 'es' | 'en' | 'fr';

// ---------------------------------------------------------------------------
// Context Source
// ---------------------------------------------------------------------------

/** Describes a single source used to build the character's knowledge context. */
export interface ContextSource {
  url: string;
  type: 'wikipedia' | 'biography' | 'primary_document' | 'academic';
  reliability: 'high' | 'medium' | 'low';
  date_accessed: string;
}

// ---------------------------------------------------------------------------
// Character Metadata
// ---------------------------------------------------------------------------

/** Core biographical and administrative metadata for a character. */
export interface CharacterMetadata {
  id: string;
  display_name: string;
  full_name: string;
  birth_year: number;
  death_year: number;
  category: CharacterCategory;
  subcategory?: string;
  nationality: string;
  language: LanguageCode;
  context_sources: ContextSource[];
  created_at: string;
  last_updated: string;
  total_context_words: number;
  verified_by_human: boolean;
  tags: string[];
}

// ---------------------------------------------------------------------------
// Personality configuration
// ---------------------------------------------------------------------------

/** Numeric range (0-1) controlling the intensity of various emotional axes. */
export interface EmotionRange {
  /** How passionate/intense the character is. 0-1. */
  passion: number;
  /** How formal versus casual the character speaks. 0-1. */
  formality: number;
  /** How skeptical/critical the character tends to be. 0-1. */
  skepticism: number;
  /** How warm/friendly the character is. 0-1. */
  warmth: number;
}

/** Speech-level configuration influencing word choice and style. */
export interface SpeechPatterns {
  /** Whether the character uses the formal "usted" pronoun. */
  uses_usted: boolean;
  /** Regional expressions characteristic of the character. */
  regional_expressions: string[];
  /** Words or phrases the character would avoid. */
  avoids: string[];
}

/** Describes what the character knows, cares about, or distrusts. */
export interface KnowledgeAttitudes {
  confident_about: string[];
  uncertain_about: string[];
  passionate_about: string[];
  distrustful_of: string[];
}

/** Full personality configuration that controls how the character speaks. */
export interface PersonalityConfig {
  character_name: string;
  base_tone: 'formal' | 'colloquial' | 'mixed';
  emotion_range: EmotionRange;
  speech_patterns: SpeechPatterns;
  knowledge_attitudes: KnowledgeAttitudes;
  system_prompt_template: string;
}

// ---------------------------------------------------------------------------
// Voice configuration
// ---------------------------------------------------------------------------

/** TTS voice synthesis settings for a character. */
export interface VoiceConfig {
  tts_model: 'xtts_v2';
  speaker_wav: string;
  language: LanguageCode;
  speed: number;
  temperature: number;
  emotion_strength: number;
}

// ---------------------------------------------------------------------------
// Character (top-level aggregate)
// ---------------------------------------------------------------------------

/** Complete character definition combining metadata, personality, voice, and context. */
export interface Character {
  metadata: CharacterMetadata;
  personality: PersonalityConfig;
  voiceConfig: VoiceConfig;
  contextFiles: string[];
}

// ---------------------------------------------------------------------------
// Zod schemas for runtime validation of character JSON files
// ---------------------------------------------------------------------------

/** Zod schema for {@link ContextSource}. */
export const ContextSourceSchema = z.object({
  url: z.string(),
  type: z.enum(['wikipedia', 'biography', 'primary_document', 'academic']),
  reliability: z.enum(['high', 'medium', 'low']),
  date_accessed: z.string(),
});

/** Zod schema for {@link CharacterMetadata}. */
export const CharacterMetadataSchema = z.object({
  id: z.string().min(1),
  display_name: z.string().min(1),
  full_name: z.string().min(1),
  birth_year: z.number().int(),
  death_year: z.number().int(),
  category: z.enum(['política', 'ciencia', 'arte', 'filosofía', 'tecnología']),
  subcategory: z.string().optional(),
  nationality: z.string().min(1),
  language: z.enum(['es', 'en', 'fr']),
  context_sources: z.array(ContextSourceSchema),
  created_at: z.string(),
  last_updated: z.string(),
  total_context_words: z.number().int().min(0),
  verified_by_human: z.boolean(),
  tags: z.array(z.string()),
});

/** Zod schema for {@link EmotionRange}. All values must be between 0 and 1. */
export const EmotionRangeSchema = z.object({
  passion: z.number().min(0).max(1),
  formality: z.number().min(0).max(1),
  skepticism: z.number().min(0).max(1),
  warmth: z.number().min(0).max(1),
});

/** Zod schema for {@link SpeechPatterns}. */
export const SpeechPatternsSchema = z.object({
  uses_usted: z.boolean(),
  regional_expressions: z.array(z.string()),
  avoids: z.array(z.string()),
});

/** Zod schema for {@link KnowledgeAttitudes}. */
export const KnowledgeAttitudesSchema = z.object({
  confident_about: z.array(z.string()),
  uncertain_about: z.array(z.string()),
  passionate_about: z.array(z.string()),
  distrustful_of: z.array(z.string()),
});

/** Zod schema for {@link PersonalityConfig}. */
export const PersonalityConfigSchema = z.object({
  character_name: z.string().min(1),
  base_tone: z.enum(['formal', 'colloquial', 'mixed']),
  emotion_range: EmotionRangeSchema,
  speech_patterns: SpeechPatternsSchema,
  knowledge_attitudes: KnowledgeAttitudesSchema,
  system_prompt_template: z.string().min(1),
});

/** Zod schema for {@link VoiceConfig}. */
export const VoiceConfigSchema = z.object({
  tts_model: z.literal('xtts_v2'),
  speaker_wav: z.string().min(1),
  language: z.enum(['es', 'en', 'fr']),
  speed: z.number(),
  temperature: z.number(),
  emotion_strength: z.number(),
});

/** Zod schema for the full {@link Character} structure. */
export const CharacterSchema = z.object({
  metadata: CharacterMetadataSchema,
  personality: PersonalityConfigSchema,
  voiceConfig: VoiceConfigSchema,
  contextFiles: z.array(z.string()),
});
