"use client";

import { useEffect, useRef } from "react";

// Shows the real newsletter HTML (lib/newsletterEmail.js, preview mode) in a
// sandboxed iframe: no scripts run inside it. allow-same-origin only lets
// this component read the content height so the frame never scrolls.
export default function EmailPreviewFrame({ html, from, subject }) {
  const frameRef = useRef(null);

  // Sizes the iframe element directly (no React state): it's a DOM
  // measurement, and keeps resize events from re-rendering the page.
  function fitToContent() {
    const frame = frameRef.current;
    const body = frame?.contentDocument?.body;
    // body (not documentElement), so the frame can also shrink when the
    // window gets wider and the email reflows shorter.
    // Skip the empty about:blank document an iframe holds before srcDoc loads.
    if (body?.scrollHeight) frame.style.height = `${body.scrollHeight}px`;
  }

  useEffect(() => {
    // srcDoc can finish loading before React attaches onLoad on hydration.
    if (frameRef.current?.contentDocument?.readyState === "complete") {
      fitToContent();
    }
    window.addEventListener("resize", fitToContent);
    return () => window.removeEventListener("resize", fitToContent);
  }, []);

  return (
    <figure className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <figcaption className="space-y-1 border-b border-zinc-200 px-4 py-3 text-xs dark:border-zinc-800">
        <div className="flex gap-2">
          <span className="w-14 shrink-0 text-zinc-400 dark:text-zinc-500">De:</span>
          <span className="min-w-0 break-words text-zinc-600 dark:text-zinc-300">{from}</span>
        </div>
        <div className="flex gap-2">
          <span className="w-14 shrink-0 text-zinc-400 dark:text-zinc-500">Assunto:</span>
          <span className="min-w-0 break-words font-medium text-zinc-900 dark:text-zinc-100">
            {subject}
          </span>
        </div>
      </figcaption>
      <iframe
        ref={frameRef}
        title="Pré-visualização do email do Resumo do Dia"
        srcDoc={html}
        sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
        onLoad={fitToContent}
        className="block w-full bg-white"
        style={{ height: 560 }}
      />
    </figure>
  );
}
