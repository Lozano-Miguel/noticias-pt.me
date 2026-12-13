import { describe, test, expect } from "vitest";
import { extractNames, findTopStory, computeEditionStats } from "../headlineStats.js";

const at = (hhmm) => new Date(`2026-12-11T${hhmm}:00Z`);
const h = (title, source, hhmm) => ({ title, source, url: `https://example.com/${source}/${hhmm}`, ts: at(hhmm) });

// Story A: one event, four outlets, worded differently, accents optional.
const storyA = [
  h("Parlamento aprova Orçamento do Estado para 2027", "Público", "10:00"),
  h("Orcamento do Estado aprovado no Parlamento", "Observador", "10:05"),
  h("OE2027: Parlamento aprova orçamento na votação final", "RTP Notícias", "10:10"),
  h("Parlamento dá luz verde ao Orçamento do Estado", "ECO Sapo", "10:20"),
  h("Orçamento do Estado para 2027 aprovado pelo Parlamento", "Público", "11:00"), // same outlet again
];
// Story B: two outlets only.
const storyB = [
  h("Benfica vence Sporting no dérbi de Lisboa", "Record", "09:00"),
  h("Dérbi: Benfica derrota Sporting em Lisboa", "Correio da Manhã", "09:30"),
];
const noise = [
  h("Chuva forte deixa distritos em aviso amarelo", "RTP Notícias", "08:10"),
  h("Inflação abranda em novembro, diz o INE", "Jornal de Negócios", "08:20"),
  h("Greve dos médicos marcada para janeiro", "Renascença", "08:30"),
  h("Novo hospital abre em Braga", "SAPO", "08:40"),
  h("Preço dos combustíveis desce na segunda-feira", "Notícias ao Minuto", "08:50"),
];
const fixture = [...noise, ...storyB, ...storyA];

describe("findTopStory", () => {
  test("picks the story the most distinct outlets covered, one entry per outlet in time order", () => {
    const top = findTopStory(fixture);
    // the most representative wording (shares the most with the others), not merely the oldest
    expect(top.title).toBe("Orçamento do Estado para 2027 aprovado pelo Parlamento");
    expect(top.sources).toEqual([
      { source: "Público", url: "https://example.com/Público/10:00" },
      { source: "Observador", url: "https://example.com/Observador/10:05" },
      { source: "RTP Notícias", url: "https://example.com/RTP Notícias/10:10" },
      { source: "ECO Sapo", url: "https://example.com/ECO Sapo/10:20" },
    ]);
  });

  test("trims whitespace some feeds leave around article URLs", () => {
    const padded = storyA.map((item) => ({ ...item, url: `\n    ${item.url}  ` }));
    for (const { url } of findTopStory(padded).sources) expect(url).toBe(url.trim());
  });

  test("returns null when no story reaches three outlets", () => {
    expect(findTopStory([...noise, ...storyB])).toBe(null);
    expect(findTopStory([])).toBe(null);
  });

  test("does not merge unrelated headlines into the top story", () => {
    const urls = findTopStory(fixture).sources.map((s) => s.url);
    for (const n of [...noise, ...storyB]) expect(urls).not.toContain(n.url);
  });

  test("stays fast at five times today's daily volume", () => {
    // Deterministic pseudo-random headlines with a skewed vocabulary, like real news.
    let seed = 42;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const vocab = Array.from({ length: 6000 }, (_, i) => `palavra${i.toString(36)}x`);
    const sources = ["Público", "Observador", "RTP Notícias", "SAPO", "Record", "ECO Sapo", "Renascença"];
    const big = Array.from({ length: 12000 }, (_, i) => ({
      title: Array.from({ length: 9 }, () => vocab[Math.floor(vocab.length * rand() ** 3)]).join(" "),
      source: sources[i % sources.length],
      url: `https://example.com/${i}`,
      ts: new Date(Date.UTC(2026, 11, 11, 0, 0, i)),
    }));
    const started = Date.now();
    findTopStory(big);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

// Real headlines from 11–12 Dec 2026. "Pelo menos N mortos" is a stock
// phrase: it once chained a Nigeria attack (the oldest headline) into the
// Serbia explosion story, so the page showed the Nigeria title with links
// to Serbia coverage.
const hx = (title, source, iso) => ({ title, source, url: `https://example.com/${encodeURIComponent(title)}`, ts: new Date(`${iso}:00Z`) });
const serbiaDay = [
  hx("Pelo menos 20 mortos em ataque russo a autocarro no sudeste da Ucrânia", "Notícias ao Minuto", "2026-12-11T15:26"),
  hx("Pelo menos 142 mortos em ataques a aldeias no centro da Nigéria", "Notícias ao Minuto", "2026-12-11T18:03"),
  hx("Pelo menos 32 mortos em ataque da coligação saudita a prisão no Iémen", "Notícias ao Minuto", "2026-12-11T23:49"),
  hx("Várias explosões violentas junto a fábrica de explosivos na Sérvia", "Notícias ao Minuto", "2026-12-12T06:23"),
  hx("Acidente em fábrica de explosivos na Sérvia: Há n.º \"elevado\" de feridos", "Notícias ao Minuto", "2026-12-12T06:49"),
  hx("Explosão em fábrica de explosivos na Sérvia faz mais de 1.600 feridos e vários mortos", "RTP Notícias", "2026-12-12T07:43"),
  hx("AO MINUTO: Mais de 1.770 feridos na Sérvia; \"Impressionante explosão\"", "Notícias ao Minuto", "2026-12-12T08:36"),
  hx("Onze mortos e 1.600 feridos em explosão de fábrica na Sérvia", "ECO Sapo", "2026-12-12T10:49"),
  hx("Comissão Europeia oferece ajuda à Sérvia após explosões em fábrica", "Notícias ao Minuto", "2026-12-12T11:03"),
  hx("Explosão em fábrica na Sérvia faz 11 mortos e quase 1.800 feridos. Cidade evacuada", "Jornal de Negócios", "2026-12-12T12:05"),
  hx("Explosões numa fábrica da indústria de defesa da Sérvia fazem pelo menos mil feridos e um morto", "SAPO", "2026-12-12T12:13"),
  hx("13h. Contabilizados pelo menos 7 mortos na Sérvia", "Observador", "2026-12-12T13:16"),
  hx("Pelo menos 25 mortos em confrontos em Moçambique", "Notícias ao Minuto", "2026-12-12T13:34"),
  hx("Sérvia decreta luto nacional de três dias após explosão em fábrica de explosivos", "Correio da Manhã", "2026-12-12T17:19"),
];

describe("findTopStory on a real day with several deadly events", () => {
  test("never mixes another event's headline into the story, as title or as a link", () => {
    const top = findTopStory(serbiaDay);
    const serbiaUrls = new Set(serbiaDay.filter((x) => x.title.includes("Sérvia")).map((x) => x.url));
    expect(top.title).toContain("Sérvia");
    for (const { url } of top.sources) expect(serbiaUrls.has(url)).toBe(true);
    expect(top.sources.length).toBeGreaterThanOrEqual(5);
  });
});

// Production, 11 Dec 2026: "primeiro-ministro" counted as two keywords
// ("primeiro" + "ministro"), which alone passed the "shares 2 keywords" test,
// so an Observador piece about TAP/Lufthansa was listed under the new Israeli
// prime minister story.
describe("findTopStory with hyphenated words", () => {
  const pmDay = [
    hx("Parece que o senhor primeiro-ministro negocia pela Lufthansa", "Observador", "2026-12-10T09:00"),
    hx("Primeiro-ministro de Israel e a Lufthansa", "SAPO", "2026-12-10T09:45"),
    hx("Gadi Eisenkot é o novo primeiro-ministro de Israel", "Correio da Manhã", "2026-12-10T10:00"),
    hx("Gadi Eisenkot é o novo primeiro-ministro de Israel", "ECO Sapo", "2026-12-10T10:05"),
    hx("Eisenkot eleito primeiro-ministro de Israel", "Jornal de Negócios", "2026-12-10T10:10"),
  ];

  test("sharing one hyphenated word doesn't put a headline into the story", () => {
    const outlets = findTopStory(pmDay).sources.map((s) => s.source);
    expect(outlets).not.toContain("Observador");
    expect(outlets).toEqual(expect.arrayContaining(["Correio da Manhã", "ECO Sapo", "Jornal de Negócios"]));
  });

  test("drops a bulletin time prefix like Observador's \"6h.\" from the title", () => {
    const top = findTopStory([
      hx("6h. Eisenkot é o novo Primeiro-Ministro de Israel", "Observador", "2026-12-10T06:00"),
      hx("Eisenkot é o novo Primeiro-Ministro de Israel", "Correio da Manhã", "2026-12-10T07:00"),
      hx("Eisenkot é o novo Primeiro-Ministro de Israel", "ECO Sapo", "2026-12-10T07:30"),
    ]);
    expect(top.title).toBe("Eisenkot é o novo Primeiro-Ministro de Israel");
  });
});

describe("computeEditionStats", () => {
  test("counts headlines and outlets and bundles the story and names", () => {
    const stats = computeEditionStats(fixture);
    expect(stats.articleCount).toBe(12);
    expect(stats.sourceCount).toBe(10);
    expect(stats.topStory.sources).toHaveLength(4);
    expect(stats.names[0]).toEqual({ name: "Parlamento", count: 5 });
  });

  test("handles a day with no headlines", () => {
    expect(computeEditionStats([])).toEqual({ articleCount: 0, sourceCount: 0, topStory: null, names: [] });
  });
});

describe("extractNames", () => {
  test("counts a name that starts a title when it also appears mid-title elsewhere", () => {
    expect(extractNames(["Montenegro anuncia plano", "Reunião com Montenegro adiada"])).toEqual([
      { name: "Montenegro", count: 2 },
    ]);
  });

  test("does not count an ordinary first word", () => {
    expect(extractNames(["Chuva forte em Lisboa"])).toEqual([{ name: "Lisboa", count: 1 }]);
  });

  test("counts acronyms even at the start of a title", () => {
    expect(extractNames(["PSD propõe greve no SNS"])).toEqual([
      { name: "PSD", count: 1 },
      { name: "SNS", count: 1 },
    ]);
  });

  test("treats the word after a colon like a first word and drops stoplisted words", () => {
    expect(extractNames(["Vídeo: Portugal vence em Paris"])).toEqual([{ name: "Paris", count: 1 }]);
  });

  test("strips surrounding punctuation and quotes", () => {
    expect(extractNames(["Marcelo diz «Não» a Ventura, outra vez"])).toEqual([{ name: "Ventura", count: 1 }]);
  });

  test("counts a name once per title", () => {
    expect(extractNames(["Benfica e Benfica"])).toEqual([{ name: "Benfica", count: 1 }]);
  });

  test("keeps accents and sorts by count, then alphabetically", () => {
    expect(extractNames(["A Orçamento B", "C Orçamento D", "E Ávila F", "G Braga H"]).map((n) => n.name)).toEqual([
      "Orçamento",
      "Ávila",
      "Braga",
    ]);
  });

  test("returns at most `limit` names", () => {
    const letters = (i) => String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
    const titles = Array.from({ length: 60 }, (_, i) => `x Nome${letters(i)} y`); // "Nomeaa", "Nomeab", …
    expect(extractNames(titles)).toHaveLength(50);
    expect(extractNames(titles, 5)).toHaveLength(5);
  });

  test("keeps consecutive capitalised words together as one name", () => {
    expect(extractNames(["Greve na Santa Casa", "Visita oficial a Cabo Verde", "Vitória do FC Porto"])).toEqual([
      { name: "Cabo Verde", count: 1 },
      { name: "FC Porto", count: 1 },
      { name: "Santa Casa", count: 1 },
    ]);
  });

  test("a full name at the start of a title counts, a lone ordinary first word doesn't", () => {
    expect(extractNames(["Luís Montenegro anuncia plano", "Governo cai"])).toEqual([
      { name: "Luís Montenegro", count: 1 },
    ]);
  });

  test("punctuation ends a name, and over-long capitalised runs are dropped", () => {
    expect(extractNames(["Reunião com Montenegro, Seguro e Ventura"]).map((n) => n.name)).toEqual([
      "Montenegro",
      "Seguro",
      "Ventura",
    ]);
    expect(extractNames(["x GOVERNO APROVA NOVO PLANO y"])).toEqual([]);
  });

  test("leaves out institutions that are in the news every day", () => {
    expect(
      extractNames([
        "Reunião do Governo com Montenegro",
        "Novo Presidente da Câmara toma posse",
        "Contas do Estado sob escrutínio do Ministério",
      ]).map((n) => n.name),
    ).toEqual(["Montenegro"]);
  });

  test("ignores empty or missing titles", () => {
    expect(extractNames(["", null, undefined, "Greve em Coimbra"])).toEqual([{ name: "Coimbra", count: 1 }]);
  });
});
