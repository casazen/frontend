import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Archive, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { PlatformInvoiceStorageApi as api } from '@/api/platform-invoice-storage.api';
import { PlatformIssuanceApi } from '@/api/platform-issuance.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemCode } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';

type StorageAction = { kind: 'deposit' } | { kind: 'record'; reference: string } | { kind: 'refresh'; depositId?: string };
type Props = { id: string; number: string; approvedSandbox?: boolean | null };
const buttonStyle = 'h-auto min-h-11 whitespace-normal';
const receiptDate = { dateStyle: 'medium', timeStyle: 'short' } as const;
const depositId = z.guid().refine(value => value !== '00000000-0000-0000-0000-000000000000');

export function PlatformInvoiceStorage(props: Props) {
  const { t } = useTranslation();
  return (
    <PanelSection title={t('admin.billing.outcome.storage.title')} className="text-sm [overflow-wrap:anywhere]">
      <StorageStatus {...props} />
    </PanelSection>
  );
}

function StorageStatus({ id, number, approvedSandbox }: Props) {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const { flags } = useFeatureFlags();
  const [dialog, setDialog] = useState<'record' | 'deposit' | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [reference, setReference] = useState('');
  const [lookup, setLookup] = useState('');
  const key = ['platform-issuance', 'storage', id] as const;
  const status = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.status(id, signal),
    refetchOnWindowFocus: false,
    retry: false,
    gcTime: 0,
  });
  const action = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (request: StorageAction) => {
      if (request.kind === 'record') {
        await PlatformIssuanceApi.recordPreservation(id, request.reference);
        return;
      }
      return request.kind === 'deposit' ? api.deposit(id) : api.refresh(id, request.depositId);
    },
    onSuccess: async (result, request) => {
      if (result) cache.setQueryData(key, result);
      if (request.kind === 'record' || (result?.state === 'stored' && !result.sandbox)) {
        await Promise.all([
          cache.invalidateQueries({ queryKey: ['platform-fiscal'] }),
          cache.invalidateQueries({ queryKey: ['admin', 'platform-invoices'] }),
          cache.invalidateQueries({ queryKey: ['admin', 'overview'] }),
          ...(request.kind === 'record' ? [cache.invalidateQueries({ queryKey: key })] : []),
        ]);
      }
    },
  });

  const data = status.data;
  if (status.isLoading) return <p role="status">{t('admin.billing.outcome.storage.loading')}</p>;
  if (status.isError || !data) {
    return <ErrorState title={t('admin.billing.outcome.storage.loadError')} onRetry={() => void status.refetch()} />;
  }
  const { state, sandbox, storedAt } = data;
  const external = state === 'external';
  const proof = data.reference?.trim();
  if (sandbox !== approvedSandbox) {
    return <Alert variant="warning">{t('admin.billing.outcome.storage.environment')}</Alert>;
  }
  if (state === 'stored' || (external && !sandbox && proof && storedAt)) {
    return (
      <Alert variant={sandbox ? 'info' : 'success'} title={t(sandbox ? 'admin.billing.outcome.storage.simulated' : 'admin.billing.outcome.preserved')}>
        <span className="[overflow-wrap:anywhere]">{proof}</span>
        {storedAt && <> · {formatRomeDateTime(storedAt, i18n.language, receiptDate)}</>}
      </Alert>
    );
  }
  if (action.isSuccess && action.variables.kind === 'record') {
    return <p role="status">{t('admin.billing.outcome.done.preserve')}</p>;
  }

  const busy = action.isPending || status.isFetching;
  const needsSetup = state === 'setup' || (external && sandbox);
  const mustReload = action.isError && action.variables.kind !== 'refresh';
  const lookupRequired = state === 'uncertain';
  const invalidLookup = lookupRequired && !depositId.safeParse(lookup.trim()).success;
  const showConfirmation = !needsSetup && (external || state === 'ready' || state === 'failed');
  const operation = external ? 'record' : 'deposit';
  const title = t(external ? 'admin.billing.outcome.preserve' : sandbox ? 'admin.billing.outcome.storage.test' : 'admin.billing.outcome.storage.deposit');
  const code = action.isError ? (isAxiosError(action.error) && getProblemCode(action.error.response?.data)) : data.error;
  const error = code && t([`admin.billing.outcome.storage.errors.${code}`, `admin.fiscalSettings.results.${code}`, 'admin.billing.outcome.storage.checkError']);
  const reload = async () => {
    const updated = await status.refetch();
    if (updated.isSuccess) action.reset();
  };

  return (
    <>
      {(sandbox || external) && <p className="font-semibold">{t(sandbox ? 'admin.billing.outcome.storage.sandbox' : 'admin.billing.outcome.storage.external')}</p>}
      {mustReload ? (
        <Alert variant="warning" title={t('admin.billing.outcome.storage.reloadHint')}>{error}</Alert>
      ) : (
        <>
          {external && sandbox && <p>{t('admin.billing.outcome.storage.states.setup')}</p>}
          {!external && state !== 'ready' && (
            <Alert variant={state === 'error' || state === 'failed' ? 'danger' : state === 'pending' || state === 'sending' ? 'info' : 'warning'}>
              {t(`admin.billing.outcome.storage.states.${state}`)}
              {proof && <p>{t('admin.billing.outcome.storage.identifier')} · {proof}</p>}
            </Alert>
          )}
          {error && <p role="alert">{error}</p>}
          {action.isError && !error && <Alert variant="danger">{t('admin.billing.outcome.storage.checkError')}</Alert>}
        </>
      )}
      {mustReload || state === 'sending' ? (
        <Button variant="outline" className={buttonStyle} loading={busy} onClick={() => void reload()}>
          <RefreshCw className="size-4" aria-hidden />{t('admin.billing.outcome.storage.reload')}
        </Button>
      ) : needsSetup ? (
        <Button asChild variant="outline" className={buttonStyle}>
          <Link to="/app/admin/settings/invoicing">{t('admin.billing.outcome.storage.settings')}</Link>
        </Button>
      ) : showConfirmation && !external && !flags.sdiSubmission ? (
        <Alert variant="warning">{t('admin.billing.outcome.storage.disabled')}</Alert>
      ) : showConfirmation ? (
        <Button variant="outline" className={buttonStyle} loading={busy} onClick={() => { setReference(''); setConfirmed(false); setDialog(operation); }}>
          <Archive className="size-4" aria-hidden />{title}
        </Button>
      ) : (
        <>
          {lookupRequired && (
            <Field label={t('admin.billing.outcome.storage.identifier')} hint={t('admin.billing.outcome.storage.lookupHint')}
              error={lookup.trim() && invalidLookup ? t('admin.billing.outcome.storage.invalidId') : undefined}>
              <Input value={lookup} autoComplete="off" disabled={busy} required onChange={event => { setLookup(event.target.value); action.reset(); }} />
            </Field>
          )}
          <Button variant="outline" className={buttonStyle} disabled={invalidLookup || busy} loading={busy}
            onClick={() => action.mutate({ kind: 'refresh', depositId: lookupRequired ? lookup.trim() : undefined })}>
            <RefreshCw className="size-4" aria-hidden />{t('admin.billing.outcome.storage.check')}
          </Button>
        </>
      )}
      {dialog === operation && showConfirmation && (
        <ConfirmationDialog open variant="ink" title={title} onOpenChange={open => { if (!open) setDialog(null); }}
          description={t(external ? 'admin.billing.outcome.preserveHint' : sandbox ? 'admin.billing.outcome.storage.testHint' : 'admin.billing.outcome.storage.depositHint', { number })}
          confirmLabel={title}
          confirmDisabled={busy || !confirmed || (external ? !reference.trim() : !flags.sdiSubmission)}
          onConfirm={() => action.mutate(external ? { kind: 'record', reference: reference.trim() } : { kind: 'deposit' })}
        >
          {external && (
            <Field label={t('admin.billing.outcome.reference')}>
              <Input value={reference} onChange={event => { setReference(event.target.value); setConfirmed(false); }} maxLength={200} required />
            </Field>
          )}
          <label className="flex min-h-11 cursor-pointer items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
            {t(external ? 'admin.billing.outcome.preserveCheck' : sandbox ? 'admin.billing.outcome.storage.testCheck' : 'admin.billing.outcome.storage.depositCheck')}
          </label>
        </ConfirmationDialog>
      )}
    </>
  );
}
