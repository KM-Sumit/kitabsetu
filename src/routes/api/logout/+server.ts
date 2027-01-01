import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, request }) => {
  cookies.delete('kitabsetu_session', { path: '/' });
  let target = '/';
  try {
    const form = await request.formData();
    const next = form.get('next');
    if (typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')) {
      target = next;
    }
  } catch {
    // Forms without a body keep the default destination.
  }
  redirect(303, target);
};
