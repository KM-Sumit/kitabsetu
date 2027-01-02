import { createCipheriv, randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { resolveEncryptionKey } from './encryption-key';

export function encryptAadhaar(number: string) {
  if (!/^\d{12}$/.test(number)) throw new Error('Aadhaar must contain exactly 12 digits.');
  const key = resolveEncryptionKey(env.AADHAAR_ENCRYPTION_KEY_BASE64, 'aadhaar');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(number, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}
