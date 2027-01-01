import { randomUUID } from 'node:crypto';
import { error, isHttpError, json } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { registrationUploads } from '$lib/server/db/schema';
import { putFile } from '$lib/server/storage';
import { validateUpload } from '$lib/server/uploads';
import type { RequestHandler } from './$types';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uploadRules = {
  aadhaar_front: { maxBytes: 5 * 1024 * 1024, error: 'Upload the Aadhaar front as a JPG or PNG up to 5 MB.' },
  aadhaar_back: { maxBytes: 5 * 1024 * 1024, error: 'Upload the Aadhaar back as a JPG or PNG up to 5 MB.' },
  photo: { maxBytes: 2 * 1024 * 1024, error: 'Upload your passport size photo as a JPG or PNG up to 2 MB.' },
} as const;

const rateWindowMs = 10 * 60 * 1000;
const rateLimit = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(address: string) {
  const now = Date.now();
  const entry = rateLimit.get(address);
  if (!entry || entry.resetAt <= now) {
    rateLimit.set(address, { count: 1, resetAt: now + rateWindowMs });
  } else {
    entry.count += 1;
    if (entry.count > 30) return false;
  }
  if (rateLimit.size > 5000) {
    for (const [key, value] of rateLimit) if (value.resetAt <= now) rateLimit.delete(key);
  }
  return true;
}

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
  let address = 'local';
  try { address = getClientAddress(); } catch { /* default key */ }
  if (!checkRateLimit(address)) error(429, 'Too many document uploads. Please wait a few minutes and try again.');

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    error(400, 'Choose a document image to upload.');
  }
  const kind = String(form.get('kind') ?? '');
  const registrationId = String(form.get('registrationId') ?? '');
  if (!(kind in uploadRules)) error(400, 'Choose a document to upload.');
  if (!uuidPattern.test(registrationId)) error(400, 'Your registration session expired. Reload the page and try again.');
  const rule = uploadRules[kind as keyof typeof uploadRules];

  const validated = await validateUpload(form.get('file'), {
    allowed: ['image/jpeg', 'image/png'],
    maxBytes: rule.maxBytes,
    error: rule.error,
  });
  if (!validated.ok) error(400, validated.error);

  const id = randomUUID();
  try {
    const stored = await putFile(`registrations/${registrationId}/${kind}-${id}.${validated.ext}`, validated.bytes, validated.mime);
    await db.insert(registrationUploads).values({
      id, registrationId, kind, originalName: validated.originalName, mimeType: validated.mime,
      sizeBytes: validated.size, storage: stored.storage, objectKey: stored.key, consumed: false,
    });
  } catch (cause) {
    if (isHttpError(cause)) throw cause;
    console.error('Registration document upload failed:', cause);
    error(503, 'Document upload failed. Please try again.');
  }
  return json({ id, kind, name: validated.originalName, mimeType: validated.mime, sizeBytes: validated.size }, { status: 201 });
};
