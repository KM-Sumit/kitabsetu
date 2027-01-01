import { getStudentContext, listLibraryDocuments } from '$lib/server/student-data';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const context = await getStudentContext(locals.user!.sub);
  if (!context) return { ready: false as const, documents: [], libraryName: '' };
  const documents = await listLibraryDocuments(context.library.id);
  return { ready: true as const, documents, libraryName: context.library.name };
};
