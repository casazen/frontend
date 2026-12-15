import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supplierAiApi, type DraftTask, type SupplierAiUsage } from '@/api/supplier-ai.api';
import { PAGE_COLUMNS } from '@/components/layout/page-columns';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { redirectToStripe } from '@/features/billing/billing-utils';
import { useSupplierPlan } from '@/queries/supplier/use-plan';
import { ServicePageHeader } from '../components/service-page-header';

const panel = 'min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-6';
const languages = ['it', 'en', 'fr', 'de', 'es', 'pt'];
const tasks: DraftTask[] = ['site', 'service', 'translate', 'reply', 'quote'];

export function SupplierAiPage() {
  const { t } = useTranslation();
  const plan = useSupplierPlan();
  return (
    <div className="space-y-6">
      <ServicePageHeader title={t('nav.supplierAi')} icon={Sparkles} description={t('supplierAi.intro')} />
      {plan.isPending ? <p role="status">{t('supplierAi.loading')}</p> : plan.isError ? (
        <p role="alert">{t('supplierAi.unavailable')}</p>
      ) : plan.data?.ai ? <SupplierAiWorkspace /> : (
        <section className={panel}>
          <p>{t('supplierAi.buy')}</p>
          <Button asChild><Link to="/app/supplier/settings?tab=piano">{t('supplierAi.plan')}</Link></Button>
        </section>
      )}
    </div>
  );
}

export function SupplierAiWorkspace() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const checkout = params.get('checkout');
  const usage = useQuery({
    queryKey: ['supplier', 'ai'],
    queryFn: supplierAiApi.read,
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchInterval: q => checkout === 'success' && q.state.dataUpdateCount < 5 && !q.state.error ? 3000 : false,
  });
  if (usage.isPending) return <p role="status">{t('supplierAi.loading')}</p>;
  if (!usage.data) return <p role="alert">{t('supplierAi.unavailable')} <Button variant="outline" onClick={() => void usage.refetch()}>{t('supplierAi.refresh')}</Button></p>;
  return (
    <div className="space-y-6">
      {checkout === 'success' && <p role="status">{t('supplierAi.pending')}</p>}
      {checkout === 'cancel' && <p role="status">{t('supplierAi.cancelled')}</p>}
      {usage.isError && <p role="alert">{t('supplierAi.unavailable')}</p>}
      <Balance usage={usage.data} refresh={() => void usage.refetch()} />
      <DraftEditor usage={usage.data} refresh={() => void usage.refetch()} />
    </div>
  );
}

interface PanelProps { usage: SupplierAiUsage; refresh: () => void }

function Balance({ usage, refresh }: PanelProps) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const payment = useMutation({ mutationFn: supplierAiApi.topUp, onSuccess: data => redirectToStripe(data.url) });
  const { includedTokens, usedTokens, topUpTokens, remainingTokens } = usage.balance;
  const fmt = new Intl.NumberFormat(i18n.language);
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{t('supplierAi.remaining', { value: fmt.format(remainingTokens) })}</h2>
          <p className="text-sm">{t('supplierAi.details', { included: fmt.format(includedTokens), used: fmt.format(usedTokens), extra: fmt.format(topUpTokens) })}</p>
          <p className="text-sm text-muted-foreground">{t('supplierAi.period')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={refresh}>{t('supplierAi.refresh')}</Button>
          {usage.canTopUp && !confirm && <Button variant="soft" onClick={() => setConfirm(true)}>{t('supplierAi.topUp')}</Button>}
        </div>
      </div>
      {!usage.canTopUp && <p>{t('supplierAi.noTopUp')}</p>}
      {usage.canTopUp && confirm && (
        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <span>{t('supplierAi.topUp')}</span>
          <Button loading={payment.isPending} onClick={() => payment.mutate()}>{t('supplierAi.confirm')}</Button>
          <Button disabled={payment.isPending} variant="outline" onClick={() => setConfirm(false)}>{t('supplierAi.cancel')}</Button>
        </div>
      )}
      {payment.isError && <p role="alert">{t('supplierAi.noTopUp')}</p>}
    </section>
  );
}

function DraftEditor({ usage, refresh }: PanelProps) {
  const { t, i18n } = useTranslation();
  const [task, setTask] = useState<DraftTask>('site');
  const [language, setLanguage] = useState(i18n.language.startsWith('it') ? 'it' : 'en');
  const [context, setContext] = useState('');
  const [text, setText] = useState('');
  const [draft, setDraft] = useState('');
  const [approved, setApproved] = useState(false);
  const [copy, setCopy] = useState<'done' | 'failed' | null>(null);
  function edit(value: string) {
    setDraft(value);
    setApproved(false);
    setCopy(null);
  }
  const generate = useMutation({
    mutationFn: supplierAiApi.draft,
    onSuccess: data => edit(data.draft),
    onSettled: refresh,
    gcTime: 0,
  });
  const exhausted = usage.balance.remainingTokens <= 0 ||
    (generate.error as { response?: { data?: { code?: string } } } | null)?.response?.data?.code === 'ai_credit_exhausted';
  const display = new Intl.DisplayNames([i18n.language], { type: 'language' });
  return (
    <div className={PAGE_COLUMNS}>
      <section className={panel}>
        <h2 className="font-semibold">{t('supplierAi.source')}</h2>
        <fieldset className="min-w-0 space-y-4" disabled={generate.isPending}>
          <label className="block space-y-1">{t('supplierAi.task')}
            <Select value={task} onChange={e => setTask(e.target.value as DraftTask)}>
              {tasks.map(value => <option key={value} value={value}>{t(`supplierAi.tasks.${value}`)}</option>)}
            </Select>
          </label>
          <label className="block space-y-1">{t('supplierAi.language')}
            <Select value={language} onChange={e => setLanguage(e.target.value)}>
              {languages.map(value => <option key={value} value={value}>{display.of(value)}</option>)}
            </Select>
          </label>
          <label className="block space-y-1">{t('supplierAi.context')}
            <Select value={context} onChange={e => setContext(e.target.value)}>
              <option value="">{t('supplierAi.none')}</option>
              <optgroup label={t('supplierAi.services')}>
                {usage.services.map(s => <option key={s.id} value={'s:' + s.id}>{s.name}</option>)}
              </optgroup>
              <optgroup label={t('supplierAi.requests')}>
                {usage.requests.map(r => <option key={r.id} value={'r:' + r.id}>{r.name} · {new Date(r.createdAt).toLocaleDateString(i18n.language)}</option>)}
              </optgroup>
            </Select>
          </label>
          <label className="block space-y-1">{t('supplierAi.text')}
            <Textarea value={text} onChange={e => setText(e.target.value)} rows={6} maxLength={4000} placeholder={t('supplierAi.hint')} />
          </label>
          <p className="text-sm text-muted-foreground">{t('supplierAi.privacy')}</p>
          <Button loading={generate.isPending} disabled={!text.trim() || usage.balance.remainingTokens <= 0 || !!draft.trim()}
            onClick={() => generate.mutate({ task, text, language,
              serviceId: context.startsWith('s:') ? context.slice(2) : undefined,
              requestId: context.startsWith('r:') ? context.slice(2) : undefined,
            })}>{t('supplierAi.generate')}</Button>
        </fieldset>
        {exhausted ? <p role="alert">{t('supplierAi.empty')}</p> : generate.isError && <p role="alert">{t('supplierAi.unavailable')}</p>}
      </section>
      <section className={panel}>
        <label className="block space-y-3 font-semibold">{t('supplierAi.review')}
          <Textarea rows={14} className="font-normal" value={draft} disabled={generate.isPending} onChange={e => edit(e.target.value)} placeholder={t('supplierAi.manual')} />
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1 size-4 shrink-0" disabled={!draft.trim()} checked={approved} onChange={e => setApproved(e.target.checked)} />
          {t('supplierAi.check')}
        </label>
        <Button disabled={!draft.trim() || !approved} onClick={async () => {
          try { await navigator.clipboard.writeText(draft); setCopy('done'); }
          catch { setCopy('failed'); }
        }}>{t('supplierAi.copy')}</Button>
        {copy && <p role="status">{t(`supplierAi.${copy}`)}</p>}
        {draft.trim() && <p className="text-sm text-muted-foreground">{t('supplierAi.clear')}</p>}
      </section>
    </div>
  );
}
