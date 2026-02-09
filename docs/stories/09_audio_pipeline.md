# Story 09: Audio Streaming Pipeline & Integration

**ID:** story-09
**Priority:** P1
**Estimated:** 3 hours
**Dependencies:** story-05, story-07, story-08

## Description
Implement the streaming audio pipeline that generates and plays audio in parallel with text streaming. Integrate the audio pipeline into the conversation loop, handle audio file persistence, and implement the --no-audio mode and audio fallback behaviors.

## Objectives
- [ ] Implement StreamingPipeline that buffers text and generates audio per sentence
- [ ] Implement AudioPlayer for playing audio files with non-blocking playback
- [ ] Integrate audio pipeline into the conversation loop
- [ ] Implement parallel text display + audio generation + audio playback
- [ ] Save audio files to session directory (sessions/{id}/audio/)
- [ ] Implement --no-audio mode
- [ ] Implement fallback when TTS fails mid-conversation
- [ ] Update session export to include audio file references

## Technical Context
- Framework/Library: TypeScript, node-speaker (or child_process ffplay/aplay)
- NPM Dependencies: node-speaker, fluent-ffmpeg (already installed)
- Project structure: src/services/tts/, src/cli/
- External APIs: Local TTS server (from Story 08)

## Files to Create/Modify
- `src/services/tts/StreamingPipeline.ts` (CREATE)
- `src/services/tts/AudioPlayer.ts` (CREATE)
- `src/services/tts/AudioManager.ts` (CREATE)
- `src/services/tts/index.ts` (MODIFY - add new exports)
- `src/cli/conversationLoop.ts` (MODIFY - integrate audio)
- `tests/unit/audio-pipeline.test.ts` (CREATE)

## Implementation Steps

### Step 1: Implement AudioPlayer
- [ ] Create AudioPlayer class for playing audio files
- [ ] Implement `play(filePath: string): Promise<void>` that plays audio non-blocking
- [ ] Use child_process to spawn ffplay/aplay/mpv (check availability)
- [ ] Or use node-speaker for direct playback
- [ ] Implement `stop()` to cancel current playback
- [ ] Implement `isPlaying(): boolean` status check
- [ ] Queue mechanism: if audio is playing, queue next file
- [ ] Handle "no audio device" error gracefully
- Verification: Can play a WAV/MP3 file from the terminal

### Step 2: Implement StreamingPipeline
- [ ] Create StreamingPipeline class
- [ ] Constructor takes LocalTTS instance and AudioPlayer instance
- [ ] Implement `processTurn(textStream: AsyncIterable<string>, voiceConfig: VoiceConfig, outputDir: string)`:
  1. Buffer incoming text chunks
  2. Detect sentence boundaries (., !, ?, and also ... and —)
  3. When sentence complete, send to TTS for synthesis
  4. Save generated audio to outputDir as turn-{N}-{S}.mp3
  5. Play audio immediately via AudioPlayer
  6. Continue buffering next sentence in parallel
  7. Return array of generated audio file paths
- [ ] Handle remaining buffer text at end of stream (flush)
- [ ] Track timing metrics (latency per sentence, total audio time)
- Verification: Streaming text produces multiple audio files played sequentially

### Step 3: Implement AudioManager
- [ ] Create AudioManager class (facade for audio functionality)
- [ ] Combines LocalTTS, StreamingPipeline, and AudioPlayer
- [ ] Implement `initialize()`: check TTS server, check audio device
- [ ] Implement `isEnabled(): boolean` based on --no-audio flag and server availability
- [ ] Implement `processConversationTurn(textStream, voiceConfig, sessionPath, turnNumber)`:
  - If disabled, return empty audio files array
  - Otherwise, delegate to StreamingPipeline
  - Return ConversationTurn audio metadata
- [ ] Implement `disable()` and `enable()` for runtime toggle (/audio off, /audio on)
- [ ] Handle TTS failures: log error, disable audio for rest of session, show subtle message
- Verification: AudioManager correctly delegates or skips based on state

### Step 4: Integrate audio into conversation loop
- [ ] Modify conversationLoop.ts to accept AudioManager
- [ ] On each character response:
  1. Get streaming text from ConversationEngine
  2. Fork the stream: one branch for text display, one for audio
  3. Text continues displaying word-by-word to terminal
  4. Audio generates and plays per sentence in parallel
  5. Show "[Audio reproduciéndose...]" indicator when audio plays
- [ ] Pass audio file paths to ConversationTurn metadata
- [ ] Save audio references in session JSON
- [ ] Handle --no-audio flag: skip audio completely, no indicators
- Verification: Conversation shows text AND plays audio simultaneously

### Step 5: Implement /audio commands
- [ ] `/audio off` - call AudioManager.disable(), show confirmation
- [ ] `/audio on` - call AudioManager.enable(), show confirmation (re-check TTS server)
- [ ] Show audio status in /info command
- Verification: Can toggle audio on/off during conversation

### Step 6: Implement fallback behaviors
- [ ] If TTS server not available at start: offer CPU/text-only/cancel menu (PRD Section 6.5)
- [ ] If TTS fails during conversation: disable audio, show subtle message, continue text-only
- [ ] If audio device not found: disable audio, show message, continue text-only
- [ ] Log all audio errors for debugging
- Verification: App doesn't crash when TTS fails, gracefully degrades

### Step 7: Write tests
- [ ] Test StreamingPipeline sentence detection
- [ ] Test AudioManager enable/disable logic
- [ ] Test fallback behavior when TTS is unavailable
- [ ] Test audio file path generation
- [ ] Mock LocalTTS and AudioPlayer for unit tests
- Verification: `npm test -- --testPathPattern=audio` passes

## Acceptance Criteria
- [ ] Audio generates and plays during streaming text display
- [ ] Each sentence produces a separate audio file saved to session directory
- [ ] Audio files are referenced in conversation.json export
- [ ] --no-audio mode works without any TTS server dependency
- [ ] /audio off and /audio on commands toggle audio mid-conversation
- [ ] TTS failure gracefully falls back to text-only
- [ ] Missing audio device doesn't crash the application
- [ ] Audio indicator "[Audio reproduciéndose...]" shows during playback
- [ ] First audio plays within ~3 seconds of response start (GPU)
- [ ] All tests pass

## Validation Steps

### Functional Validation
```bash
# Test with audio enabled (TTS server must be running)
npm run dev

# Test with audio disabled
npx ts-node src/cli/index.ts --no-audio

# Verify audio files generated
ls sessions/*/audio/
```

### Structure Validation
```bash
ls src/services/tts/StreamingPipeline.ts src/services/tts/AudioPlayer.ts src/services/tts/AudioManager.ts
```

### Unit Tests
```bash
npm test -- --testPathPattern=audio
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "fluent-ffmpeg"`
- `context7 query-docs "/fluent-ffmpeg/node-fluent-ffmpeg" "convert audio format"`

## Important Notes
- The text stream needs to be "teed" (forked) - one branch for display, one for audio
- Audio playback should NOT block text display - they run in parallel
- Sentence detection must handle Spanish punctuation (¿, ¡) and ellipsis (...)
- The AudioPlayer should use the simplest available playback method (ffplay is widely available)
- If node-speaker causes native module compilation issues, fall back to child_process ffplay
- Audio quality settings come from each character's voice_config.json

## Identified Risks
- **Risk:** Stream forking complexity could cause race conditions
  - **Mitigation:** Use a simple buffer-based approach, not actual stream splitting
- **Risk:** node-speaker native module compilation fails
  - **Mitigation:** Use ffplay/aplay via child_process as primary strategy
- **Risk:** Audio playback overlaps or cuts off
  - **Mitigation:** Implement proper queue with "next audio" waiting for current to finish

## Next Story
After completing this story, proceed with: **Story 10: Web Search & Content Extraction**
