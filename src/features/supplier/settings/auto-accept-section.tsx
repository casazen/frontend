import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PlainSection } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { SkeletonLine } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { useSaveSupplierSettings, useSupplierSettings } from '@/queries/use-supplier-settings';
import { SwitchRow } from '../services/components/service-fields';

const RULES = ['regulars', 'agreedCleaning', 'service', 'cancel', 'notice'] as const;

export function AutoAcceptSection({ withSaveBar = false }: { withSaveBar?: boolean }) {
  const { t } = useTranslation();
  const settings = useSupplierSettings();
  const save = useSaveSupplierSettings();
  const { data } = settings;

  if (settings.isError && !data) {
    return (
      <ErrorState
        testId="supplier-settings-error"
        title={t('supplier.settings.loadError')}
        error={settings.error}
        onRetry={() => void settings.refetch()}
      />
    );
  }

  if (settings.isLoading || !data) {
    return <SkeletonLine lines={4} label={t('supplier.settings.loading')} />;
  }

  if (withSaveBar) return <AutoAcceptForm key={String(data.autoAcceptRegulars)} saved={data.autoAcceptRegulars} />;

  const checked = save.isPending ? (save.variables?.autoAcceptRegulars ?? data.autoAcceptRegulars) : data.autoAcceptRegulars;
  const toggle = (next: boolean) =>
    save.mutate({
      autoAcceptRegulars: next,
      notifyNewRequests: data.notifyNewRequests,
      notifyDayBeforeReminder: data.notifyDayBeforeReminder,
      notifyPayments: data.notifyPayments,
      respondWithinMinutes: data.respondWithinMinutes,
    });

  return (
    <PlainSection title={t('supplier.settings.answers.title')} data-testid="supplier-settings-auto-accept">
      <div className="grid grid-cols-1 gap-x-10 gap-y-2 xl:grid-cols-2 xl:items-start">
        <div className="min-w-0 space-y-2">
          <SwitchRow
            checked={checked}
            onCheckedChange={toggle}
            disabled={save.isPending}
            label={t('supplier.settings.autoAccept.label')}
            hint={t('supplier.settings.autoAccept.hint')}
            testId="supplier-auto-accept-switch"
          />
          <div aria-live="polite" className="min-h-5 text-sm">
            {save.isError ? (
              <p role="alert" className="font-medium text-destructive" data-testid="supplier-settings-save-error">
                {getProblemMessage(save.error, t) ?? t('supplier.settings.saveError')}
              </p>
            ) : save.isSuccess ? (
              <p role="status" className="text-foreground/70" data-testid="supplier-settings-saved">
                {t('supplier.settings.saved')}
              </p>
            ) : null}
          </div>
        </div>
        <div className="min-w-0 space-y-1 pt-2 xl:pt-0">
          <h3 className="text-sm font-semibold">{t('supplier.settings.autoAccept.rules.title')}</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-foreground/80" data-testid="supplier-auto-accept-rules">
            {RULES.map((rule) => (
              <li key={rule} className="break-words">
                {t(`supplier.settings.autoAccept.rules.${rule}`)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </PlainSection>
  );
}

/**
 * The same switch and rules with the save bar of the mockup (board 67): the choice waits for «Salva», «Annulla» brings back the saved one,
 * and the bar stays at the foot of the screen on a phone. The bar has no «Ultima modifica» yet: the server does not say who changed it.
 */
function AutoAcceptForm({ saved }: { saved: boolean }) {
  const { t } = useTranslation();
  const settings = useSupplierSettings();
  const save = useSaveSupplierSettings();
  const [checked, setChecked] = useState(saved);
  const data = settings.data;
  if (!data) return null;
  const dirty = checked !== saved;
  const submit = () =>
    save.mutate({
      autoAcceptRegulars: checked,
      notifyNewRequests: data.notifyNewRequests,
      notifyDayBeforeReminder: data.notifyDayBeforeReminder,
      notifyPayments: data.notifyPayments,
      respondWithinMinutes: data.respondWithinMinutes,
    });

  return (
    <div className="min-w-0 space-y-4" data-testid="supplier-settings-auto-accept">
      <div className="grid grid-cols-1 gap-x-10 gap-y-2 rounded-xl border bg-card p-4 sm:p-5 xl:grid-cols-2 xl:items-start">
        <SwitchRow
          checked={checked}
          onCheckedChange={setChecked}
          disabled={save.isPending}
          label={t('supplier.settings.autoAccept.label')}
          hint={t('supplier.settings.autoAccept.hint')}
          testId="supplier-auto-accept-switch"
        />
        <div className="min-w-0 space-y-1 pt-2 xl:pt-0">
          <h3 className="text-sm font-semibold">{t('supplier.settings.autoAccept.rules.title')}</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-foreground/80" data-testid="supplier-auto-accept-rules">
            {RULES.map((rule) => (
              <li key={rule} className="break-words">
                {t(`supplier.settings.autoAccept.rules.${rule}`)}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div
        className="sticky bottom-0 z-10 max-md:bottom-[var(--bottom-nav-height)] flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-sm"
        data-testid="supplier-settings-save-bar"
      >
        <p aria-live="polite" className="min-w-0 text-sm">
          {save.isError ? (
            <span role="alert" className="font-medium text-destructive" data-testid="supplier-settings-save-error">
              {getProblemMessage(save.error, t) ?? t('supplier.settings.saveError')}
            </span>
          ) : dirty ? (
            <span className="font-medium">{t('supplier.settingsFrame.saveBar.unsaved')}</span>
          ) : (
            <span className="text-foreground/70" data-testid="supplier-settings-saved">{t('supplier.settingsFrame.saveBar.saved')}</span>
          )}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={!dirty || save.isPending} onClick={() => setChecked(saved)}>
            {t('shared.cancel')}
          </Button>
          <Button type="button" disabled={!dirty} loading={save.isPending} onClick={submit} data-testid="supplier-settings-save">
            {t('shared.save')}
          </Button>
        </div>
      </div>
    </div>
  );
}
