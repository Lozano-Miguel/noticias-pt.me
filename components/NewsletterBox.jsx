import Link from "next/link";
import SubscribeForm from "./SubscribeForm";

// Always-visible signup, placed right under the Resumo do Dia card because
// that summary is exactly what the email contains. Same card look.
export default function NewsletterBox() {
  return (
    <section className="mx-4 my-4 rounded-lg border border-zinc-200 px-4 py-4 dark:border-zinc-800">
      <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-300">
        Recebe o Resumo do Dia no teu email, todas as manhãs às 8h.
      </p>
      <div className="max-w-md">
        <SubscribeForm />
      </div>
      <Link
        href="/newsletter"
        className="mt-3 inline-block text-xs text-zinc-500 underline-offset-4 transition-colors hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        Ver exemplo →
      </Link>
    </section>
  );
}
