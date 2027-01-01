import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';

function encryptionKey() {
  const encodedKey = env.CREDENTIAL_ENCRYPTION_KEY_BASE64 || env.AADHAAR_ENCRYPTION_KEY_BASE64;
  if (!encodedKey) throw new Error('CREDENTIAL_ENCRYPTION_KEY_BASE64 or AADHAAR_ENCRYPTION_KEY_BASE64 is required to store temporary passwords.');
  const key = Buffer.from(encodedKey, 'base64');
  if (key.length !== 32) throw new Error('The temporary-password encryption key must decode to 32 bytes.');
  return key;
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
