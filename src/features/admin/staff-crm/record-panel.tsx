import { useId, useState } from 'react';
import { ExternalLink, Phone, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ComunePicker } from '@/components/shared/comune-picker';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { SettingsNotice } from '../components/settings-notice';
import { joinDraft, splitDraft } from './chat-draft';
import { exclusion, stagesOf, stageText, UNRELATED, type Activity, type Invitation, type Prospect } from './model';
import { InvitationPill, StagePill } from './status';
import { WhatsAppChat } from './whatsapp';

const SUMMARY = 'flex min-h-9 cursor-pointer items-center text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11';

interface RecordPanelProps {
  record: Prospect;
  categories: string[];
  invitation?: Invitation;
  history: Activity[];
  busy: boolean;
  onClose: () => void;
  onSave: (record: Prospect) => void;
  onWrite: () => void;
}

export function RecordPanel({ record, categories, invitation, history, busy, onClose, onSave, onWrite }: RecordPanelProps) {
  const { t, i18n } = useTranslation();
  const formId = useId();
  const original = splitDraft(record.notes);
  const [p, set] = useState(record);
  const [notes, setNotes] = useState(original.notes);
  const [draft, setDraft] = useState(original.draft);
  const [leaving, setLeaving] = useState(false);
  const saved = record.revision > 0;
  const dirty = record !== p || notes !== original.notes || draft !== original.draft;

  const close = () => {
    if (busy) return;
    if (dirty) setLeaving(true);
    else onClose();
  };
  const change = (part: Partial<Prospect>) => set({ ...p, ...part });
  const field = (key: 'name' | 'area' | 'comuneCode' | 'segment' | 'language' | 'priority' | 'contact' | 'role' | 'email' | 'phone' | 'whatsapp' | 'source' | 'next' | 'emailProof' | 'whatsappProof' | 'callProof', type = 'text', label: string = key) => (
    <Field label={t(`staffCrm.field.${label}`)}>
      <Input type={type} value={p[key]} required={key === 'name'} onChange={(event) => change({ [key]: event.target.value })} />
    </Field>
  );

  return (
    <>
      <ListPanel
        open
        onOpenChange={(open) => !open && close()}
        eyebrow={t(p.supplier ? 'staffCrm.supplierRecord' : 'staffCrm.agencyRecord')}
        title={record.name || t('staffCrm.new')}
        description={[p.priority && t('staffCrm.priority', { value: p.priority }), p.area, p.language].filter(Boolean).join(' · ') || t('staffCrm.newHint')}
        status={saved ? <><StagePill record={p} />{invitation ? <InvitationPill invitation={invitation} /> : null}</> : undefined}
        testId="staff-crm-record"
        footer={
          <>
            {dirty ? <span className="text-sm text-muted-foreground md:mr-auto">{t('staffCrm.unsaved')}</span> : null}
            <Button type="button" variant="outline" disabled={busy} onClick={close}>{t('shared.cancel')}</Button>
            <Button type="submit" form={formId} variant="ink" loading={busy} disabled={busy || !dirty}>{t('staffCrm.save')}</Button>
          </>
        }
      >
        <form
          id={formId}
          className="space-y-4 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            onSave({ ...p, notes: joinDraft(notes, draft) });
          }}
        >
          {saved ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ink" size="sm" disabled={dirty || p.blocked} onClick={onWrite}>
                <Send className="size-4" aria-hidden="true" />
                {t(p.supplier ? 'staffCrm.inviteOne' : 'staffCrm.writeOne')}
              </Button>
              {!dirty && !exclusion(record, 'call') ? (
                <Button asChild variant="outline" size="sm">
                  <a href={`tel:${p.phone}`}><Phone className="size-4" aria-hidden="true" />{t('staffCrm.call', { phone: p.phone })}</a>
                </Button>
              ) : null}
              {/^https?:\/\//i.test(p.source) ? (
                <Button asChild variant="ghost" size="sm">
                  <a href={p.source} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" aria-hidden="true" />{t('staffCrm.openSource')}</a>
                </Button>
              ) : null}
            </div>
          ) : null}
          {p.approach ? <SettingsNotice tone="info" title={t('staffCrm.approach')}>{p.approach}</SettingsNotice> : null}
          <div className="grid gap-3.5 sm:grid-cols-2">
            {field('name', 'text', p.supplier ? 'supplier' : 'agency')}
            <Field label={t('staffCrm.field.country')}>
              <Select value={p.country} onChange={(event) => change({ country: event.target.value, comuneCode: '', area: p.supplier ? '' : p.area })}>
                {['IT', 'CH'].map((code) => <option key={code} value={code}>{t(`staffCrm.country.${code}`)}</option>)}
              </Select>
            </Field>
            {p.supplier && p.country === 'IT' ? (
              <Field label={t('staffCrm.field.city')} id="supplier-comune">
                {({ id }) => (
                  <ComunePicker
                    id={id}
                    istatCode={p.comuneCode || null}
                    fallbackName={p.area}
                    onChange={(comune) => change({ comuneCode: comune?.istatCode ?? '', area: comune?.name ?? '' })}
                    unavailableFallback={field('comuneCode', 'text', 'istat')}
                  />
                )}
              </Field>
            ) : field('area')}
            {p.supplier ? (
              <Field label={t('staffCrm.field.category')}>
                <Select value={p.segment} onChange={(event) => change({ segment: event.target.value })}>
                  <option value="">—</option>
                  {categories.map((code) => <option key={code} value={code}>{t(`serviceRequest.categories.${code}`, { defaultValue: code })}</option>)}
                </Select>
              </Field>
            ) : field('segment')}
            {field('language')}
            {field('priority')}
            {field('contact')}
            {field('role')}
            {field('email', 'email')}
            {field('phone', 'tel')}
            {field('whatsapp', 'tel')}
            {field('source', 'url')}
            <Field label={t('staffCrm.field.stage')}>
              <Select value={p.stage} onChange={(event) => change({ stage: event.target.value })}>
                {stagesOf(p.supplier).map((stage) => <option key={stage.value} value={stage.value}>{stageText(stage.value, t)}</option>)}
              </Select>
            </Field>
            {field('next', 'date')}
          </div>
          <Field label={t('staffCrm.field.notes')}>
            <Textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          {p.script ? (
            <details>
              <summary className={SUMMARY}>{t('staffCrm.script')}</summary>
              <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{p.script}</p>
            </details>
          ) : null}
          {saved && !p.blocked && p.stage !== UNRELATED ? <WhatsAppChat record={record} disabled={record !== p} onEdit={setDraft} /> : null}
          {saved && !p.blocked ? (
            <fieldset className="min-w-0 space-y-3 rounded-lg border px-3.5 pb-3.5">
              <legend className="px-1.5 font-semibold">{t('staffCrm.proofs')}</legend>
              <p className="text-muted-foreground">{t('staffCrm.proofsHint')}</p>
              {p.email && p.email === record.email ? field('emailProof') : null}
              {p.whatsapp && p.whatsapp === record.whatsapp ? field('whatsappProof') : null}
              {p.phone && p.phone === record.phone ? field('callProof') : null}
            </fieldset>
          ) : null}
          <label className="flex min-h-11 items-start gap-2.5">
            <input type="checkbox" className="mt-0.5 size-4.5 shrink-0 accent-primary" checked={p.blocked} onChange={(event) => change({ blocked: event.target.checked })} />
            <span>
              <strong className="font-semibold text-destructive">{t('staffCrm.blocked')}</strong>
              <span className="block text-xs text-muted-foreground">{t('staffCrm.blockedHint')}</span>
            </span>
          </label>
          {history.length > 0 ? (
            <details>
              <summary className={SUMMARY}>{t('staffCrm.recent', { count: history.length })}</summary>
              <ul className="divide-y">
                {history.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                    <span className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]">
                      <strong className="font-semibold">{t(`staffCrm.activity.${item.channel}`, { defaultValue: item.channel })}</strong>
                      {' · '}{t(`staffCrm.state.${item.state}`)} · {item.channel === 'crm' ? stageText(item.subject, t) : item.subject}
                    </span>
                    <span className="text-xs text-muted-foreground">{formatRomeDateTime(item.date, i18n.language, { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </form>
      </ListPanel>
      <ConfirmationDialog
        open={leaving}
        onOpenChange={setLeaving}
        title={t('staffCrm.leave.title')}
        description={t('staffCrm.leave.text')}
        confirmLabel={t('staffCrm.leave.confirm')}
        cancelLabel={t('staffCrm.leave.stay')}
        onConfirm={onClose}
      />
    </>
  );
}
