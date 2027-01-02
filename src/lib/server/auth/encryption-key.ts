import { hkdfSync } from 'node:crypto';
import { env } from '$env/dynamic/private';

export function resolveEncryptionKey(encodedKey: string | undefined, purpose: string) {
  const configured = encodedKey?.trim();
  if (configured) {
    const key = Buffer.from(configured, 'base64');
    if (key.length !== 32) throw new Error(`${purpose} encryption key must decode to exactly 32 bytes.`);
    return key;
  }

  const sessionSecret = env.SESSION_JWT_SECRET?.trim();
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error(`Configure a 32-byte ${purpose} key or a 32-character SESSION_JWT_SECRET.`);
  }

  // Derive a purpose-specific key from the already-required, high-entropy app secret.
  return Buffer.from(hkdfSync(
    'sha256',
    Buffer.from(sessionSecret, 'utf8'),
    Buffer.from(`kitabsetu:${purpose}:v1`, 'utf8'),
    Buffer.from('aes-256-gcm', 'utf8'),
    32,
  ));
}
