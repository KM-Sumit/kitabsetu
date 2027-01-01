import { json } from '@sveltejs/kit';
import { listApprovedLibraries } from '$lib/server/libraries';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
  try {
    const rows = await listApprovedLibraries();
    return json(rows, { headers: { 'cache-control': 'public, max-age=60, stale-while-revalidate=120' } });
  } catch (cause) {
    console.error('Active libraries API failed:', cause instanceof Error ? cause.message : 'Unknown error');
    return json(
      {
        error: 'database_unavailable',
        message: 'Library service is temporarily unavailable. Please try again shortly.',
      },
      { status: 503, headers: { 'cache-control': 'no-store' } }
    );
  }
};
