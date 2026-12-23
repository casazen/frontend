import { useState, type FormEvent } from 'react';
import { Send, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { StaffCard } from '@/components/shared/staff-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { getProblemMessage } from '@/lib/api-errors';
import { useCreateHostInvite } from '@/queries/use-host-invites';
import type { HostInviteScope } from '@/api/host-invites.api';
import { InviteQr } from '@/features/admin/invite-qr';
import { HOST_INVITE_LOCALES, type HostInviteLocale, type HostInviteResult } from '@/types/host-invites';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/;
const MAX_MESSAGE_LENGTH = 500;

export function HostInviteForm({ scope, blocked = false }: { scope: HostInviteScope; blocked?: boolean }) {
  const { t, i18n } = useTranslation();
  const create = useCreateHostInvite(scope);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [locale, setLocale] = useState<HostInviteLocale | ''>('');
  const [qrInvite, setQrInvite] = useState<HostInviteResult | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      return setEmailError(t(scope === 'host' ? 'hostInvites.form.errors.emailRequiredFriend' : 'hostInvites.form.errors.emailRequired'));
    }
    if (!EMAIL_PATTERN.test(trimmed)) return setEmailError(t('hostInvites.form.errors.emailInvalid'));
    setEmailError(null);
    try {
      const result = await create.mutateAsync({
        email: trimmed,
        message: message.trim() || undefined,
        locale: locale || undefined,
      });
      toast.success(
        t('hostInvites.toast.sent', {
          email: trimmed,
          expiresAt: new Date(result.expiresAt).toLocaleDateString(i18n.language),
        }),
      );
      setQrInvite(result);
      setEmail('');
      setMessage('');
      setLocale('');
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('hostInvites.toast.error'));
    }
  };

  const disabled = create.isPending || blocked;
  const staff = scope === 'admin';
  const localeOptions = (
    <>
      <option value="">{t('hostInvites.form.localeDefault')}</option>
      {HOST_INVITE_LOCALES.map((value) => <option key={value} value={value}>{t(`hostInvites.form.localeOption.${value}`)}</option>)}
    </>
  );

  const form = (
    <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="host-invite-email">{t(staff ? 'admin.staffInvite.email' : 'hostInvites.form.emailFriend')}</Label>
        <Input
          id="host-invite-email"
          type="email"
          autoComplete="off"
          maxLength={255}
          value={email}
          onChange={(e) => { setEmail(e.target.value); setQrInvite(null); }}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? 'host-invite-email-error' : undefined}
          data-testid="host-invite-email"
        />
        {emailError && (
          <p id="host-invite-email-error" role="alert" className="text-sm text-destructive">
            {emailError}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="host-invite-message">{t('hostInvites.form.message')}</Label>
        {staff ? (
          <Textarea id="host-invite-message" rows={3} maxLength={MAX_MESSAGE_LENGTH} value={message} onChange={(e) => setMessage(e.target.value)} data-testid="host-invite-message" />
        ) : (
          <Input
            id="host-invite-message"
            maxLength={MAX_MESSAGE_LENGTH}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            data-testid="host-invite-message"
          />
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="host-invite-locale">{t('hostInvites.form.locale')}</Label>
        {staff ? (
          <Select id="host-invite-locale" value={locale} onChange={(e) => setLocale(e.target.value as HostInviteLocale | '')} data-testid="host-invite-locale">{localeOptions}</Select>
        ) : (
          <select
            id="host-invite-locale"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            value={locale}
            onChange={(e) => setLocale(e.target.value as HostInviteLocale | '')}
            data-testid="host-invite-locale"
          >
            {localeOptions}
          </select>
        )}
      </div>
      <Button type="submit" className={staff ? 'w-full' : undefined} disabled={disabled} data-testid="host-invite-submit">
        {staff ? <Send className="size-4" aria-hidden="true" /> : null}
        {create.isPending ? t('hostInvites.form.sending') : t(staff ? 'admin.staffInvite.create' : 'hostInvites.form.send')}
      </Button>
    </form>
  );

  if (staff) {
    return (
      <StaffCard icon={UserPlus} title={t('admin.staffInvite.formTitle')} testId="host-invite-form-card">
        {form}
        {qrInvite?.url ? (
          <div className="border-t pt-4">
            <InviteQr testId="qr-agency" small addressShown title={t('admin.staffInvite.qrTitle')} printSubtitle={t('admin.staffInvite.qrTitle')} url={qrInvite.url}>
              <p className="font-semibold">{t('admin.staffInvite.qrTitle')}</p>
              <p role="status">{t('admin.staffInvite.expires', { date: new Date(qrInvite.expiresAt).toLocaleDateString(i18n.language) })}</p>
              <p className="text-xs text-muted-foreground">{t('admin.staffInvite.personalQr')}</p>
            </InviteQr>
          </div>
        ) : null}
      </StaffCard>
    );
  }

  return (
    <div className="grid gap-6">
      <Card data-testid="host-invite-form-card">
        <CardHeader>
          <CardTitle>{t('hostInvites.form.title')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('teamView.referral')}</p>
        </CardHeader>
        <CardContent>{form}</CardContent>
      </Card>
      {qrInvite?.url && <output className="select-all break-all rounded border p-3 text-sm">{qrInvite.url}</output>}
    </div>
  );
}
