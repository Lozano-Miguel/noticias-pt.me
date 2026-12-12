// Numbers for one edition of the arquivo, computed once in the background
// (lib/editions.js) from that edition's headlines. Pure functions: no DB.

// Capitalised words that are always around and say nothing about the day.
// Compared in lowercase. Tune against real headlines, not by guesswork.
export const NAME_STOPLIST = new Set([
  // the country itself and generic words
  "portugal", "português", "portuguesa", "portugueses", "portuguesas", "não", "sim",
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
const NAME_RE = /^\p{Lu}[\p{L}\p{M}'’-]{2,}$/u;
const ACRONYM_RE = /^\p{Lu}{2,}$/u;
const CLAUSE_BREAK_TOKENS = new Set(["—", "–", "-", "|"]);

// Each title → [{ word, initial }], where `initial` means the word starts a
// title or a clause ("Vídeo: Chuva…"), so its capital letter proves nothing.
function candidates(title) {
  const tokens = String(title ?? "").split(/\s+/).filter(Boolean);
  const out = [];
  tokens.forEach((raw, i) => {
    const prev = tokens[i - 1];
    const initial = i === 0 || /[:.?!]$/.test(prev) || CLAUSE_BREAK_TOKENS.has(prev);
    const word = raw.replace(EDGE_PUNCTUATION, "");
    if (!NAME_RE.test(word) && !ACRONYM_RE.test(word)) return;
    if (NAME_STOPLIST.has(word.toLowerCase())) return;
    out.push({ word, initial });
  });
  return out;
}

const byCountThenName = (a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt");

// Portuguese headlines often *start* with their subject ("Montenegro
// anuncia…"), so skipping every first word would lose the day's biggest
// names. Instead: a word that starts a title or clause counts only if the
// same word appears capitalised mid-title somewhere else that day (proof
// it's a name), or if it's an acronym (PSD, SNS).
export function extractNames(titles, limit = 50) {
  const perTitle = (titles ?? []).map(candidates);

  const knownNames = new Set();
  for (const list of perTitle) {
    for (const { word, initial } of list) if (!initial) knownNames.add(word);
  }

  const counts = new Map();
  for (const list of perTitle) {
    const seen = new Set();
    for (const { word, initial } of list) {
      if (initial && !knownNames.has(word) && !ACRONYM_RE.test(word)) continue;
      seen.add(word);
    }
    for (const word of seen) counts.set(word, (counts.get(word) ?? 0) + 1);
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

const STORY_STOPWORDS = new Set([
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
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w.length >= KEYWORD_MIN_LENGTH && !STORY_STOPWORDS.has(w));
  return [...new Set(words)];
}

function jaccard(a, b) {
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let shared = 0;
  for (const w of small) if (large.has(w)) shared += 1;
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
    clusters.get(root).push(items[i]);
  }

  let best = null;
  for (const members of clusters.values()) {
    members.sort((a, b) => time(a.ts) - time(b.ts));
    const outlets = new Set(members.map((m) => m.source)).size;
    const candidate = { members, outlets, first: time(members[0].ts) };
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
    sources.push({ source: m.source, url: m.url });
  }
  return { title: best.members[0].title, sources };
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
