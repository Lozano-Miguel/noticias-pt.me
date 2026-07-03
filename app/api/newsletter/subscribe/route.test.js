import { describe, test, expect, afterEach } from "vitest";

import sql from "../../../../lib/db";
import { POST } from "./route.js";

function makeRequest(email, ip) {
  return new Request("https://example.com/api/newsletter/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Real-IP": ip },
    body: JSON.stringify({ email }),
  });
}

afterEach(async () => {
  await sql`delete from newsletter_subscribers where lower(email) like 'ratelimit-test%' or lower(email) like 'normalize-test%'`;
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
});
