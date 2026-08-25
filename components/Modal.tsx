"use client";

import { useEffect } from "react";
import { IconButton } from "./ui/Button";
import { XIcon } from "./ui/icons";

export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      {/* The scrim is measured against the board's own surfaces rather than
          guessed at, so whatever is behind it stops competing with the sheet
          without the sheet having to shout. */}
      <div
        className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex max-h-[92dvh] w-full flex-col overflow-hidden
          rounded-t-xl border border-ops-border bg-ops-surface shadow-modal
          sm:rounded-xl ${wide ? "sm:max-w-3xl" : "sm:max-w-md"}`}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ops-line px-4 py-3">
          <h2 className="text-base font-bold tracking-tight">{title}</h2>
          <IconButton label="Close" onClick={onClose} className="-mr-1.5">
            <XIcon />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </div>
  );
}
