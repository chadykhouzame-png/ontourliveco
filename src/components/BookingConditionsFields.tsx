import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CANCELLATION_DAY_OPTIONS, type BookingTerms, type LateCancellation } from '@/lib/bookingTerms';

interface BookingConditionsFieldsProps {
  value: BookingTerms;
  onChange: (next: BookingTerms) => void;
  idPrefix?: string;
}

/** Form fields for cancellation notice, deposit and late-cancellation choice. */
export default function BookingConditionsFields({ value, onChange, idPrefix = 'terms' }: BookingConditionsFieldsProps) {
  const set = (patch: Partial<BookingTerms>) => onChange({ ...value, ...patch });
  const dayOptions = [...CANCELLATION_DAY_OPTIONS] as number[];
  if (value.cancellationDays != null && value.cancellationDays > 0 && !dayOptions.includes(value.cancellationDays)) {
    dayOptions.push(value.cancellationDays);
    dayOptions.sort((a, b) => a - b);
  }
  const hasDeposit = value.depositPercent > 0;
  const hasNotice = value.cancellationDays != null && value.cancellationDays > 0;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-cancellation`}>Cancellation period</Label>
        <Select
          value={value.cancellationDays == null ? 'none' : String(value.cancellationDays)}
          onValueChange={(v) => set({ cancellationDays: v === 'none' ? null : parseInt(v, 10) })}
        >
          <SelectTrigger id={`${idPrefix}-cancellation`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Not set</SelectItem>
            <SelectItem value="0">Cancel any time</SelectItem>
            {dayOptions.map((d) => (
              <SelectItem key={d} value={String(d)}>{d} days before the gig</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">How much notice a venue must give to cancel without charge.</p>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-secondary/30 p-4">
        <div>
          <Label htmlFor={`${idPrefix}-deposit-on`} className="font-medium">Require a deposit</Label>
          <p className="text-sm text-muted-foreground">Paid by the venue when the booking is accepted.</p>
        </div>
        <Switch
          id={`${idPrefix}-deposit-on`}
          checked={hasDeposit}
          onCheckedChange={(on) => set({ depositPercent: on ? 50 : 0, depositRefundable: on ? value.depositRefundable : false })}
        />
      </div>

      {hasDeposit && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-deposit`}>Deposit (% of the fee)</Label>
            <Input
              id={`${idPrefix}-deposit`}
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={value.depositPercent}
              onChange={(e) => {
                const n = parseInt(e.target.value, 10);
                set({ depositPercent: Number.isFinite(n) ? Math.min(100, Math.max(1, n)) : 1 });
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-secondary/30 p-4">
            <Label htmlFor={`${idPrefix}-refundable`} className="font-medium">Deposit is refundable</Label>
            <Switch
              id={`${idPrefix}-refundable`}
              checked={value.depositRefundable}
              onCheckedChange={(on) => set({ depositRefundable: on })}
            />
          </div>
        </div>
      )}

      {hasNotice && (
        <div className="space-y-2">
          <Label id={`${idPrefix}-late-label`}>If a venue cancels with less notice</Label>
          <RadioGroup
            aria-labelledby={`${idPrefix}-late-label`}
            value={value.lateCancellation}
            onValueChange={(v) => set({ lateCancellation: v as LateCancellation })}
            className="gap-2"
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem value="full_fee" id={`${idPrefix}-late-full`} />
              <Label htmlFor={`${idPrefix}-late-full`} className="font-normal">The full agreed fee is still owed</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="deposit_only" id={`${idPrefix}-late-deposit`} />
              <Label htmlFor={`${idPrefix}-late-deposit`} className="font-normal">Only the deposit is kept</Label>
            </div>
          </RadioGroup>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-note`}>Anything else venues should know (optional)</Label>
        <Textarea
          id={`${idPrefix}-note`}
          value={value.note ?? ''}
          onChange={(e) => set({ note: e.target.value })}
          maxLength={500}
          rows={3}
          placeholder="e.g. Travel and accommodation are arranged by the venue for interstate gigs."
        />
      </div>
    </div>
  );
}
