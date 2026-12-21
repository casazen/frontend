import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WorkspaceSdiApi, type WorkspaceSdiIssuer } from '@/api/workspace-sdi.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface ActivationProps {
  issuer: WorkspaceSdiIssuer;
  supplier: boolean;
  sandbox: boolean;
  onChanged: () => void;
}

export function IssuerActivation({ issuer, supplier, sandbox, onChanged }: ActivationProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const title = t(issuer.owner ? 'workspaceSdi.activateOwner' : 'workspaceSdi.activate');
  function close() {
    setOpen(false);
    setEmail('');
    setConfirmed(false);
    setError(undefined);
    setInvalid(false);
  }
  async function submit() {
    if (busy || !confirmed) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setInvalid(true);
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const result = await WorkspaceSdiApi.activate(supplier, issuer.profileId, email.trim());
      if (!result.ok) {
        setError(result.code);
        return;
      }
      close();
      onChanged();
    } catch {
      setError('unavailable');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button type="button" className="h-auto min-h-11 whitespace-normal" onClick={() => setOpen(true)}>{title}</Button>
      <Dialog open={open} onOpenChange={value => { if (!value && !busy) close(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{t('workspaceSdi.activationHint')}</DialogDescription>
          </DialogHeader>
          <Alert variant={sandbox ? 'info' : 'warning'} title={t(sandbox ? 'workspaceSdi.test' : 'workspaceSdi.live')}>
            {issuer.name} · {issuer.vat}
          </Alert>
          <form className="space-y-4" noValidate onSubmit={event => {
            event.preventDefault();
            event.stopPropagation();
            void submit();
          }}>
            <Field label={t('workspaceSdi.email')} error={invalid ? 'workspaceSdi.invalidEmail' : undefined}>
              <Input type="email" autoComplete="email" required maxLength={254} className="min-h-11" value={email} disabled={busy}
                onChange={event => { setEmail(event.target.value); setInvalid(false); }} />
            </Field>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" required checked={confirmed} disabled={busy}
                onChange={event => setConfirmed(event.target.checked)} />
              {t(issuer.owner ? 'workspaceSdi.ownerConsent' : 'workspaceSdi.consent', { vat: issuer.vat })}
            </label>
            {error && <Alert variant="danger">{t(`workspaceSdi.errors.${error}`, { defaultValue: t('workspaceSdi.errors.unavailable') })}</Alert>}
            <DialogFooter className="gap-2">
              <Button type="button" className="min-h-11" variant="outline" onClick={close} disabled={busy}>{t('shared.cancel')}</Button>
              <Button type="submit" className="min-h-11" disabled={busy || !confirmed || !email.trim()} loading={busy}>{t('workspaceSdi.confirm')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
