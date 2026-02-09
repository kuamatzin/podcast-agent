# Historical Conversations CLI

An immersive command-line system for having authentic conversations with historical figures. Powered by Claude AI for intelligent responses, Coqui XTTS v2 for voice synthesis, and Brave Search for real-time research.

## Features

- **Immersive character conversations** -- Talk with historical figures who respond in-character using period-appropriate language and knowledge
- **Streaming responses** -- Real-time text streaming with sentence-level buffering for natural pacing
- **Anachronism detection** -- Rule-based detection warns when you reference events or technologies that post-date the character's lifetime
- **Voice synthesis** -- Optional text-to-speech using Coqui XTTS v2 with per-character voice configurations
- **Context expansion** -- Automatic web research via Brave Search to fill knowledge gaps during conversations
- **Session persistence** -- Save, pause, resume, and export conversations as structured JSON
- **Character management** -- Pre-built characters (Emiliano Zapata, Marie Curie, Nikola Tesla) with support for creating new ones

## Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| Node.js | 20+ | Required |
| npm | 9+ | Comes with Node.js |
| Python | 3.10+ | Only for TTS server |
| ffmpeg | Latest | Optional, for audio processing |
| GPU (CUDA) | - | Recommended for TTS performance |

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd podcast

# Install Node.js dependencies
npm install

# Build the project
npm run build
```

## Environment Variables

Create a `.env` file in the project root:

```bash
# Required -- Claude API key for AI responses
ANTHROPIC_API_KEY=your-anthropic-api-key

# Optional -- Brave Search API key for context expansion / research
BRAVE_SEARCH_API_KEY=your-brave-search-key

# Optional -- URL for the Coqui XTTS v2 TTS server
TTS_SERVER_URL=http://localhost:8000

# Optional -- Logging level (debug, info, warn, error)
LOG_LEVEL=info
```

## Quick Start

```bash
# Start in development mode
npm run dev

# Or run the built version
npm start
```

On launch, you will be prompted to select a character. The character will introduce themselves, and you can begin asking questions.

## CLI Flags

| Flag | Description |
|---|---|
| `--session <id>` | Resume a previously saved conversation session |
| `--list` | List all saved conversation sessions |
| `--delete <id>` | Delete a saved conversation session |
| `--no-audio` | Disable text-to-speech audio output |
| `--debug` | Enable debug-level logging |

### Examples

```bash
# List saved sessions
npm run dev -- --list

# Resume a session
npm run dev -- --session emiliano-zapata-20260208-143022

# Delete a session
npm run dev -- --delete emiliano-zapata-20260208-143022

# Start without audio
npm run dev -- --no-audio

# Debug mode
npm run dev -- --debug
```

## In-Conversation Commands

While in a conversation, you can type these commands:

| Command | Description |
|---|---|
| `/pausar` | Pause and save the current session |
| `/terminar` | End and save the current session |
| `/ayuda` | Show available commands |
| `/info` | Display current session information |
| `/contexto` | Show character context details |
| `/research` | Trigger manual research on a topic |
| `/audio` | Toggle audio output on/off |

## Available Characters

The project ships with three pre-built characters:

### Emiliano Zapata (1879-1919)
- **Category:** Politics
- **Nationality:** Mexican
- **Key topics:** Mexican Revolution, Plan de Ayala, agrarian reform

### Marie Curie (1867-1934)
- **Category:** Science
- **Nationality:** Polish
- **Key topics:** Radioactivity, Nobel Prizes, pioneering research

### Nikola Tesla (1856-1943)
- **Category:** Science (Technology)
- **Nationality:** Serbian-American
- **Key topics:** Alternating current, inventions, electricity

## Character Directory Structure

Each character is stored in its own directory under `characters/`:

```
characters/{character-id}/
  metadata.json        # Biographical data, categories, tags
  personality.json     # Tone, speech patterns, system prompt template
  voice_config.json    # TTS voice settings
  context/             # Historical context files
    01-biografia/
      01_early_life.md
      02_career.md
    02-logros/
      01_achievements.md
    ...
```

## Session Storage

Conversations are persisted to the `sessions/` directory:

```
sessions/{session-id}/
  conversation.json    # Full session data (turns, metadata, status)
  audio/               # Generated audio files (if TTS is enabled)
    turn-001.wav
    turn-002.wav
```

Session IDs follow the format: `{character-id}-{YYYYMMDD}-{HHmmss}`

## Architecture Overview

```
src/
  cli/                  # Commander.js CLI entry point and interactive loop
    index.ts            # CLI argument parsing and main entry
    commands.ts         # List, delete, resume command handlers
    conversationLoop.ts # Interactive REPL with slash commands
    ui.ts               # Terminal display helpers

  core/
    character/          # Character loading, validation, and creation
      Character.ts      # Loads character data from disk, builds system prompts
      CharacterManager.ts  # Lists and loads characters
      CharacterCreator.ts  # Automated character creation pipeline

    conversation/       # Conversation orchestration
      ConversationEngine.ts   # Main engine: coordinates streaming, anachronism detection
      AnachronismDetector.ts  # Rule-based keyword/year detection
      ResponseGenerator.ts    # Builds prompts and handles confused responses
      ContextExpander.ts      # Detects knowledge gaps, triggers web research

    session/            # Session persistence and lifecycle
      Session.ts        # ConversationSession class with status transitions
      SessionManager.ts # CRUD operations on the filesystem
      SessionExporter.ts # Exports sessions to full JSON format

  services/
    claude/             # Claude API integration
      ClaudeClient.ts   # Streaming API client with retry/backoff
      StreamProcessor.ts # Converts raw events to text/sentence/done chunks

    research/           # Web research services
      WebSearchClient.ts   # Brave Search API client
      ContentExtractor.ts  # HTML-to-markdown extraction
      SourceValidator.ts   # Source reliability scoring

    tts/                # Text-to-speech services
      LocalTTS.ts       # Coqui XTTS v2 client
      AudioManager.ts   # TTS pipeline facade

  types/                # TypeScript type definitions and Zod schemas
  utils/                # Configuration, logging, filesystem helpers
```

## Testing

```bash
# Run all tests
npm test

# Run only E2E tests
npx jest --testPathPattern=e2e

# Run only unit tests
npx jest --testPathPattern=unit

# Run only integration tests
npx jest --testPathPattern=integration

# Watch mode
npm run test:watch
```

## Development

```bash
# Type-check without emitting
npx tsc --noEmit

# Run in development mode with ts-node
npm run dev

# Build for production
npm run build
```

## TTS Server Setup (Optional)

To enable voice synthesis, you need to run the Coqui XTTS v2 server:

```bash
cd tts-server

# Create a Python virtual environment
python -m venv venv
source venv/bin/activate  # Linux/macOS

# Install dependencies
pip install -r requirements.txt

# Start the server
python server.py
```

The TTS server runs on `http://localhost:8000` by default. Set `TTS_SERVER_URL` in your `.env` file if using a different address.

**Note:** A CUDA-capable GPU is strongly recommended for acceptable TTS performance. CPU inference is functional but significantly slower.

## Troubleshooting

### "ANTHROPIC_API_KEY no esta configurada"
Make sure you have created a `.env` file with your Anthropic API key. The key must be valid and have active billing.

### "Character directory not found"
Verify the character ID matches a directory name under `characters/`. Run `ls characters/` to see available characters.

### "Session not found"
The session ID may be incorrect or the session may have been deleted. Use `--list` to see available sessions.

### TTS not working
1. Ensure the TTS server is running (`python tts-server/server.py`)
2. Verify `TTS_SERVER_URL` in `.env` matches the server address
3. Check that voice sample WAV files exist in `voice-samples/`
4. Use `--no-audio` to disable TTS and use text-only mode

### Tests failing
1. Run `npm install` to ensure all dependencies are installed
2. Run `npx tsc --noEmit` to check for TypeScript compilation errors
3. Check that the `characters/` directory contains all three character directories

## License

ISC
