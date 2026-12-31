import { listApprovedLibraries } from '$lib/server/libraries';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  try {
    return { libraries: await listApprovedLibraries(), serviceAvailable: true };
  } catch (cause) {
    console.error('Libraries page query failed:', cause instanceof Error ? cause.message : 'Unknown error');
    return { libraries: [], serviceAvailable: false };
  }
};
