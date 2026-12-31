import { sql } from 'drizzle-orm';

// Keep the correlated outer reference qualified: Drizzle's SQL template
// interpolation can render an aliased column as only `"id"` here.
export const activeApprovedMemberCount = sql<number>`(
  select count(*)::int
  from library_app.students s
  join library_app.users u on u.id = s.user_id
  where s.library_id = "l"."id"
    and s.status = 'approved'
    and u.active = true
)`;
