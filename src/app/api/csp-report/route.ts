export const runtime = 'nodejs';

// Receives CSP violation reports (report-uri / report-to). Best-effort logging;
// never throws to the client.
export async function POST(request: Request) {
  try {
    const body = await request.text();
    if (body) {
      console.warn('[csp-report]', body.slice(0, 2000));
    }
  } catch {
    // ignore malformed reports
  }
  return new Response(null, { status: 204 });
}
