import { useId } from "react";
import { cn } from "@/lib/utils";

/** Approved capsule geometry; monochrome by default, gradient for brand moments. */
export function ContinuumMark({ className, gradient = false }: { className?: string; gradient?: boolean }) {
  const id = `continuum-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="-8 -8 68 60" fill="none" className={cn("shrink-0", className)} aria-hidden="true">
      {gradient && <defs><linearGradient id={id} x1="0" y1="0" x2="52" y2="44" gradientUnits="userSpaceOnUse"><stop stopColor="hsl(var(--brand-violet))" /><stop offset="1" stopColor="hsl(var(--brand-glacier))" /></linearGradient></defs>}
      <g stroke={gradient ? `url(#${id})` : "currentColor"} strokeWidth="6.5">
        <rect x="0" y="10" width="32" height="23" rx="11.5" transform="rotate(-35 16 21.5)" />
        <rect x="20" y="10" width="32" height="23" rx="11.5" transform="rotate(-35 36 21.5)" />
      </g>
    </svg>
  );
}
