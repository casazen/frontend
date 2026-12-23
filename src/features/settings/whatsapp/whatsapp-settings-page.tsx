import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, MessageCircle, Phone, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { whatsAppSettingsApi, type WhatsAppNumberSetting } from '@/api/whatsapp-settings.api';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { SettingsCard } from '@/components/shared/settings-card';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MESSAGE_HUB_QUERY } from '@/queries/use-message-hub';

const settingsKey = ['settings', 'whatsapp-numbers'] as const;
const k = 'whatsAppSettings.';
const setupSteps = ['step1', 'step2', 'step3'];
function errorKey(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  return code.startsWith('whatsapp_setup_') ? k + 'errors.' + code.slice(15) : k + 'errors.unavailable';
}

function NumberForm({ initial, onClose, onSaved }: {
  initial?: WhatsAppNumberSetting; onClose: () => void; onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? '').trim();
    setBusy(true);
    setError('');
    try {
      await whatsAppSettingsApi.save(initial?.id ?? field('id'), {
        businessAccountId: field('waba'), openingTemplate: field('template'), languageCode: field('language'),
        accessToken: field('token') || null, revision: initial?.revision ?? null,
      });
      await onSaved();
    } catch (e) { setError(errorKey(e)); }
    finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent className="sm:max-h-[90dvh] sm:max-w-lg sm:overflow-y-auto">
        <DialogHeader><DialogTitle>{t(k + (initial ? 'edit' : 'add'))}</DialogTitle><DialogDescription>{t(k + 'formIntro')}</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={busy} className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="wa-number-id">{t(k + 'phoneId')}</Label>
                <Input id="wa-number-id" name="id" required readOnly={!!initial} defaultValue={initial?.id} inputMode="numeric" pattern="[0-9]{1,32}" maxLength={32} autoComplete="off" /></div>
              <div className="space-y-1.5"><Label htmlFor="wa-account-id">{t(k + 'waba')}</Label>
                <Input id="wa-account-id" name="waba" required defaultValue={initial?.businessAccountId} inputMode="numeric" pattern="[0-9]{1,32}" maxLength={32} autoComplete="off" /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="wa-token">{t(k + 'token')}</Label>
              <Input id="wa-token" name="token" type="password" required={!initial?.connected} maxLength={4096} autoComplete="new-password" aria-describedby="wa-token-help" />
              <p id="wa-token-help" className="text-xs text-muted-foreground">{t(k + (initial?.connected ? 'tokenKeep' : 'tokenHelp'))}</p></div>
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
              <div className="space-y-1.5"><Label htmlFor="wa-template">{t(k + 'template')}</Label>
                <Input id="wa-template" name="template" required defaultValue={initial?.openingTemplate} pattern="[a-z0-9_]+" maxLength={512} /></div>
              <div className="space-y-1.5"><Label htmlFor="wa-language">{t(k + 'language')}</Label>
                <Input id="wa-language" name="language" required defaultValue={initial?.languageCode || 'it'} pattern="[A-Za-z_]{2,12}" maxLength={12} /></div>
            </div>
          </fieldset>
          <p className="text-xs text-muted-foreground">{t(k + 'templateHelp')}</p>
          {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
            <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" loading={busy}>{t(k + 'save')}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WhatsAppSettingsPage() {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const list = useQuery({ queryKey: settingsKey, queryFn: whatsAppSettingsApi.list });
  const [editor, setEditor] = useState<WhatsAppNumberSetting | 'new' | null>(null);
  const [removing, setRemoving] = useState<WhatsAppNumberSetting | null>(null);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function refresh() {
    await Promise.all([cache.invalidateQueries({ queryKey: settingsKey }), cache.invalidateQueries({ queryKey: [MESSAGE_HUB_QUERY] })]);
  }
  function edit(number: WhatsAppNumberSetting | 'new') { setNotice(''); setError(''); setEditor(number); }
  async function act(number: WhatsAppNumberSetting, action: 'verify' | 'disconnect') {
    setBusy(number.id); setError(''); setNotice('');
    try {
      if (action === 'verify') await whatsAppSettingsApi.verify(number.id);
      else await whatsAppSettingsApi.disconnect(number);
      await refresh();
      setNotice(t(k + (action === 'verify' ? 'verified' : 'disconnectedNotice'), { number: number.displayNumber }));
    } catch (e) { setError(t(errorKey(e))); await refresh(); }
    finally { setBusy(''); setRemoving(null); }
  }
  return (
    <AppShell>
      <div className="w-full space-y-4">
        <PageHeader title={t(k + 'title')} description={t(k + 'intro')} />
        <details className="rounded-xl border bg-card px-4 py-3">
          <summary className="cursor-pointer py-1 text-sm font-semibold">{t(k + 'instructions')}</summary>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">{setupSteps.map(step => <li key={step}>{t(k + step)}</li>)}</ol>
          <a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium underline">{t(k + 'openMeta')}<ExternalLink className="size-4" aria-hidden="true" /></a>
        </details>
        {list.isPending && <p role="status">{t(k + 'loading')}</p>}
        {list.isError && <ErrorState title={t(k + 'loadFailed')} onRetry={() => void list.refetch()} />}
        {list.data && <>
          {!list.data.ready && <p role="status" className="rounded-xl border bg-muted p-4 text-sm">{t(k + 'platform')}</p>}
          <SettingsCard title={t(k + 'lines')} action={
            <Button size="sm" disabled={!list.data.ready || !!busy} onClick={() => edit('new')}><Plus aria-hidden="true" className="size-4" />{t(k + 'add')}</Button>
          }>
            {!list.data.numbers.length && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t(k + 'empty')}</p>}
            <ul className="space-y-2">{list.data.numbers.map(n => <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
              <div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary-text"><Phone className="size-4" aria-hidden="true" /></span>
                <div><bdi className="font-semibold">{n.displayNumber}</bdi><p className="text-xs text-muted-foreground">{t(k + (!n.connected ? 'disconnected' : n.verifiedAt ? 'lastVerified' : 'serverManaged'), {
                  date: n.verifiedAt ? new Date(n.verifiedAt).toLocaleString(i18n.language) : '',
                })}</p></div></div>
              <div className="flex flex-wrap gap-2">
                {n.connected && n.businessAccountId && <Button variant="outline" disabled={!!busy || !list.data.ready} onClick={() => void act(n, 'verify')}>{t(k + 'verify')}</Button>}
                <Button variant="outline" disabled={!!busy || !list.data.ready} onClick={() => edit(n)}>{t(k + (n.connected ? 'edit' : 'reconnect'))}</Button>
                {n.connected && <Button variant="danger-outline" disabled={!!busy} onClick={() => setRemoving(n)}>{t(k + 'disconnect')}</Button>}
              </div></li>)}</ul>
          </SettingsCard>
        </>}
        {busy && <p role="status" className="text-sm">{t(k + 'working')}</p>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button asChild variant="outline"><Link to="/app/short-rent/messages"><MessageCircle aria-hidden="true" className="size-4" />{t(k + 'hub')}</Link></Button>
        {editor && <NumberForm initial={editor === 'new' ? undefined : editor} onClose={() => setEditor(null)} onSaved={async () => {
          await refresh(); setEditor(null); setNotice(t(k + 'saved'));
        }} />}
        <ConfirmationDialog open={!!removing} onOpenChange={open => { if (!open && !busy) setRemoving(null); }}
          title={t(k + 'confirmTitle', { number: removing?.displayNumber })} description={t(k + 'confirmBody')} confirmLabel={t(k + 'disconnect')}
          isLoading={!!busy} onConfirm={async () => { if (removing) await act(removing, 'disconnect'); }} />
      </div>
    </AppShell>
  );
}
