/**
 * D9 (CIEL mumate-home-v3-001 slice 31): which invitees count toward the five-element goal once friend requests
 * are open. Real PostgreSQL: FRIEND_GOAL_TEST_DATABASE_URL must name a disposable database that has the app's
 * friend tables (fe lib/db 0046, 0047) and bazi_referral_redemption; skipped without it.
 *
 * MUTANT CONTRACT — each flips real behaviour, each goes RED here:
 *   EG1  the switch is ignored (filter always on)      → "closed: every invitee counts" RED
 *   EG2  one acceptance is enough                       → "both must accept" RED
 *   EG3  share_element is not checked                   → "element not shared" RED
 *   EG4  a pair linked before requests does not count   → "linked before requests" RED
 *   EG5  a decline or a block still counts              → "declined or blocked" RED
 */
import { randomUUID } from "node:crypto";

import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { friendRequestsOpen, goalReferees } from "@/lib/friends/element-goal-friends";

describe("friendRequestsOpen", () => {
  test("unset and off are closed, on is everyone, a list names members", () => {
    expect(friendRequestsOpen("a", {})).toBe(false);
    expect(friendRequestsOpen("a", { FRIEND_REQUESTS_OPEN: "off" })).toBe(false);
    expect(friendRequestsOpen("a", { FRIEND_REQUESTS_OPEN: "on" })).toBe(true);
    expect(friendRequestsOpen("a", { FRIEND_REQUESTS_OPEN: "b, a" })).toBe(true);
    expect(friendRequestsOpen("c", { FRIEND_REQUESTS_OPEN: "b,a" })).toBe(false);
    expect(friendRequestsOpen("", { FRIEND_REQUESTS_OPEN: "b,a" })).toBe(false);
  });
});

const url = process.env.FRIEND_GOAL_TEST_DATABASE_URL;

describe.skipIf(!url)("goalReferees, on postgres", () => {
  const client = url ? postgres(url, { prepare: false, max: 2, onnotice: () => undefined }) : null;
  const db = client ? drizzle(client) : (null as never);
  const me = randomUUID();
  const ids: string[] = [];
  const ON = { FRIEND_REQUESTS_OPEN: "on" };
  const friend = () => {
    const id = randomUUID();
    ids.push(id);
    return id;
  };
  const share = (from: string, to: string, accepted: boolean, element = true) =>
    db.execute(sql`INSERT INTO friend_share (user_id, member_id, accepted, share_element, share_birthday, share_match)
                   VALUES (${from}, ${to}, ${accepted}, ${element}, true, true)`);
  const link = (from: string, to: string) =>
    db.execute(sql`INSERT INTO member_with_friend (id, user_id, create_at, update_at, name, dob, time, is_remember_time, gender, place_name, is_member, member_id, is_notify)
                   VALUES (${randomUUID()}, ${from}, '', '', 'x', '1990-01-01', '', false, null, '', true, ${to}, false)`);

  let both = "", oneSided = "", noElement = "", linked = "", linkedNoElement = "", declined = "", blocked = "", unasked = "";
  beforeAll(async () => {
    both = friend(); await share(me, both, true); await share(both, me, true);
    oneSided = friend(); await share(me, oneSided, true);
    noElement = friend(); await share(me, noElement, true); await share(noElement, me, true, false);
    linked = friend(); await link(me, linked);
    linkedNoElement = friend(); await link(linkedNoElement, me); await share(linkedNoElement, me, true, false);
    declined = friend(); await link(me, declined); await share(declined, me, false);
    blocked = friend(); await share(me, blocked, true); await share(blocked, me, true);
    await db.execute(sql`INSERT INTO friend_block (user_id, member_id) VALUES (${blocked}, ${me})`);
    unasked = friend();
  });
  afterAll(async () => {
    if (!client) return;
    for (const id of [me, ...ids]) {
      await db.execute(sql`DELETE FROM friend_share WHERE user_id = ${id} OR member_id = ${id}`);
      await db.execute(sql`DELETE FROM friend_block WHERE user_id = ${id} OR member_id = ${id}`);
      await db.execute(sql`DELETE FROM member_with_friend WHERE user_id = ${id} OR member_id = ${id}`);
    }
    await client.end();
  });

  test("closed: every invitee counts, as before", async () => {
    expect(await goalReferees(db, me, ids, {})).toEqual(ids);
    expect(await goalReferees(db, me, ids, { FRIEND_REQUESTS_OPEN: "someone-else" })).toEqual(ids);
  });
  test("both must accept, and an unasked pair does not count", async () => {
    const got = await goalReferees(db, me, ids, ON);
    expect(got).toContain(both);
    expect(got).not.toContain(oneSided);
    expect(got).not.toContain(unasked);
  });
  test("element not shared: a friend who turned it off does not count", async () => {
    const got = await goalReferees(db, me, ids, ON);
    expect(got).not.toContain(noElement);
    expect(got).not.toContain(linkedNoElement);
  });
  test("linked before requests: still friends and counts, either way round", async () => {
    expect(await goalReferees(db, me, ids, ON)).toContain(linked);
  });
  test("declined or blocked: does not count", async () => {
    const got = await goalReferees(db, me, ids, ON);
    expect(got).not.toContain(declined);
    expect(got).not.toContain(blocked);
  });
  test("exactly the two friends count", async () => {
    expect(await goalReferees(db, me, ids, ON)).toEqual([both, linked]);
  });
});
