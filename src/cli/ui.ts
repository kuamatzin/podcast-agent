import chalk from 'chalk';
import type { SessionInfo } from '../types';
import type { CharacterSummary } from '../core/character';
import type { Character } from '../core/character';

// ---------------------------------------------------------------------------
// Terminal UI helpers
// ---------------------------------------------------------------------------

/**
 * Displays the application header with a simple box.
 */
export function displayHeader(): void {
  const title = 'Conversaciones Historicas';
  const border = '═'.repeat(title.length + 4);
  console.log('');
  console.log(chalk.cyan(`╔${border}╗`));
  console.log(chalk.cyan(`║  ${chalk.bold(title)}  ║`));
  console.log(chalk.cyan(`╚${border}╝`));
  console.log('');
}

/**
 * Displays a numbered list of characters with name, category, and period info.
 */
export function displayCharacterList(characters: CharacterSummary[]): void {
  if (characters.length === 0) {
    console.log(chalk.yellow('No se encontraron personajes disponibles.'));
    return;
  }

  console.log(chalk.bold('Personajes disponibles:'));
  console.log('');

  for (let i = 0; i < characters.length; i++) {
    const c = characters[i];
    console.log(
      `  ${chalk.cyan(`${i + 1}.`)} ${chalk.bold(c.display_name)} ${chalk.gray(`(${c.category}, ${c.nationality})`)}`,
    );
  }

  console.log('');
}

/**
 * Displays a horizontal separator line.
 */
export function displaySeparator(): void {
  console.log(chalk.gray('─'.repeat(60)));
}

/**
 * Displays a character's message with bold name prefix.
 */
export function displayCharacterMessage(name: string, text: string): void {
  console.log(`\n${chalk.bold.cyan(name + ':')} ${text}`);
}

/**
 * Returns the styled user prompt string.
 */
export function displayUserPrompt(): string {
  return chalk.bold.green('Tu: ');
}

/**
 * Displays session summary statistics at the end of a conversation.
 */
export function displaySessionSummary(summary: {
  characterName: string;
  duration: number;
  turnCount: number;
  topics: string[];
}): void {
  console.log('');
  displaySeparator();
  console.log(chalk.bold('Resumen de la conversacion'));
  displaySeparator();
  console.log(`  ${chalk.cyan('Personaje:')} ${summary.characterName}`);
  console.log(`  ${chalk.cyan('Duracion:')} ${summary.duration} minutos`);
  console.log(`  ${chalk.cyan('Mensajes:')} ${summary.turnCount}`);

  if (summary.topics.length > 0) {
    console.log(`  ${chalk.cyan('Temas discutidos:')}`);
    for (const topic of summary.topics) {
      console.log(`    ${chalk.gray('•')} ${topic}`);
    }
  }

  displaySeparator();
  console.log('');
}

/**
 * Displays a list of sessions grouped by character.
 */
export function displaySessionList(sessions: SessionInfo[]): void {
  if (sessions.length === 0) {
    console.log(chalk.yellow('No hay conversaciones guardadas.'));
    console.log('');
    return;
  }

  console.log(chalk.bold('Conversaciones guardadas:'));
  console.log('');

  // Group by character
  const grouped = new Map<string, SessionInfo[]>();
  for (const session of sessions) {
    const key = session.character.name;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key)!.push(session);
  }

  for (const [characterName, charSessions] of grouped) {
    console.log(`  ${chalk.bold.cyan(characterName)}`);

    for (const s of charSessions) {
      const date = new Date(s.start_time).toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      const statusLabel =
        s.status === 'paused'
          ? chalk.yellow('[pausada]')
          : s.status === 'completed'
            ? chalk.green('[completada]')
            : chalk.blue('[activa]');

      console.log(
        `    ${statusLabel} ${chalk.gray(date)} - ${s.message_count} mensajes, ${s.duration_minutes} min`,
      );
      console.log(`    ${chalk.gray('ID:')} ${s.id}`);
    }

    console.log('');
  }
}

/**
 * Displays information when resuming a paused session.
 */
export function displayResumeSummary(session: {
  id: string;
  characterName: string;
  messageCount: number;
  duration: number;
}): void {
  console.log('');
  displaySeparator();
  console.log(chalk.bold('Retomando conversacion'));
  displaySeparator();
  console.log(`  ${chalk.cyan('Sesion:')} ${session.id}`);
  console.log(`  ${chalk.cyan('Personaje:')} ${session.characterName}`);
  console.log(`  ${chalk.cyan('Mensajes previos:')} ${session.messageCount}`);
  console.log(`  ${chalk.cyan('Duracion previa:')} ${session.duration} minutos`);
  displaySeparator();
  console.log('');
}

/**
 * Displays an error message in red.
 */
export function displayError(message: string): void {
  console.log(chalk.red(`Error: ${message}`));
}

/**
 * Displays subtle/secondary text in gray.
 */
export function displaySubtle(message: string): void {
  console.log(chalk.gray(message));
}

/**
 * Displays available in-conversation commands.
 */
export function displayCommands(): void {
  console.log('');
  console.log(chalk.bold('Comandos disponibles:'));
  console.log(`  ${chalk.yellow('/pausar')}    - Pausar y guardar la conversacion`);
  console.log(`  ${chalk.yellow('/terminar')}  - Terminar la conversacion`);
  console.log(`  ${chalk.yellow('/ayuda')}     - Mostrar esta lista de comandos`);
  console.log(`  ${chalk.yellow('/info')}      - Informacion del personaje`);
  console.log(`  ${chalk.yellow('/contexto')}  - Archivos de contexto cargados`);
  console.log(`  ${chalk.yellow('/research')}  - Estado de investigacion`);
  console.log(`  ${chalk.yellow('/audio on|off')} - Activar/desactivar audio (Phase 2)`);
  console.log('');
}

/**
 * Displays character info including name, period, category, context files, and word count.
 */
export function displayCharacterInfo(character: Character): void {
  console.log('');
  displaySeparator();
  console.log(chalk.bold('Informacion del personaje'));
  displaySeparator();
  console.log(`  ${chalk.cyan('Nombre:')} ${character.display_name}`);
  console.log(
    `  ${chalk.cyan('Periodo:')} ${character.metadata.birth_year}-${character.metadata.death_year}`,
  );
  console.log(`  ${chalk.cyan('Categoria:')} ${character.metadata.category}`);
  console.log(`  ${chalk.cyan('Nacionalidad:')} ${character.metadata.nationality}`);
  console.log(
    `  ${chalk.cyan('Archivos de contexto:')} ${character.contextFiles.length}`,
  );

  const wordCount = character.contextContent
    ? character.contextContent.split(/\s+/).length
    : 0;
  console.log(`  ${chalk.cyan('Palabras de contexto:')} ${wordCount.toLocaleString()}`);
  displaySeparator();
  console.log('');
}

/**
 * Displays context file list and word count for the character.
 */
export function displayContextInfo(character: Character): void {
  console.log('');
  displaySeparator();
  console.log(chalk.bold('Contexto cargado'));
  displaySeparator();

  if (character.contextFiles.length === 0) {
    console.log(chalk.yellow('  No hay archivos de contexto cargados.'));
  } else {
    for (const file of character.contextFiles) {
      console.log(`  ${chalk.gray('•')} ${file}`);
    }
  }

  const wordCount = character.contextContent
    ? character.contextContent.split(/\s+/).length
    : 0;
  console.log('');
  console.log(`  ${chalk.cyan('Total palabras:')} ${wordCount.toLocaleString()}`);
  displaySeparator();
  console.log('');
}
