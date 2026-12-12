// Labels and small text helpers for the /arquivo pages. Edition dates are
// plain calendar dates ("YYYY-MM-DD", already in Lisbon terms), so they are
// formatted at noon UTC with timeZone "UTC": the server's own zone (UTC in
// the container) can then never shift them to the previous or next day.

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidEditionDate(value) {
  if (typeof value !== "string") return false;
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function format(date, options) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("pt-PT", {
    timeZone: "UTC",
    ...options,
  });
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function editionDateLabels(date) {
  const weekday = format(date, { weekday: "long" }); // "sexta-feira"
  const monthLong = format(date, { month: "long" }); // "dezembro"
  const [year, month, day] = date.split("-").map(Number);
  // ICU's short forms are "sexta" and "dez.", but the design uses three
  // letters ("sex", "dez"), so derive them from the long forms.
  const weekdayShort = weekday.slice(0, 3);
  const monthShort = monthLong.slice(0, 3);

  return {
    weekdayLong: capitalize(weekday),
    weekdayShort,
    day,
    monthLong,
    monthShort,
    year,
    monthKey: date.slice(0, 7),
    monthHeading: `${capitalize(monthLong)} de ${year}`,
    title: `${capitalize(weekday)}, ${day} de ${monthLong}`,
    short: `${day} ${monthShort}`,
    full: `${weekday}, ${day} de ${monthLong} de ${year}`,
  };
}

export function firstSentence(text) {
  const trimmed = (text ?? "").trim();
  const match = /^.*?[.!?](?=\s|$)/s.exec(trimmed);
  return match ? match[0] : trimmed;
}

export function formatCount(n) {
  return Number(n).toLocaleString("pt-PT");
}
