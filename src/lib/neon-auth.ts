import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { requireEnv } from './neon-env';

/**
 * Server-side verification for Neon Auth (managed Better Auth) JWTs.
 *
 * Neon Auth is the app's browser identity provider; this helper lets trusted
 * server code and Neon Functions accept tokens issued by Neon Auth using the
 * JWKS URL injected by `neon deploy`.
 */
let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

function getJwks() {
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(requireEnv('NEON_AUTH_JWKS_URL')));
  }
  return jwks;
}

export async function verifyNeonAuthToken(token: string): Promise<JWTPayload> {
  const issuer = new URL(requireEnv('NEON_AUTH_BASE_URL')).origin;
  const { payload } = await jwtVerify(token, getJwks(), { issuer });
  return payload;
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
