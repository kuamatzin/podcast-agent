# Story 01: Project Setup & Infrastructure

**ID:** story-01
**Priority:** P0
**Estimated:** 2 hours
**Dependencies:** None

## Description
Initialize the TypeScript project with all configuration files, directory structure, dependencies, environment setup, and basic logger utility.

## Objectives
- [ ] Initialize Node.js project with package.json
- [ ] Configure TypeScript with tsconfig.json
- [ ] Set up ESLint and Prettier
- [ ] Create complete directory structure
- [ ] Install all dependencies
- [ ] Create .env.example and dotenv configuration
- [ ] Implement basic logger utility
- [ ] Create .gitignore

## Technical Context
- Framework/Library: Node.js 20+, TypeScript 5.0+
- NPM Dependencies: @anthropic-ai/sdk, commander, chalk, ora, inquirer, dotenv, zod, ts-node, jest, ts-jest, eslint, prettier, @typescript-eslint/eslint-plugin, @typescript-eslint/parser
- Project structure: Root project at `/home/carloscuamatzinu/Documents/Projects/kuamatzin/podcast/`
- External APIs: None for this story

## Files to Create/Modify
- `package.json` (CREATE)
- `tsconfig.json` (CREATE)
- `.eslintrc.json` (CREATE)
- `.prettierrc` (CREATE)
- `.gitignore` (CREATE)
- `.env.example` (CREATE)
- `src/utils/logger.ts` (CREATE)
- `src/utils/config.ts` (CREATE)
- `src/utils/fileSystem.ts` (CREATE)

## Implementation Steps

### Step 1: Initialize package.json
- [ ] Create package.json with name "historical-conversations", version "1.0.0"
- [ ] Add scripts: build, dev, start, test, test:watch, lint, format
- [ ] Add all dependencies from PRD Section 5.6
- [ ] Add devDependencies from PRD Section 5.6
- [ ] Set engines.node >= 20.0.0
- [ ] Set main to "dist/cli/index.js" and bin to "history-chat"
- Verification: `cat package.json` shows correct structure

### Step 2: Configure TypeScript
- [ ] Create tsconfig.json with target ES2022, module commonjs
- [ ] Enable strict mode, esModuleInterop, resolveJsonModule
- [ ] Set outDir to ./dist, rootDir to ./src
- [ ] Configure path aliases: @/* -> src/*
- [ ] Set types: ["node", "jest"]
- Verification: `npx tsc --noEmit` runs without errors (after creating a minimal ts file)

### Step 3: Set up ESLint & Prettier
- [ ] Create .eslintrc.json with TypeScript parser and recommended rules
- [ ] Create .prettierrc with consistent settings (singleQuote, semi, etc.)
- Verification: `npx eslint --ext .ts src/` runs without errors

### Step 4: Create directory structure
- [ ] Create all directories as specified in PRD Section 5.4:
  - src/cli/
  - src/core/character/
  - src/core/conversation/
  - src/core/session/
  - src/services/claude/
  - src/services/tts/
  - src/services/research/
  - src/types/
  - src/utils/
  - characters/
  - sessions/
  - cache/research-cache/
  - models/
  - voice-samples/
  - tests/unit/
  - tests/integration/
  - tests/e2e/
- Verification: `find src -type d | sort` shows all directories

### Step 5: Create environment configuration
- [ ] Create .env.example with all variables from PRD Section 5.6
- [ ] Create src/utils/config.ts with zod validation for env vars
- [ ] Load dotenv and validate required keys
- Verification: `ts-node -e "import './src/utils/config'"` runs (with .env present)

### Step 6: Implement logger utility
- [ ] Create src/utils/logger.ts with chalk-based logging
- [ ] Support log levels: debug, info, warn, error
- [ ] Respect LOG_LEVEL from env
- [ ] Include timestamps in log output
- Verification: Logger can be imported and used without errors

### Step 7: Implement file system utility
- [ ] Create src/utils/fileSystem.ts with helpers for reading/writing JSON
- [ ] Helpers for ensuring directories exist
- [ ] Helpers for listing files in a directory
- Verification: Unit test passes for file operations

### Step 8: Install dependencies and verify
- [ ] Run `npm install`
- [ ] Verify all dependencies resolve
- [ ] Run `npx tsc --noEmit` to verify TypeScript config
- Verification: `npm ls --depth=0` shows all packages, no errors

## Acceptance Criteria
- [ ] `npm install` completes without errors
- [ ] `npx tsc --noEmit` passes with no TypeScript errors
- [ ] All directories exist as specified in PRD
- [ ] .env.example contains all required environment variables
- [ ] Logger utility works with configurable log levels
- [ ] Config utility validates environment variables with zod
- [ ] .gitignore excludes node_modules, dist, .env, models/, sessions/

## Validation Steps

### Functional Validation
```bash
# Verify project structure
ls -la package.json tsconfig.json .eslintrc.json .prettierrc .gitignore .env.example

# Verify TypeScript compilation
npx tsc --noEmit

# Verify dependencies
npm ls --depth=0
```

### Structure Validation
```bash
# Verify all source directories exist
ls -d src/cli src/core/character src/core/conversation src/core/session src/services/claude src/services/tts src/services/research src/types src/utils

# Verify data directories exist
ls -d characters sessions cache models voice-samples tests/unit tests/integration tests/e2e
```

### Unit Tests
```bash
npm test -- --testPathPattern=utils
```

## Context7 MCP References

When implementing this story, use Context7 MCP to query:
- `context7 resolve-library-id "typescript"`
- `context7 query-docs "/typescript/typescript" "tsconfig.json configuration"`
- `context7 resolve-library-id "zod"`
- `context7 query-docs "/colinhacks/zod" "environment validation"`

## Important Notes
- Use ESM-compatible chalk v5 and ora v8 (they are ESM-only) - you may need to use dynamic imports or stick with chalk v4 and ora v5 for CommonJS compatibility
- The PRD specifies CommonJS module system in tsconfig - consider using chalk@4 and ora@5 for compatibility
- Do NOT create .env with real API keys, only .env.example with placeholders

## Identified Risks
- **Risk:** ESM-only packages (chalk v5, ora v8) incompatible with CommonJS
  - **Mitigation:** Use chalk@4 and ora@5 which support CommonJS, or configure ESM

## Next Story
After completing this story, proceed with: **Story 02: TypeScript Type Definitions**
