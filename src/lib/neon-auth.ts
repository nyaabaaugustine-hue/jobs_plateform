import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { neonAuthBaseUrlServer } from './neon-auth-urls';

/**
 * Server-side verification for Neon Auth (managed Better Auth) JWTs.
 *
 * Neon Auth is the app's browser identity provider; this helper lets trusted
 * server code and Neon Functions accept tokens issued by Neon Auth using the
 * JWKS URL injected by `neon deploy`.
 *
 * Verification tries the host-configured endpoints first and then the branch's
 * public endpoints. A deployment whose `NEON_AUTH_BASE_URL` /
 * `NEON_AUTH_JWKS_URL` point at the wrong branch (a documented failure mode)
 * would otherwise reject every valid session with 401.
 */
const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function jwksFor(url: string) {
  let set = jwksCache.get(url);
  if (!set) {
    set = createRemoteJWKSet(new URL(url));
    jwksCache.set(url, set);
  }
  return set;
}

type VerificationConfig = { jwksUrl: string; issuer: string };

function trimSlash(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

/** Env-configured endpoint first, then the built-in public endpoint. */
function verificationConfigs(): VerificationConfig[] {
  const configs: VerificationConfig[] = [];
  const seen = new Set<string>();

  const push = (base?: string | null, jwks?: string | null) => {
    if (!base?.trim()) return;
    try {
      const trimmed = trimSlash(base);
      const jwksUrl = jwks?.trim() || `${trimmed}/.well-known/jwks.json`;
      const issuer = new URL(trimmed).origin;
      if (seen.has(jwksUrl)) return;
      seen.add(jwksUrl);
      configs.push({ jwksUrl, issuer });
    } catch {
      // Ignore a malformed env value; the public fallback still runs.
    }
  };

  push(process.env.NEON_AUTH_BASE_URL, process.env.NEON_AUTH_JWKS_URL);
  push(neonAuthBaseUrlServer);

  return configs;
}

export async function verifyNeonAuthToken(token: string): Promise<JWTPayload> {
  let lastError: unknown;

  for (const config of verificationConfigs()) {
    try {
      const { payload } = await jwtVerify(token, jwksFor(config.jwksUrl), {
        issuer: config.issuer,
      });
      return payload;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Neon Auth token could not be verified.');
}

/** Identity shape used to map a verified Neon Auth user onto the Postgres `users` row. */
export type NeonAuthIdentity = {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
};

function asText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

/**
 * Extracts and verifies the Neon Auth bearer token from a request, returning
 * the identity to use when looking up the Postgres profile.
 */
export async function getNeonAuthIdentityFromRequest(
  request: Request,
): Promise<NeonAuthIdentity | null> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ')
    ? header.slice(7).trim()
    : '';

  if (!token) return null;

  try {
    const payload = await verifyNeonAuthToken(token);
    const uid = asText(payload.sub) ?? '';
    if (!uid) return null;

    const email = asText(payload.email);
    const name =
      asText(payload.name) ??
      (email ? email.split('@')[0] : undefined);
    const picture = asText(payload.picture);

    return { uid, email, name, picture };
  } catch {
    return null;
  }
}
