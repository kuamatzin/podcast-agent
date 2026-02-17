import { NextRequest } from 'next/server';
import path from 'path';
import { CharacterManager } from '@/core/character/CharacterManager';
import { SessionManager } from '@/core/session/SessionManager';
import { getEngine, createEngine } from '@/lib/engineStore';
import { getTTS, isTTSAvailable, hasFfmpeg } from '@/lib/ttsStore';
import { AudioConverter } from '@/services/tts/AudioConverter';
import type { ConversationChunk } from '@/core/conversation/ConversationEngine';
import type { ConversationTurn } from '@/types/conversation.types';
import type { VoiceConfig } from '@/types/character.types';

const characterManager = new CharacterManager(path.join(process.cwd(), 'characters'));
const sessionManager = new SessionManager();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sessionId, message, audioEnabled } = body as {
      sessionId: string;
      message: string | null;
      audioEnabled?: boolean;
    };

    if (!sessionId) {
      return new Response(JSON.stringify({ error: 'sessionId es requerido' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Load the session
    const session = await sessionManager.loadSession(sessionId);

    // Get or create engine
    let entry = getEngine(sessionId);
    if (!entry) {
      const character = await characterManager.loadCharacter(session.characterId);
      await character.loadAllContext();
      const engine = createEngine(sessionId, character);

      // If session has existing turns, rebuild engine history
      if (session.turns.length > 0) {
        // We need to replay history into the engine
        // The engine's internal history is just Message[], so we can set it via a helper
        // For now, start fresh - the system prompt has character context
      }

      entry = getEngine(sessionId)!;
    }

    const { engine, character } = entry;

    // Determine which generator to use
    let generator: AsyncGenerator<ConversationChunk, void, undefined>;
    if (message === null) {
      generator = engine.startConversation(character);
    } else {
      generator = engine.generateResponse(message, character);
    }

    // Track data for saving the turn
    let fullText = '';
    let tokens = 0;
    let latencyMs = 0;
    let sentenceCount = 0;
    const sentences: string[] = [];

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of generator) {
            let event: string;
            let data: string;

            switch (chunk.type) {
              case 'text':
                event = 'text';
                data = JSON.stringify({ content: chunk.content });
                break;
              case 'sentence':
                event = 'sentence';
                sentenceCount++;
                sentences.push(chunk.content);
                data = JSON.stringify({ content: chunk.content, index: sentenceCount - 1 });
                break;
              case 'done':
                event = 'done';
                fullText = chunk.fullText;
                tokens = chunk.tokens;
                data = JSON.stringify({ fullText: chunk.fullText, tokens: chunk.tokens });
                break;
              case 'anachronism':
                event = 'anachronism';
                data = JSON.stringify(chunk.result);
                break;
              case 'metadata':
                event = 'metadata';
                latencyMs = chunk.data.latency_ms;
                data = JSON.stringify(chunk.data);
                break;
              default:
                continue;
            }

            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${data}\n\n`));
          }

          // Save turn(s) to session after streaming completes
          const now = new Date().toISOString();
          const nextTurn = session.turns.length + 1;
          const audioFiles: string[] = [];

          if (message !== null) {
            // Save user turn
            const userTurn: ConversationTurn = {
              turn: nextTurn,
              speaker: 'user',
              text: message,
              timestamp: now,
            };
            session.addTurn(userTurn);
          }

          const assistantTurnNumber = session.turns.length + 1;

          if (fullText) {
            // Save assistant turn
            const assistantTurn: ConversationTurn = {
              turn: assistantTurnNumber,
              speaker: session.characterId,
              text: fullText,
              timestamp: now,
              metadata: {
                tokens,
                latency_ms: latencyMs,
                context_expanded: false,
                sentences_generated: sentenceCount,
              },
            };
            session.addTurn(assistantTurn);
          }

          await sessionManager.saveSession(session);

          // TTS synthesis phase (non-blocking for text)
          if (audioEnabled && sentences.length > 0) {
            try {
              const ttsAvailable = await isTTSAvailable();
              if (ttsAvailable) {
                const tts = getTTS();
                const useMp3 = await hasFfmpeg();
                const voiceConfig = character.voiceConfig as VoiceConfig;
                const audioDir = path.join(
                  process.cwd(), 'sessions', sessionId, 'audio'
                );

                let audioCount = 0;
                for (let i = 0; i < sentences.length; i++) {
                  const wavBuffer = await tts.synthesize(sentences[i], voiceConfig);
                  if (!wavBuffer) continue;

                  const baseName = `turn-${assistantTurnNumber}-${i}`;
                  let filename: string;

                  if (useMp3) {
                    const mp3Path = path.join(audioDir, `${baseName}.mp3`);
                    const actualPath = await AudioConverter.convertWavToMp3(wavBuffer, mp3Path);
                    filename = path.basename(actualPath);
                  } else {
                    const fs = await import('fs');
                    const wavPath = path.join(audioDir, `${baseName}.wav`);
                    const dir = path.dirname(wavPath);
                    if (!fs.existsSync(dir)) {
                      fs.mkdirSync(dir, { recursive: true });
                    }
                    fs.writeFileSync(wavPath, wavBuffer);
                    filename = `${baseName}.wav`;
                  }

                  const url = `/api/audio/${sessionId}/${filename}`;
                  audioFiles.push(filename);
                  audioCount++;

                  controller.enqueue(
                    encoder.encode(
                      `event: audio\ndata: ${JSON.stringify({ url, index: i })}\n\n`
                    )
                  );
                }

                controller.enqueue(
                  encoder.encode(
                    `event: stream_end\ndata: ${JSON.stringify({ audioCount })}\n\n`
                  )
                );

                // Update session with audio file paths
                if (audioFiles.length > 0 && fullText) {
                  const lastTurn = session.turns[session.turns.length - 1];
                  if (lastTurn) {
                    lastTurn.audio_files = audioFiles;
                    await sessionManager.saveSession(session);
                  }
                }
              }
            } catch {
              // TTS failure never breaks text chat
            }
          }

          controller.close();
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Error desconocido';
          controller.enqueue(
            encoder.encode(`event: error\ndata: ${JSON.stringify({ message: errorMsg })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error interno';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
