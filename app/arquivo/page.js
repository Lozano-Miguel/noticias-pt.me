import Link from "next/link";
import NamesList from "../../components/NamesList.jsx";
import SiteHeader from "../../components/SiteHeader";
import { loadArquivoIndex } from "../../lib/arquivoData.js";
import { editionDateLabels, formatCount } from "../../lib/arquivoFormat.js";

// Reads the editions on every request; also keeps the Docker build from
// needing a database to prerender this page.
export const dynamic = "force-dynamic";

const title = "Arquivo — Notícias PT";
const description =
  "Todos os Resumos do Dia do Notícias PT, um por manhã: o que aconteceu em Portugal, dia a dia.";

export const metadata = {
  title,
  description,
  alternates: { canonical: "/arquivo" },
  openGraph: {
    title,
    description,
    url: "https://noticias-pt.me/arquivo",
    siteName: "Notícias PT",
    locale: "pt_PT",
    type: "website",
  },
  twitter: { card: "summary_large_image", title, description },
};

function groupByMonth(editions) {
  const months = [];
  for (const edition of editions) {
    const labels = editionDateLabels(edition.date);
    let month = months.at(-1);
    if (!month || month.key !== labels.monthKey) {
      month = { key: labels.monthKey, heading: labels.monthHeading, short: labels.monthShort, items: [] };
      months.push(month);
    }
    month.items.push({ ...edition, labels });
  }
  return months;
}

const sectionTitle = "font-serif text-lg italic text-zinc-500 dark:text-zinc-400";

export default async function ArquivoPage() {
  const { editions, week, failed } = await loadArquivoIndex();
  const months = groupByMonth(editions);

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <main className="mx-auto w-full max-w-prose pb-6">
        <section className="px-4 pt-8">
          <h1 className="font-serif text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Arquivo
          </h1>

          {failed || !editions.length ? (
            <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
              O arquivo não está disponível de momento. Tenta novamente daqui a pouco.
            </p>
          ) : null}

          {week ? (
            <div className="mt-4">
              <p className="text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
                Esta semana entraram{" "}
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {formatCount(week.articleCount)} notícias
                </span>
                . Os nomes mais repetidos:
              </p>
              <div className="mt-3">
                <NamesList names={week.names} />
              </div>
            </div>
          ) : null}
        </section>

        {months.length ? (
          <>
            {/* Sticks right under the 53px site header; solid so rows never show through. */}
            <nav
              aria-label="Meses"
              className="sticky top-[53px] z-10 mt-6 border-y border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <div className="flex gap-5 overflow-x-auto text-sm text-zinc-500 scrollbar-hide dark:text-zinc-400">
                {months.map((month) => (
                  <a
                    key={month.key}
                    href={`#mes-${month.key}`}
                    className="shrink-0 py-3 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
                  >
                    {month.short}
                  </a>
                ))}
              </div>
            </nav>

            {months.map((month) => (
              <section key={month.key} id={`mes-${month.key}`} className="scroll-mt-[106px] px-4">
                <h2 className={`pb-1 pt-6 ${sectionTitle}`}>{month.heading}</h2>
                <ol>
                  {month.items.map((edition) => (
                    <li key={edition.date} className="border-t border-zinc-200 dark:border-zinc-800">
                      {/* Each day by its date, plus its top names when it has numbers:
                          one calm shape for every row, nothing that reads as random. */}
                      <Link href={`/arquivo/${edition.date}`} className="group flex items-center gap-3 py-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-serif text-[17px] leading-snug text-zinc-900 group-hover:underline dark:text-zinc-100">
                            {edition.labels.title}
                          </p>
                          {edition.articleCount !== null ? (
                            <p className="mt-1 truncate text-sm text-zinc-500 dark:text-zinc-400">
                              {[...edition.topNames, `${formatCount(edition.articleCount)} notícias`].join(" · ")}
                            </p>
                          ) : null}
                        </div>
                        <span aria-hidden="true" className="shrink-0 text-lg text-zinc-300 dark:text-zinc-600">
                          ›
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </>
        ) : null}
      </main>

      <footer className="mt-10 pb-6 text-center text-xs text-zinc-400">
        Notícias PT — Agregador de notícias portuguesas
      </footer>
    </div>
  );
}
