import type {
  ConversationExport,
  ConversationInsights,
  ExportMetadata,
} from '../../types/session.types';
import { ConversationSession } from './Session';

// ---------------------------------------------------------------------------
// SessionExporter
// ---------------------------------------------------------------------------

/**
 * Exports a conversation session to the full JSON export format.
 */
export class SessionExporter {
  /**
   * Creates a full ConversationExport from a session.
   * Insights are stubbed with empty arrays until ConversationEngine populates them.
   */
  exportSession(session: ConversationSession): ConversationExport {
    const sessionInfo = session.toSessionInfo();
    const turns = session.turns;

    return {
      session: sessionInfo,
      conversation: turns,
      insights: SessionExporter.generateInsightsStub(),
      metadata: this.aggregateMetadata(session),
    };
  }

  // -----------------------------------------------------------------------
  // Insights stub
  // -----------------------------------------------------------------------

  /** Returns an empty ConversationInsights object to be populated later. */
  static generateInsightsStub(): ConversationInsights {
    return {
      topics_discussed: [],
      historical_periods_mentioned: [],
      key_quotes: [],
      facts_learned: [],
      context_expansions: 0,
    };
  }

  // -----------------------------------------------------------------------
  // Metadata aggregation
  // -----------------------------------------------------------------------

  /** Aggregates metadata from all turns in the session. */
  private aggregateMetadata(session: ConversationSession): ExportMetadata {
    const turns = session.turns;

    let totalTokens = 0;
    const researchQueries: string[] = [];
    const audioFiles: string[] = [];

    for (const turn of turns) {
      if (turn.metadata) {
        totalTokens += turn.metadata.tokens;
        if (turn.metadata.research_sources) {
          researchQueries.push(...turn.metadata.research_sources);
        }
      }
      if (turn.audio_files) {
        audioFiles.push(...turn.audio_files);
      }
    }

    return {
      total_tokens_used: totalTokens,
      research_queries: researchQueries,
      audio_files: audioFiles,
      model_used: 'claude-sonnet-4-20250514',
      export_date: new Date().toISOString(),
    };
  }
}
