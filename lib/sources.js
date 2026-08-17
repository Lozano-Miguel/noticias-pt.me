const SOURCES = [
  // Notícias ao Minuto
  { url: 'https://www.noticiasaominuto.com/rss/ultima-hora', name: 'Notícias ao Minuto', category: 'Última Hora' },
  { url: 'https://www.noticiasaominuto.com/rss/politica', name: 'Notícias ao Minuto', category: 'Política' },
  { url: 'https://www.noticiasaominuto.com/rss/economia', name: 'Notícias ao Minuto', category: 'Economia' },
  { url: 'https://www.noticiasaominuto.com/rss/desporto', name: 'Notícias ao Minuto', category: 'Desporto' },
  { url: 'https://www.noticiasaominuto.com/rss/tech', name: 'Notícias ao Minuto', category: 'Tecnologia' },
  { url: 'https://www.noticiasaominuto.com/rss/mundo', name: 'Notícias ao Minuto', category: 'Mundo' },
  { url: 'https://www.noticiasaominuto.com/rss/pais', name: 'Notícias ao Minuto', category: 'País' },
  { url: 'https://www.noticiasaominuto.com/rss/cultura', name: 'Notícias ao Minuto', category: 'Cultura' },
  { url: 'https://www.noticiasaominuto.com/rss/lifestyle', name: 'Notícias ao Minuto', category: 'Lifestyle' },
  { url: 'https://www.noticiasaominuto.com/rss/auto', name: 'Notícias ao Minuto', category: 'Automóvel' },

  // RTP Notícias
  { url: 'https://www.rtp.pt/noticias/rss/mundo', name: 'RTP Notícias', category: 'Mundo' },
  { url: 'https://www.rtp.pt/noticias/rss/desporto', name: 'RTP Notícias', category: 'Desporto' },
  { url: 'https://www.rtp.pt/noticias/rss/cultura', name: 'RTP Notícias', category: 'Cultura' },
  { url: 'https://www.rtp.pt/noticias/rss/economia', name: 'RTP Notícias', category: 'Economia' },
  { url: 'https://www.rtp.pt/noticias/rss/pais', name: 'RTP Notícias', category: 'País' },
  { url: 'https://www.rtp.pt/noticias/rss', name: 'RTP Notícias', category: 'Geral' },

  // Rádio Renascença
  { url: 'https://rr.pt/rss/rssfeed.aspx?section=section_noticias', name: 'Renascença', category: 'Geral' },
  { url: 'https://rr.pt/rss/rssfeed.aspx?fid=6', name: 'Renascença', category: 'País' },
  { url: 'https://rr.pt/rss/rssfeed.aspx?fid=85', name: 'Renascença', category: 'Política' },
  { url: 'https://rr.pt/rss/rssfeed.aspx?fid=86', name: 'Renascença', category: 'Economia' },
  { url: 'https://rr.pt/rss/rssfeed.aspx?fid=88', name: 'Renascença', category: 'Mundo' },
  { url: 'https://rr.pt/rss/rssfeed.aspx?fid=89', name: 'Renascença', category: 'Lifestyle' },
  { url: 'https://rr.pt/rss/rssfeed.aspx?fid=71', name: 'Renascença', category: 'Opinião' },
  { url: 'https://rr.pt/rss/rssfeed.aspx?fid=2', name: 'Renascença', category: 'Desporto' },

  // SAPO
  { url: 'https://sapo.pt/rss/destaques', name: 'SAPO', category: 'Geral' },

  // Correio da Manhã
  { url: 'https://www.cmjornal.pt/rss', name: 'Correio da Manhã', category: 'Geral' },

  // Record
  { url: 'https://www.record.pt/rss', name: 'Record', category: 'Desporto' },

  // Jornal de Negócios
  { url: 'https://www.jornaldenegocios.pt/rss', name: 'Jornal de Negócios', category: 'Economia' },

  // Observador
  { url: 'https://observador.pt/feed/', name: 'Observador', category: 'Geral' },

  // Público
  { url: 'https://feeds.feedburner.com/PublicoRSS', name: 'Público', category: 'Geral' },

  // WatchRider
  { url: 'https://watchrider.com/pt/feed/', name: 'WatchRider', category: 'Lifestyle' },
];

export const CATEGORIES = [...new Set(SOURCES.map((s) => s.category))];
export const SOURCE_NAMES = [...new Set(SOURCES.map((s) => s.name))];

export default SOURCES;
