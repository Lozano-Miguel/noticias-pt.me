"use client";

import { useId, useState } from "react";

// Same key and 24h window the pop-up has always used, so visitors who
// already dismissed it keep their cooldown after this change.
const COOLDOWN_KEY = "newsletter_cooldown";
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function setNewsletterCooldown() {
  try {
    localStorage.setItem(COOLDOWN_KEY, String(Date.now() + COOLDOWN_MS));
  } catch {
    // Storage blocked (private mode, cookie settings): the pop-up may show again.
  }
}

export function isNewsletterCooldownActive() {
  try {
    const until = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

export async function submitSubscription(email, fetchImpl = fetch) {
  try {
    const res = await fetchImpl("/api/newsletter/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data?.success ? "success" : "error";
  } catch {
    return "error";
  }
}

export default function SubscribeForm({ onSuccess }) {
  const inputId = useId();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success | error

  async function onSubmit(e) {
    e.preventDefault();
    if (status === "loading") return;

    setStatus("loading");
    const result = await submitSubscription(email);
    setStatus(result);

    if (result === "success") {
      setNewsletterCooldown();
      onSuccess?.();
    }
  }

  const done = status === "loading" || status === "success";

  return (
    <div>
      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <label htmlFor={inputId} className="sr-only">
          Email
        </label>
        <input
          id={inputId}
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder="O teu email..."
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={done}
          className="min-w-0 flex-1 rounded-md bg-zinc-100 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-300 dark:bg-zinc-800 dark:focus:ring-zinc-700"
        />
        <button
          type="submit"
          disabled={done}
          className="shrink-0 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {status === "loading" ? "..." : "Subscrever"}
        </button>
      </form>

      {status === "success" ? (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400" role="status">
          Verifica o teu email para confirmares a subscrição.
        </p>
      ) : status === "error" ? (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400" role="alert">
          Erro ao subscrever. Tenta novamente.
        </p>
      ) : null}
    </div>
  );
}
