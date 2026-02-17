import * as dotenv from 'dotenv';
import { z } from 'zod';
import path from 'path';

// Load .env file from project root
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

/**
 * Zod schema for environment variable validation.
 * All API keys are optional so the app can start in development mode
 * without crashing -- missing keys will produce warnings at startup.
 */
const envSchema = z.object({
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_BASE_URL: z.string().url().optional(),
  ANTHROPIC_AUTH_TOKEN: z.string().min(1).optional(),
  ANTHROPIC_MODEL: z.string().min(1).optional(),
  BRAVE_SEARCH_API_KEY: z.string().min(1).optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  TTS_SERVER_URL: z.string().url().default('http://localhost:8000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

export type EnvConfig = z.infer<typeof envSchema>;

/**
 * Parse and validate environment variables.
 * Returns the validated config and any warnings for missing optional keys.
 */
function loadConfig(): { config: EnvConfig; warnings: string[] } {
  const warnings: string[] = [];

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    // If validation fails outright, fall back to defaults and collect warnings
    const issues = result.error.issues;
    for (const issue of issues) {
      warnings.push(`Environment variable ${issue.path.join('.')}: ${issue.message}`);
    }

    // Parse again with defaults only (ignore invalid values)
    const fallback = envSchema.safeParse({
      ...process.env,
      LOG_LEVEL: process.env.LOG_LEVEL || 'info',
      TTS_SERVER_URL: process.env.TTS_SERVER_URL || 'http://localhost:8000',
      NODE_ENV: process.env.NODE_ENV || 'development',
    });

    if (fallback.success) {
      return { config: fallback.data, warnings };
    }

    // Ultimate fallback -- use all defaults
    return {
      config: {
        ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || undefined,
        ANTHROPIC_BASE_URL: process.env.ANTHROPIC_BASE_URL || undefined,
        ANTHROPIC_AUTH_TOKEN: process.env.ANTHROPIC_AUTH_TOKEN || undefined,
        ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL || undefined,
        BRAVE_SEARCH_API_KEY: undefined,
        LOG_LEVEL: 'info',
        TTS_SERVER_URL: 'http://localhost:8000',
        NODE_ENV: 'development',
      },
      warnings,
    };
  }

  // Warn about missing optional API keys
  if (!result.data.ANTHROPIC_API_KEY) {
    warnings.push(
      'ANTHROPIC_API_KEY is not set. Conversation features will not work until it is configured.'
    );
  }
  if (!result.data.BRAVE_SEARCH_API_KEY) {
    warnings.push(
      'BRAVE_SEARCH_API_KEY is not set. Web search features will not work until it is configured.'
    );
  }

  return { config: result.data, warnings };
}

const { config, warnings: configWarnings } = loadConfig();

export { config, configWarnings };
