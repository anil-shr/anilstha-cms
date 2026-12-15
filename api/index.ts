import type { IncomingMessage, ServerResponse } from 'http';
import { getApiApp } from '../server/app.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(
  req: IncomingMessage & {
    url?: string;
    originalUrl?: string;
    query?: Record<string, string | string[] | undefined>;
  },
  res: ServerResponse
) {
  try {
    const rawUrl = req.originalUrl || req.url || '/api/status';
    const parsed = new URL(rawUrl, 'http://localhost');

    const queryPathRaw = parsed.searchParams.get('__path') ?? req.query?.__path ?? parsed.searchParams.get('path') ?? req.query?.path;
    const rawPathSegment = Array.isArray(queryPathRaw)
      ? queryPathRaw.join('/')
      : typeof queryPathRaw === 'string'
      ? queryPathRaw
      : '';

    parsed.searchParams.delete('__path');
    parsed.searchParams.delete('path');

    let targetPathname = parsed.pathname;
    if (rawPathSegment) {
      const cleanedSegment = rawPathSegment.replace(/^\/+/, '');
      if (cleanedSegment === 'index') {
        targetPathname = '/api/status';
      } else if (cleanedSegment === 'sitemap.xml' || cleanedSegment === 'rss.xml' || cleanedSegment === 'robots.txt') {
        targetPathname = `/${cleanedSegment}`;
      } else if (cleanedSegment.startsWith('api/')) {
        targetPathname = `/${cleanedSegment}`;
      } else {
        targetPathname = `/api/${cleanedSegment}`;
      }
    } else if (targetPathname === '/api/index' || targetPathname === '/api/index/') {
      targetPathname = '/api/status';
    } else if (!targetPathname.startsWith('/api') && targetPathname !== '/rss.xml' && targetPathname !== '/sitemap.xml' && targetPathname !== '/robots.txt') {
      targetPathname = `/api/${targetPathname.replace(/^\/+/, '')}`;
    }

    const remainingQuery = parsed.searchParams.toString();
    req.url = remainingQuery ? `${targetPathname}?${remainingQuery}` : targetPathname;

    const app = getApiApp();
    return app(req as any, res as any);
  } catch (err: any) {
    console.error('[Vercel API] Entrypoint error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        success: false,
        error: err?.message || 'Serverless API handler failed to initialize.',
      })
    );
  }
}
