// Numbers for one edition of the arquivo, computed once in the background
// (lib/editions.js) from that edition's headlines. Pure functions: no DB.

// Capitalised words that are always around and say nothing about the day.
// Compared in lowercase. Tune against real headlines, not by guesswork.
export const NAME_STOPLIST = new Set([
  // the country itself and generic words
  "portugal", "português", "portuguesa", "portugueses", "portuguesas", "não", "sim",
  // institutions in the news every day: on real headlines "Governo" was the
  // top name most days, which tells a reader nothing about that day
  "governo", "presidente", "câmara", "estado", "ministério",
  // weekdays and months
  "segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo",
  "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
  "agosto", "setembro", "outubro", "novembro", "dezembro",
  // function words some outlets capitalise
  "dos", "das", "nos", "nas", "uma", "com", "por", "para", "que", "mais", "como", "após", "sobre", "entre",
  // section labels and formats
  "vídeo", "vídeos", "foto", "fotos", "fotogaleria", "galeria", "exclusivo", "opinião", "direto",
  "entrevista", "reportagem", "análise", "crónica", "podcast", "última", "hora",
]);

const EDGE_PUNCTUATION = /^[«»"'“”‘’()[\],;:.!?…]+|[«»"'“”‘’()[\],;:.!?…]+$/gu;
const LEADING_PUNCTUATION = /^[«»"'“”‘’([]/u;
const TRAILING_PUNCTUATION = /[«»"'“”‘’)\],;:.!?…]$/u;
const NAME_RE = /^\p{Lu}[\p{L}\p{M}'’-]{2,}$/u;
const ACRONYM_RE = /^\p{Lu}{2,}$/u;
const CLAUSE_BREAK_TOKENS = new Set(["—", "–", "-", "|"]);
// Longer capitalised runs are shouting ("GOVERNO APROVA NOVO PLANO"), not names.
const MAX_NAME_WORDS = 3;

const looksLikeName = (word) => NAME_RE.test(word) || ACRONYM_RE.test(word);
const isStopword = (word) => NAME_STOPLIST.has(word.toLowerCase());

// Each title → [{ name, initial, multiWord }]. Consecutive capitalised words
// form one name ("Cabo Verde", "FC Porto", "Luís Montenegro"): counted as
// single words they split into noise ("Cabo", "FC", "Luís"). Punctuation
// ends a name. `initial` means it starts a title or a clause ("Vídeo:
// Chuva…"), so its capital letter alone proves nothing.
//
// The length check runs on the whole capitalised run *before* stopwords
// split it, so a shouted "GOVERNO APROVA NOVO PLANO" can't shrink into a
// 3-word "name". Stopwords then split what's left ("Presidente Marcelo" →
// "Marcelo"); a piece that doesn't start the run isn't title-initial.
function nameRuns(title) {
  const tokens = String(title ?? "").split(/\s+/).filter(Boolean);
  const runs = [];
  let run = null;
  const close = () => {
    if (run && run.words.length <= MAX_NAME_WORDS) {
      let piece = [];
      let pieceInitial = run.initial;
      const flush = () => {
        if (piece.length) runs.push({ name: piece.join(" "), initial: pieceInitial, multiWord: piece.length > 1 });
        piece = [];
        pieceInitial = false;
      };
      for (const word of run.words) {
        if (isStopword(word)) flush();
        else piece.push(word);
      }
      flush();
    }
    run = null;
  };

  tokens.forEach((raw, i) => {
    const prev = tokens[i - 1];
    const initial = i === 0 || /[:.?!]$/.test(prev) || CLAUSE_BREAK_TOKENS.has(prev);
    const word = raw.replace(EDGE_PUNCTUATION, "");
    if (!looksLikeName(word)) return close();
    if (LEADING_PUNCTUATION.test(raw)) close();
    if (!run) run = { words: [], initial };
    run.words.push(word);
    if (TRAILING_PUNCTUATION.test(raw)) close();
  });
  close();
  return runs;
}

const byCountThenName = (a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt");

// Portuguese headlines often *start* with their subject ("Montenegro
// anuncia…"), so skipping every first word would lose the day's biggest
// names. Instead, a name that starts a title or clause counts only if the
// same name appears capitalised mid-title somewhere else that day (proof
// it's a name), or if it's several capitalised words ("Luís Montenegro"),
// or an acronym (PSD, SNS).
export function extractNames(titles, limit = 50) {
  const perTitle = (titles ?? []).map(nameRuns);

  const knownNames = new Set();
  for (const runs of perTitle) {
    for (const { name, initial } of runs) if (!initial) knownNames.add(name);
  }

  const counts = new Map();
  for (const runs of perTitle) {
    const seen = new Set();
    for (const { name, initial, multiWord } of runs) {
      if (initial && !multiWord && !knownNames.has(name) && !ACRONYM_RE.test(name)) continue;
      seen.add(name);
    }
    for (const name of seen) counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort(byCountThenName)
    .slice(0, limit);
}

// --- A notícia do dia -------------------------------------------------------
// Groups headlines from different outlets that tell the same story, and picks
// the story the most outlets ran. Tuned on real headlines; change the
// constants, not the shape, when it misbehaves.
export const KEYWORD_MIN_LENGTH = 4;
// Keywords in more than this share of the day's headlines are too generic to
// tie two headlines together ("governo" on a busy day)...
export const MAX_KEYWORD_SHARE = 0.05;
// ...but never cap below this many headlines, or small inputs ignore everything.
export const KEYWORD_SHARE_FLOOR = 10;
export const LINK_MIN_SHARED = 2;
export const LINK_MIN_JACCARD = 0.25;
export const MIN_SOURCES = 3;
export const MAX_PAIRWISE_CLUSTER = 150;

const STORY_STOPWORDS = new Set([
  // "pelo menos N mortos" is a stock phrase: without "menos" here it tied
  // unrelated tragedies together (a Nigeria attack into a Serbia explosion).
  "menos",
  "para", "como", "mais", "pelo", "pela", "pelos", "pelas", "este", "esta", "estes", "estas",
  "esse", "essa", "isso", "isto", "entre", "quando", "sobre", "apos", "numa", "foram", "ainda",
  "depois", "tambem", "pode", "podem", "dizem", "disse", "contra", "desde", "onde", "qual", "quem",
  "sera", "seja", "sido", "teve", "todos", "todas", "muito", "outro", "outra", "anos", "dias",
  "hoje", "ontem", "amanha", "agora", "durante", "estar", "deve", "devem", "fazer", "porque",
]);

function keywords(title) {
  const words = String(title ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    // A hyphenated word is one keyword: split, "primeiro-ministro" became two
    // and alone passed the "shares 2 keywords" test (production, 11 Dec 2026).
    .replace(/([a-z0-9])-(?=[a-z0-9])/g, "$1")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w.length >= KEYWORD_MIN_LENGTH && !STORY_STOPWORDS.has(w));
  return [...new Set(words)];
}

function sharedCount(a, b) {
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let shared = 0;
  for (const w of small) if (large.has(w)) shared += 1;
  return shared;
}

function jaccard(a, b) {
  const shared = sharedCount(a, b);
  return shared / (a.size + b.size - shared);
}

const time = (ts) => new Date(ts).getTime();

export function findTopStory(headlines) {
  const items = headlines ?? [];
  const n = items.length;
  if (n === 0) return null;

  const kw = items.map((item) => keywords(item.title));
  const kwSets = kw.map((list) => new Set(list));
  const postings = new Map();
  kw.forEach((list, i) => {
    for (const w of list) {
      if (!postings.has(w)) postings.set(w, []);
      postings.get(w).push(i);
    }
  });
  const maxPostings = Math.max(KEYWORD_SHARE_FLOOR, Math.floor(n * MAX_KEYWORD_SHARE));

  // Union-find over headline indices.
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };

  // Candidate pairs come only from shared, not-too-common keywords, never
  // from comparing every pair: this keeps a 12k-headline day fast.
  const shared = new Int32Array(n);
  const touched = [];
  for (let i = 0; i < n; i += 1) {
    for (const w of kw[i]) {
      const list = postings.get(w);
      if (list.length < 2 || list.length > maxPostings) continue;
      for (const j of list) {
        if (j <= i) continue;
        if (shared[j] === 0) touched.push(j);
        shared[j] += 1;
      }
    }
    for (const j of touched) {
      if (
        shared[j] >= LINK_MIN_SHARED &&
        items[i].source !== items[j].source &&
        jaccard(kwSets[i], kwSets[j]) >= LINK_MIN_JACCARD
      ) {
        parent[find(i)] = find(j);
      }
      shared[j] = 0;
    }
    touched.length = 0;
  }

  const clusters = new Map();
  for (let i = 0; i < n; i += 1) {
    const root = find(i);
    if (!clusters.has(root)) clusters.set(root, []);
    clusters.get(root).push(i);
  }

  // The headline most similar to the rest of its cluster. Exact (pairwise
  // Jaccard) for normal clusters; for big ones, which only form when
  // chaining has run wild, score by how common each headline's keywords are
  // in the cluster instead: linear, so a bad day can't stall fetch-feeds.
  const representative = (indices) => {
    let score;
    if (indices.length <= MAX_PAIRWISE_CLUSTER) {
      score = (i) => indices.reduce((sum, j) => (i === j ? sum : sum + jaccard(kwSets[i], kwSets[j])), 0);
    } else {
      const freq = new Map();
      for (const i of indices) for (const w of kwSets[i]) freq.set(w, (freq.get(w) ?? 0) + 1);
      score = (i) => {
        let total = 0;
        for (const w of kwSets[i]) total += freq.get(w) - 1;
        return kwSets[i].size ? total / kwSets[i].size : 0;
      };
    }
    let centre = indices[0];
    let best = -1;
    for (const i of indices) {
      const value = score(i);
      if (value > best || (value === best && time(items[i].ts) < time(items[centre].ts))) {
        centre = i;
        best = value;
      }
    }
    return centre;
  };

  // Union-find chains: A~B and B~C put A and C together even when they share
  // nothing. So each cluster is re-centred on its most representative
  // headline (the one most similar to all the others), and only headlines
  // that share at least LINK_MIN_SHARED keywords with it are kept.
  let best = null;
  for (const indices of clusters.values()) {
    if (new Set(indices.map((i) => items[i].source)).size < MIN_SOURCES) continue;

    const centre = representative(indices);

    const members = indices
      .filter((i) => i === centre || sharedCount(kwSets[i], kwSets[centre]) >= LINK_MIN_SHARED)
      .map((i) => items[i])
      .sort((a, b) => time(a.ts) - time(b.ts));
    const outlets = new Set(members.map((m) => m.source)).size;
    const candidate = { members, outlets, first: time(members[0].ts), title: items[centre].title };
    if (
      !best ||
      candidate.outlets > best.outlets ||
      (candidate.outlets === best.outlets && members.length > best.members.length) ||
      (candidate.outlets === best.outlets && members.length === best.members.length && candidate.first < best.first)
    ) {
      best = candidate;
    }
  }
  if (!best || best.outlets < MIN_SOURCES) return null;

  const seen = new Set();
  const sources = [];
  for (const m of best.members) {
    if (seen.has(m.source)) continue;
    seen.add(m.source);
    // Some feeds (Notícias ao Minuto) wrap their links in whitespace.
    sources.push({ source: m.source, url: String(m.url).trim() });
  }
  // Observador's live bulletins start with the hour ("6h. Eisenkot é…").
  return { title: best.title.replace(/^\d{1,2}h(\d{2})?\.\s+/, ""), sources };
}

export function computeEditionStats(headlines) {
  const items = headlines ?? [];
  return {
    articleCount: items.length,
    sourceCount: new Set(items.map((h) => h.source)).size,
    topStory: findTopStory(items),
    names: extractNames(items.map((h) => h.title), 50),
  };
}
