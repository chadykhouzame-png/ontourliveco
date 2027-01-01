import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { payoutFailure } from '../../supabase/functions/_shared/payout-errors';

const { invoke, toast } = vi.hoisted(() => ({ invoke: vi.fn(), toast: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
import PayoutSetupChecklist from '@/components/PayoutSetupChecklist';
import { StripeConnectSetup } from '@/components/StripeConnectSetup';

const failure = { ...payoutFailure({ code: 'account_invalid' }), account_created: false,
  has_account: false, onboarding_complete: false, charges_enabled: false, payouts_enabled: false };
const ready = { account_created: true, has_account: true, onboarding_complete: true,
  charges_enabled: true, payouts_enabled: true, webhook_received: true };

describe('payout panels', () => {
  beforeEach(() => { invoke.mockReset(); });
  it('keeps inaccessible payouts disabled and can retry verification', async () => {
    invoke.mockResolvedValueOnce({ data: failure, error: null }).mockResolvedValue({ data: ready, error: null });
    render(<PayoutSetupChecklist />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Your saved account has not been changed');
    expect(screen.queryByRole('button', { name: 'Start Stripe onboarding' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry payout check' }));
    expect(await screen.findByText('Payouts are ready')).toBeInTheDocument();
  });
  it('does not report payments active after a failed status check', async () => {
    invoke.mockResolvedValueOnce({ data: failure, error: null }).mockResolvedValue({ data: ready, error: null });
    render(<StripeConnectSetup artistId="artist-test" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Payout connection needs attention');
    expect(screen.queryByText('Payments active')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry payout check' }));
    expect(await screen.findByText('Payments active')).toBeInTheDocument();
  });
  it('does not keep a previously verified state after a network failure', async () => {
    invoke.mockResolvedValueOnce({ data: ready, error: null }).mockRejectedValue(new Error('network failure'));
    render(<PayoutSetupChecklist />);
    await screen.findByText('Payouts are ready');
    await userEvent.click(screen.getByRole('button', { name: 'Re-verify' }));
    expect(await screen.findByText('Payout check unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Payouts are ready')).not.toBeInTheDocument();
  });
});

function handlerFor(name: string, options: { saved?: string | null; stripeError?: object; authenticated?: boolean } = {}) {
  const artist = { id: 'artist-test', stripe_account_id: options.saved === undefined ? 'acct_existing' : options.saved,
    artist_name: 'Test artist', stripe_onboarding_complete: false };
  const update = vi.fn();
  const chain: any = { select: vi.fn(() => chain), eq: vi.fn(() => chain), is: vi.fn(() => chain),
    order: vi.fn(() => chain), limit: vi.fn(() => chain),
    single: vi.fn(async () => ({ data: artist, error: null })),
    maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    update: update.mockImplementation(() => chain) };
  const retrieve = options.stripeError ? vi.fn().mockRejectedValue(options.stripeError) :
    vi.fn().mockResolvedValue({ details_submitted: false, charges_enabled: false, payouts_enabled: false });
  const stripe = { accounts: { retrieve, create: vi.fn().mockResolvedValue({ id: 'acct_new' }),
    createLoginLink: options.stripeError ? vi.fn().mockRejectedValue(options.stripeError) : vi.fn().mockResolvedValue({ url: 'https://connect.stripe.com/test' }) },
    accountLinks: { create: vi.fn().mockResolvedValue({ url: 'https://connect.stripe.com/test' }) } };
  let handler: (req: Request) => Promise<Response>;
  const source = readFileSync(`${process.cwd()}/supabase/functions/${name}/index.ts`, 'utf8').replace(/^import .*;\n/gm, '');
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  new Function('serve', 'Stripe', 'createClient', 'Deno', 'corsHeaders', 'payoutFailure', js)(
    (fn: typeof handler) => { handler = fn; }, function () { return stripe; },
    () => ({ from: () => chain, auth: { getUser: async () => ({ data: { user: options.authenticated === false ? null : { id: 'owner-test' } }, error: null }) } }),
    { env: { get: () => 'test-only' } }, { 'Access-Control-Allow-Origin': '*' }, payoutFailure,
  );
  return { handler: handler!, stripe, update, chain, log };
}

describe('payout functions preserve saved accounts', () => {
  for (const name of ['verify-payout-setup', 'check-connect-status', 'create-connect-account', 'stripe-connect-dashboard']) {
    it(`${name} returns recovery guidance without changing an inaccessible account`, async () => {
      const h = handlerFor(name, { stripeError: { code: 'account_invalid', message: 'private-provider-details' } });
      try {
        const response = await h.handler(new Request('https://app.test', { method: 'POST', headers: { Authorization: 'Bearer test-only' } }));
        const body = await response.json();
        expect(body.code).toBe('account_unavailable');
        expect(body.onboarding_complete).toBe(false);
        expect(JSON.stringify(body)).not.toContain('private-provider-details');
        expect(h.update).not.toHaveBeenCalled();
        expect(h.stripe.accounts.create).not.toHaveBeenCalled();
        expect(h.stripe.accountLinks.create).not.toHaveBeenCalled();
        expect(h.log.mock.calls.flat().join(' ')).not.toContain('private-provider-details');
      } finally { h.log.mockRestore(); }
    });
    it(`${name} requires the signed-in owner`, async () => {
      const h = handlerFor(name, { authenticated: false });
      try {
        const response = await h.handler(new Request('https://app.test', { method: 'POST', headers: { Authorization: 'Bearer test-only' } }));
        expect(response.status).toBe(401);
        expect(h.stripe.accounts.retrieve).not.toHaveBeenCalled();
        expect(h.update).not.toHaveBeenCalled();
      } finally { h.log.mockRestore(); }
    });
  }
  it('reuses an accessible saved account without creating a new account', async () => {
    const h = handlerFor('create-connect-account');
    try {
      const response = await h.handler(new Request('https://app.test', { method: 'POST', headers: { Authorization: 'Bearer test-only', Origin: 'https://ontourlive.co' } }));
      expect((await response.json()).url).toBe('https://connect.stripe.com/test');
      expect(h.stripe.accounts.retrieve).toHaveBeenCalledWith('acct_existing');
      expect(h.stripe.accountLinks.create).toHaveBeenCalledWith(expect.objectContaining({ account: 'acct_existing' }));
      expect(h.stripe.accounts.create).not.toHaveBeenCalled();
    } finally { h.log.mockRestore(); }
  });
  it('does not open onboarding when saving a new account fails', async () => {
    const h = handlerFor('create-connect-account', { saved: null });
    try {
      const response = await h.handler(new Request('https://app.test', { method: 'POST', headers: { Authorization: 'Bearer test-only' } }));
      expect((await response.json()).code).toBe('stripe_unavailable');
      expect(h.stripe.accountLinks.create).not.toHaveBeenCalled();
      expect(h.chain.is).toHaveBeenCalledWith('stripe_account_id', null);
    } finally { h.log.mockRestore(); }
  });
});