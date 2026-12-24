import { Suspense, useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/shared/error-boundary';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { refreshWork } from '@/lib/work-queries';
import { cn } from '@/lib/utils';
import { invalidateStayWork } from '@/queries/use-stay-journey';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { PanelContext, type PanelContextValue, type PanelOutcome } from './panel-context';
import { PanelDone } from './panel-done';
import { PanelFrame } from './panel-frame';
import { PanelLeaveGuard } from './panel-leave-guard';
import type { PanelDef } from './panel-registry';

interface PanelSheetProps {
  item: WorkItem;
  today: string;
  calendar?: HostCalendarResponse;
  phone: boolean;
  def: PanelDef;
  next?: WorkItem;
  onClose: () => void;
  onNext: () => void;
  onDone: () => void;
}

export function PanelSheet({ item, def, today, calendar, phone, next, onClose, onNext, onDone }: PanelSheetProps) {
  const client = useQueryClient();
  useWizardOpenFlag();
  const [outcome, setOutcome] = useState<{ id: string; said: PanelOutcome } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const id = item.row.id;
  const bookingId = item.bookingId ?? undefined;
  const Panel = def.Panel;

  const done = useCallback((said: PanelOutcome) => {
    setDirty(false);
    setOutcome({ id, said });
    onDone();
    refreshWork(client, 'write');
    for (const key of ['alloggiati', 'compliance', 'bookings']) void client.invalidateQueries({ queryKey: [key] });
    void invalidateStayWork(client, bookingId);
  }, [client, id, bookingId, onDone]);
  const leave = useCallback(() => {
    setDirty(false);
    setAsking(false);
    onClose();
  }, [onClose]);
  const askToClose = useCallback(() => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  }, [busy, dirty, onClose]);

  const stepAside = useCallback(() => {
    if (!busy && !dirty) onClose();
  }, [busy, dirty, onClose]);

  const context = useMemo<PanelContextValue>(
    () => ({ item, today, calendar, phone, automation: def.automation, done, close: askToClose, leave, stepAside, setDirty, setBusy }),
    [item, today, calendar, phone, def.automation, done, askToClose, leave, stepAside],
  );
  const said = outcome?.id === id ? outcome.said : null;

  return (
    <Sheet open onOpenChange={(open) => { if (!open) askToClose(); }}>
      <SheetContent side={phone ? 'bottom' : 'right'} aria-describedby={undefined} data-testid="today-panel" data-panel={def.kind}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')];
          (cards.find((card) => card.dataset.card === id) ?? cards[0])?.querySelector<HTMLElement>('[data-panel-open]')?.focus();
        }}
        className={cn('gap-0 bg-card motion-reduce:animate-none motion-reduce:transition-none', phone ? 'max-h-[92dvh]' : 'w-full max-w-[35rem] sm:max-w-[35rem]')}>
        <PanelContext.Provider value={context}>
          {said ? <PanelDone outcome={said} next={next} onNext={onNext} onClose={onClose} /> : (
            <ErrorBoundary key={id} fallbackRender={() => <PanelFrame failed={{ onRetry: () => window.location.reload() }} />}>
              <Suspense fallback={<PanelFrame loading />}>
                <Panel item={item} />
              </Suspense>
            </ErrorBoundary>
          )}
        </PanelContext.Provider>
        <PanelLeaveGuard dirty={dirty} asking={asking} onStay={() => setAsking(false)} onLeave={leave} />
      </SheetContent>
    </Sheet>
  );
}
