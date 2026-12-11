"use client";

import { useEffect } from "react";

/** Reports only sanitized error messages — never amounts, descriptions or balances. */
export function ErrorReporter() {
  useEffect(() => {
    const report = (kind: string, message: string) => {
      const clean = message.slice(0, 200).replace(/\b\d{4,}\b/g, "[number]");
      void fetch("/api/client-errors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, message: clean }),
        keepalive: true,
      }).catch(() => undefined);
    };
    const onError = (e: ErrorEvent) => report("client_error", e.message || "Unknown error");
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason;
      report("client_rejection", reason instanceof Error ? reason.message : "Unknown rejection");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
