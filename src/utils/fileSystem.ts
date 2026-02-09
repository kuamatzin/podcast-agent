import fs from 'fs';
import path from 'path';
import { logger } from './logger';

/**
 * Ensures a directory exists, creating it (and any parent directories) if needed.
 */
export async function ensureDirectory(dirPath: string): Promise<void> {
  try {
    await fs.promises.mkdir(dirPath, { recursive: true });
  } catch (error) {
    logger.error(`Failed to create directory: ${dirPath}`, error);
    throw error;
  }
}

/**
 * Reads a JSON file and parses its content.
 * Returns the parsed object, or null if the file does not exist or is invalid JSON.
 */
export async function readJSON<T = unknown>(filePath: string): Promise<T | null> {
  try {
    const content = await fs.promises.readFile(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      logger.debug(`File not found: ${filePath}`);
      return null;
    }
    logger.error(`Failed to read JSON file: ${filePath}`, error);
    return null;
  }
}

/**
 * Writes an object to a JSON file with pretty-printing.
 * Creates parent directories if they do not exist.
 */
export async function writeJSON<T = unknown>(filePath: string, data: T): Promise<void> {
  try {
    const dir = path.dirname(filePath);
    await ensureDirectory(dir);
    const content = JSON.stringify(data, null, 2);
    await fs.promises.writeFile(filePath, content + '\n', 'utf-8');
  } catch (error) {
    logger.error(`Failed to write JSON file: ${filePath}`, error);
    throw error;
  }
}

/**
 * Lists file names in a directory, optionally filtered by extension.
 * Returns an empty array if the directory does not exist.
 */
export async function listFiles(dirPath: string, extension?: string): Promise<string[]> {
  try {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    let files = entries.filter((e) => e.isFile()).map((e) => e.name);

    if (extension) {
      const ext = extension.startsWith('.') ? extension : `.${extension}`;
      files = files.filter((f) => path.extname(f).toLowerCase() === ext.toLowerCase());
    }

    return files.sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      logger.debug(`Directory not found: ${dirPath}`);
      return [];
    }
    logger.error(`Failed to list files in: ${dirPath}`, error);
    return [];
  }
}

/**
 * Checks whether a file or directory exists.
 */
export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns the absolute path to the project root directory.
 */
export function getProjectRoot(): string {
  return path.resolve(__dirname, '../..');
}
