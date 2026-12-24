import { reachableEntry } from '@/features/account/account-home-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useConnectStatus } from '@/queries/use-connect';
import { useCalendarOverview } from '@/queries/use-property-ical';
import { useWhatsAppNumbers } from '@/queries/use-whatsapp-numbers';
import { resolveConnectUiStatus } from '@/types/connect.types';

const CHANNELS_PATH = '/app/short-rent/channels';
const PAYMENTS_PATH = '/app/short-rent/settings/payments';
const WHATSAPP_PATH = '/app/short-rent/settings/whatsapp';

export type IntegrationId = 'calendars' | 'payments' | 'whatsapp';

export type IntegrationStatus = 'loading' | 'active' | 'pending' | 'inactive' | 'unknown';

export interface Integration {
  id: IntegrationId;
  href: string;
  status: IntegrationStatus;
  count?: number;
  /** Reads its state again: what a page offers when the state is `unknown` (the read failed), so that it is never told as «nothing is on». */
  reload?: () => void;
}

export function useIntegrations(): Integration[] {
  const { contexts, hasPermission } = useWorkspace();
  const reach = { contexts, hasPermission };
  const canCalendars = reachableEntry([CHANNELS_PATH], reach) !== undefined;
  const canPayments = reachableEntry([PAYMENTS_PATH], reach) !== undefined;
  const canWhatsApp = useFeatureFlags().flags.whatsAppHub && reachableEntry([WHATSAPP_PATH], reach) !== undefined;
  const calendars = useCalendarOverview(canCalendars);
  const payments = useConnectStatus(false, canPayments);
  const whatsApp = useWhatsAppNumbers(canWhatsApp);

  const integrations: Integration[] = [];

  if (canCalendars) {
    const properties = Array.isArray(calendars.data?.properties) ? calendars.data.properties : null;
    const linked = properties?.reduce((total, property) => total + (Array.isArray(property.feeds) ? property.feeds.length : 0), 0) ?? 0;
    integrations.push({
      id: 'calendars',
      href: CHANNELS_PATH,
      status: properties ? (linked > 0 ? 'active' : 'inactive') : calendars.isPending ? 'loading' : 'unknown',
      count: linked,
      reload: () => void calendars.refetch(),
    });
  }

  if (canPayments) {
    const connect = payments.data && typeof payments.data === 'object' ? resolveConnectUiStatus(payments.data) : undefined;
    integrations.push({
      id: 'payments',
      href: PAYMENTS_PATH,
      status: connect === 'active' ? 'active' : connect === 'pending' ? 'pending' : connect ? 'inactive' : payments.isPending ? 'loading' : 'unknown',
      reload: () => void payments.refetch(),
    });
  }

  if (canWhatsApp) {
    const numbers = Array.isArray(whatsApp.data?.numbers) ? whatsApp.data.numbers : null;
    const connected = numbers?.filter((number) => number.connected).length ?? 0;
    integrations.push({
      id: 'whatsapp',
      href: WHATSAPP_PATH,
      status: numbers ? (connected > 0 ? 'active' : 'inactive') : whatsApp.isPending ? 'loading' : 'unknown',
      count: connected,
      reload: () => void whatsApp.refetch(),
    });
  }

  return integrations;
}
