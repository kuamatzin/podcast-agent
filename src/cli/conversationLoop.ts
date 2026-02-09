import readline from 'readline';
import chalk from 'chalk';
import ora from 'ora';
import type { Character } from '../core/character';
import type { ConversationSession } from '../core/session';
import type { ConversationEngine } from '../core/conversation';
import type { SessionManager } from '../core/session';
import type { ConversationTurn, TurnMetadata } from '../types';
import type { AudioManager } from '../services/tts/AudioManager';
import { logger } from '../utils/logger';
import {
  displayUserPrompt,
  displaySeparator,
  displaySessionSummary,
  displayCommands,
  displayCharacterInfo,
  displayContextInfo,
  displayError,
  displaySubtle,
} from './ui';

// ---------------------------------------------------------------------------
// Options type
// ---------------------------------------------------------------------------

interface ConversationLoopOptions {
  noAudio: boolean;
}

// ---------------------------------------------------------------------------
// Internal state
// ---------------------------------------------------------------------------

let audioEnabled = true;

// ---------------------------------------------------------------------------
// Main conversation loop
// ---------------------------------------------------------------------------

/**
 * Runs the interactive conversation loop.
 *
 * 1. Generates and displays the character's introduction (streaming).
 * 2. Enters a readline loop where the user can send messages or commands.
 * 3. Handles auto-save, pause, termination, and Ctrl+C/Ctrl+D.
 */
export async function startConversationLoop(
  character: Character,
  session: ConversationSession,
  engine: ConversationEngine,
  sessionManager: SessionManager,
  options: ConversationLoopOptions,
  audioManager?: AudioManager,
): Promise<void> {
  audioEnabled = !options.noAudio;

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let turnNumber = session.turns.length;
  let isProcessing = false;
  let shouldExit = false;

  // Helper: ask a question via readline
  function askQuestion(prompt: string): Promise<string> {
    return new Promise((resolve) => {
      rl.question(prompt, (answer) => resolve(answer));
    });
  }

  // Helper: save session silently
  async function saveSession(): Promise<void> {
    try {
      await sessionManager.saveSession(session);
      logger.debug(`Session auto-saved: ${session.id}`);
    } catch (error) {
      logger.error('Failed to save session:', error);
    }
  }

  // Helper: extract topics from turns for summary
  function extractTopics(): string[] {
    const topics = new Set<string>();
    const turns = session.turns;

    for (const turn of turns) {
      if (turn.speaker === 'user' && turn.text.length > 10) {
        // Use the first 60 chars of user messages as rough topic indicators
        const topic = turn.text.length > 60 ? turn.text.substring(0, 60) + '...' : turn.text;
        topics.add(topic);
      }
    }

    return Array.from(topics).slice(0, 5);
  }

  // Helper: handle in-conversation commands
  async function handleCommand(input: string): Promise<boolean> {
    const parts = input.trim().split(/\s+/);
    const command = parts[0].toLowerCase();

    switch (command) {
      case '/pausar': {
        if (audioManager) {
          audioManager.cleanup();
        }
        session.pause();
        await sessionManager.saveSession(session);
        console.log('');
        displaySubtle(`Sesion pausada: ${session.id}`);
        displaySubtle(`Usa --session=${session.id} para retomar`);
        console.log('');
        shouldExit = true;
        return true;
      }

      case '/terminar': {
        if (audioManager) {
          audioManager.cleanup();
        }
        session.complete();
        await sessionManager.saveSession(session);

        displaySessionSummary({
          characterName: character.display_name,
          duration: session.getDurationMinutes(),
          turnCount: session.turns.length,
          topics: extractTopics(),
        });

        shouldExit = true;
        return true;
      }

      case '/ayuda': {
        displayCommands();
        return true;
      }

      case '/info': {
        displayCharacterInfo(character);
        return true;
      }

      case '/contexto': {
        displayContextInfo(character);
        return true;
      }

      case '/research': {
        console.log('');
        displaySubtle(
          'No se han realizado busquedas de investigacion en esta sesion.',
        );
        console.log('');
        return true;
      }

      case '/audio': {
        const arg = parts[1]?.toLowerCase();
        if (arg === 'on') {
          audioEnabled = true;
          if (audioManager) {
            audioManager.enable();
          }
          displaySubtle('Audio activado');
        } else if (arg === 'off') {
          audioEnabled = false;
          if (audioManager) {
            audioManager.disable();
          }
          displaySubtle('Audio desactivado');
        } else {
          const managerStatus = audioManager ? audioManager.isEnabled() : false;
          displaySubtle(`Audio: ${audioEnabled && managerStatus ? 'activado' : 'desactivado'}`);
          displaySubtle('Uso: /audio on|off');
        }
        return true;
      }

      default: {
        displayError(`Comando desconocido: ${command}. Escribe /ayuda para ver los comandos.`);
        return true;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Generate introduction (only for new sessions without existing turns)
  // -------------------------------------------------------------------------

  if (session.turns.length === 0) {
    const spinner = ora('Cargando conversacion...').start();

    try {
      spinner.stop();
      process.stdout.write(`\n${chalk.bold.cyan(character.display_name + ':')} `);

      let introFullText = '';
      let introTokens = 0;
      let introLatency = 0;
      let introSentences = 0;
      const introAudioFiles: string[] = [];

      for await (const chunk of engine.startConversation(character)) {
        if (chunk.type === 'text') {
          process.stdout.write(chunk.content);
        } else if (chunk.type === 'sentence') {
          // Sentence boundary reached
          introSentences++;

          // Trigger audio synthesis in parallel (non-blocking)
          if (audioManager && audioManager.isEnabled()) {
            const sentenceText = chunk.content;
            const sentenceIdx = introSentences - 1;
            audioManager
              .processSentence(
                sentenceText,
                character.voiceConfig,
                session.id,
                turnNumber + 1,
                sentenceIdx,
              )
              .then((filePath) => {
                if (filePath) {
                  introAudioFiles.push(filePath);
                }
              })
              .catch(() => {
                // Audio failure is non-fatal
              });
          }
        } else if (chunk.type === 'done') {
          introFullText = chunk.fullText;
          introTokens = chunk.tokens;
          console.log(); // Final newline
        } else if (chunk.type === 'metadata') {
          introLatency = chunk.data.latency_ms;
        }
      }

      // Save intro as first turn
      turnNumber++;
      const introTurn: ConversationTurn = {
        turn: turnNumber,
        speaker: character.metadata.id,
        text: introFullText,
        timestamp: new Date().toISOString(),
        audio_files: introAudioFiles.length > 0 ? introAudioFiles : undefined,
        metadata: {
          tokens: introTokens,
          latency_ms: introLatency,
          context_expanded: false,
          sentences_generated: introSentences,
        },
      };
      session.addTurn(introTurn);
    } catch (error) {
      spinner.fail('Error al iniciar la conversacion');
      displayError(error instanceof Error ? error.message : String(error));
      rl.close();
      return;
    }
  } else {
    // Resuming: show last few messages for context
    displaySubtle('Continuando la conversacion...');
    const recentTurns = session.turns.slice(-4);
    for (const turn of recentTurns) {
      if (turn.speaker === 'user') {
        console.log(`\n${chalk.bold.green('Tu:')} ${turn.text}`);
      } else {
        console.log(`\n${chalk.bold.cyan(character.display_name + ':')} ${turn.text}`);
      }
    }
  }

  console.log('');
  displaySubtle('Escribe /ayuda para ver los comandos disponibles.');
  console.log('');

  // -------------------------------------------------------------------------
  // Handle Ctrl+C
  // -------------------------------------------------------------------------

  rl.on('SIGINT', async () => {
    if (isProcessing) {
      // During processing, just note the interrupt
      console.log('');
      return;
    }

    console.log('');
    const answer = await askQuestion(
      chalk.yellow('Salir sin guardar? [S/n] '),
    );
    const trimmed = answer.trim().toLowerCase();

    if (trimmed === 'n' || trimmed === 'no') {
      // Save and exit
      try {
        session.pause();
        await sessionManager.saveSession(session);
        displaySubtle(`Sesion guardada: ${session.id}`);
      } catch (error) {
        displayError('No se pudo guardar la sesion.');
        logger.error('Save on exit failed:', error);
      }
    }

    if (audioManager) {
      audioManager.cleanup();
    }
    rl.close();
    process.exit(0);
  });

  // -------------------------------------------------------------------------
  // Handle Ctrl+D (EOF)
  // -------------------------------------------------------------------------

  let closedByCommand = false;

  rl.on('close', async () => {
    if (closedByCommand) return;

    // Treat like /terminar
    try {
      if (session.status === 'active') {
        session.complete();
        await sessionManager.saveSession(session);

        displaySessionSummary({
          characterName: character.display_name,
          duration: session.getDurationMinutes(),
          turnCount: session.turns.length,
          topics: extractTopics(),
        });
      }
    } catch (error) {
      logger.error('Error on close:', error);
    }

    if (audioManager) {
      audioManager.cleanup();
    }
  });

  // -------------------------------------------------------------------------
  // Main input loop
  // -------------------------------------------------------------------------

  while (!shouldExit) {
    let userInput: string;
    try {
      userInput = await askQuestion(displayUserPrompt());
    } catch {
      // readline closed (e.g., Ctrl+D)
      break;
    }

    const trimmedInput = userInput.trim();

    // Skip empty input
    if (trimmedInput.length === 0) {
      continue;
    }

    // Handle commands
    if (trimmedInput.startsWith('/')) {
      await handleCommand(trimmedInput);
      if (shouldExit) {
        closedByCommand = true;
        rl.close();
        break;
      }
      continue;
    }

    // Regular message: send to conversation engine
    isProcessing = true;

    // Save user turn
    turnNumber++;
    const userTurn: ConversationTurn = {
      turn: turnNumber,
      speaker: 'user',
      text: trimmedInput,
      timestamp: new Date().toISOString(),
    };
    session.addTurn(userTurn);

    // Generate and stream response
    try {
      process.stdout.write(`\n${chalk.bold.cyan(character.display_name + ':')} `);

      let responseFullText = '';
      let responseTokens = 0;
      let responseLatency = 0;
      let responseSentences = 0;
      const responseAudioFiles: string[] = [];

      for await (const chunk of engine.generateResponse(trimmedInput, character)) {
        if (chunk.type === 'text') {
          process.stdout.write(chunk.content);
        } else if (chunk.type === 'sentence') {
          responseSentences++;

          // Trigger audio synthesis in parallel (non-blocking)
          if (audioManager && audioManager.isEnabled()) {
            const sentenceText = chunk.content;
            const sentenceIdx = responseSentences - 1;
            displaySubtle('[Audio reproduciendose...]');
            audioManager
              .processSentence(
                sentenceText,
                character.voiceConfig,
                session.id,
                turnNumber + 1,
                sentenceIdx,
              )
              .then((filePath) => {
                if (filePath) {
                  responseAudioFiles.push(filePath);
                }
              })
              .catch(() => {
                // Audio failure is non-fatal
              });
          }
        } else if (chunk.type === 'anachronism') {
          console.log(chalk.yellow(`\n[Nota: ${chunk.result.educationalNote}]`));
          process.stdout.write(`${chalk.bold.cyan(character.display_name + ':')} `);
        } else if (chunk.type === 'done') {
          responseFullText = chunk.fullText;
          responseTokens = chunk.tokens;
          console.log(); // Final newline
        } else if (chunk.type === 'metadata') {
          responseLatency = chunk.data.latency_ms;
        }
      }

      // Save assistant turn
      turnNumber++;
      const assistantMetadata: TurnMetadata = {
        tokens: responseTokens,
        latency_ms: responseLatency,
        context_expanded: false,
        sentences_generated: responseSentences,
      };
      const assistantTurn: ConversationTurn = {
        turn: turnNumber,
        speaker: character.metadata.id,
        text: responseFullText,
        timestamp: new Date().toISOString(),
        audio_files: responseAudioFiles.length > 0 ? responseAudioFiles : undefined,
        metadata: assistantMetadata,
      };
      session.addTurn(assistantTurn);

      // Auto-save every 5 turns
      if (session.turns.length % 5 === 0) {
        await saveSession();
        displaySubtle('(sesion guardada automaticamente)');
      }
    } catch (error) {
      console.log(); // Ensure we're on a new line
      displayError(
        `Error al generar respuesta: ${error instanceof Error ? error.message : String(error)}`,
      );
      logger.error('Response generation failed:', error);
    }

    isProcessing = false;
    console.log('');
  }
}
