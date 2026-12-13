import { describe, test, expect } from "vitest";
import { outletName, OUTLET_HOSTS } from "../outlets.js";
import { SOURCE_NAMES } from "../sources.js";

describe("outletName", () => {
  test("uses the longest matching host suffix", () => {
    expect(outletName("https://eco.sapo.pt/2026/12/11/x/")).toBe("ECO Sapo");
    expect(outletName("https://sapo.pt/artigo/x")).toBe("SAPO");
    expect(outletName("https://desporto.sapo.pt/futebol/x")).toBe("SAPO");
  });

  test("ignores www and subdomains of known outlets", () => {
    expect(outletName("https://www.publico.pt/2026/12/11/x")).toBe("Público");
    expect(outletName("https://www.rtp.pt/noticias/pais/x")).toBe("RTP Notícias");
  });

  test("does not match a host that only ends with the same letters", () => {
    // "notrtp.pt" must not be taken for "rtp.pt".
    expect(outletName("https://notrtp.pt/x")).toBe("notrtp.pt");
  });

  test("falls back to the bare hostname for unknown outlets", () => {
    expect(outletName("https://www.exemplo.pt/a")).toBe("exemplo.pt");
  });

  test("returns null for missing or invalid URLs", () => {
    expect(outletName("not a url")).toBe(null);
    expect(outletName("")).toBe(null);
    expect(outletName(null)).toBe(null);
    expect(outletName(undefined)).toBe(null);
  });

  test("knows every outlet the site ingests, so a new source can't be forgotten here", () => {
    const known = Object.values(OUTLET_HOSTS);
    for (const name of [...SOURCE_NAMES, "ECO Sapo"]) {
      expect(known).toContain(name);
    }
  });
});
