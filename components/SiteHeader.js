import Link from "next/link";
import ThemeToggle from "./ThemeToggle";

const navLinkClass =
  "text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <Link
          href="/"
          className="whitespace-nowrap font-serif text-lg font-medium text-zinc-900 dark:text-zinc-100"
        >
          Notícias PT
        </Link>

        {/* gap-3, not gap-4: with Arquivo added it must still fit on a 360px phone */}
        <div className="flex items-center gap-3">
          <Link href="/sobre" className={navLinkClass}>
            Sobre
          </Link>
          <Link href="/arquivo" className={navLinkClass}>
            Arquivo
          </Link>
          <Link href="/newsletter" className={navLinkClass}>
            Newsletter
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
