import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const CSP_REPORT_LIMIT = { limit: 60, windowMs: 60_000 };
const MAX_BODY_BYTES = 16 * 1024;

// Receives CSP violation reports (report-uri / report-to). Best-effort logging;
// never throws to the client. Rate-limited to prevent public flood abuse.
export async function POST(request: Request) {
  const limitResult = await rateLimit({
    key: `csp-report:${clientIp(request)}`,
    ...CSP_REPORT_LIMIT,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return new Response(null, { status: 204 });
  }

  try {
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES) {
      return new Response(null, { status: 204 });
    }
    if (body) {
      console.warn('[csp-report]', body.slice(0, 2000));
    }
  } catch {
    // ignore malformed reports
  }
  return new Response(null, { status: 204 });
}
