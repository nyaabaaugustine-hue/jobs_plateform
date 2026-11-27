import { Files } from 'files-sdk';
import { neon } from 'files-sdk/neon';
import { neonStorageBucket, requireEnv } from './neon-env';

/**
 * Branch-aware S3 client for Neon Object Storage.
 *
 * The adapter reads AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY,
 * AWS_ENDPOINT_URL_S3 and AWS_REGION from the environment injected by
 * `neon deploy`. Only the bucket name is supplied in code.
 */
export function getStorage() {
  requireEnv('AWS_ACCESS_KEY_ID');
  requireEnv('AWS_SECRET_ACCESS_KEY');
  requireEnv('AWS_ENDPOINT_URL_S3');
  requireEnv('AWS_REGION');

  return new Files({
    adapter: neon({ bucket: neonStorageBucket() }),
  });
}

/** Normalises a caller-supplied filename into a safe object key suffix. */
export function safeObjectKey(input: string): string {
  const cleaned = input
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/[^a-zA-Z0-9._/-]/g, '-')
    .slice(0, 180);

  return cleaned || 'file';
}
