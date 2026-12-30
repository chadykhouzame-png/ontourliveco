import { Link } from "react-router-dom";

import { ContinuumMark } from "@/components/ContinuumMark";
import { cn } from "@/lib/utils";

type Size = "sm" | "md" | "lg";

const HEIGHTS: Record<Size, string> = {
  sm: "h-7 w-8",
  md: "h-8 w-9",
  lg: "h-10 w-11",
};
const WORDMARK: Record<Size, string> = {
  sm: "text-xl",
  md: "text-[23px]",
  lg: "text-[28px]",
};

interface BrandLockupProps {
  /** Height ramp. Header uses `md`, splash/legal pages use `lg`. */
  size?: Size;
  /** Wrap the lockup in a Link to `/`. Defaults to true. */
  asLink?: boolean;
  /** Extra classes on the outer element. */
  className?: string;
  /** Image element classes (e.g. to override the height ramp). */
  imgClassName?: string;
  /** For above-the-fold placements (header) — set false to eager-load. */
  lazy?: boolean;
}

/** Shared, theme-aware Continuum lockup for every existing app surface. */
export const BrandLockup = ({
  size = "md",
  asLink = true,
  className,
  imgClassName,
  lazy = true,
}: BrandLockupProps) => {
  const heightClasses = HEIGHTS[size];

  const picture = (
    <span className="inline-flex items-center gap-2.5 text-foreground" role="img" aria-label="On Tour Live">
      <ContinuumMark className={cn(heightClasses, imgClassName)} />
      <span className={cn("font-display tracking-[-0.055em] normal-case whitespace-nowrap", WORDMARK[size])}>
        <span className="font-bold">ontour</span><span className="font-normal">live</span>
      </span>
    </span>
  );

  if (!asLink) {
    return <span className={cn("inline-flex items-center", className)}>{picture}</span>;
  }

  return (
    <Link
      to="/"
      aria-label="On Tour Live — home"
      className={cn("inline-flex items-center", className)}
    >
      {picture}
    </Link>
  );
};

export default BrandLockup;
