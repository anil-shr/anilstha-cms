import type { IncomingMessage, ServerResponse } from 'http';
import { getApiApp } from '../server/app';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(
  req: IncomingMessage & { url?: string; query?: Record<string, string | string[] | undefined> },
  res: ServerResponse
) {
  const currentUrl = req.url || '/api/status';
  if (!currentUrl.startsWith('/api')) {
    const rawPath = req.query?.path;
    const joined = Array.isArray(rawPath) ? rawPath.join('/') : typeof rawPath === 'string' ? rawPath : '';
    req.url = `/api/${joined.replace(/^\/+/, '')}`;
  }

  const app = getApiApp();
  return app(req as any, res as any);
}
