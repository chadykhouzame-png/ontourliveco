import { AlertCircle } from 'lucide-react';

export interface PayoutRecoveryState {
  code?: 'account_unavailable' | 'stripe_permissions' | 'stripe_unavailable';
  error?: string;
}

export const PayoutRecoveryNotice = ({ code, error }: PayoutRecoveryState) => {
  if (!error) return null;
  return (
    <div role="alert" className="flex items-start gap-2 p-3 rounded-xl bg-warning/10 border border-warning/20">
      <AlertCircle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
      <div>
        <p className="font-medium">{code === 'stripe_unavailable' ? 'Payout check unavailable' : 'Payout connection needs attention'}</p>
        <p className="text-sm text-muted-foreground">{error}</p>
        <p className="text-sm text-muted-foreground mt-2">Do not restart with a new account until the existing account and any funds have been checked.</p>
      </div>
    </div>
  );
};