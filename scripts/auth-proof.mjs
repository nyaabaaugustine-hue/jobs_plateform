// Neon Auth success-path proof (raw HTTP, exact cookie handling).
// 1. Signs in against the real Neon Auth server.
// 2. Uses the exact Set-Cookie value on /get-session and /token.
// 3. Verifies whatever JWT we obtain against the running app's API.
const AUTH_BASE =
  process.env.NEON_AUTH_BASE_URL ||
  'https://ep-small-moon-bevi35sd.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth';
const APP = process.env.APP_URL || 'http://localhost:9002';
const EMAIL = process.env.SMOKE_AUTH_EMAIL;
const PASSWORD = process.env.SMOKE_AUTH_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error('Set SMOKE_AUTH_EMAIL and SMOKE_AUTH_PASSWORD before running this proof.');
  process.exit(1);
}

const browserHeaders = {
  accept: 'application/json',
  origin: APP,
  referer: `${APP}/`,
  'user-agent': 'Mozilla/5.0 Chrome/126.0',
};

async function show(label, res) {
  const text = await res.text();
  console.log(`${label} -> HTTP ${res.status} :: ${text.slice(0, 700)}`);
  return text;
}

// 1. Sign in
const si = await fetch(`${AUTH_BASE}/sign-in/email`, {
  method: 'POST',
  headers: { ...browserHeaders, 'content-type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
});
const siText = await show('POST /sign-in/email', si);
let sessionToken = null;
try { sessionToken = JSON.parse(siText).token ?? null; } catch {}

const setCookies = si.headers.getSetCookie?.() ?? [];
const cookie = setCookies.map((c) => c.split(';')[0]).join('; ');
console.log('cookie name(s):', setCookies.map((c) => c.split('=')[0]).join(', ') || '(none)');
console.log('session token segments:', sessionToken ? sessionToken.split('.').length : 0);

if (!cookie) {
  console.log('NO COOKIE RECEIVED — cannot continue');
  process.exit(1);
}

// 2. Session lookup + JWT mint with the exact cookie
const gs = await fetch(`${AUTH_BASE}/get-session`, { headers: { ...browserHeaders, cookie } });
await show('GET /get-session (cookie)', gs);

const tk = await fetch(`${AUTH_BASE}/token`, { headers: { ...browserHeaders, cookie } });
const tkText = await show('GET /token (cookie)', tk);

let jwt = null;
try {
  const parsed = JSON.parse(tkText);
  jwt = parsed.token ?? parsed.jwt ?? parsed.access_token ?? null;
} catch {}
console.log('JWT obtained:', jwt ? `${jwt.slice(0, 20)}... (segments: ${jwt.split('.').length})` : 'NO');

// 3. Verify candidates against the running app
const candidates = [
  ['GET /token JWT', jwt],
  ['sign-in session token', sessionToken],
].filter(([, t]) => !!t);

for (const [label, token] of candidates) {
  const authz = { authorization: `Bearer ${token}` };
  const v = await fetch(`${APP}/api/neon/auth/verify`, { headers: authz });
  await show(`VERIFY [${label}]`, v);
  const m = await fetch(`${APP}/api/users/me`, { headers: authz });
  await show(`ME     [${label}]`, m);
  const s = await fetch(`${APP}/api/users/sync`, {
    method: 'POST',
    headers: { ...authz, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke Proof', firstName: 'Smoke', lastName: 'Proof', role: 'jobSeeker' }),
  });
  await show(`SYNC   [${label}]`, s);
}
