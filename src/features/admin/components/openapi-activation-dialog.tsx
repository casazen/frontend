import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlatformSetup } from '@/api/platform-issuance.api';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SettingsActionCard } from './settings-action-card';
import { SettingsNotice } from './settings-notice';

interface Props {
  setup: PlatformSetup;
  storage?: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: (email: string) => void;
}

export function OpenapiActivationDialog({ setup, storage = false, busy, onClose, onConfirm }: Props) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const ready = !busy && confirmed && !!email.trim();
  const form = useRef<HTMLDivElement>(null);
  const confirm = () => {
    // The card is inside the form of the page, which must not be sent with it: the checks of its fields run here.
    const valid = [...(form.current?.querySelectorAll('input') ?? [])].every(input => input.reportValidity());
    if (ready && valid) onConfirm(email.trim());
  };
  return (
    <SettingsActionCard busy={busy} onClose={onClose} testId="openapi-activation"
      title={t(storage ? 'admin.fiscalSettings.storage.activate' : 'admin.fiscalSettings.activate')}
      description={t(storage ? 'admin.fiscalSettings.storage.activateHint' : 'admin.fiscalSettings.activateHint')}
      footer={<>
        <Button size="sm" className="pointer-coarse:min-h-11" type="button" variant="outline" disabled={busy} onClick={onClose}>{t('admin.fiscalSettings.cancel')}</Button>
        <Button size="sm" variant="ink" className="h-auto min-h-9 whitespace-normal pointer-coarse:min-h-11" type="button" disabled={!ready} loading={busy} onClick={confirm}>
          {t(storage && setup.sandbox ? 'admin.fiscalSettings.storage.confirmTest' : 'admin.fiscalSettings.confirmActivation')}
        </Button>
      </>}>
      <SettingsNotice tone={setup.sandbox ? 'test' : 'warning'} title={t(setup.sandbox ? 'admin.fiscalSettings.sandbox' : 'admin.fiscalSettings.live')}>
        <span className="break-all">{setup.settings.legalName} · {setup.settings.vatNumber}</span>
        {storage && setup.sandbox && <span className="block">{t('admin.fiscalSettings.storage.simulation')}</span>}
      </SettingsNotice>
      {storage && (
        <div className="space-y-2 text-[13px] leading-relaxed">
          <p className="font-medium">{t('admin.fiscalSettings.storage.fee')}</p>
          <p>{t('admin.fiscalSettings.storage.renewal')}</p>
        </div>
      )}
      <div ref={form} className="space-y-2" onKeyDown={event => {
        if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
        event.preventDefault();
        confirm();
      }}>
        <Field label={t('admin.fiscalSettings.email')}>
          <Input required type="email" autoComplete="off" maxLength={254} className="min-h-11" value={email} onChange={event => setEmail(event.target.value)} disabled={busy} />
        </Field>
        <label className="flex min-h-9 cursor-pointer items-start gap-3 py-1.5 text-sm pointer-coarse:min-h-11">
          <input type="checkbox" required className="mt-0.5 size-4 shrink-0 accent-(--ink-700)" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={busy} />
          {t(!storage ? 'admin.fiscalSettings.consent' : setup.sandbox
            ? 'admin.fiscalSettings.storage.testConsent' : 'admin.fiscalSettings.storage.consent')}
        </label>
      </div>
    </SettingsActionCard>
  );
}
