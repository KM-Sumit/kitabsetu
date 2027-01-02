import { createHmac, timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '$env/dynamic/private';

function signingKey() {
  const key = env.SESSION_JWT_SECRET?.trim();
  if (!key || key.length < 32) throw new Error('SESSION_JWT_SECRET must be at least 32 characters to secure attendance QR codes.');
  return key;
}

export function attendanceQrPayload(libraryId: string) {
  const signature = createHmac('sha256', signingKey()).update(`library-attendance:${libraryId}`).digest('base64url');
  return `KITABSETU-ENTRY:${libraryId}:${signature}`;
}

export function isValidAttendanceQr(value: string, libraryId: string) {
  const match = /^KITABSETU-ENTRY:([\w-]+):([A-Za-z0-9_-]+)$/.exec(value);
  if (!match || match[1] !== libraryId) return false;
  const expected = createHmac('sha256', signingKey()).update(`library-attendance:${libraryId}`).digest();
  let actual: Buffer;
  try { actual = Buffer.from(match[2], 'base64url'); } catch { return false; }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function attendanceQrImage(payload: string) {
  return QRCode.toDataURL(payload, { width: 320, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#123d28', light: '#ffffff' } });
}
