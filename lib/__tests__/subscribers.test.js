import { describe, test, expect, afterEach } from "vitest";

import sql from "../db";
import { getSubscriberCount, subscriberCountLabel } from "../subscribers.js";

describe("subscriberCountLabel", () => {
  test("invites the first subscriber when there are none", () => {
    expect(subscriberCountLabel(0)).toBe("Sê o primeiro a subscrever.");
  });

  test("uses the singular for exactly one subscriber", () => {
    expect(subscriberCountLabel(1)).toBe("Junta-te ao primeiro subscritor.");
  });

  test("shows the count for several subscribers", () => {
    expect(subscriberCountLabel(27)).toBe("Faz parte dos 27 subscritores.");
  });
});

// Integration test against the real local Postgres (same setup as
// summarize.test.js): the public count must use exactly the rule the 8am
// send job uses, so it never shows people who don't actually get the email.
describe("getSubscriberCount", () => {
  afterEach(async () => {
    await sql`delete from newsletter_subscribers where email like 'count-test-%'`;
  });

  test("counts only rows that are both active and confirmed", async () => {
    const before = await getSubscriberCount();

    await sql`
      insert into newsletter_subscribers (email, active, confirmed_at) values
        ('count-test-confirmed@example.com', true, now()),
        ('count-test-unconfirmed@example.com', true, null),
        ('count-test-inactive@example.com', false, now())
    `;

    expect(await getSubscriberCount()).toBe(before + 1);
  });
});
