import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { resolveEncryptionKey } from './encryption-key';

function encryptionKey() {
  return resolveEncryptionKey(env.CREDENTIAL_ENCRYPTION_KEY_BASE64 || env.AADHAAR_ENCRYPTION_KEY_BASE64, 'temporary-passwords');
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
