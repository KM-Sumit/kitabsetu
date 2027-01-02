import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';

function encryptionKey() {
  const encodedKey = env.CREDENTIAL_ENCRYPTION_KEY_BASE64?.trim() || env.AADHAAR_ENCRYPTION_KEY_BASE64?.trim();
  if (encodedKey) {
    const key = Buffer.from(encodedKey, 'base64');
    if (key.length !== 32) throw new Error('The temporary-password encryption key must decode to 32 bytes.');
    return key;
  }

  // Render already requires this stable secret. Domain-separate a dedicated key
  // so temporary credentials work when an optional encryption env var is absent.
  const sessionSecret = env.SESSION_JWT_SECRET?.trim();
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error('Set a 32-byte credential/Aadhaar encryption key or a 32-character SESSION_JWT_SECRET.');
  }
  return Buffer.from(hkdfSync(
    'sha256',
    Buffer.from(sessionSecret, 'utf8'),
    Buffer.from('kitabsetu-temporary-passwords-v1', 'utf8'),
    Buffer.from('aes-256-gcm-key', 'utf8'),
    32,
  ));
}

export function encryptTemporaryPassword(password: string) {
  if (!password) throw new Error('Temporary password cannot be empty.');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}

export function decryptTemporaryPassword(encoded: string) {
  try {
    const payload = Buffer.from(encoded, 'base64');
    if (payload.length < 29) return null;
    const iv = payload.subarray(0, 12);
    const tag = payload.subarray(12, 28);
    const ciphertext = payload.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
