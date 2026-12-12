import { formatCount } from "../lib/arquivoFormat.js";

// Ranked names with dotted leaders, like a printed index: used by "Esta
// semana" on /arquivo and "Os nomes do dia" on each edition. The leader is
// zinc-500 on white because the owner found lighter dots too faint.
export default function NamesList({ names }) {
  if (!names?.length) return null;

  return (
    <ol className="text-base">
      {names.map((entry, i) => (
        <li key={entry.name} className="flex items-baseline py-1.5">
          <span className="w-6 shrink-0 font-serif text-zinc-400 dark:text-zinc-500">{i + 1}</span>
          <span className="text-zinc-900 dark:text-zinc-100">{entry.name}</span>
          <span
            aria-hidden="true"
            className="mx-2 mb-1.5 flex-1 border-b-[1.5px] border-dotted border-zinc-500 dark:border-zinc-600"
          />
          <span className="font-serif tabular-nums text-zinc-500 dark:text-zinc-400">{formatCount(entry.count)}</span>
        </li>
      ))}
    </ol>
  );
}
