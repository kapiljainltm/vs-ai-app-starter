"use client";

import { useState } from "react";

type QuoteState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; quote: string; author: string; model: string }
  | { status: "error"; message: string };

/**
 * "Show a quote" button: checks the Gemini connection end to end.
 * The browser only talks to our own /api/quote route; the API key stays
 * on the server.
 */
export function QuoteButton() {
  const [state, setState] = useState<QuoteState>({ status: "idle" });
  const [recentQuotes, setRecentQuotes] = useState<string[]>([]);

  async function showQuote() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ recentQuotes }),
      });
      const data = await res.json();
      if (
        !res.ok ||
        typeof data.quote !== "string" ||
        typeof data.author !== "string"
      ) {
        setState({
          status: "error",
          message: data.error ?? "Something went wrong. Try again.",
        });
        return;
      }
      setState({
        status: "done",
        quote: data.quote,
        author: data.author,
        model: data.model,
      });
      setRecentQuotes((quotes) =>
        [...quotes, data.quote].filter(
          (quote, index, all) => all.indexOf(quote) === index,
        ).slice(-20),
      );
    } catch {
      setState({
        status: "error",
        message: "Couldn't reach the server. Is it running?",
      });
    }
  }

  return (
    <div className="mt-8 flex flex-col items-center gap-4">
      <button
        type="button"
        onClick={showQuote}
        disabled={state.status === "loading"}
        className="rounded-full bg-amber-300 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:cursor-wait disabled:opacity-70"
      >
        {state.status === "loading" ? "Finding one…" : "✈️ Show a quote"}
      </button>

      <div aria-live="polite" className="w-full">
        {state.status === "done" && (
          <figure className="rounded-xl border border-white/15 bg-slate-950/40 p-4 text-left backdrop-blur-sm">
            <blockquote className="text-white/90 italic">
              “{state.quote}”
            </blockquote>
            <p className="mt-2 text-sm text-white/70">— {state.author}</p>
            <figcaption className="mt-2 text-xs text-emerald-300">
              ✓ Gemini is connected · {state.model}
            </figcaption>
          </figure>
        )}
        {state.status === "error" && (
          <p className="rounded-xl border border-rose-300/30 bg-rose-950/50 p-4 text-left text-sm text-rose-100 backdrop-blur-sm">
            {state.message}
          </p>
        )}
      </div>
    </div>
  );
}
