export function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span
      className={`font-black tracking-tighter ${
        size === "lg" ? "text-3xl" : "text-lg"
      }`}
    >
      <span className="text-ops-accent">LB</span>
      <span className="text-ops-text">racing</span>
      <span className="ml-1.5 align-middle text-[0.6em] font-bold tracking-[0.2em] text-ops-muted">
        OPS
      </span>
    </span>
  );
}
