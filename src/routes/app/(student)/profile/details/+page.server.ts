import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db/client';
import { studentDocuments, students, users } from '$lib/server/db/schema';
import { getStudentContext } from '$lib/server/student-data';
import { deleteFile, putFile } from '$lib/server/storage';
import { validateUpload } from '$lib/server/uploads';
import { mobilePattern } from '$lib/server/auth/login';
import type { Actions, PageServerLoad } from './$types';

const normalizePhone = (value: string) => `+91${value.replace(/\D/g, '').slice(-10)}`;

export const load: PageServerLoad = async ({ locals }) => {
  const context = await getStudentContext(locals.user!.sub);
  if (!context) return { ready: false as const };
  return {
    ready: true as const,
    profile: {
      name: context.user.name,
      mobile: context.user.mobile ?? '',
      email: context.user.email ?? '',
      dateOfBirth: context.student.dateOfBirth ?? '',
      gender: context.student.gender ?? '',
      address: context.student.address ?? '',
      guardianName: context.student.guardianName ?? '',
      guardianRelation: context.student.guardianRelation ?? '',
      guardianMobile: context.student.parentMobile ?? '',
      membershipCode: context.student.membershipCode ?? context.student.id.slice(0, 8).toUpperCase(),
      libraryName: context.library.name,
      libraryPlace: context.library.place,
      photoId: context.photo?.id ?? null,
    },
  };
};

export const actions: Actions = {
  updateProfile: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'student') return fail(403, { error: 'Student access is required.' });
    const form = await request.formData();
    const phone = z.string().trim().regex(mobilePattern, 'Enter a valid guardian mobile number.');
    const parsed = z.object({
      name: z.string().trim().min(2, 'Enter your full name.').max(100),
      dateOfBirth: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date of birth.'), z.literal('')]).default(''),
      gender: z.union([z.enum(['male', 'female', 'other']), z.literal('')]).default(''),
      address: z.string().trim().min(5, 'Enter your full address.').max(300),
      guardianName: z.string().trim().min(2, 'Enter your guardian’s name.').max(100),
      guardianRelation: z.string().trim().min(2, 'Select your guardian’s relation.').max(40),
      guardianMobile: phone,
    }).safeParse({
      name: form.get('name') ?? '',
      dateOfBirth: form.get('dateOfBirth') ?? '',
      gender: form.get('gender') ?? '',
      address: form.get('address') ?? '',
      guardianName: form.get('guardianName') ?? '',
      guardianRelation: form.get('guardianRelation') ?? '',
      guardianMobile: form.get('guardianMobile') ?? '',
    });
    if (!parsed.success) return fail(400, { error: parsed.error.issues[0]?.message || 'Check the highlighted details and try again.' });
    if (parsed.data.dateOfBirth) {
      const dob = new Date(`${parsed.data.dateOfBirth}T12:00:00.000Z`);
      if (Number.isNaN(dob.getTime()) || dob.getTime() > Date.now() || dob.getUTCFullYear() < new Date().getUTCFullYear() - 120) {
        return fail(400, { error: 'Enter a valid date of birth.' });
      }
    }
    try {
      const context = await getStudentContext(locals.user.sub);
      if (!context) return fail(404, { error: 'Student profile not found.' });
      await db.transaction(async (tx) => {
        await tx.update(users).set({ name: parsed.data.name }).where(eq(users.id, locals.user!.sub));
        await tx.update(students).set({
          dateOfBirth: parsed.data.dateOfBirth || null,
          gender: parsed.data.gender || null,
          address: parsed.data.address,
          guardianName: parsed.data.guardianName,
          guardianRelation: parsed.data.guardianRelation,
          parentMobile: normalizePhone(parsed.data.guardianMobile),
        }).where(eq(students.id, context.student.id));
      });
    } catch (cause) {
      console.error('Student profile update failed:', cause);
      return fail(503, { error: 'Your details could not be saved right now. Please try again.' });
    }
    return { success: 'Profile details saved.' };
  },

  updatePhoto: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'student') return fail(403, { photoError: 'Student access is required.' });
    let context;
    try {
      context = await getStudentContext(locals.user.sub);
    } catch (cause) {
      console.error('Profile photo context lookup failed:', cause);
      return fail(503, { photoError: 'Photo upload is temporarily unavailable. Please try again.' });
    }
    if (!context) return fail(404, { photoError: 'Student profile not found.' });
    const form = await request.formData();
    const validated = await validateUpload(form.get('photo'), {
      allowed: ['image/jpeg', 'image/png'],
      maxBytes: 2 * 1024 * 1024,
      error: 'Choose a passport size JPG or PNG photo up to 2 MB.',
    });
    if (!validated.ok) return fail(400, { photoError: validated.error });
    const id = randomUUID();
    try {
      const stored = await putFile(`students/${context.student.id}/photo-${id}.${validated.ext}`, validated.bytes, validated.mime);
      const previous = await db.query.studentDocuments.findFirst({
        where: eq(studentDocuments.id, context.photo?.id ?? ''),
      });
      await db.transaction(async (tx) => {
        if (previous) {
          await tx.delete(studentDocuments).where(eq(studentDocuments.id, previous.id));
        }
        await tx.insert(studentDocuments).values({
          id, studentId: context.student.id, kind: 'photo', originalName: validated.originalName,
          mimeType: validated.mime, sizeBytes: validated.size, storage: stored.storage, objectKey: stored.key,
        });
      });
      if (previous) {
        await deleteFile(previous.objectKey, previous.storage as 'r2' | 'local').catch(() => undefined);
      }
    } catch (cause) {
      console.error('Profile photo update failed:', cause);
      return fail(503, { photoError: 'Photo upload failed. Please try again.' });
    }
    return { photoSuccess: 'Profile photo updated.' };
  },
};
