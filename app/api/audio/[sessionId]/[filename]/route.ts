import { NextRequest } from 'next/server';
import path from 'path';
import fs from 'fs';

const SESSIONS_DIR = path.join(process.cwd(), 'sessions');

const MIME_TYPES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string; filename: string }> }
) {
  const { sessionId, filename } = await params;

  // Path traversal protection: reject if either segment contains ".." or "/"
  if (
    sessionId.includes('..') || sessionId.includes('/') || sessionId.includes('\\') ||
    filename.includes('..') || filename.includes('/') || filename.includes('\\')
  ) {
    return new Response('Forbidden', { status: 403 });
  }

  const ext = path.extname(filename).toLowerCase();
  const mimeType = MIME_TYPES[ext];
  if (!mimeType) {
    return new Response('Unsupported format', { status: 400 });
  }

  const filePath = path.join(SESSIONS_DIR, sessionId, 'audio', filename);

  // Verify the resolved path is within sessions dir (belt and suspenders)
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(SESSIONS_DIR))) {
    return new Response('Forbidden', { status: 403 });
  }

  try {
    const stat = await fs.promises.stat(resolved);
    const fileBuffer = await fs.promises.readFile(resolved);

    return new Response(fileBuffer, {
      headers: {
        'Content-Type': mimeType,
        'Content-Length': stat.size.toString(),
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
