// Article host → outlet name, for the "Público ↗" links under each Resumo
// point. Explicit rather than derived from lib/sources.js because sources
// lists *feed* URLs, which don't always share the articles' host (Público's
// feed is on feedburner). The outlets test fails if a source in
// lib/sources.js has no entry here, so a new source can't be forgotten.
export const OUTLET_HOSTS = {
  "noticiasaominuto.com": "Notícias ao Minuto",
  "rtp.pt": "RTP Notícias",
  "rr.pt": "Renascença",
  "sapo.pt": "SAPO",
  "eco.sapo.pt": "ECO Sapo",
  "cmjornal.pt": "Correio da Manhã",
  "record.pt": "Record",
  "jornaldenegocios.pt": "Jornal de Negócios",
  "observador.pt": "Observador",
  "publico.pt": "Público",
  "watchrider.com": "WatchRider",
};

// Longest suffix first, so eco.sapo.pt wins over sapo.pt.
const HOSTS_BY_LENGTH = Object.keys(OUTLET_HOSTS).sort((a, b) => b.length - a.length);

export function outletName(url) {
  if (typeof url !== "string" || !url) return null;

  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }

  const match = HOSTS_BY_LENGTH.find((known) => host === known || host.endsWith(`.${known}`));
  return match ? OUTLET_HOSTS[match] : host.replace(/^www\./, "");
}
