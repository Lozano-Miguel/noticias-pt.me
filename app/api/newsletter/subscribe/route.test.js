import { describe, test, expect, afterEach, beforeEach, vi } from "vitest";

const emailsSend = vi.fn(async () => ({ error: null }));
vi.mock("resend", () => ({
  Resend: vi.fn().mockImplementation(function Resend() {
    return { emails: { send: (...args) => emailsSend(...args) } };
  }),
}));

import sql from "../../../../lib/db";
import { verify } from "../../../../lib/unsubscribeToken";
import { POST } from "./route.js";

function makeRequest(email, ip) {
  return new Request("https://example.com/api/newsletter/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Real-IP": ip },
    body: JSON.stringify({ email }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  emailsSend.mockResolvedValue({ error: null });
});

afterEach(async () => {
  await sql`delete from newsletter_subscribers where lower(email) like 'ratelimit-test%' or lower(email) like 'normalize-test%' or lower(email) like 'optin-test%'`;
});

describe("POST /api/newsletter/subscribe", () => {
  test("normalizes mixed-case email to lowercase, trimmed, as a single row", async () => {
    await POST(makeRequest("  Normalize-Test@Example.com  ", "1.1.1.1"));
    await POST(makeRequest("normalize-test@example.com", "1.1.1.2"));

    const rows = await sql`
      select email from newsletter_subscribers where lower(trim(email)) = 'normalize-test@example.com'
    `;
    expect(rows.length).toBe(1);
    expect(rows[0].email).toBe("normalize-test@example.com");
  });

  test("blocks the 4th subscribe request from the same IP within an hour", async () => {
    const ip = "2.2.2.2";
    const res1 = await POST(makeRequest("ratelimit-test-1@example.com", ip));
    const res2 = await POST(makeRequest("ratelimit-test-2@example.com", ip));
    const res3 = await POST(makeRequest("ratelimit-test-3@example.com", ip));
    const res4 = await POST(makeRequest("ratelimit-test-4@example.com", ip));

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(res3.status).toBe(200);
    expect(res4.status).toBe(429);
  });

  test("inserts the row inactive/unconfirmed and sends a confirmation email with a valid signed link", async () => {
    const email = "optin-test-1@example.com";
    await POST(makeRequest(email, "3.3.3.1"));

    const rows = await sql`select active, confirmed_at from newsletter_subscribers where email = ${email}`;
    expect(rows[0].active).toBe(false);
    expect(rows[0].confirmed_at).toBeNull();

    expect(emailsSend).toHaveBeenCalledTimes(1);
    const [{ html }] = emailsSend.mock.calls[0];
    const match = html.match(/confirm\?email=([^&"]+)&sig=([^"&]+)/);
    expect(match).not.toBeNull();
    const [, encodedEmail, sig] = match;
    expect(decodeURIComponent(encodedEmail)).toBe(email);
    expect(verify(`confirm:${email}`, sig)).toBe(true);
  });

  test("resubscribing an existing row does not reactivate it (blocks scripted reactivation)", async () => {
    const email = "optin-test-2@example.com";
    await sql`
      insert into newsletter_subscribers (email, active, confirmed_at)
      values (${email}, false, null)
      on conflict (email) do nothing
    `;
    await sql`update newsletter_subscribers set active = false, confirmed_at = null where email = ${email}`;

    await POST(makeRequest(email, "3.3.3.2"));

    const rows = await sql`select active, confirmed_at from newsletter_subscribers where email = ${email}`;
    expect(rows[0].active).toBe(false);
    expect(rows[0].confirmed_at).toBeNull();
  });
});
