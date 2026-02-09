import type { AnachronismResult } from '../../types';
import { logger } from '../../utils/logger';

// ---------------------------------------------------------------------------
// Anachronistic term database
// ---------------------------------------------------------------------------

/**
 * Map of anachronistic terms (in Spanish, lowercased) to the year they first
 * appeared or became relevant.  Used to detect references to concepts that
 * a historical character who died before that year would not know about.
 */
const ANACHRONISTIC_TERMS: Map<string, { year: number; label: string }> = new Map([
  // Wars & conflicts
  ['primera guerra mundial', { year: 1914, label: 'la Primera Guerra Mundial' }],
  ['segunda guerra mundial', { year: 1939, label: 'la Segunda Guerra Mundial' }],
  ['guerra fría', { year: 1947, label: 'la Guerra Fría' }],
  ['guerra de vietnam', { year: 1955, label: 'la Guerra de Vietnam' }],
  ['guerra de corea', { year: 1950, label: 'la Guerra de Corea' }],
  ['guerra civil española', { year: 1936, label: 'la Guerra Civil Española' }],

  // Technology
  ['internet', { year: 1990, label: 'Internet' }],
  ['computadora', { year: 1945, label: 'la computadora' }],
  ['computador', { year: 1945, label: 'el computador' }],
  ['ordenador', { year: 1945, label: 'el ordenador' }],
  ['televisión', { year: 1927, label: 'la televisión' }],
  ['television', { year: 1927, label: 'la televisión' }],
  ['teléfono celular', { year: 1973, label: 'el teléfono celular' }],
  ['celular', { year: 1973, label: 'el teléfono celular' }],
  ['smartphone', { year: 2007, label: 'el smartphone' }],
  ['avión', { year: 1903, label: 'el avión' }],
  ['avion', { year: 1903, label: 'el avión' }],
  ['bomba atómica', { year: 1945, label: 'la bomba atómica' }],
  ['bomba atomica', { year: 1945, label: 'la bomba atómica' }],
  ['energía nuclear', { year: 1945, label: 'la energía nuclear' }],
  ['energia nuclear', { year: 1945, label: 'la energía nuclear' }],
  ['satélite artificial', { year: 1957, label: 'el satélite artificial' }],
  ['satelite artificial', { year: 1957, label: 'el satélite artificial' }],
  ['cohete espacial', { year: 1957, label: 'el cohete espacial' }],
  ['inteligencia artificial', { year: 1956, label: 'la inteligencia artificial' }],
  ['redes sociales', { year: 2004, label: 'las redes sociales' }],
  ['red social', { year: 2004, label: 'la red social' }],
  ['bitcoin', { year: 2009, label: 'Bitcoin' }],
  ['criptomoneda', { year: 2009, label: 'las criptomonedas' }],

  // Science & medicine
  ['penicilina', { year: 1928, label: 'la penicilina' }],
  ['adn', { year: 1953, label: 'el ADN' }],
  ['antibiótico', { year: 1928, label: 'los antibióticos' }],
  ['antibiotico', { year: 1928, label: 'los antibióticos' }],
  ['trasplante de corazón', { year: 1967, label: 'el trasplante de corazón' }],
  ['trasplante de corazon', { year: 1967, label: 'el trasplante de corazón' }],
  ['rayos x', { year: 1895, label: 'los rayos X' }],
  ['vacuna contra la polio', { year: 1955, label: 'la vacuna contra la polio' }],
  ['genoma humano', { year: 2003, label: 'el genoma humano' }],

  // Political events & concepts
  ['revolución rusa', { year: 1917, label: 'la Revolución Rusa' }],
  ['revolución cubana', { year: 1959, label: 'la Revolución Cubana' }],
  ['muro de berlín', { year: 1961, label: 'el Muro de Berlín' }],
  ['muro de berlin', { year: 1961, label: 'el Muro de Berlín' }],
  ['naciones unidas', { year: 1945, label: 'las Naciones Unidas' }],
  ['onu', { year: 1945, label: 'la ONU' }],
  ['unión europea', { year: 1993, label: 'la Unión Europea' }],
  ['union europea', { year: 1993, label: 'la Unión Europea' }],
  ['derechos humanos universales', { year: 1948, label: 'la Declaración Universal de los Derechos Humanos' }],
  ['holocausto', { year: 1941, label: 'el Holocausto' }],

  // Cultural
  ['rock and roll', { year: 1950, label: 'el rock and roll' }],
  ['hip hop', { year: 1973, label: 'el hip hop' }],
  ['cine sonoro', { year: 1927, label: 'el cine sonoro' }],

  // Space
  ['llegada a la luna', { year: 1969, label: 'la llegada a la Luna' }],
  ['alunizaje', { year: 1969, label: 'el alunizaje' }],
  ['estación espacial', { year: 1971, label: 'la estación espacial' }],
  ['estacion espacial', { year: 1971, label: 'la estación espacial' }],
]);

// ---------------------------------------------------------------------------
// Year extraction
// ---------------------------------------------------------------------------

/** Regex to find 4-digit year references in text (1000-2099). */
const YEAR_REGEX = /\b(1\d{3}|20\d{2})\b/g;

// ---------------------------------------------------------------------------
// AnachronismDetector
// ---------------------------------------------------------------------------

/**
 * Rule-based detector that checks whether a user question references concepts,
 * events, or technologies that did not exist during a historical character's
 * lifetime.
 *
 * This is NOT LLM-based -- it uses a curated term map and regex year extraction.
 */
export class AnachronismDetector {
  /**
   * Checks a user question for anachronisms relative to the character's death year.
   *
   * @param userQuestion - The user's question text.
   * @param characterDeathYear - The year the character died.
   * @returns An {@link AnachronismResult} if an anachronism is found, or `null`.
   */
  detect(userQuestion: string, characterDeathYear: number): AnachronismResult | null {
    const normalised = userQuestion.toLowerCase();

    // 1. Check known anachronistic terms.
    for (const [term, info] of ANACHRONISTIC_TERMS) {
      if (normalised.includes(term) && info.year > characterDeathYear) {
        logger.debug(
          `Anachronism detected: "${term}" (${info.year}) > death year ${characterDeathYear}`,
        );
        return this.buildResult(info.label, info.year, characterDeathYear, 'future_tech');
      }
    }

    // 2. Check explicit year references in the text.
    const years = this.extractYears(userQuestion);
    for (const year of years) {
      if (year > characterDeathYear) {
        logger.debug(
          `Anachronism detected: year ${year} > death year ${characterDeathYear}`,
        );
        return this.buildResult(
          `el año ${year}`,
          year,
          characterDeathYear,
          'post_death',
        );
      }
    }

    return null;
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  /** Extracts all 4-digit year references from text. */
  private extractYears(text: string): number[] {
    const matches = text.match(YEAR_REGEX);
    if (!matches) return [];
    return matches.map(Number);
  }

  /** Builds a complete {@link AnachronismResult}. */
  private buildResult(
    entity: string,
    entityYear: number,
    characterDeathYear: number,
    type: AnachronismResult['type'],
  ): AnachronismResult {
    const yearDiff = entityYear - characterDeathYear;

    const educationalNote =
      `Nota educativa: ${entity} aparecio en el año ${entityYear}, ` +
      `${yearDiff} ${yearDiff === 1 ? 'año' : 'años'} despues de la muerte de este personaje en ${characterDeathYear}. ` +
      `El personaje no tendria conocimiento de este tema.`;

    const suggestion =
      `Intenta reformular tu pregunta refiriendote a eventos o conceptos ` +
      `anteriores al año ${characterDeathYear}.`;

    return {
      detected: true,
      type,
      entity,
      characterDeathYear,
      entityYear,
      educationalNote,
      suggestion,
    };
  }
}
