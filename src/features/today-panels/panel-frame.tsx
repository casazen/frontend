import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { SheetTitle } from '@/components/ui/sheet';
import { SkeletonLine } from '@/components/ui/skeleton';
import { FamilyTile } from '@/features/dashboard/components/family-tile';
import { familyOf } from '@/features/dashboard/lib/card-model';
import { plannerHrefOf, workSubject, workTitle } from '@/features/dashboard/lib/work-model';
import { cn } from '@/lib/utils';
import { PanelAutomation } from './panel-automation';
import { usePanel, type PanelAction } from './panel-context';
import { focusNeeded } from './panel-focus';

export interface PanelButton {
  label: string;
  onClick: () => void;
  key?: string;
  variant?: ButtonProps['variant'];
  disabled?: boolean;
}

export interface PanelFrameProps {
  children?: ReactNode;
  /** The words of the activity, when the panel knows better ones than its card. */
  title?: string;
  subtitle?: string;
  action?: PanelAction;
  /** The orange button. Without `onSubmit` the panel has none. */
  submitLabel?: string;
  onSubmit?: () => void;
  submitVariant?: ButtonProps['variant'];
  submitDisabled?: boolean;
  others?: readonly PanelButton[];
  /** Less used ways to do the same work, as links under the buttons. */
  links?: ReactNode;
  loading?: boolean;
  /** The data of the panel could not be read. */
  failed?: { error?: string; onRetry: () => void } | false;
}

const LINK = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary-text underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-ring';

export function PanelLinks() {
  const { t } = useTranslation();
  const { item, today } = usePanel();
  const { row, stay, bookingId, propertyId } = item;
  const bookingPath = bookingId ? `/app/short-rent/bookings/${bookingId}` : null;
  return (
    <nav aria-label={t('panels.frame.page')} className="flex flex-wrap gap-x-5 border-t pt-2" data-testid="panel-links">
      <Link to={row.to} className={LINK} data-testid="panel-open-page">{t('panels.frame.page')}</Link>
      {bookingPath && row.to !== bookingPath ? <Link to={bookingPath} className={LINK}>{t('panels.frame.booking')}</Link> : null}
      {stay ? <Link to={plannerHrefOf(stay.checkIn > today ? stay.checkIn : today, bookingId, propertyId)} className={LINK}>{t('panels.frame.planner')}</Link> : null}
    </nav>
  );
}

export function PanelHeader({ title, subtitle }: { title?: string; subtitle?: string }) {
  const { t, i18n } = useTranslation();
  const { item, today, calendar, phone } = usePanel();
  const about = subtitle ?? workSubject(item, today, calendar, t, i18n.language);
  return (
    <header className={cn('shrink-0 border-b px-5 pb-4 sm:px-6', phone ? 'pt-1' : 'pt-4')} data-testid="panel-header">
      <div className="flex min-h-11 items-center gap-2.5 pr-12">
        <FamilyTile family={familyOf(item)} />
        {item.row.note ? (
          <p data-testid="panel-due" className={cn('text-sm leading-tight font-semibold wrap-anywhere', item.group === 'now' ? 'text-(--terra-800)' : 'text-muted-foreground')}>{item.row.note.text}</p>
        ) : null}
      </div>
      <SheetTitle className="mt-1.5 text-xl leading-snug font-semibold text-balance wrap-anywhere">{title ?? workTitle(item, t)}</SheetTitle>
      {about ? <p className="mt-1 text-sm text-muted-foreground wrap-anywhere">{about}</p> : null}
    </header>
  );
}

export function PanelFrame({
  children, title, subtitle, action, submitLabel, onSubmit, submitVariant, submitDisabled, others = [], links, loading = false, failed = false,
}: PanelFrameProps) {
  const { t } = useTranslation();
  const { item, automation, setDirty } = usePanel();
  const form = useRef<HTMLFormElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const ready = !loading && !failed;

  useEffect(() => {
    if (ready && !focusNeeded(form.current)) body.current?.focus({ preventScroll: true });
  }, [ready]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!onSubmit || action?.busy) return;
    if (focusNeeded(form.current)) {
      action?.setError(t('panels.frame.completeFirst'));
      return;
    }
    onSubmit();
  };

  const busy = action?.busy ?? null;
  const hasButtons = ready && (onSubmit !== undefined || others.length > 0 || Boolean(links));
  return (
    <form ref={form} noValidate onSubmit={submit} onChange={() => setDirty(true)} className="flex min-h-0 flex-1 flex-col" data-testid="panel-form">
      <PanelHeader title={title} subtitle={subtitle} />
      <div ref={body} tabIndex={-1} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-5 outline-none sm:px-6" data-testid="panel-body">
        {loading ? <SkeletonLine lines={5} label={t('panels.frame.loading')} /> : failed ? (
          <div role="alert" className="space-y-3">
            <p>{failed.error ?? t('panels.frame.loadFailed')}</p>
            <Button type="button" variant="outline" className="min-h-11" onClick={failed.onRetry}>{t('panels.frame.retry')}</Button>
          </div>
        ) : (
          <>
            {children}
            {automation ? <PanelAutomation kind={automation} propertyId={item.propertyId} /> : null}
          </>
        )}
        <PanelLinks />
      </div>
      {hasButtons ? (
        <footer className="shrink-0 space-y-3 border-t bg-card px-5 py-3.5 sm:px-6" data-testid="panel-footer">
          {action?.error ? (
            <p role="alert" className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger-foreground" data-testid="panel-error">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span className="min-w-0 wrap-anywhere">{action.error}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            {onSubmit ? (
              <Button type="submit" variant={submitVariant} className="min-h-11 whitespace-normal" loading={busy === 'main'} disabled={submitDisabled || (busy !== null && busy !== 'main')} data-testid="panel-submit">{submitLabel}</Button>
            ) : null}
            {others.map((button) => (
              <Button key={button.label} type="button" variant={button.variant ?? 'outline'} className="min-h-11 whitespace-normal" loading={busy !== null && busy === button.key}
                disabled={button.disabled || (busy !== null && busy !== button.key)} onClick={button.onClick} data-testid={button.key ? `panel-${button.key}` : undefined}>
                {button.label}
              </Button>
            ))}
          </div>
          {links}
        </footer>
      ) : null}
    </form>
  );
}
