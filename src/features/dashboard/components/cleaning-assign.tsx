import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { Check, CheckCircle2, ExternalLink, Loader2, Store, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { StatusPill } from '@/components/shared/status/status-pill';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getHttpStatus, getProblemCode } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useAssignBookingCleaning, useBookingCleaning } from '@/queries/use-booking-cleaning';
import type { BookingCleaningAssignment, BookingCleaningOptions } from '@/types/booking-cleaning.types';
import type { RowAction } from '../lib/home-model';

type CleaningAction = Extract<RowAction, { kind: 'cleaning' }>;

const ERROR_CODES: Readonly<Record<string, string>> = {
  booking_cleaning_already_assigned: 'alreadyAssigned',
  booking_cleaning_stay_not_due: 'stayNotDue',
  booking_not_found: 'bookingNotFound',
  supplier_not_found: 'supplierNotFound',
};

function cleaningErrorKey(failure: unknown): string {
  const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
  const known = code ? ERROR_CODES[code] : undefined;
  if (known) return known;
  const status = getHttpStatus(failure);
  if (status === 403) return 'forbidden';
  if (status === 409) return 'alreadyAssigned';
  if (status === 422) return 'stayNotDue';
  return 'failed';
}

function preselected(options: BookingCleaningOptions): string {
  const { cleaning, candidates } = options;
  if (cleaning && candidates.some((candidate) => candidate.supplierOrgId === cleaning.supplierOrgId)) return cleaning.supplierOrgId;
  return (candidates.find((candidate) => candidate.isDefault) ?? candidates[0])?.supplierOrgId ?? '';
}

function supplierOf(options: BookingCleaningOptions, supplierOrgId: string): string {
  return options.candidates.find((candidate) => candidate.supplierOrgId === supplierOrgId)?.name ?? '';
}

function OpenInterventions({ to }: { to: string }) {
  const { t } = useTranslation();
  return (
    <Link to={to} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-text underline-offset-4 hover:underline sm:min-h-9"
      data-testid="cleaning-assign-open-interventions">
      <ExternalLink aria-hidden="true" className="size-4" />{t('dashboard.cleaningAssign.openInterventions')}
    </Link>
  );
}

function CandidateForm({ options, action }: { options: BookingCleaningOptions; action: CleaningAction }) {
  const { t } = useTranslation();
  const name = useId();
  const [chosen, setChosen] = useState(() => preselected(options));
  const [done, setDone] = useState<BookingCleaningAssignment | null>(null);
  const assign = useAssignBookingCleaning(action.bookingId);
  const chosenName = supplierOf(options, chosen);
  const current = options.cleaning;

  if (options.candidates.length === 0) {
    return (
      <div className="space-y-2" data-testid="cleaning-assign-empty">
        <p className="text-sm">{t('dashboard.cleaningAssign.empty')}</p>
        <OpenInterventions to={action.to} />
      </div>
    );
  }

  const submit = () => {
    setDone(null);
    assign.mutate(chosen, { onSuccess: setDone });
  };

  return (
    <div className="space-y-3">
      {current && !done ? (
        <p className="text-sm text-foreground/80" data-testid="cleaning-assign-current">
          {t('dashboard.cleaningAssign.current', { name: current.supplierName ?? supplierOf(options, current.supplierOrgId) })}
        </p>
      ) : null}
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('dashboard.cleaningAssign.candidates')}</legend>
        {options.candidates.map((candidate) => {
          const picked = candidate.supplierOrgId === chosen;
          return (
            <label key={candidate.supplierOrgId} data-testid="cleaning-assign-candidate"
              className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-1.5 has-focus-visible:ring-2 has-focus-visible:ring-ring',
                picked ? 'border-primary bg-primary-soft' : 'bg-card hover:bg-muted/60')}>
              <input type="radio" name={name} value={candidate.supplierOrgId} checked={picked} onChange={() => setChosen(candidate.supplierOrgId)}
                className="size-4 shrink-0 accent-primary" />
              <span className="min-w-0 flex-1 text-sm font-semibold wrap-anywhere">{candidate.name}</span>
              <span className="flex shrink-0 flex-wrap justify-end gap-1">
                {candidate.isDefault ? <StatusPill tone="success" icon={Check}>{t('dashboard.cleaningAssign.default')}</StatusPill> : null}
                {candidate.own ? <StatusPill tone="neutral" icon={Store}>{t('dashboard.cleaningAssign.own')}</StatusPill> : null}
              </span>
            </label>
          );
        })}
      </fieldset>
      <Button type="button" className="h-auto min-h-11 w-full whitespace-normal py-2 leading-tight sm:min-h-9" disabled={!chosen} loading={assign.isPending}
        onClick={submit} data-testid="cleaning-assign-confirm">
        {t('dashboard.cleaningAssign.confirm', { name: chosenName })}
      </Button>
      {done ? (
        <p role="status" className="flex items-start gap-2 text-sm text-success-foreground" data-testid="cleaning-assign-outcome">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t(`dashboard.cleaningAssign.outcome.${done.outcome}`, { name: done.cleaning.supplierName ?? chosenName })}
        </p>
      ) : null}
      {assign.isError ? (
        <Alert variant="danger" data-testid="cleaning-assign-error">{t(`dashboard.cleaningAssign.errors.${cleaningErrorKey(assign.error)}`)}</Alert>
      ) : null}
      <OpenInterventions to={action.to} />
    </div>
  );
}

function CleaningAssignBody({ action, open }: { action: CleaningAction; open: boolean }) {
  const { t } = useTranslation();
  const options = useBookingCleaning(action.bookingId, open);
  if (options.isLoading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-busy="true" data-testid="cleaning-assign-loading">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />{t('dashboard.cleaningAssign.loading')}
      </p>
    );
  }
  if (options.isError || !options.data) {
    return (
      <div className="space-y-2">
        <Alert variant="danger" data-testid="cleaning-assign-load-error">
          {t(getHttpStatus(options.error) === 403 ? 'dashboard.cleaningAssign.errors.forbidden' : 'dashboard.cleaningAssign.loadError')}
        </Alert>
        <OpenInterventions to={action.to} />
      </div>
    );
  }
  return <CandidateForm options={options.data} action={action} />;
}

export function CleaningAssignButton({ action, name, className, variant = 'outline', panel = false }: { action: CleaningAction; name: string; className?: string; variant?: 'default' | 'outline'; panel?: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const phone = useMediaQuery(PHONE_QUERY);
  const titleId = useId();
  const trigger = (
    <Button type="button" variant={variant} size="sm" className={className} aria-haspopup="dialog"
      aria-label={t('dashboard.row.actionFor', { action: action.label, name })} data-testid="home-work-cleaning-assign">
      {action.label}
    </Button>
  );
  const body = open ? <CleaningAssignBody action={action} open={open} /> : null;

  if (phone || panel) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side={phone ? 'bottom' : 'right'} aria-describedby={undefined} className={phone ? 'overflow-y-auto' : 'w-full max-w-md overflow-y-auto'} data-testid="cleaning-assign-dialog">
          <SheetHeader className={cn('px-5 pb-2 pr-14', phone && 'pt-0')}>
            <SheetTitle className="text-base">{t('dashboard.cleaningAssign.title')}</SheetTitle>
            <p className="text-xs text-muted-foreground wrap-anywhere">{name}</p>
          </SheetHeader>
          <div className="px-5 pb-5">{body}</div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="end" role="dialog" aria-labelledby={titleId} className="w-[22rem] space-y-3" data-testid="cleaning-assign-dialog">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-sm font-semibold">{t('dashboard.cleaningAssign.title')}</h2>
            <p className="text-xs text-muted-foreground wrap-anywhere">{name}</p>
          </div>
          <Button type="button" variant="ghost" size="icon" className="-me-2 -mt-2 size-11 sm:size-9" aria-label={t('dashboard.cleaningAssign.close')}
            onClick={() => setOpen(false)}>
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
        {body}
      </PopoverContent>
    </Popover>
  );
}
