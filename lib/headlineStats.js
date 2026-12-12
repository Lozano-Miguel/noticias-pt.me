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
