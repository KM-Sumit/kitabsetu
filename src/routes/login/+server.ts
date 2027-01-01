import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const destination = (url: URL) => `/app/login${url.search}`;

export const GET: RequestHandler = ({ url }) => redirect(307, destination(url));

// Old cached sign-in forms post the same identifier/password fields.
export const POST: RequestHandler = ({ url }) => redirect(307, destination(url));
