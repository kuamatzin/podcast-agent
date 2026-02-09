import chalk from 'chalk';
import ora from 'ora';
import path from 'path';
import { SessionManager } from '../core/session';
import { CharacterManager } from '../core/character';
import { ClaudeClient } from '../services/claude';
import { ConversationEngine } from '../core/conversation';
import { getProjectRoot } from '../utils/fileSystem';
import { logger } from '../utils/logger';
import {
  displaySessionList,
  displayResumeSummary,
  displayError,
  displayCharacterInfo,
  displaySubtle,
} from './ui';
import { startConversationLoop } from './conversationLoop';

// ---------------------------------------------------------------------------
// Command handlers
// ---------------------------------------------------------------------------

/**
 * Lists all saved conversation sessions.
 */
export async function handleList(): Promise<void> {
  const sessionManager = new SessionManager();
  const spinner = ora('Cargando sesiones...').start();

  try {
    const sessions = await sessionManager.listSessions();
    spinner.stop();
    displaySessionList(sessions);
  } catch (error) {
    spinner.fail('Error al cargar sesiones');
    displayError(error instanceof Error ? error.message : String(error));
  }
}

/**
 * Deletes a saved conversation session.
 */
export async function handleDelete(sessionId: string): Promise<void> {
  const sessionManager = new SessionManager();
  const spinner = ora(`Eliminando sesion ${sessionId}...`).start();

  try {
    await sessionManager.deleteSession(sessionId);
    spinner.succeed(`Sesion eliminada: ${sessionId}`);
  } catch (error) {
    spinner.fail('Error al eliminar sesion');
    displayError(error instanceof Error ? error.message : String(error));
  }
}

/**
 * Resumes a previously paused conversation session.
 */
export async function handleSessionResume(
  sessionId: string,
  options: { noAudio: boolean },
): Promise<void> {
  const sessionManager = new SessionManager();
  const charactersDir = path.join(getProjectRoot(), 'characters');
  const characterManager = new CharacterManager(charactersDir);

  const spinner = ora('Cargando sesion...').start();

  try {
    const session = await sessionManager.loadSession(sessionId);

    if (session.status === 'completed') {
      spinner.fail('Esta sesion ya fue completada y no puede ser retomada.');
      return;
    }

    // Resume if paused
    if (session.status === 'paused') {
      session.resume();
    }

    // Load the character
    const character = await characterManager.loadCharacter(session.characterId);
    spinner.succeed('Sesion cargada');

    displayResumeSummary({
      id: session.id,
      characterName: character.display_name,
      messageCount: session.turns.length,
      duration: session.getDurationMinutes(),
    });

    // Create engine and restore history
    const client = new ClaudeClient();
    const engine = new ConversationEngine(client);

    // Restore conversation history into the engine
    // The engine tracks history internally, so we need to replay it
    // We'll pass the session history to the loop which will handle display

    await startConversationLoop(character, session, engine, sessionManager, options);
  } catch (error) {
    spinner.fail('Error al cargar sesion');
    displayError(error instanceof Error ? error.message : String(error));
    logger.error('Session resume failed:', error);
  }
}

/**
 * Displays detailed information about a character.
 */
export async function handleCharacterInfo(characterId: string): Promise<void> {
  const charactersDir = path.join(getProjectRoot(), 'characters');
  const characterManager = new CharacterManager(charactersDir);
  const spinner = ora('Cargando personaje...').start();

  try {
    const character = await characterManager.loadCharacter(characterId);
    spinner.stop();
    displayCharacterInfo(character);
  } catch (error) {
    spinner.fail('Error al cargar personaje');
    displayError(error instanceof Error ? error.message : String(error));
  }
}
