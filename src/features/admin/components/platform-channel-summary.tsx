import { FlaskConical, Plug, Settings, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { PlatformSetup } from '@/api/platform-issuance.api';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function PlatformChannelSummary({ setup, error }: { setup?: PlatformSetup; error: boolean }) {
  const { t } = useTranslation();
  if (!setup && !error) return <Skeleton className="h-11 rounded-lg" />;
  const ready = !error && setup?.issuerReady && setup.channelReady && setup.settings.enabled;
  const Icon = ready ? (setup.sandbox ? FlaskConical : Plug) : TriangleAlert;
  const reason = error || !setup ? 'unavailable'
    : !setup.issuerReady && !setup.hasToken ? 'incomplete'
    : !setup.issuerReady ? 'issuer'
    : !setup.hasToken ? 'channel'
    : !setup.settings.enabled ? 'paused'
    : !setup.channelReady ? 'channel'
    : setup.sandbox ? 'sandbox' : 'live';
  return (
    <section
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-lg border px-3.5 py-2 text-sm max-md:block',
        ready ? 'border-info-border bg-info-soft text-info-foreground' : 'border-warning-border bg-warning-soft text-warning-foreground',
      )}
      aria-label={t('admin.billing.channel.title')}
    >
      <Icon className="size-4 shrink-0 max-md:me-2 max-md:inline" aria-hidden="true" />
      <p className="min-w-0 flex-1 max-md:inline" role="status">
        <strong>{t(`admin.billing.channel.${reason}`)}.</strong>{' '}
        {t(!ready ? 'admin.billing.channel.draftHint' : setup.sandbox ? 'admin.billing.channel.testHint' : 'admin.billing.channel.liveHint')}
      </p>
      <Link to="/app/admin/settings/invoicing"
        className="inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-sm font-semibold text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:ms-1 max-md:inline max-md:underline">
        <Settings className="size-4 max-md:hidden" aria-hidden="true" />{t('admin.billing.channel.settings')}
      </Link>
    </section>
  );
}
