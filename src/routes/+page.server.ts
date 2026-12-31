import { listApprovedLibraries } from '$lib/server/libraries';

export async function load() {
  try {
    const rows = await listApprovedLibraries({ limit: 3 });
    return { libraries: rows, serviceAvailable: true };
  } catch (cause) {
    console.error('Home library query failed:', cause instanceof Error ? cause.message : 'Unknown error');
    return { libraries: [], serviceAvailable: false };
  }
}
