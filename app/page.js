import sql from "../lib/db";
import ArticleFeed from "../components/ArticleFeed.jsx";
import ChatBot from "../components/ChatBot.js";
import ResumoDoDia from "../components/ResumoDoDia.jsx";
import NewsletterSignup from "../components/NewsletterSignup.js";
import NewsletterBox from "../components/NewsletterBox.jsx";
import SiteHeader from "../components/SiteHeader.js";

export default async function Page() {
  let articles = [];
  try {
    articles = await sql`
      select *
      from articles
      order by published_at desc
      limit 60
    `;
  } catch (error) {
    console.error("homepage articles query failed:", error);
    articles = [];
  }

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <ResumoDoDia />

      <NewsletterBox />

      <ArticleFeed articles={articles} />

      <footer className="mt-10 text-center text-xs text-zinc-400">
        Notícias PT — Agregador de notícias portuguesas
      </footer>

      <ChatBot />
      <NewsletterSignup />
    </div>
  );
}
