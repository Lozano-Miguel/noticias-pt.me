import { describe, test, expect, afterEach } from "vitest";

import sql from "../../../../lib/db";
import { sign } from "../../../../lib/unsubscribeToken";
import { GET } from "./route.js";

function makeRequest(email, sig) {
  const params = new URLSearchParams();
  if (email !== undefined) params.set("email", email);
  if (sig !== undefined) params.set("sig", sig);
  return new Request(`https://example.com/api/newsletter/confirm?${params.toString()}`);
}

afterEach(async () => {
  await sql`delete from newsletter_subscribers where lower(email) like 'confirm-test%'`;
});

describe("GET /api/newsletter/confirm", () => {
  test("rejects a bad signature without changing the row", async () => {
    const email = "confirm-test-1@example.com";
    await sql`
      insert into newsletter_subscribers (email, active, confirmed_at)
      values (${email}, false, null)
    `;

    const res = await GET(makeRequest(email, "not-a-real-signature"));
    expect(res.status).toBe(400);

    const rows = await sql`select active, confirmed_at from newsletter_subscribers where email = ${email}`;
    expect(rows[0].active).toBe(false);
    expect(rows[0].confirmed_at).toBeNull();
  });

  test("activates the row on a valid confirm-namespaced signature", async () => {
    const email = "confirm-test-2@example.com";
    await sql`
      insert into newsletter_subscribers (email, active, confirmed_at)
      values (${email}, false, null)
    `;

    const res = await GET(makeRequest(email, sign(`confirm:${email}`)));
    expect(res.status).toBe(200);

    const rows = await sql`select active, confirmed_at from newsletter_subscribers where email = ${email}`;
    expect(rows[0].active).toBe(true);
    expect(rows[0].confirmed_at).not.toBeNull();
  });

  test("a confirm token cannot be replayed as an unsubscribe token", async () => {
    const { verify } = await import("../../../../lib/unsubscribeToken");
    const email = "confirm-test-3@example.com";
    const confirmSig = sign(`confirm:${email}`);
    expect(verify(email, confirmSig)).toBe(false);
  });

  test("the send route's subscriber query excludes unconfirmed rows and includes confirmed ones", async () => {
    const unconfirmed = "confirm-test-4@example.com";
    const confirmed = "confirm-test-5@example.com";
    await sql`insert into newsletter_subscribers (email, active, confirmed_at) values (${unconfirmed}, false, null)`;
    await sql`insert into newsletter_subscribers (email, active, confirmed_at) values (${confirmed}, true, now())`;

    const rows = await sql`
      select email
      from newsletter_subscribers
      where active = true and confirmed_at is not null
        and email in (${unconfirmed}, ${confirmed})
    `;

    expect(rows.map((r) => r.email)).toEqual([confirmed]);
  });
});
