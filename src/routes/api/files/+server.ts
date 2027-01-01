import { randomUUID } from 'node:crypto';
import { error, json } from '@sveltejs/kit';
import { putFile } from '$lib/server/storage';
import type { RequestHandler } from './$types';

const allowed = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const maxBytes = 8 * 1024 * 1024;

function detectType(bytes: Uint8Array): { type: 'image/jpeg' | 'image/png' | 'application/pdf'; ext: string } | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return { type: 'image/png', ext: 'png' };
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) return { type: 'application/pdf', ext: 'pdf' };
  return null;
}

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!locals.user) error(401, 'Sign in to upload a file.');
  if (locals.user.mustChangePassword) error(403, 'Change your temporary password before continuing.');
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    error(400, 'Upload a PNG, JPEG or PDF file up to 8 MB.');
  }
  const file = form.get('file');
  if (!(file instanceof File) || !allowed.has(file.type) || file.size <= 0 || file.size > maxBytes) error(400, 'Upload a PNG, JPEG or PDF file up to 8 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectType(bytes);
  if (!detected || detected.type !== file.type) error(400, 'File content does not match its declared type.');
  try {
    const result = await putFile(`${locals.user.sub}/${randomUUID()}.${detected.ext}`, bytes, detected.type);
    return json(result, { status: 201 });
  } catch (cause) {
    console.error('File upload failed:', cause);
    error(503, 'File upload is temporarily unavailable. Please try again.');
  }
};
