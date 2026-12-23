import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Download, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FilterRow, FiltersFields, FiltersItem, FiltersMenu, FiltersSection } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import type { IdentityRegisterAction, IdentityRegisterEntry, IdentityRegisterFilter } from '@/types/verification.types';
import { verificationApi } from '@/api/verification.api';
import { useIdentityRegister } from '@/queries/verification';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs, withJsonErrorBody } from '@/lib/file-download';
import { formatRomeDateTime, todayInRome } from '@/lib/stay-dates';
import { channelLabelKey, evidenceLabelKey, methodLabelKey, REGISTER_ACTIONS, registerActionKey, shortHash } from './workbench-model';

const PAGE_SIZE = 50;

function RegisterRow({ entry }: { entry: IdentityRegisterEntry }) {
  const { t, i18n } = useTranslation();
  const document = entry.document;
  return (
    <tr className="border-t border-border/60 align-top" data-testid="register-row">
      <td className="whitespace-nowrap px-3 py-2 tabular-nums">
        <span className="block font-medium">#{entry.sequence}</span>
        <span className="text-xs text-muted-foreground">
          {formatRomeDateTime(entry.createdAt, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      </td>
      <td className="px-3 py-2">
        <span className="block font-medium">{t(registerActionKey(entry.action))}</span>
        {entry.method ? <span className="text-xs text-muted-foreground">{t(methodLabelKey(entry.method))}</span> : null}
      </td>
      <td className="px-3 py-2">
        <span className="block">{entry.guestName ?? '—'}</span>
        <span className="text-xs text-muted-foreground">{entry.propertyName ?? ''}</span>
        {document?.documentNumber ? (
          <span className="block text-xs text-muted-foreground">
            {[document.documentType, document.documentNumber].filter(Boolean).join(' · ')}
          </span>
        ) : null}
      </td>
      <td className="px-3 py-2">{entry.actorName ?? t('verification.workbench.register.system')}</td>
      <td className="px-3 py-2 text-xs">
        {entry.note ? <p className="mb-1 max-w-xs whitespace-pre-wrap text-sm">{entry.note}</p> : null}
        {entry.channels.length > 0 ? (
          <p className="text-muted-foreground">{entry.channels.map((channel) => t(channelLabelKey(channel))).join(', ')}</p>
        ) : null}
        {entry.evidence.map((evidence) => (
          <p key={evidence.sha256} className="font-mono text-muted-foreground" title={evidence.sha256}>
            {t(evidenceLabelKey(evidence.kind))} {shortHash(evidence.sha256)}
          </p>
        ))}
      </td>
      <td className="px-3 py-2">
        <span className="block font-mono text-xs" title={entry.entryHash}>{shortHash(entry.entryHash)}</span>
        {entry.payloadIntact ? null : <Badge variant="destructive">{t('verification.workbench.register.tampered')}</Badge>}
      </td>
    </tr>
  );
}

export function IdentityRegisterView({ bookingId }: { bookingId?: string }) {
  const { t, i18n } = useTranslation();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [action, setAction] = useState<IdentityRegisterAction | ''>('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const filter: IdentityRegisterFilter = { bookingId, from, to, action, page, pageSize: PAGE_SIZE };
  const register = useIdentityRegister(filter);
  const data = register.data;
  const pages = data ? Math.max(1, Math.ceil(data.totalCount / data.pageSize)) : 1;

  const update = (change: () => void) => {
    change();
    setPage(1);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const blob = await verificationApi.exportRegister({ bookingId, from, to, action });
      saveBlobAs(blob, `registro-verifiche-${todayInRome()}.csv`);
    } catch (error) {
      toast.error(getProblemMessage(await withJsonErrorBody(error), t) ?? t('verification.workbench.register.exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="space-y-4" aria-labelledby="register-title" data-testid="identity-register">
      <div>
        <h2 id="register-title" className="text-lg font-semibold">{t('verification.workbench.register.title')}</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">{t('verification.workbench.register.description')}</p>
      </div>

      {data ? (
        data.chain.intact ? (
          <Alert variant="success" icon={ShieldCheck} title={t('verification.workbench.register.intact', { count: data.chain.entries })} data-testid="register-intact">
            {t('verification.workbench.register.intactHint')}
          </Alert>
        ) : (
          <Alert variant="danger" icon={AlertTriangle} title={t('verification.workbench.register.broken', { sequence: data.chain.firstBrokenSequence ?? '?' })} data-testid="register-broken">
            {t('verification.workbench.register.brokenHint')}
          </Alert>
        )
      ) : null}

      <FilterRow
        label={t('listView.filters.title')}
        end={
          <FiltersMenu
            count={[from || to, action].filter(Boolean).length}
            onClear={from || to || action ? () => update(() => {
              setFrom('');
              setTo('');
              setAction('');
            }) : undefined}
            triggerTestId="register-filters-button"
            panelTestId="register-filters-panel"
          >
            <FiltersFields>
              <Field label={t('verification.workbench.register.from')}>
                <Input id="register-from" type="date" value={from} max={to || undefined} onChange={(event) => update(() => setFrom(event.target.value))} />
              </Field>
              <Field label={t('verification.workbench.register.to')}>
                <Input id="register-to" type="date" value={to} min={from || undefined} onChange={(event) => update(() => setTo(event.target.value))} />
              </Field>
              <Field label={t('verification.workbench.register.actionFilter')}>
                <Select id="register-action" value={action} onChange={(event) => update(() => setAction(event.target.value as IdentityRegisterAction | ''))}>
                  <option value="">{t('verification.workbench.register.allActions')}</option>
                  {REGISTER_ACTIONS.map((value) => (
                    <option key={value} value={value}>{t(registerActionKey(value))}</option>
                  ))}
                </Select>
              </Field>
            </FiltersFields>
            <FiltersSection title={t('listView.filters.export')}>
              <FiltersItem icon={Download} disabled={exporting} aria-busy={exporting || undefined} className="disabled:opacity-50" onClick={() => void exportCsv()} data-testid="register-export">
                {t('verification.workbench.register.export')}
              </FiltersItem>
            </FiltersSection>
          </FiltersMenu>
        }
      />

      {register.isLoading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          {t('verification.workbench.register.loading')}
        </p>
      ) : register.isError ? (
        <Alert
          variant="danger"
          icon={AlertTriangle}
          title={t('verification.workbench.register.loadFailed')}
          action={<Button type="button" size="sm" variant="outline" onClick={() => void register.refetch()}>{t('verification.queue.retry')}</Button>}
        />
      ) : !data?.items.length ? (
        <Alert variant="info" title={t('verification.workbench.register.empty')} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border/70">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <caption className="sr-only">{t('verification.workbench.register.title')}</caption>
              <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2">{t('verification.workbench.register.when')}</th>
                  <th scope="col" className="px-3 py-2">{t('verification.workbench.register.what')}</th>
                  <th scope="col" className="px-3 py-2">{t('verification.workbench.register.who')}</th>
                  <th scope="col" className="px-3 py-2">{t('verification.workbench.register.operator')}</th>
                  <th scope="col" className="px-3 py-2">{t('verification.workbench.register.details')}</th>
                  <th scope="col" className="px-3 py-2">{t('verification.workbench.register.hash')}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((entry) => (
                  <RegisterRow key={entry.id} entry={entry} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-muted-foreground">
              {t('verification.workbench.register.page', { page: data.page, pages, total: data.totalCount.toLocaleString(i18n.language) })}
            </p>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" disabled={page <= 1 || register.isFetching} onClick={() => setPage((value) => value - 1)}>
                {t('verification.workbench.register.previous')}
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={page >= pages || register.isFetching} onClick={() => setPage((value) => value + 1)}>
                {t('verification.workbench.register.next')}
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
