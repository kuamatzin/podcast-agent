import { Character } from './Character';

/**
 * Describes a single validation issue found during character validation.
 */
export interface ValidationIssue {
  /** The field or area that has the issue. */
  field: string;
  /** Human-readable description of the problem. */
  message: string;
  /** Severity level. */
  severity: 'error' | 'warning';
}

/**
 * Result of validating a character.
 */
export interface ValidationResult {
  /** Whether the character passed all required validations. */
  valid: boolean;
  /** List of issues found (errors and warnings). */
  issues: ValidationIssue[];
  /** Summary counts. */
  errorCount: number;
  warningCount: number;
}

/** Minimum number of context words required for a character to be considered valid. */
const MIN_CONTEXT_WORDS = 3000;

/**
 * Required section keywords that must appear in the context.
 * At least one context file should cover each of these areas.
 */
const REQUIRED_SECTIONS = ['biografia', 'logros', 'personalidad'] as const;

/**
 * Validates a loaded {@link Character} for completeness and quality.
 *
 * Checks:
 * 1. Minimum word count in context files (>= 3000 words)
 * 2. Required sections exist (biography, achievements, personality traits)
 * 3. Metadata has valid date ranges (birth < death)
 * 4. Personality config has a system_prompt_template
 */
export class CharacterValidator {
  /**
   * Validates the given character and returns a detailed result.
   *
   * @param character A loaded Character instance.
   */
  validateContext(character: Character): ValidationResult {
    const issues: ValidationIssue[] = [];

    this.validateWordCount(character, issues);
    this.validateRequiredSections(character, issues);
    this.validateDateRanges(character, issues);
    this.validateSystemPrompt(character, issues);

    const errorCount = issues.filter((i) => i.severity === 'error').length;
    const warningCount = issues.filter((i) => i.severity === 'warning').length;

    return {
      valid: errorCount === 0,
      issues,
      errorCount,
      warningCount,
    };
  }

  // ---------------------------------------------------------------------------
  // Private validation methods
  // ---------------------------------------------------------------------------

  /**
   * Checks that the character has at least {@link MIN_CONTEXT_WORDS} words
   * across all context files.
   */
  private validateWordCount(character: Character, issues: ValidationIssue[]): void {
    const content = character.contextContent;
    const wordCount = content
      .split(/\s+/)
      .filter((w) => w.length > 0).length;

    if (wordCount < MIN_CONTEXT_WORDS) {
      issues.push({
        field: 'context',
        message: `Insufficient context: ${wordCount} words found, minimum is ${MIN_CONTEXT_WORDS}`,
        severity: 'error',
      });
    }
  }

  /**
   * Checks that the context files cover the required sections:
   * biography, achievements, and personality traits.
   *
   * Looks at both the file names and the content for keywords.
   */
  private validateRequiredSections(character: Character, issues: ValidationIssue[]): void {
    const contextFiles = character.contextFiles;
    const content = character.contextContent.toLowerCase();
    const fileNamesLower = contextFiles.map((f) => f.toLowerCase());

    for (const section of REQUIRED_SECTIONS) {
      const inFileName = fileNamesLower.some((f) => f.includes(section));
      const inContent = content.includes(section);

      if (!inFileName && !inContent) {
        issues.push({
          field: 'context',
          message: `Required section missing: "${section}". Add a context file or section covering this topic.`,
          severity: 'error',
        });
      }
    }
  }

  /**
   * Validates that the character's birth year is before their death year.
   */
  private validateDateRanges(character: Character, issues: ValidationIssue[]): void {
    const { birth_year, death_year } = character.metadata;

    if (birth_year >= death_year) {
      issues.push({
        field: 'metadata.birth_year / metadata.death_year',
        message: `Invalid date range: birth_year (${birth_year}) must be before death_year (${death_year})`,
        severity: 'error',
      });
    }
  }

  /**
   * Validates that the personality config has a non-empty system_prompt_template.
   */
  private validateSystemPrompt(character: Character, issues: ValidationIssue[]): void {
    const template = character.personality.system_prompt_template;

    if (!template || template.trim().length === 0) {
      issues.push({
        field: 'personality.system_prompt_template',
        message: 'system_prompt_template is empty or missing',
        severity: 'error',
      });
    }
  }
}
