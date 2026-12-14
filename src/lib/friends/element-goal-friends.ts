// Which invitees count toward the five-element goal (CIEL mumate-home-v3-001 slice 31, D9; owner 2026-12-13).
//
// The goal shows which elements a member's invitees have, and pays wuxing_matrix at five. Once friend requests
// are open (the app's FRIEND_REQUESTS_OPEN, set here too), an invitee counts only when the two are friends and that
// friend shares their element with the member:
//   - friends: both accepted the request (friend_share, both ways), or linked as friends in the app before requests
//     opened (a member_with_friend row with is_member, either way), and neither declined nor blocked the other;
//   - shares their element: the invitee's own friend_share row toward the member has share_element, or there is
//     no row at all (a pair linked before requests shares what friends in the app shared then).
// While requests are closed for the member, every invitee counts, as before. The tables are the app's, in the same
// database (fe lib/db/0046 and 0047).
import { sql } from "drizzle-orm";

type Db = { execute: (q: ReturnType<typeof sql>) => Promise<unknown> };
type Env = Partial<Record<string, string>>;

const ON = new Set(["on", "1", "true", "yes"]);
const OFF = new Set(["off", "0", "false", "no"]);

/** Are friend requests open for this member? Unset or off: no. on: everyone. id,id,…: those members. */
export function friendRequestsOpen(anonId: string, env: Env = process.env): boolean {
  const raw = env.FRIEND_REQUESTS_OPEN?.trim() ?? "";
  if (!raw || OFF.has(raw.toLowerCase())) return false;
  if (ON.has(raw.toLowerCase())) return true;
  return anonId !== "" && raw.split(",").map((x) => x.trim()).includes(anonId);
}

const rowsOf = (r: unknown): Record<string, unknown>[] =>
  (Array.isArray(r) ? r : (r as { rows?: Record<string, unknown>[] })?.rows ?? []) as Record<string, unknown>[];

/** The invitees of `anonId` that count toward the goal, in the order given. */
export async function goalReferees(db: Db, anonId: string, referees: string[], env: Env = process.env): Promise<string[]> {
  if (!referees.length || !friendRequestsOpen(anonId, env)) return referees;
  const rows = rowsOf(await db.execute(sql`
    SELECT r.id
      FROM unnest(${sql`ARRAY[${sql.join(referees.map((id) => sql`${id}`), sql`, `)}]::text[]`}) AS r(id)
     WHERE NOT EXISTS (SELECT 1 FROM friend_share d WHERE NOT d.accepted
                         AND ((d.user_id = ${anonId} AND d.member_id = r.id) OR (d.user_id = r.id AND d.member_id = ${anonId})))
       AND NOT EXISTS (SELECT 1 FROM friend_block b
                        WHERE (b.user_id = ${anonId} AND b.member_id = r.id) OR (b.user_id = r.id AND b.member_id = ${anonId}))
       AND (
             (EXISTS (SELECT 1 FROM friend_share s WHERE s.user_id = ${anonId} AND s.member_id = r.id AND s.accepted)
              AND EXISTS (SELECT 1 FROM friend_share t WHERE t.user_id = r.id AND t.member_id = ${anonId} AND t.accepted))
          OR EXISTS (SELECT 1 FROM member_with_friend f WHERE f.is_member
                       AND ((f.user_id = ${anonId} AND f.member_id = r.id) OR (f.user_id = r.id AND f.member_id = ${anonId})))
           )
       AND NOT EXISTS (SELECT 1 FROM friend_share t WHERE t.user_id = r.id AND t.member_id = ${anonId} AND NOT t.share_element)`));
  const keep = new Set(rows.map((r) => String(r.id)));
  return referees.filter((id) => keep.has(id));
}
