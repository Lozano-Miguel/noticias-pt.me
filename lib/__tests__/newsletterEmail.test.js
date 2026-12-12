import { describe, test, expect, beforeEach, afterEach } from "vitest";

import {
  buildEmailHTML,
  NEWSLETTER_FROM,
  newsletterSubject,
} from "../newsletterEmail.js";
import { verify } from "../unsubscribeToken.js";

const DATE = "sexta-feira, 12 de dezembro";
const summary = (points) => ({ points });

describe("buildEmailHTML", () => {
  const originalSecret = process.env.UNSUBSCRIBE_SECRET;

  beforeEach(() => {
    process.env.UNSUBSCRIBE_SECRET = "test-secret-value";
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.UNSUBSCRIBE_SECRET;
    else process.env.UNSUBSCRIBE_SECRET = originalSecret;
  });

  test("includes a signed unsubscribe link that verify() accepts", () => {
    const email = "reader@example.com";
    const html = buildEmailHTML(summary([{ text: "Ponto um", url: null }]), {
      dateLabel: DATE,
      unsubscribeEmail: email,
    });

    const match = html.match(/unsubscribe\?email=([^&"]+)&sig=([^"&]+)/);
    expect(match).not.toBeNull();

    const [, encodedEmail, sig] = match;
    expect(decodeURIComponent(encodedEmail)).toBe(email);
    expect(verify(email, sig)).toBe(true);
  });

  test("preview mode needs no email or secret and contains no working unsubscribe link", () => {
    delete process.env.UNSUBSCRIBE_SECRET;

    const html = buildEmailHTML(summary([{ text: "Ponto um", url: null }]), {
      dateLabel: DATE,
      preview: true,
    });

    expect(html).not.toContain("unsubscribe?email=");
    expect(html).not.toContain("sig=");
    expect(html).toContain("Remover da newsletter");
  });

  test("preview mode opens links in a new tab instead of inside the iframe", () => {
    const html = buildEmailHTML(summary([{ text: "Ponto", url: "https://example.com/a" }]), {
      dateLabel: DATE,
      preview: true,
    });

    expect(html).toContain('<base target="_blank">');
  });

  test.each([
    ["sent", { unsubscribeEmail: "reader@example.com" }],
    ["preview", { preview: true }],
  ])("%s email invites forwarded readers to subscribe", (_mode, options) => {
    const html = buildEmailHTML(summary([{ text: "Ponto", url: null }]), {
      dateLabel: DATE,
      ...options,
    });

    expect(html).toContain("Alguém te reencaminhou este email?");
    expect(html).toContain('href="https://noticias-pt.me/newsletter"');
  });

  test("escapes point text so AI output can't inject HTML", () => {
    const html = buildEmailHTML(summary([{ text: "<script>x</script>", url: null }]), {
      dateLabel: DATE,
      preview: true,
    });

    expect(html).not.toContain("<script>x</script>");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
  });

  test("renders at most the first 5 points", () => {
    const points = Array.from({ length: 7 }, (_, i) => ({ text: `Ponto-${i + 1}`, url: null }));
    const html = buildEmailHTML(summary(points), { dateLabel: DATE, preview: true });

    expect(html).toContain("Ponto-5");
    expect(html).not.toContain("Ponto-6");
    expect(html).not.toContain("Ponto-7");
  });

  test("uses inline styles only, since Gmail strips <style> blocks", () => {
    const html = buildEmailHTML(summary([{ text: "Ponto", url: null }]), {
      dateLabel: DATE,
      unsubscribeEmail: "reader@example.com",
    });

    expect(html).not.toContain("<style");
  });
});

describe("newsletter envelope", () => {
  test("keeps the existing sender and subject format", () => {
    expect(NEWSLETTER_FROM).toBe("Notícias PT <resumo@noticias-pt.me>");
    expect(newsletterSubject(DATE)).toBe(`Resumo do Dia — ${DATE}`);
  });
});
