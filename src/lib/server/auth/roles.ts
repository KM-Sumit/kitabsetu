import type { SessionClaims } from './session';

export type RoleHomePath = '/app/home' | '/admin' | '/super-admin';

export function roleHomePath(role: SessionClaims['role']): RoleHomePath {
  if (role === 'student') return '/app/home';
  if (role === 'super_admin') return '/super-admin';
  return '/admin';
}
