import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, BadgeCheck } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { FIELD_COLUMNS, FOCUS_COLUMN } from '@/components/layout/page-columns';
import { SettingsCard } from '@/components/shared/settings-card';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useFiscalTaxProfile, useUpdateFiscalTaxProfile } from '@/queries/use-fiscal';
import { FiscalDisclaimer } from '@/features/fiscal/components/fiscal-disclaimer';
import { getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';
import type { FiscalTaxProfile } from '@/api/fiscal.api';
import { compactIdentifier, FISCAL_CODE, PARTITA_IVA, taxProfileChanges } from '@/features/fiscal/tax-profile-changes';
import { SheetSaveBar } from '@/features/settings-center/property-sheet/sheet-save-bar';
import { SETTINGS_ROOT } from '@/config/unified-navigation';

const FISCAL_REGIME_PATH = '/app/short-rent/fiscal';

const CHANGE_LABELS = {
  hasPartitaIva: 'fiscal.wizard.hasPiva',
  partitaIvaNumber: 'fiscal.wizard.piva',
  fiscalCode: 'fiscal.wizard.cf',
} as const;

/**
 * The tax profile of the organization: whether it has a partita IVA and its number, and the codice fiscale. One short form,
 * prefilled from what is saved; only what the host changed is sent.
 */
export function FiscalWizardPage() {
  const { t } = useTranslation();
  const profile = useFiscalTaxProfile();
  useWizardOpenFlag();

  return (
    <AppShell>
      <div className={cn(FOCUS_COLUMN, 'space-y-6 md:space-y-8')} data-testid="fiscal-wizard-page">
        <PageHeader title={t('fiscal.wizard.title')} description={t('fiscal.wizard.description')} crumbs="auto" />
        {profile.isError && !profile.data ? (
          <ErrorState
            title={t('fiscal.wizard.loadError')}
            error={profile.error}
            onRetry={() => void profile.refetch()}
            testId="fiscal-wizard-error"
          />
        ) : profile.isLoading ? (
          <div data-testid="fiscal-wizard-loading">
            <SkeletonLine lines={3} lineClassName="h-10" label={t('fiscal.loading')} />
          </div>
        ) : profile.data ? (
          <TaxProfileForm saved={profile.data} />
        ) : null}
        <FiscalDisclaimer />
      </div>
    </AppShell>
  );
}

function FieldProblem({ id, testId, children }: { id: string; testId: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" data-testid={testId} className="flex items-start gap-1.5 break-words text-sm text-danger-foreground">
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function TaxProfileForm({ saved }: { saved: FiscalTaxProfile }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // In Impostazioni the page saves with the bar at its foot and stays open, as every page of Impostazioni does.
  const inSettings = pathname.startsWith(`${SETTINGS_ROOT}/`);
  const update = useUpdateFiscalTaxProfile();
  const [hasPartitaIva, setHasPartitaIva] = useState(saved.hasPartitaIva);
  const [partitaIvaNumber, setPartitaIvaNumber] = useState(saved.partitaIvaNumber ?? '');
  const [fiscalCode, setFiscalCode] = useState(saved.fiscalCode ?? '');
  const [submitted, setSubmitted] = useState(false);

  const changes = taxProfileChanges(saved, { hasPartitaIva, partitaIvaNumber, fiscalCode });
  const hasChanges = Object.keys(changes).length > 0;
  const pivaError =
    hasPartitaIva && !PARTITA_IVA.test(compactIdentifier(partitaIvaNumber)) ? t('fiscal.wizard.pivaInvalid') : undefined;
  const cf = compactIdentifier(fiscalCode).toUpperCase();
  const cfError = cf.length > 0 && !FISCAL_CODE.test(cf) ? t('fiscal.wizard.cfInvalid') : undefined;

  const save = () => {
    setSubmitted(true);
    if (pivaError || cfError || !hasChanges) return;
    update.mutate(changes, {
      onSuccess: () => {
        toast.success(t('fiscal.wizard.saved'));
        if (inSettings) setSubmitted(false);
        else navigate(FISCAL_REGIME_PATH);
      },
      onError: (err) => toast.error(getProblemMessage(err, t) ?? t('fiscal.wizard.saveFailed')),
    });
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };
  const reset = () => {
    setHasPartitaIva(saved.hasPartitaIva);
    setPartitaIvaNumber(saved.partitaIvaNumber ?? '');
    setFiscalCode(saved.fiscalCode ?? '');
    setSubmitted(false);
  };

  return (
    <form className="@container space-y-4" onSubmit={onSubmit} noValidate data-testid="fiscal-wizard-form">
      <SettingsCard title={t('fiscal.wizard.title')} bodyClassName="space-y-5">
      <div className="space-y-5">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <Checkbox
            data-testid="fiscal-has-piva"
            checked={hasPartitaIva}
            onCheckedChange={(value) => setHasPartitaIva(value === true)}
          />
          <span className="min-w-0 break-words">{t('fiscal.wizard.hasPiva')}</span>
        </label>
        <div className={FIELD_COLUMNS}>
          {hasPartitaIva && (
            <div className="min-w-0 space-y-2">
              <Label htmlFor="piva">{t('fiscal.wizard.piva')}</Label>
              <Input
                id="piva"
                data-testid="fiscal-piva-input"
                inputMode="numeric"
                maxLength={13}
                value={partitaIvaNumber}
                aria-invalid={submitted && !!pivaError}
                aria-describedby={submitted && pivaError ? 'piva-hint piva-error' : 'piva-hint'}
                onChange={(ev) => setPartitaIvaNumber(ev.target.value)}
              />
              <p id="piva-hint" className="text-sm text-muted-foreground">
                {t('fiscal.wizard.pivaHint')}
              </p>
              {submitted && pivaError && (
                <FieldProblem id="piva-error" testId="fiscal-piva-error">
                  {pivaError}
                </FieldProblem>
              )}
            </div>
          )}
          <div className="min-w-0 space-y-2">
            <Label htmlFor="cf">{t('fiscal.wizard.cf')}</Label>
            <Input
              id="cf"
              data-testid="fiscal-cf-input"
              maxLength={20}
              value={fiscalCode}
              aria-invalid={submitted && !!cfError}
              aria-describedby={submitted && cfError ? 'cf-hint cf-error' : 'cf-hint'}
              onChange={(ev) => setFiscalCode(ev.target.value)}
            />
            <p id="cf-hint" className="text-sm text-muted-foreground">
              {t('fiscal.wizard.cfHint')}
            </p>
            {submitted && cfError && (
              <FieldProblem id="cf-error" testId="fiscal-cf-error">
                {cfError}
              </FieldProblem>
            )}
          </div>
        </div>
      </div>
      <p className="rounded-lg border bg-muted/40 px-4 py-3 text-sm" data-testid="fiscal-wizard-regime">
        {t('fiscal.wizard.regimeHint')}{' '}
        <Link to={FISCAL_REGIME_PATH} className="font-medium text-primary underline underline-offset-4">
          {t('fiscal.wizard.toRegime')}
        </Link>
      </p>
      </SettingsCard>
      {!hasChanges && !inSettings && (
        <p className="text-sm text-foreground/70" data-testid="fiscal-wizard-no-changes">
          {t('fiscal.wizard.noChanges')}
        </p>
      )}
      {inSettings ? (
        <SheetSaveBar
          changes={(Object.keys(changes) as (keyof typeof CHANGE_LABELS)[]).map((key) => t(CHANGE_LABELS[key]))}
          saving={update.isPending}
          onCancel={reset}
          onSave={save}
        />
      ) : (
        <Button
          type="submit"
          data-testid="fiscal-wizard-save"
          className="w-full sm:w-auto"
          loading={update.isPending}
          disabled={!hasChanges}
        >
          <BadgeCheck aria-hidden="true" className="size-4" />
          {t('fiscal.wizard.save')}
        </Button>
      )}
    </form>
  );
}
