"use client";

import { useEffect } from "react";

/** Registers the network-only worker that makes the app installable. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Installability is a nice-to-have; never let it break the board.
    });
  }, []);

  return null;
}
