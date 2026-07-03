import { describe, test, expect, beforeAll, afterAll } from "vitest";

import sql from "../../../../lib/db";
import { sign } from "../../../../lib/unsubscribeToken";
import { GET, POST } from "./route.js";

const email = "unsubscribe-test@example.com";

beforeAll(async () => {
  await sql`
    insert into newsletter_subscribers (email, active)
    values (${email}, true)
    on conflict (email) do update set active = true
  `;
});

afterAll(async () => {
  await sql`delete from newsletter_subscribers where email = ${email}`;
});

describe("GET /api/newsletter/unsubscribe", () => {
  test("rejects a missing signature with 400 and leaves the row untouched", async () => {
    const request = new Request(
      `https://example.com/api/newsletter/unsubscribe?email=${encodeURIComponent(email)}`,
    );
    const res = await GET(request);
    expect(res.status).toBe(400);

    const [row] = await sql`select active from newsletter_subscribers where email = ${email}`;
    expect(row.active).toBe(true);
  });

  test("rejects a tampered signature with 400 and leaves the row untouched", async () => {
    const badSig = sign(email).slice(0, -1) + "0";
    const request = new Request(
      `https://example.com/api/newsletter/unsubscribe?email=${encodeURIComponent(email)}&sig=${badSig}`,
    );
    const res = await GET(request);
    expect(res.status).toBe(400);

    const [row] = await sql`select active from newsletter_subscribers where email = ${email}`;
    expect(row.active).toBe(true);
  });

  test("accepts a valid signature, renders confirmation, and does not deactivate yet", async () => {
    const sig = sign(email);
    const request = new Request(
      `https://example.com/api/newsletter/unsubscribe?email=${encodeURIComponent(email)}&sig=${sig}`,
    );
    const res = await GET(request);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(sig);

    const [row] = await sql`select active from newsletter_subscribers where email = ${email}`;
    expect(row.active).toBe(true);
  });
});

describe("POST /api/newsletter/unsubscribe", () => {
  test("rejects an invalid signature with 400 and leaves the row untouched", async () => {
    const form = new FormData();
    form.set("email", email);
    form.set("sig", "not-a-real-signature");
    const request = new Request("https://example.com/api/newsletter/unsubscribe", {
      method: "POST",
      body: form,
    });
    const res = await POST(request);
    expect(res.status).toBe(400);

    const [row] = await sql`select active from newsletter_subscribers where email = ${email}`;
    expect(row.active).toBe(true);
  });

  test("deactivates the subscriber given a valid signature", async () => {
    const sig = sign(email);
    const form = new FormData();
    form.set("email", email);
    form.set("sig", sig);
    const request = new Request("https://example.com/api/newsletter/unsubscribe", {
      method: "POST",
      body: form,
    });
    const res = await POST(request);
    expect(res.status).toBe(200);

    const [row] = await sql`select active from newsletter_subscribers where email = ${email}`;
    expect(row.active).toBe(false);
  });
});
