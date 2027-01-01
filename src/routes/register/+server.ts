import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => redirect(307, '/app/register');

// Old cached registration forms are sent to the single app registration flow.
export const POST: RequestHandler = () => redirect(303, '/app/register');
