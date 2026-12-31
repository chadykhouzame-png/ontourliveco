import { ShieldCheck } from 'lucide-react';
import { describeTerms, type BookingTerms } from '@/lib/bookingTerms';
import { cn } from '@/lib/utils';

interface BookingConditionsProps {
  terms: BookingTerms;
  title?: string;
  className?: string;
}

/** The artist's cancellation and deposit conditions, as a short readable list. */
export default function BookingConditions({ terms, title = 'Booking conditions', className }: BookingConditionsProps) {
  const lines = describeTerms(terms);
  return (
    <section
      aria-label={title}
      data-testid="booking-conditions"
      className={cn('rounded-xl border border-border/50 bg-muted/40 px-4 py-3', className)}
    >
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {title}
      </p>
      <ul className="list-disc space-y-1 pl-4 text-sm text-foreground">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
