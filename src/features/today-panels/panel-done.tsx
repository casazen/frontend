import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SheetTitle } from '@/components/ui/sheet';
import { workTitle, type WorkItem } from '@/features/dashboard/lib/work-model';
import { PanelAutomation } from './panel-automation';
import type { PanelOutcome } from './panel-context';

interface PanelDoneProps {
  outcome: PanelOutcome;
  next?: WorkItem;
  onNext: () => void;
  onClose: () => void;
}

export function PanelDone({ outcome, next, onNext, onClose }: PanelDoneProps) {
  const { t } = useTranslation();
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => main.current?.focus(), []);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-start justify-center gap-3 overflow-y-auto px-6 py-10 sm:px-10" data-testid="panel-done">
      <CheckCircle2 aria-hidden="true" className="size-14 text-success" strokeWidth={1.5} />
      <div role="status" className="space-y-1">
        <p className="text-sm font-semibold text-success-foreground">{t('panels.frame.done')}</p>
        <SheetTitle className="text-2xl font-semibold tracking-tight text-balance wrap-anywhere">{outcome.title}</SheetTitle>
        {outcome.body ? <p className="text-muted-foreground wrap-anywhere">{outcome.body}</p> : null}
      </div>
      <PanelAutomation />
      <p className="text-sm text-muted-foreground wrap-anywhere">{next ? t('panels.frame.nextIs', { title: workTitle(next, t) }) : t('panels.frame.last')}</p>
      <div className="flex flex-wrap gap-2">
        {next ? <Button ref={main} type="button" className="min-h-11" onClick={onNext} data-testid="panel-next">{t('panels.frame.next')}<ArrowRight aria-hidden="true" className="size-4" /></Button> : null}
        <Button ref={next ? undefined : main} type="button" variant="outline" className="min-h-11" onClick={onClose} data-testid="panel-finish">{t('panels.frame.close')}</Button>
      </div>
    </div>
  );
}
