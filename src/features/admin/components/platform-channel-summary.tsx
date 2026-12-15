import { BadgeCheck, FlaskConical, Settings2, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { PlatformSetup } from '@/api/platform-issuance.api';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function PlatformChannelSummary({ setup, error }: { setup?: PlatformSetup; error: boolean }) {
  const { t } = useTranslation();
  if (!setup && !error) return <Skeleton className="h-20 rounded-xl" />;
  const ready = !error && setup?.issuerReady && setup.channelReady && setup.settings.enabled;
  const Icon = ready ? (setup.sandbox ? FlaskConical : BadgeCheck) : TriangleAlert;
  const reason = error || !setup ? 'unavailable'
    : !setup.issuerReady && !setup.hasToken ? 'incomplete'
    : !setup.issuerReady ? 'issuer'
    : !setup.hasToken ? 'channel'
    : !setup.settings.enabled ? 'paused'
    : !setup.channelReady ? 'channel'
    : setup.sandbox ? 'sandbox' : 'live';
  return (
    <section
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-4 text-sm sm:px-5"
      aria-label={t('admin.billing.channel.title')}
    >
      <div className="flex min-w-0 flex-1 basis-72 gap-3" role="status">
        <span className={cn(
          'grid size-10 shrink-0 place-items-center rounded-lg',
          ready ? (setup.sandbox ? 'bg-info-soft text-info-foreground' : 'bg-success-soft text-success-foreground')
            : 'bg-warning-soft text-warning-foreground',
        )}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-2 font-semibold">
            {t(`admin.billing.channel.${reason}`)}
            {setup && !error && (
              <span className="rounded border bg-surface-2 px-2 py-0.5 text-xs">
                {t(setup.sandbox ? 'admin.billing.testMode' : 'admin.billing.liveMode')}
              </span>
            )}
          </div>
          <p className="mt-1 text-muted-foreground">
            {t(!ready ? 'admin.billing.channel.draftHint' : setup.sandbox ? 'admin.billing.channel.testHint' : 'admin.billing.channel.liveHint')}
          </p>
        </div>
      </div>
      <Button asChild size="sm" variant="outline" className="max-sm:ml-[3.25rem]">
        <Link to="/app/admin/settings/invoicing">
          <Settings2 className="size-4" aria-hidden />{t('admin.billing.channel.settings')}
        </Link>
      </Button>
    </section>
  );
}
