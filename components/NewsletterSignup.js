"use client";

import { useEffect, useRef, useState } from "react";
import SubscribeForm, {
  isNewsletterCooldownActive,
  setNewsletterCooldown,
} from "./SubscribeForm";

export default function NewsletterSignup() {
  const [isVisible, setIsVisible] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);
  const [isCooldownActive, setIsCooldownActive] = useState(false);

  const timersRef = useRef({ show: null, close: null });
  const triggeredRef = useRef(false);

  function triggerVisible() {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    // Re-check: the visitor may have subscribed through the homepage box
    // since this component mounted.
    if (isNewsletterCooldownActive()) return;
    setIsVisible(true);
  }

  function cleanupTriggers() {
    if (timersRef.current.show) {
      clearTimeout(timersRef.current.show);
      timersRef.current.show = null;
    }
    window.removeEventListener("scroll", onScroll, { passive: true });
  }

  function onScroll() {
    const threshold = document.body.scrollHeight * 0.3;
    if (window.scrollY > threshold) {
      cleanupTriggers();
      triggerVisible();
    }
  }

  useEffect(() => {
    setHasMounted(true);

    if (isNewsletterCooldownActive()) {
      setIsCooldownActive(true);
      return;
    }

    const timers = timersRef.current;

    timers.show = setTimeout(() => {
      cleanupTriggers();
      triggerVisible();
    }, 7000);

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cleanupTriggers();
      if (timers.close) {
        clearTimeout(timers.close);
        timers.close = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!hasMounted || isCooldownActive) {
    return null;
  }

  function onSuccess() {
    if (timersRef.current.close) {
      clearTimeout(timersRef.current.close);
    }
    timersRef.current.close = setTimeout(() => {
      setIsVisible(false);
    }, 3000);
  }

  function dismiss() {
    setNewsletterCooldown();
    setIsVisible(false);
  }

  return (
    <div
      className={[
        "fixed bottom-4 right-4 z-50 md:bottom-6 md:right-6",
        "w-[calc(100%-2rem)] md:w-96",
        "transition-all duration-500 ease-out",
        isVisible ? "translate-y-0 opacity-100" : "translate-y-full opacity-0",
        isVisible ? "" : "pointer-events-none",
      ].join(" ")}
    >
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl rounded-xl p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Resumo do Dia
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Fechar"
            className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
            >
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <p className="mt-2 mb-4 text-sm text-zinc-500 dark:text-zinc-400">
          Recebe as principais notícias de Portugal todas as manhãs no teu email.
        </p>

        <SubscribeForm onSuccess={onSuccess} />
      </div>
    </div>
  );
}
