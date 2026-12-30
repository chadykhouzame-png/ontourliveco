import { useHoldingPage } from '@/hooks/useHoldingPage';
import FirstLight from '@/pages/FirstLight';
import Index from '@/pages/Index';

/**
 * Renders either the holding page or the full-site home based on the
 * `holding_page_enabled` site setting. Toggleable from the Admin Dashboard.
 *
 * There is no loading screen: the public page shows immediately using the
 * last known setting (the holding page on a first visit) and switches if the
 * setting turns out to be different.
 */
const RootGate = () => {
  const { enabled } = useHoldingPage();
  return enabled ? <FirstLight /> : <Index />;
};

export default RootGate;
