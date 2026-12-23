import { StatusBadge } from '@/components/shared/status/status-badge';
import type { PropertyStatus, StatusIconName } from '@/lib/status-dictionary';

const STATE_ICONS: Partial<Record<PropertyStatus, StatusIconName>> = { Active: 'check', Pending: 'alert-triangle' };

/** The state of a property in a row of the list: rounder and quieter than the badge of its page. */
export function PropertyStatePill({ status }: { status: PropertyStatus }) {
  return <StatusBadge kind="property" status={status} icon={STATE_ICONS[status]} look={status === 'Paused' ? 'plain' : 'pill'} />;
}
