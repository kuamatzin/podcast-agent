import chalk from 'chalk';
import { config } from './config';

/**
 * Log level hierarchy (lower number = more verbose).
 */
const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
} as const;

type LogLevel = keyof typeof LOG_LEVELS;

/**
 * Returns a formatted timestamp string for log output.
 */
function getTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Determines whether a message at the given level should be logged
 * based on the current LOG_LEVEL configuration.
 */
function shouldLog(level: LogLevel): boolean {
  const currentLevel = config.LOG_LEVEL as LogLevel;
  return LOG_LEVELS[level] >= LOG_LEVELS[currentLevel];
}

/**
 * Formats a log prefix with timestamp and level tag.
 */
function formatPrefix(level: LogLevel): string {
  const timestamp = chalk.gray(getTimestamp());
  const levelTags: Record<LogLevel, string> = {
    debug: chalk.magenta('[DEBUG]'),
    info: chalk.blue('[INFO] '),
    warn: chalk.yellow('[WARN] '),
    error: chalk.red('[ERROR]'),
  };
  return `${timestamp} ${levelTags[level]}`;
}

/**
 * Logger utility with chalk-based coloured output.
 *
 * Respects the LOG_LEVEL environment variable (debug | info | warn | error).
 * All output includes ISO-8601 timestamps.
 */
export const logger = {
  /**
   * Log a debug-level message. Only shown when LOG_LEVEL=debug.
   */
  debug(message: string, ...args: unknown[]): void {
    if (!shouldLog('debug')) return;
    // eslint-disable-next-line no-console
    console.log(formatPrefix('debug'), message, ...args);
  },

  /**
   * Log an informational message. Shown when LOG_LEVEL is debug or info.
   */
  info(message: string, ...args: unknown[]): void {
    if (!shouldLog('info')) return;
    // eslint-disable-next-line no-console
    console.log(formatPrefix('info'), message, ...args);
  },

  /**
   * Log a warning message. Shown when LOG_LEVEL is debug, info, or warn.
   */
  warn(message: string, ...args: unknown[]): void {
    if (!shouldLog('warn')) return;
    // eslint-disable-next-line no-console
    console.warn(formatPrefix('warn'), message, ...args);
  },

  /**
   * Log an error message. Always shown regardless of LOG_LEVEL.
   */
  error(message: string, ...args: unknown[]): void {
    if (!shouldLog('error')) return;
    // eslint-disable-next-line no-console
    console.error(formatPrefix('error'), message, ...args);
  },

  /**
   * Log a success message (info-level with green colour).
   */
  success(message: string, ...args: unknown[]): void {
    if (!shouldLog('info')) return;
    const timestamp = chalk.gray(getTimestamp());
    // eslint-disable-next-line no-console
    console.log(`${timestamp} ${chalk.green('[OK]   ')}`, message, ...args);
  },
};
