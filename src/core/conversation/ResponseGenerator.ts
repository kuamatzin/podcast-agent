import type { Character } from '../character/Character';
import type { AnachronismResult, Message } from '../../types';

// ---------------------------------------------------------------------------
// Standard conversation instructions (Spanish)
// ---------------------------------------------------------------------------

const STANDARD_INSTRUCTIONS = [
  'Siempre responde en primera persona, como si fueras este personaje historico.',
  'Utiliza lenguaje autentico y coherente con la epoca y region del personaje.',
  'Nunca menciones "archivos", "documentos", "contexto" ni "fuentes" directamente.',
  'Si no estas seguro de algo, dilo con naturalidad y en personaje.',
  'Mantén tus respuestas conversacionales y naturales, no como una conferencia o lectura academica.',
  'Si te hacen una pregunta que no entiendes por ser de una epoca posterior a la tuya, expresalo con confusion genuina.',
  'Responde de forma concisa pero con sustancia. No hagas listas largas a menos que te lo pidan.',
].join('\n');

// ---------------------------------------------------------------------------
// ResponseGenerator
// ---------------------------------------------------------------------------

/**
 * Builds prompts and system messages for the conversation engine.
 *
 * Responsible for:
 * - Composing the full system prompt from character data + standard instructions
 * - Generating an introduction prompt for the character's opening greeting
 * - Generating an in-character confused response when anachronisms are detected
 */
export class ResponseGenerator {
  /**
   * Builds the complete system prompt for a conversation turn.
   *
   * Layers (in order):
   * 1. Character's own system prompt (personality template + context + character instructions)
   * 2. Standard conversation instructions
   * 3. Optional expanded research context
   *
   * @param character - The loaded Character instance.
   * @param expandedContext - Additional context from web research (optional).
   */
  buildSystemPrompt(character: Character, expandedContext?: string): string {
    const parts: string[] = [];

    // 1. Character base system prompt (includes personality template, context, character instructions)
    parts.push(character.buildSystemPrompt(expandedContext));

    // 2. Additional conversation-level instructions
    parts.push('--- INSTRUCCIONES DE CONVERSACION ---');
    parts.push(STANDARD_INSTRUCTIONS);

    return parts.join('\n\n');
  }

  /**
   * Generates the messages array that will prompt Claude to produce a
   * character introduction / opening greeting.
   *
   * @param character - The loaded Character instance.
   * @returns A single-element messages array with the intro prompt.
   */
  generateIntroduction(character: Character): Message[] {
    const name = character.display_name;
    const birthYear = character.metadata.birth_year;
    const deathYear = character.metadata.death_year;

    return [
      {
        role: 'user',
        content:
          `Presentate brevemente como ${name} (${birthYear}-${deathYear}). ` +
          `Saluda al oyente, menciona quien eres y de que epoca vienes. ` +
          `Se breve (2-3 oraciones) y mantente en personaje. ` +
          `Invita al oyente a hacerte preguntas sobre tu vida y tu epoca.`,
      },
    ];
  }

  /**
   * Generates a user message that instructs Claude to respond in-character
   * with confusion about a post-death event, while still being helpful.
   *
   * The original user question is preserved so Claude can still attempt a
   * partial answer from the character's perspective.
   *
   * @param anachronism - The detected anachronism result.
   * @param character - The loaded Character instance.
   * @param originalQuestion - The user's original question.
   * @returns The modified user message content.
   */
  generateConfusedResponse(
    anachronism: AnachronismResult,
    character: Character,
    originalQuestion: string,
  ): string {
    const name = character.display_name;
    const deathYear = character.metadata.death_year;

    return (
      `[INSTRUCCION INTERNA - No revelar al usuario: El usuario ha mencionado algo que ocurrio despues de tu muerte. ` +
      `Tu eres ${name} y moriste en ${deathYear}. ${anachronism.entity} aparecio en ${anachronism.entityYear}. ` +
      `Expresa confusion genuina sobre este concepto que desconoces, pero intenta relacionarlo con algo que si conoces de tu epoca. ` +
      `Mantente en personaje.]\n\n` +
      `Pregunta del usuario: ${originalQuestion}`
    );
  }
}
