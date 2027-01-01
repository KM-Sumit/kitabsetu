import type { SessionClaims } from './session';

export type RoleHomePath = '/student' | '/admin' | '/super-admin';

export function roleHomePath(role: SessionClaims['role']): RoleHomePath {
  if (role === 'student') return '/student';
  if (role === 'super_admin') return '/super-admin';
  return '/admin';
}
