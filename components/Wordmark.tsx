export function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span
      className={`inline-flex items-baseline font-black tracking-tighter ${
        size === "lg" ? "text-3xl" : "text-lg"
      }`}
    >
      <span className="text-ops-accent">LB</span>
      <span className="text-ops-text">racing</span>
      {/* Set in the mono face and spaced out: it reads as a system name
          stamped on the product rather than a third word in the brand. */}
      <span
        className={`ml-2 font-mono font-bold tracking-[0.22em] text-ops-dim ${
          size === "lg" ? "text-sm" : "text-2xs"
        }`}
      >
        OPS
      </span>
    </span>
  );
}
