#!/usr/bin/env node

import { Command } from 'commander';
import inquirer from 'inquirer';
import ora from 'ora';
import path from 'path';
import { CharacterManager } from '../core/character';
import { ClaudeClient } from '../services/claude';
import { ConversationEngine } from '../core/conversation';
import { SessionManager } from '../core/session';
import { config } from '../utils/config';
import { logger } from '../utils/logger';
import { getProjectRoot } from '../utils/fileSystem';
import { displayHeader, displayError, displaySubtle } from './ui';
import { handleList, handleDelete, handleSessionResume } from './commands';
import { startConversationLoop } from './conversationLoop';

// ---------------------------------------------------------------------------
// CLI Configuration
// ---------------------------------------------------------------------------

const program = new Command();

program
  .name('history-chat')
  .description('Conversaciones interactivas con personajes historicos')
  .version('1.0.0')
  .option('--session <id>', 'Retomar una conversacion guardada')
  .option('--list', 'Listar conversaciones guardadas')
  .option('--delete <id>', 'Eliminar una conversacion guardada')
  .option('--no-audio', 'Desactivar audio')
  .option('--debug', 'Modo debug')
  .parse();

const opts = program.opts<{
  session?: string;
  list?: boolean;
  delete?: string;
  audio: boolean;
  debug?: boolean;
}>();

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  // Enable debug logging if requested
  if (opts.debug) {
    process.env.LOG_LEVEL = 'debug';
  }

  // Route to the appropriate handler
  if (opts.list) {
    await handleList();
    return;
  }

  if (opts.delete) {
    await handleDelete(opts.delete);
    return;
  }

  if (opts.session) {
    await handleSessionResume(opts.session, { noAudio: !opts.audio });
    return;
  }

  // Default: interactive flow
  await startInteractiveFlow();
}

// ---------------------------------------------------------------------------
// Interactive flow
// ---------------------------------------------------------------------------

async function startInteractiveFlow(): Promise<void> {
  displayHeader();

  const charactersDir = path.join(getProjectRoot(), 'characters');
  const characterManager = new CharacterManager(charactersDir);

  // Load character list
  const spinner = ora('Cargando personajes...').start();
  let characters = await characterManager.listCharacters();
  spinner.stop();

  if (characters.length === 0) {
    displayError(
      'No se encontraron personajes. Asegurate de que el directorio characters/ contenga personajes validos.',
    );
    process.exit(1);
  }

  // Character selection loop (re-shows after "Ver conversaciones")
  let selectedCharacterId: string | null = null;

  while (selectedCharacterId === null) {
    const choices = characters.map((c) => ({
      name: `${c.display_name} (${c.category})`,
      value: c.id,
    }));

    choices.push(new inquirer.Separator() as never);
    choices.push({
      name: 'Ver conversaciones anteriores',
      value: '__list__',
    });

    const answers = await inquirer.prompt<{ character: string }>([
      {
        type: 'list',
        name: 'character',
        message: 'Selecciona un personaje:',
        choices,
      },
    ]);

    if (answers.character === '__list__') {
      await handleList();
      continue;
    }

    selectedCharacterId = answers.character;
  }

  // Load the selected character
  const loadSpinner = ora('Cargando personaje...').start();
  let character;
  try {
    character = await characterManager.loadCharacter(selectedCharacterId);
    loadSpinner.succeed(`${character.display_name} cargado`);
  } catch (error) {
    loadSpinner.fail('Error al cargar personaje');
    displayError(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }

  // Create Claude client and conversation engine
  let client: ClaudeClient;
  try {
    client = new ClaudeClient();
  } catch (error) {
    displayError(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }

  const engine = new ConversationEngine(client);

  // Create a new session
  const sessionManager = new SessionManager();
  const session = await sessionManager.createSession(
    selectedCharacterId,
    character.metadata,
  );

  displaySubtle(`Sesion: ${session.id}`);

  // Start the conversation loop
  await startConversationLoop(character, session, engine, sessionManager, {
    noAudio: !opts.audio,
  });
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

main().catch((error) => {
  displayError(error instanceof Error ? error.message : String(error));
  logger.error('Unhandled error:', error);
  process.exit(1);
});
