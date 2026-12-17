import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Mail, Smartphone, type LucideIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { NOTIFICATION_PREFERENCES_PATH } from '@/features/profile/notification-preferences-model';
import { useNow } from '@/hooks/use-now';
import { cn } from '@/lib/utils';
import { useGuestExtraRequest, useGuestExtraRequests } from '@/queries/use-guest-extra-requests';
import { GUEST_EXTRA_REQUEST_TABS, type GuestExtraRequest, type GuestExtraRequestTab } from '@/types/guest-extra-request.types';
import { GuestRequestCard } from './components/guest-request-card';
import { GuestRequestDeclineDialog } from './components/guest-request-decline-dialog';
import { TAB_TEXTS, guestRequestCardId, requestActionParam, tabOfRequest, tabParam } from './guest-request-model';

export function GuestRequestsPage() {
  const { t } = useTranslation();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const requestId = params.get('request') ?? '';
  const action = requestActionParam(params.get('action'));
  const target = useGuestExtraRequest(requestId, requestId !== '');
  const chosenTab = tabParam(params.get('tab'));
  const tab: GuestExtraRequestTab = chosenTab ?? (target.data ? tabOfRequest(target.data) : 'todo');
  const waitingForTarget = !chosenTab && requestId !== '' && target.isPending;
  const list = useGuestExtraRequests(tab, { enabled: !waitingForTarget });
  const [declining, setDeclining] = useState<GuestExtraRequest | null>(null);
  const handled = useRef<string | null>(null);

  const items = list.data?.items ?? [];
  const counts = list.data?.counts;
  const targetInList = items.find((item) => item.id === requestId);

  const dropAction = useCallback(() => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('action');
      return next;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => {
    if (!targetInList || list.isPlaceholderData) return;
    const key = `${targetInList.id}:${action ?? ''}`;
    if (handled.current === key) return;
    handled.current = key;
    const card = document.getElementById(guestRequestCardId(targetInList.id));
    card?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    if (action === 'approve' && tabOfRequest(targetInList) === 'todo') {
      card?.querySelector<HTMLElement>('[data-guest-request-approve]')?.focus();
    } else if (action !== 'decline') {
      card?.focus();
    }
    if (action === 'approve') dropAction();
  }, [targetInList, action, list.isPlaceholderData, dropAction]);

  const linkedDecline = action === 'decline' && targetInList && !list.isPlaceholderData && tabOfRequest(targetInList) === 'todo' ? targetInList : null;
  const closeDecline = () => {
    setDeclining(null);
    if (action) dropAction();
  };

  const chooseTab = (next: GuestExtraRequestTab) => {
    setParams(new URLSearchParams({ tab: next }), { replace: true });
  };

  return (
    <div className="space-y-[18px]" data-testid="guest-requests-page">
      <PageHeader title={t('guestRequests.title')} description={t('guestRequests.description')} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="@container flex min-w-0 flex-col gap-3.5" aria-label={t('guestRequests.listLabel')}>
          <div role="group" aria-label={t('guestRequests.tabsLabel')} className="flex flex-wrap gap-2">
            {GUEST_EXTRA_REQUEST_TABS.map((value) => {
              const selected = value === tab;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  data-testid={`guest-requests-tab-${value}`}
                  onClick={() => chooseTab(value)}
                  className={cn(
                    'min-h-10 rounded-full border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 pointer-coarse:min-h-11',
                    selected ? 'border-[var(--ink-700)] bg-[var(--ink-700)] text-white' : 'border-border-strong bg-card text-foreground hover:bg-muted',
                  )}
                >
                  {t(TAB_TEXTS[value].labelKey)}
                  {counts ? ` · ${counts[value] ?? 0}` : ''}
                </button>
              );
            })}
          </div>

          {waitingForTarget || list.isPending ? (
            <div role="status" aria-busy="true" className="space-y-3.5">
              <span className="sr-only">{t('guestRequests.loading')}</span>
              <Skeleton className="h-44 w-full rounded-xl motion-reduce:animate-none" />
              <Skeleton className="h-44 w-full rounded-xl motion-reduce:animate-none" />
            </div>
          ) : list.isError && !list.data ? (
            <ErrorState testId="guest-requests-error" title={t('guestRequests.loadError')} error={list.error} onRetry={() => void list.refetch()} />
          ) : items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border-strong bg-card p-10 text-center text-sm text-foreground/75" data-testid="guest-requests-empty">
              {t('guestRequests.empty')}
            </p>
          ) : (
            items.map((request) => (
              <GuestRequestCard key={request.id} request={request} now={now} highlighted={request.id === requestId} onDecline={setDeclining} />
            ))
          )}
        </section>

        <aside className="hidden flex-col gap-3.5 text-sm md:flex" aria-label={t('guestRequests.side.label')}>
          <section className="flex flex-col gap-3 rounded-xl border bg-card p-[18px]">
            <h2 className="m-0 text-[15px] font-bold">{t('guestRequests.side.channelsTitle')}</h2>
            <Channel icon={Bell} tile="bg-primary-soft text-primary-text" title={t('guestRequests.side.app')} hint={t('guestRequests.side.appHint')} />
            <Channel icon={Smartphone} tile="bg-[var(--salvia-100)] text-[var(--salvia-600)]" title={t('guestRequests.side.push')} hint={t('guestRequests.side.pushHint')} />
            <Channel icon={Mail} tile="bg-info-soft text-info-foreground" title={t('guestRequests.side.email')} hint={t('guestRequests.side.emailHint')} />
            <Link to={NOTIFICATION_PREFERENCES_PATH} className="text-[13px] font-semibold text-primary-text hover:underline">
              {t('guestRequests.side.change')}
            </Link>
          </section>
          <section className="flex flex-col gap-2 rounded-xl bg-surface-2 p-[18px] text-[13px] leading-normal text-foreground/85">
            <h2 className="m-0 text-[15px] font-bold text-foreground">{t('guestRequests.side.rulesTitle')}</h2>
            <p><Trans i18nKey="guestRequests.side.rulePay" components={{ strong: <strong /> }} /></p>
            <p>{t('guestRequests.side.ruleReminders')}</p>
            <p>{t('guestRequests.side.ruleLapse')}</p>
            <p>{t('guestRequests.side.ruleUndecided')}</p>
          </section>
        </aside>
      </div>

      <GuestRequestDeclineDialog request={declining ?? linkedDecline} onClose={closeDecline} />
    </div>
  );
}

function Channel({ icon: Icon, tile, title, hint }: { icon: LucideIcon; tile: string; title: string; hint: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className={cn('grid size-[34px] shrink-0 place-items-center rounded-[9px]', tile)}>
        <Icon className="size-[18px]" strokeWidth={1.8} />
      </span>
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground">{hint}</div>
      </div>
    </div>
  );
}
