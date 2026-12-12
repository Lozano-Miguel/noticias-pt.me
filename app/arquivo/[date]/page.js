import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import NamesList from "../../../components/NamesList.jsx";
import SiteHeader from "../../../components/SiteHeader";
import SubscribeForm from "../../../components/SubscribeForm.jsx";
import { loadEdition } from "../../../lib/arquivoData.js";
import { editionDateLabels, formatCount } from "../../../lib/arquivoFormat.js";
import { editionMetadata } from "../../../lib/editionMetadata.js";

// Reads the edition on every request; also keeps the Docker build from
// needing a database to prerender this page.
export const dynamic = "force-dynamic";

// generateMetadata and the page both need the edition: one read per request.
const getEdition = cache(loadEdition);

export async function generateMetadata({ params }) {
  const { date } = await params;
  const { edition } = await getEdition(date);
  return editionMetadata(edition);
}

const sectionTitle = "font-serif text-lg italic text-zinc-500 dark:text-zinc-400";
const inlineLink =
  "text-zinc-900 underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-500 dark:text-zinc-100 dark:decoration-zinc-600";

function OutletLinks({ sources }) {
  return sources.map(({ source, url }, i) => (
    <span key={url}>
      {i === 0 ? "" : i === sources.length - 1 ? " e " : ", "}
      <a href={url} target="_blank" rel="noopener noreferrer" className={inlineLink}>
        {source}
      </a>
    </span>
  ));
}

function Unavailable() {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto w-full max-w-prose px-4 py-10">
        <p className="text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
          O arquivo não está disponível de momento. Tenta novamente daqui a pouco.
        </p>
      </main>
    </div>
  );
}

export default async function EditionPage({ params }) {
  const { date } = await params;
  const { edition, failed } = await getEdition(date);
  if (failed) return <Unavailable />;
  if (!edition) notFound();

  const labels = editionDateLabels(edition.date);
  const prev = edition.prevDate ? editionDateLabels(edition.prevDate) : null;
  const next = edition.nextDate ? editionDateLabels(edition.nextDate) : null;
  const hasNumbers = edition.articleCount !== null;
  const topName = edition.names[0];
  const statsStart =
    !hasNumbers && edition.firstStatsDate && edition.date < edition.firstStatsDate
      ? editionDateLabels(edition.firstStatsDate)
      : null;
  const backLinks = [
    edition.weekBackDate ? { label: "uma semana", date: edition.weekBackDate } : null,
    edition.monthBackDate ? { label: "um mês", date: edition.monthBackDate } : null,
  ].filter(Boolean);

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <main className="mx-auto w-full max-w-prose pb-6">
        <nav
          aria-label="Edição anterior e seguinte"
          className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-zinc-200 px-1 text-sm dark:border-zinc-800"
        >
          {prev ? (
            <Link
              href={`/arquivo/${edition.prevDate}`}
              className="flex h-11 items-center justify-self-start px-3 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              ← {prev.short}
            </Link>
          ) : (
            <span />
          )}
          <span className="font-serif text-sm italic text-zinc-400">Edição n.º {edition.number}</span>
          {next ? (
            <Link
              href={`/arquivo/${edition.nextDate}`}
              className="flex h-11 items-center justify-self-end px-3 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              {next.short} →
            </Link>
          ) : (
            <span />
          )}
        </nav>

        <article className="px-4 pt-7">
          <h1 className="font-serif text-[2.25rem] font-semibold leading-[1.1] tracking-tight text-zinc-900 dark:text-zinc-100">
            {labels.weekdayLong},<br />
            {labels.day} de {labels.monthLong}
          </h1>

          {hasNumbers ? (
            <p className="mt-4 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
              Nas 24 horas até às 8h entraram{" "}
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {formatCount(edition.articleCount)} notícias
              </span>{" "}
              de {edition.sourceCount} fontes.
              {topName ? (
                <>
                  {" "}
                  O nome mais repetido foi{" "}
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{topName.name}</span>, em{" "}
                  {formatCount(topName.count)} {topName.count === 1 ? "título" : "títulos"}.
                </>
              ) : null}
            </p>
          ) : (
            <p className="mt-2 text-sm text-zinc-400">{labels.year}</p>
          )}

          {edition.points.length ? (
            <ol className="mt-6 border-t border-zinc-200 dark:border-zinc-800">
              {edition.points.map((point, i) => (
                <li key={i} className="flex gap-4 border-b border-zinc-200 py-4 dark:border-zinc-800">
                  <span className="w-4 shrink-0 pt-px font-serif text-lg leading-6 text-zinc-300 dark:text-zinc-600">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base leading-relaxed text-zinc-800 dark:text-zinc-200">{point.text}</p>
                    {point.url ? (
                      <div className="mt-1.5">
                        {/* -my/py: a 44px tap target without pushing the layout apart */}
                        <a
                          href={point.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="-my-3 inline-block py-3 text-sm text-zinc-500 underline decoration-zinc-300 underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:decoration-zinc-600 dark:hover:text-zinc-100"
                        >
                          {point.outlet} ↗
                        </a>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : edition.content ? (
            <p className="mt-6 whitespace-pre-line border-t border-zinc-200 pt-4 text-base leading-relaxed text-zinc-800 dark:border-zinc-800 dark:text-zinc-200">
              {edition.content}
            </p>
          ) : null}
          <p className="mt-3 text-sm text-zinc-400">
            Resumo escrito por IA a partir dos títulos do dia. Foi o email das 8h.
          </p>

          <section className="mt-8 border-t border-zinc-200 pt-6 dark:border-zinc-800">
            <h2 className="font-serif text-xl leading-snug text-zinc-900 dark:text-zinc-100">
              {/* non-breaking space: never leave "8h." alone on the last line */}
              Recebe a próxima edição amanhã, às{" "}8h.
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Grátis. Cinco pontos, um minuto de leitura.</p>
            <div className="mt-4">
              <SubscribeForm />
            </div>
          </section>

          {edition.topStory ? (
            <section className="mt-8 border-t border-zinc-200 pt-6 dark:border-zinc-800">
              <h2 className={sectionTitle}>A notícia do dia</h2>
              <p className="mt-2 font-serif text-2xl font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
                {edition.topStory.title}
              </p>
              <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
                Deram-na {edition.topStory.sources.length} das {edition.sourceCount} fontes:{" "}
                <OutletLinks sources={edition.topStory.sources} />.
              </p>
            </section>
          ) : null}

          {edition.names.length ? (
            <section className="mt-8 border-t border-zinc-200 pt-6 dark:border-zinc-800">
              <h2 className={sectionTitle}>Os nomes do dia</h2>
              <div className="mt-3">
                <NamesList names={edition.names} />
              </div>
              <p className="mt-3 text-sm text-zinc-400">Em quantos títulos cada nome apareceu.</p>
            </section>
          ) : null}

          {statsStart ? (
            <p className="mt-8 text-sm leading-relaxed text-zinc-400">
              Os números de cada dia existem a partir de {statsStart.day} de {statsStart.monthLong}.
            </p>
          ) : null}

          <nav aria-label="Mais edições" className="mt-10 border-t border-zinc-200 text-base dark:border-zinc-800">
            {prev ? (
              <Link
                href={`/arquivo/${edition.prevDate}`}
                className="flex min-h-[56px] items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800"
              >
                <span className="text-zinc-400">←</span>
                <span className="text-right text-zinc-800 dark:text-zinc-200">{prev.title}</span>
              </Link>
            ) : null}
            {next ? (
              <Link
                href={`/arquivo/${edition.nextDate}`}
                className="flex min-h-[56px] items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800"
              >
                <span className="text-zinc-800 dark:text-zinc-200">{next.title}</span>
                <span className="text-zinc-400">→</span>
              </Link>
            ) : null}
            <p className="py-4 text-sm text-zinc-500 dark:text-zinc-400">
              {backLinks.length ? (
                <>
                  Recuar{" "}
                  {backLinks.map((back, i) => (
                    <span key={back.date}>
                      {i ? ", " : ""}
                      <Link href={`/arquivo/${back.date}`} className={`-my-3 inline-block py-3 ${inlineLink}`}>
                        {back.label}
                      </Link>
                    </span>
                  ))}
                  {" · "}
                </>
              ) : null}
              <Link href="/arquivo" className={`-my-3 inline-block py-3 ${inlineLink}`}>
                Todas as edições
              </Link>
            </p>
          </nav>
        </article>
      </main>

      <footer className="mt-10 pb-6 text-center text-xs text-zinc-400">
        Notícias PT — Agregador de notícias portuguesas
      </footer>
    </div>
  );
}
