// Barrel export for all type definitions
// -----------------------------------------------------------------------

// Character types & schemas
export type {
  CharacterCategory,
  LanguageCode,
  ContextSource,
  CharacterMetadata,
  EmotionRange,
  SpeechPatterns,
  KnowledgeAttitudes,
  PersonalityConfig,
  VoiceConfig,
  Character,
} from './character.types';

export {
  ContextSourceSchema,
  CharacterMetadataSchema,
  EmotionRangeSchema,
  SpeechPatternsSchema,
  KnowledgeAttitudesSchema,
  PersonalityConfigSchema,
  VoiceConfigSchema,
  CharacterSchema,
} from './character.types';

// Conversation types
export type {
  Message,
  TurnMetadata,
  ConversationTurn,
  ConversationContext,
  ResearchSource,
  ResearchResult,
  AnachronismResult,
  ExpandedContext,
} from './conversation.types';

// Session types & schemas
export type {
  SessionStatus,
  Session,
  SessionInfo,
  FactLearned,
  ConversationInsights,
  ExportMetadata,
  ConversationExport,
} from './session.types';

export {
  SessionStatusSchema,
  FactLearnedSchema,
  ConversationInsightsSchema,
  ConversationTurnSchema,
  ExportMetadataSchema,
  SessionInfoSchema,
  ConversationExportSchema,
  SessionSchema,
} from './session.types';

// Audio types
export type {
  TTSDevice,
  TTSConfig,
  AudioPlayerConfig,
  AudioSegment,
} from './audio.types';
