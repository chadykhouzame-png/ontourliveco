import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type HoldingState = { loading: boolean; enabled: boolean };

const CACHE_KEY = 'otl:holding-page-enabled';

function readCache(): boolean | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    return raw === 'true' ? true : raw === 'false' ? false : null;
  } catch {
    return null;
  }
}

function writeCache(enabled: boolean) {
  try {
    window.localStorage.setItem(CACHE_KEY, String(enabled));
  } catch {
    /* storage unavailable — the next visit just asks again */
  }
}

const toEnabled = (value: unknown) => value === true || value === 'true';

/**
 * Public read of the `holding_page_enabled` setting. It deliberately does not
 * go through the signed-in data client: that client waits for the session to
 * be restored (and refreshed) before any request, which used to hold the
 * public landing page behind account start-up.
 */
async function fetchHoldingFlag(): Promise<boolean | null> {
  const base = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return null;
  const res = await fetch(
    `${base}/rest/v1/site_settings?key=eq.holding_page_enabled&select=value`,
    { headers: { apikey: key, Accept: 'application/json' } },
  );
  if (!res.ok) return null;
  const rows = (await res.json()) as { value?: unknown }[];
  // No row means the setting was never saved: fail closed to the holding page.
  return rows.length ? toEnabled(rows[0].value) : true;
}

/**
 * Site-mode switch, kept in sync via realtime. The page never waits on it:
 * the last known answer (or the holding page, on a first visit) is used
 * straight away and corrected when the setting arrives. Defaults to `true`
 * on error so we fail closed to the holding page.
 */
export function useHoldingPage(): HoldingState {
  const [state, setState] = useState<HoldingState>(() => {
    const cached = readCache();
    return cached === null ? { loading: true, enabled: true } : { loading: false, enabled: cached };
  });

  useEffect(() => {
    let mounted = true;

    const apply = (enabled: boolean) => {
      writeCache(enabled);
      if (mounted) setState({ loading: false, enabled });
    };

    fetchHoldingFlag()
      .then((enabled) => {
        if (enabled !== null) apply(enabled);
        else if (mounted) setState((prev) => ({ ...prev, loading: false }));
      })
      .catch(() => {
        if (mounted) setState((prev) => ({ ...prev, loading: false }));
      });

    const channel = supabase
      .channel(`site_settings_holding_${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'site_settings', filter: 'key=eq.holding_page_enabled' },
        (payload) => {
          const row = (payload.new ?? payload.old) as { value?: unknown } | null;
          apply(toEnabled(row?.value));
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  return state;
}
