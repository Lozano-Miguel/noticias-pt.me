import EmailPreviewFrame from "../../components/EmailPreviewFrame.jsx";
import SiteHeader from "../../components/SiteHeader";
import SubscribeForm from "../../components/SubscribeForm.jsx";
import { loadNewsletterPageData } from "../../lib/newsletterPage";
import { subscriberCountLabel } from "../../lib/subscribers";

// Live count and today's summary on every request; also keeps the Docker
// build from needing a database to prerender this page.
export const dynamic = "force-dynamic";

const description =
  "O Resumo do Dia no teu email: as 5 notícias mais importantes de Portugal, todas as manhãs às 8h. Grátis.";

export const metadata = {
  title: "Newsletter — Notícias PT",
  description,
  alternates: { canonical: "/newsletter" },
  openGraph: {
    title: "Resumo do Dia — a newsletter do Notícias PT",
    description,
    url: "https://noticias-pt.me/newsletter",
    siteName: "Notícias PT",
    locale: "pt_PT",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Resumo do Dia — a newsletter do Notícias PT",
    description,
  },
};

export default async function NewsletterPage() {
  const { count, previewHtml, subject, from } = await loadNewsletterPageData();

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <main className="mx-auto w-full max-w-prose px-4 py-10">
        <h1 className="mb-3 font-serif text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          O Resumo do Dia no teu email
        </h1>
        <p className="text-base leading-relaxed text-zinc-600 dark:text-zinc-300">
          As 5 notícias mais importantes de Portugal, todas as manhãs às 8h.
        </p>

        {count !== null ? (
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-100/80 px-4 py-2 text-xs font-medium text-zinc-600 dark:border-zinc-700/50 dark:bg-zinc-800/50 dark:text-zinc-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75 dark:opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
            </span>
            {subscriberCountLabel(count)}
          </div>
        ) : null}

        <div className="mt-6">
          <SubscribeForm />
          <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
            Grátis. Um email por dia. Cancelas quando quiseres.
          </p>
        </div>

        {previewHtml ? (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Assim é o email de hoje
            </h2>
            <EmailPreviewFrame html={previewHtml} from={from} subject={subject} />
          </section>
        ) : null}
      </main>

      <footer className="mt-10 pb-6 text-center text-xs text-zinc-400">
        Notícias PT — Agregador de notícias portuguesas
      </footer>
    </div>
  );
}
