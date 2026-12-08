import type { AudienceReason, SegmentPreviewResult } from '@/types/campaign.types';

// The order of the server (CrmContactRules.AudienceReasons): best first, every guest counted once under the best of its addresses.
export const AUDIENCE_REASONS: readonly AudienceReason[] = [
  'reachable',
  'capped',
  'not_confirmed',
  'no_basis',
  'ota_forward',
  'test_address',
  'undeliverable',
  'suppressed',
  'no_email',
];

export const BAR_COLOR: Record<AudienceReason, string> = {
  reachable: 'bg-success-foreground',
  capped: 'bg-info-foreground',
  not_confirmed: 'bg-warning-foreground',
  no_basis: 'bg-warning-foreground/60',
  ota_forward: 'bg-warning-foreground/35',
  test_address: 'bg-muted-foreground/50',
  undeliverable: 'bg-danger-foreground/70',
  suppressed: 'bg-danger-foreground',
  no_email: 'bg-muted-foreground/25',
};

export type ReasonAction = 'monthlyLimit' | 'confirm' | 'askConsent' | 'import' | null;

// What the host can do about each reason. Nothing makes an opt-out, a bounce or a test address reachable, and a portal relay address is
// not the guest's: the only way to reach those guests is a consent collected at check-in or on the guest pages.
export const REASON_ACTION: Record<AudienceReason, ReasonAction> = {
  reachable: null,
  capped: 'monthlyLimit',
  not_confirmed: 'confirm',
  no_basis: 'askConsent',
  ota_forward: 'askConsent',
  test_address: null,
  undeliverable: null,
  suppressed: null,
  no_email: 'import',
};

export const isAudienceReason = (value: string | null | undefined): value is AudienceReason =>
  AUDIENCE_REASONS.includes(value as AudienceReason);

export function reasonCounts(result: SegmentPreviewResult | undefined): Array<{ reason: AudienceReason; count: number }> {
  const reasons = result?.reasons ?? {};
  return AUDIENCE_REASONS.map((reason) => ({ reason, count: reasons[reason] ?? 0 })).filter((item) => item.count > 0);
}

// The biggest reason that keeps guests out of the e-mails, the one worth a line on a card.
export function topBlockingReason(result: SegmentPreviewResult | undefined): { reason: AudienceReason; count: number } | null {
  const blocking = reasonCounts(result).filter((item) => item.reason !== 'reachable');
  if (blocking.length === 0) return null;
  return blocking.reduce((best, item) => (item.count > best.count ? item : best));
}
