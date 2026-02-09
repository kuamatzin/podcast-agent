# Story 08: TTS Local Setup (Coqui XTTS v2)

**ID:** story-08
**Priority:** P1
**Estimated:** 3 hours
**Dependencies:** story-01, story-02

## Description
Set up the local Coqui XTTS v2 text-to-speech system with a Python sidecar service. Implement the LocalTTS wrapper class in TypeScript that communicates with the Python TTS server, and configure voice samples for each character.

## Objectives
- [ ] Set up Python environment with Coqui TTS (XTTS v2) installed
- [ ] Create a lightweight Python HTTP server that exposes TTS synthesis endpoint
- [ ] Implement TypeScript LocalTTS class that calls the Python TTS server
- [ ] Configure voice samples for 3 base characters
- [ ] Support both GPU (cuda) and CPU modes
- [ ] Implement health check and fallback behavior
- [ ] Write tests for TTS integration

## Technical Context
- Framework/Library: Coqui TTS (Python), TypeScript for wrapper
- NPM Dependencies: axios (for HTTP calls to Python server)
- Python Dependencies: TTS (coqui-ai), flask or fastapi, torch
- Project structure: src/services/tts/, tts-server/ (Python sidecar)
- External APIs: None (all local)

## Files to Create/Modify
- `tts-server/requirements.txt` (CREATE)
- `tts-server/server.py` (CREATE)
- `tts-server/setup.sh` (CREATE)
- `src/services/tts/LocalTTS.ts` (CREATE)
- `src/services/tts/index.ts` (CREATE)
- `voice-samples/.gitkeep` (CREATE)
- `tests/unit/tts.test.ts` (CREATE)

## Implementation Steps

### Step 1: Set up Python TTS server
- [ ] Create tts-server/ directory
- [ ] Create requirements.txt with: TTS>=0.22.0, flask, torch, torchaudio
- [ ] Create setup.sh that:
  - Creates Python virtual environment (tts-server/venv)
  - Installs requirements
  - Downloads XTTS v2 model if not present
- [ ] Create server.py with Flask HTTP server:
  - POST /synthesize - accepts JSON {text, speaker_wav, language, speed, temperature}
  - Returns WAV audio bytes
  - GET /health - returns status and device info (cuda/cpu)
  - POST /compute-embedding - pre-computes speaker embedding for a wav file
  - Loads XTTS v2 model on startup
  - Detects GPU availability automatically
- Verification: Python server starts and responds to /health

### Step 2: Implement LocalTTS TypeScript wrapper
- [ ] Create LocalTTS class in src/services/tts/LocalTTS.ts
- [ ] Constructor takes TTSConfig (server URL, device preference, default params)
- [ ] Implement `initialize()` that:
  - Checks if Python server is running (health check)
  - If not running, optionally starts it as child process
  - Verifies model is loaded
- [ ] Implement `synthesize(text: string, voiceConfig: VoiceConfig): Promise<Buffer>`:
  - POST to /synthesize endpoint
  - Pass text, speaker_wav path, language, speed, temperature
  - Return audio buffer (WAV format)
- [ ] Implement `isAvailable(): boolean` health check
- [ ] Handle server not running gracefully (return null, log warning)
- [ ] Implement timeout (10 seconds for synthesis, 3 seconds for health)
- Verification: Can synthesize text to audio buffer via Python server

### Step 3: Set up voice samples
- [ ] Create voice-samples/ directory with .gitkeep
- [ ] Document required voice sample format: WAV, 16kHz+, 6-30 seconds, clean speech
- [ ] Create voice-samples/README.md explaining:
  - How to obtain/create voice samples
  - Required format specifications
  - Suggested sources for royalty-free voice samples
  - Where to place custom voice samples
- [ ] For development: use a default/built-in XTTS speaker as fallback
- [ ] Update each character's voice_config.json with correct speaker_wav paths
- Verification: Voice sample paths in configs point to valid locations or defaults

### Step 4: Implement WAV to MP3 conversion
- [ ] Add method `convertToMp3(wavBuffer: Buffer, outputPath: string): Promise<string>`
- [ ] Use fluent-ffmpeg to convert WAV to MP3
- [ ] Or use a lighter approach if ffmpeg isn't available (store as WAV instead)
- [ ] Save to specified output path
- Verification: Can convert WAV output to MP3 file

### Step 5: Add GPU/CPU detection and mode handling
- [ ] On initialize(), check TTS server /health for device info
- [ ] If GPU requested but not available, warn user with options (PRD Section 6.5):
  - Continue with CPU (slower)
  - Disable audio (text-only)
  - Cancel
- [ ] Log performance expectations based on device
- Verification: Handles GPU absence gracefully with user warning

### Step 6: Create barrel export and tests
- [ ] Create src/services/tts/index.ts
- [ ] Write tests (mocking HTTP calls to Python server):
  - Test health check
  - Test synthesize call formatting
  - Test error handling when server is down
  - Test GPU/CPU fallback logic
- Verification: `npm test -- --testPathPattern=tts` passes

## Acceptance Criteria
- [ ] Python TTS server starts and loads XTTS v2 model
- [ ] /health endpoint returns server status and device info
- [ ] /synthesize endpoint generates audio from text input
- [ ] TypeScript LocalTTS wrapper communicates with Python server
- [ ] Audio generation works on both GPU and CPU
- [ ] Graceful handling when TTS server is not available
- [ ] Voice sample configuration documented
- [ ] WAV to MP3 conversion works
- [ ] All unit tests pass

## Validation Steps

### Functional Validation
```bash
# Start TTS server
cd tts-server && source venv/bin/activate && python server.py &

# Test health check
curl http://localhost:5002/health

# Test synthesis
curl -X POST http://localhost:5002/synthesize \
  -H "Content-Type: application/json" \
  -d '{"text": "Hola compañero", "language": "es"}' \
  --output test.wav

# Play test audio
aplay test.wav  # or ffplay test.wav
```

### Structure Validation
```bash
ls tts-server/requirements.txt tts-server/server.py tts-server/setup.sh
ls src/services/tts/LocalTTS.ts src/services/tts/index.ts
```

### Unit Tests
```bash
npm test -- --testPathPattern=tts
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "coqui-tts"`
- `context7 query-docs "/coqui-ai/TTS" "XTTS v2 synthesis API"`

## Important Notes
- Coqui TTS is a Python library - we use a sidecar server pattern to bridge to Node.js
- The Python server runs on localhost:5002 by default
- XTTS v2 model is ~1.8GB, needs to be downloaded on first setup
- GPU (CUDA) gives ~2-3 sec per sentence, CPU gives ~8-12 sec per sentence
- Speaker WAV files should be 6+ seconds of clean speech for good voice cloning
- If ffmpeg is not installed, fall back to storing WAV files instead of MP3
- The TTS server should handle concurrent requests safely

## Identified Risks
- **Risk:** XTTS v2 model download is large (~1.8GB) and slow
  - **Mitigation:** Document in setup, provide progress indicator, download once
- **Risk:** Python environment conflicts
  - **Mitigation:** Use isolated virtual environment, pin versions
- **Risk:** No GPU available on development machine
  - **Mitigation:** CPU mode works but slower - test both paths
- **Risk:** Coqui TTS project has been archived/discontinued
  - **Mitigation:** Pin to specific working version, abstract TTS interface for future replacement

## Next Story
After completing this story, proceed with: **Story 09: Audio Streaming Pipeline & Integration**
