import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight, PenLine, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { useWorkLog } from '@/queries/use-host-automations';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';
import { AlloggiatiAutomation } from './alloggiati-automation';
import { AUTOMATION_KINDS, isHostKind, isWithoutAi, timesLastMonth, type AutomationKind } from './automation-model';
import type { AutomationRequest } from './automation-store';
import { HostAutomation } from './host-automation';
import { RepliesAutomation } from './replies-automation';
import { RoutineAutomation } from './routine-automation';
import { ASSISTANT_PATH, ROUTINES_PATH, useAutomationOffers, type AutomationOffers } from './use-automation-offers';

export interface AutomationDone {
  title: string;
  body: string;
}

function Overview({ offers, onPick }: { offers: AutomationOffers; onPick: (kind: AutomationKind) => void }) {
  const { t } = useTranslation();
  const log = useWorkLog();
  const kinds = AUTOMATION_KINDS.filter((kind) => kind !== 'custom' && offers[kind]);
  if (kinds.length === 0 && !offers.custom) return <p role="status">{t('automation.overview.none')}</p>;
  return (
    <div className="space-y-5" data-testid="automation-overview">
      {[false, true].map((withoutAi) => {
        const group = kinds.filter((kind) => isWithoutAi(kind) === withoutAi);
        if (group.length === 0 && (withoutAi || !offers.custom)) return null;
        return (
          <section key={String(withoutAi)}>
            <h3 className="text-sm font-semibold">{t(withoutAi ? 'automation.overview.casazen' : 'automation.overview.ai')}</h3>
            <ul role="list" className="divide-y">
              {group.map((kind) => {
                const times = timesLastMonth(kind, log.data);
                const active = 'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-success-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring';
                const manage = t('automation.overview.manage', { title: t(`automation.kind.${kind}.short`) });
                return (
                <li key={kind} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold wrap-anywhere">{t(`automation.kind.${kind}.short`)}</p>
                    <p className="text-sm text-muted-foreground wrap-anywhere">{times ? t('automationMore.times', { count: times }) : t(`automation.kind.${kind}.hint`)}</p>
                  </div>
                  {offers[kind] === 'active' && isHostKind(kind) ? (
                    <button type="button" aria-label={manage} className={active} onClick={() => onPick(kind)} data-testid={`automation-manage-${kind}`}>
                      <Check aria-hidden="true" className="size-4" />{t('automation.overview.active')}
                    </button>
                  ) : offers[kind] === 'active' ? (
                    <Link to={kind === 'replies' ? ASSISTANT_PATH : ROUTINES_PATH} aria-label={manage} className={active}>
                      <Check aria-hidden="true" className="size-4" />{t('automation.overview.active')}
                    </Link>
                  ) : (
                    <Button type="button" variant="outline" className={cn('min-h-11 shrink-0', withoutAi ? 'text-(--ink-700)' : 'border-(--ametista-300) text-(--ametista-700)')}
                      aria-label={t('automation.forWork', { action: t(withoutAi ? 'automation.giveToCasaZen' : 'automation.giveToAi'), title: t(`automation.kind.${kind}.short`) })}
                      data-testid={`automation-pick-${kind}`} onClick={() => onPick(kind)}>
                      {t(withoutAi ? 'automation.giveToCasaZen' : 'automation.overview.toAi')}
                    </Button>
                  )}
                </li>
                );
              })}
            </ul>
            {!withoutAi && offers.custom ? (
              <button type="button" onClick={() => onPick('custom')} data-testid="automation-pick-custom"
                className="mt-2 flex min-h-14 w-full items-center gap-3 rounded-lg border border-dashed border-(--ametista-300) bg-(--ametista-50) p-3 text-left hover:bg-(--ametista-100) focus-visible:outline-2 focus-visible:outline-ring">
                <PenLine aria-hidden="true" className="size-5 shrink-0 text-(--ametista-700)" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t('automation.overview.customTitle')}</span>
                  <span className="block text-sm text-muted-foreground">{t('automation.overview.customHint')}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-(--ametista-700)" />
              </button>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function Done({ done, onClose }: { done: AutomationDone; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="space-y-3 py-6 text-center" data-testid="automation-done">
      <span aria-hidden="true" className="mx-auto grid size-14 place-items-center rounded-full bg-(--ametista-700) text-white"><Check className="size-7" /></span>
      <p className="text-xl font-semibold tracking-tight">{done.title}</p>
      <p className="text-muted-foreground">{done.body}</p>
      <Button type="button" className="min-h-11" onClick={onClose}>{t('automation.done.close')}</Button>
    </div>
  );
}

export default function AutomationPanel({ request, onClose }: { request: AutomationRequest; onClose: () => void }) {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const offers = useAutomationOffers();
  const [picked, setPicked] = useState<AutomationKind | undefined>(request.kind);
  const [done, setDone] = useState<AutomationDone | null>(null);
  const [busy, setBusy] = useState(false);
  const { pathname } = useLocation();
  const [openedOn] = useState(pathname);
  useWizardOpenFlag();
  useEffect(() => {
    if (pathname !== openedOn) onClose();
  }, [pathname, openedOn, onClose]);

  const kind = picked && offers[picked] ? picked : undefined;
  const withoutAi = kind ? isWithoutAi(kind) : false;
  const Icon = withoutAi ? RefreshCw : Sparkles;
  const needsModule = kind ? offers[kind] === 'needsModule' : false;
  const shared = { needsModule, onBack: request.kind ? undefined : () => setPicked(undefined), onClose, onDone: setDone, onBusy: setBusy };

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <SheetContent side={phone ? 'bottom' : 'right'} aria-describedby={undefined} data-testid="automation-panel" data-kind={kind ?? 'overview'}
        className={cn('gap-0', phone ? 'max-h-[92dvh]' : 'w-full max-w-lg sm:max-w-lg')}>
        <div className={cn('shrink-0 border-b px-5 pb-4 pr-14', phone ? 'pt-1' : 'pt-5')}>
          <p className="flex items-center gap-2.5 text-sm font-semibold text-muted-foreground">
            <span aria-hidden="true" className={cn('grid size-8 place-items-center rounded-md', withoutAi ? 'bg-(--ink-100) text-(--ink-700)' : 'bg-(--ametista-100) text-(--ametista-700)')}>
              <Icon className="size-4" />
            </span>
            {t(!kind ? 'automation.open' : withoutAi ? 'automation.badge.casazen' : 'automation.badge.ai')}
          </p>
          <SheetTitle className="mt-2 text-xl leading-tight font-semibold tracking-tight text-balance">
            {kind ? t(`automation.kind.${kind}.title`) : t('automation.overview.title')}
          </SheetTitle>
          {kind ? null : <p className="mt-1 text-sm text-muted-foreground">{t('automation.overview.intro')}</p>}
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5">
          {done ? <Done done={done} onClose={onClose} />
            : kind === 'cleaning' || kind === 'custom' ? <RoutineAutomation key={kind} kind={kind} text={kind === 'custom' ? request.text : undefined} subjectId={request.subjectId} subject={request.subject} onPick={setPicked} {...shared} />
              : kind === 'replies' ? <RepliesAutomation {...shared} />
                : kind === 'alloggiati' ? <AlloggiatiAutomation propertyId={request.propertyId} {...shared} />
                  : kind && isHostKind(kind) ? <HostAutomation key={kind} kind={kind} propertyId={request.propertyId} subjectId={request.subjectId} subject={request.subject} {...shared} />
                    : <Overview offers={offers} onPick={setPicked} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
