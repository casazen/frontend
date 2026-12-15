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
  busy: boolean;
  onClose: () => void;
  onConfirm: (email: string) => void;
}

export function OpenapiActivationDialog({ setup, busy, onClose, onConfirm }: Props) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('admin.fiscalSettings.activate')}</DialogTitle>
          <DialogDescription>{t('admin.fiscalSettings.activateHint')}</DialogDescription>
        </DialogHeader>
        <Alert variant={setup.sandbox ? 'info' : 'warning'} title={t(setup.sandbox ? 'admin.fiscalSettings.sandbox' : 'admin.fiscalSettings.live')}>
          {setup.settings.legalName} · {setup.settings.vatNumber}
        </Alert>
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          if (!busy && confirmed && email.trim()) onConfirm(email.trim());
        }}>
          <Field label={t('admin.fiscalSettings.email')}>
            <Input required type="email" autoComplete="off" maxLength={254} className="min-h-11" value={email} onChange={event => setEmail(event.target.value)} disabled={busy} />
          </Field>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" required className="mt-1 size-4 shrink-0 accent-primary" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={busy} />
            {t('admin.fiscalSettings.consent')}
          </label>
          <DialogFooter className="gap-2">
            <Button className="min-h-11" type="button" variant="outline" disabled={busy} onClick={onClose}>{t('admin.fiscalSettings.cancel')}</Button>
            <Button className="min-h-11" type="submit" disabled={busy || !confirmed || !email.trim()} loading={busy}>{t('admin.fiscalSettings.confirmActivation')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
