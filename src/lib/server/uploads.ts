import { randomInt } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '$lib/server/db/client';
import { students } from '$lib/server/db/schema';

export type DetectedFile = { mime: 'image/jpeg' | 'image/png' | 'application/pdf'; ext: 'jpg' | 'png' | 'pdf' };

export function detectFileType(bytes: Uint8Array): DetectedFile | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) return { mime: 'application/pdf', ext: 'pdf' };
  return null;
}

export type ValidatedUpload =
  | { ok: true; bytes: Uint8Array; mime: DetectedFile['mime']; ext: DetectedFile['ext']; size: number; originalName: string }
  | { ok: false; error: string };

export async function validateUpload(
  entry: FormDataEntryValue | null | undefined,
  options: { allowed: readonly DetectedFile['mime'][]; maxBytes: number; error: string },
): Promise<ValidatedUpload> {
  if (!(entry instanceof File) || entry.size <= 0 || entry.size > options.maxBytes) return { ok: false, error: options.error };
  if (!(options.allowed as readonly string[]).includes(entry.type)) return { ok: false, error: options.error };
  const bytes = new Uint8Array(await entry.arrayBuffer());
  const detected = detectFileType(bytes);
  if (!detected || detected.mime !== entry.type || !(options.allowed as readonly string[]).includes(detected.mime)) {
    return { ok: false, error: 'File content does not match its declared type.' };
  }
  const originalName = (entry.name || `upload.${detected.ext}`).replace(/[\r\n]/g, ' ').slice(0, 160);
  return { ok: true, bytes, mime: detected.mime, ext: detected.ext, size: bytes.length, originalName };
}

export function safeFilename(value: string): string {
  return value.replace(/[\\/:*?"<>|\r\n]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120) || 'document';
}

const ALPHANUMERIC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomCode(length: number): string {
  let result = '';
  for (let i = 0; i < length; i += 1) result += ALPHANUMERIC[randomInt(0, ALPHANUMERIC.length)];
  return result;
}

export function generateTransactionId(): string {
  return `KS${String(randomInt(10_000_000, 100_000_000))}`;
}

/** Generate a readable `KS####` student ID and make sure it is unique. */
export async function generateMembershipCode(): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = `KS${String(randomInt(1000, 10000))}`;
    const existing = await db.query.students.findFirst({ where: sql`${students.membershipCode} = ${candidate}`, columns: { id: true } });
    if (!existing) return candidate;
  }
  return `KS${randomInt(10000, 100000)}`;
}
