import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlatformSetup } from '@/api/platform-issuance.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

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
  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent className="sm:max-h-[90dvh] sm:overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(storage ? 'admin.fiscalSettings.storage.activate' : 'admin.fiscalSettings.activate')}</DialogTitle>
          <DialogDescription>{t(storage ? 'admin.fiscalSettings.storage.activateHint' : 'admin.fiscalSettings.activateHint')}</DialogDescription>
        </DialogHeader>
        <Alert variant={setup.sandbox ? 'info' : 'warning'} title={t(setup.sandbox ? 'admin.fiscalSettings.sandbox' : 'admin.fiscalSettings.live')}>
          <p className="break-all">{setup.settings.legalName} · {setup.settings.vatNumber}</p>
          {storage && setup.sandbox && <p>{t('admin.fiscalSettings.storage.simulation')}</p>}
        </Alert>
        {storage && (
          <div className="space-y-2 text-sm leading-relaxed">
            <p className="font-medium">{t('admin.fiscalSettings.storage.fee')}</p>
            <p>{t('admin.fiscalSettings.storage.renewal')}</p>
          </div>
        )}
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          if (!busy && confirmed && email.trim()) onConfirm(email.trim());
        }}>
          <Field label={t('admin.fiscalSettings.email')}>
            <Input required type="email" autoComplete="off" maxLength={254} className="min-h-11" value={email} onChange={event => setEmail(event.target.value)} disabled={busy} />
          </Field>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" required className="mt-1 size-4 shrink-0 accent-primary" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={busy} />
            {t(!storage ? 'admin.fiscalSettings.consent' : setup.sandbox
              ? 'admin.fiscalSettings.storage.testConsent' : 'admin.fiscalSettings.storage.consent')}
          </label>
          <DialogFooter className="gap-2">
            <Button className="min-h-11" type="button" variant="outline" disabled={busy} onClick={onClose}>{t('admin.fiscalSettings.cancel')}</Button>
            <Button className="h-auto min-h-11 whitespace-normal" type="submit" disabled={busy || !confirmed || !email.trim()} loading={busy}>
              {t(storage && setup.sandbox ? 'admin.fiscalSettings.storage.confirmTest' : 'admin.fiscalSettings.confirmActivation')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
