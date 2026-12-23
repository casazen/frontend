import { splitDraft, joinDraft } from './chat-draft';
import { WhatsAppChat } from './whatsapp';
import { supplierStages } from './model';
import { useTranslation } from 'react-i18next';
import { ComunePicker } from '@/components/shared/comune-picker';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { type Prospect, type Activity, stages, selectClass, states, exclusion } from './model';

export function Editor({
  record,
  categories,
  invitation,
  close,
  save,
  busy,
  compose,
  history,
}: {
  record: Prospect;
  categories: string[];
  invitation?: { status: string; expires: string };
  close: () => void;
  save: (p: Prospect) => void;
  busy: boolean;
  compose: () => void;
  history: Activity[];
}) {
  const { t } = useTranslation();
  const original = splitDraft(record.notes);
  const [p, set] = useState(record);
  const [notes, setNotes] = useState(original.notes);
  const [draft, setDraft] = useState(original.draft);
  const dirty = record !== p || notes !== original.notes || draft !== original.draft;
  const field = (k: keyof Prospect, label: string, type = 'text') => {
    const props = {
      value: String(p[k]),
      onChange: (e: { target: { value: string } }) => set({ ...p, [k]: e.target.value }),
    };
    return (
      <label className="block space-y-1">
        <span>{label}</span>
        {type === 'area' ? (
          <Textarea {...props} rows={3} />
        ) : (
          <Input {...props} type={type} required={k === 'name'} />
        )}
      </label>
    );
  };
  return (
    <Sheet
      open
      onOpenChange={(v) => {
        if (!v && !busy) close();
      }}
    >
      <SheetContent className="w-full max-w-2xl overflow-y-auto p-5">
        <SheetHeader>
          <SheetTitle className="pr-6">{record.name || 'Nuovo prospect'}</SheetTitle>
          <SheetDescription>
            {record.id} · {p.priority || 'Nuova scheda'} · {p.language}
          </SheetDescription>
        </SheetHeader>
        <form
          className="space-y-4 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            save({ ...p, notes: joinDraft(notes, draft) });
          }}
        >
          {record.revision > 0 && !p.blocked && p.stage !== 'Non pertinente' && (
            <WhatsAppChat record={record} disabled={record !== p} onEdit={setDraft} />
          )}
          {invitation && (
            <p className="rounded-lg bg-muted p-3">
              {t('supplierCrm.' + invitation.status)}{' '}
              {invitation.status === 'pending' &&
                t('supplierCrm.until', { date: new Date(invitation.expires).toLocaleDateString() })}
            </p>
          )}
          {record.revision > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={dirty || p.blocked} onClick={compose}>
                {p.supplier ? t('supplierCrm.write') : 'Scrivi messaggio'}
              </Button>
              {!dirty && !exclusion(record, 'call') && (
                <Button type="button" asChild variant="outline">
                  <a href={'tel:' + p.phone}>Chiama {p.phone}</a>
                </Button>
              )}
              {/^https?:\/\//i.test(p.source) && (
                <Button asChild variant="ghost">
                  <a href={p.source} target="_blank" rel="noreferrer">
                    Fonte ↗
                  </a>
                </Button>
              )}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {field('name', p.supplier ? t('supplierCrm.company') : 'Agenzia')}
            <label>
              Paese
              <select
                className={selectClass + ' block w-full'}
                value={p.country}
                onChange={(e) =>
                  set({ ...p, country: e.target.value, comuneCode: '', area: p.supplier ? '' : p.area })
                }
              >
                <option>IT</option>
                <option>CH</option>
              </select>
            </label>
            {p.supplier && p.country === 'IT' ? (
              <div>
                <label htmlFor="supplier-comune">{t('supplierCrm.city')}</label>
                <ComunePicker
                  id="supplier-comune"
                  istatCode={p.comuneCode || null}
                  fallbackName={p.area}
                  onChange={(c) => set({ ...p, comuneCode: c?.istatCode ?? '', area: c?.name ?? '' })}
                  unavailableFallback={field('comuneCode', t('supplierCrm.istat'))}
                />
              </div>
            ) : (
              field('area', 'Zona')
            )}
            {p.supplier ? (
              <label>
                {t('supplierCrm.category')}
                <select
                  className={selectClass + ' block w-full'}
                  value={p.segment}
                  onChange={(e) => set({ ...p, segment: e.target.value })}
                >
                  <option value="">—</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {t('serviceRequest.categories.' + c, { defaultValue: c })}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              field('segment', 'Segmento')
            )}
            {field('language', 'Lingua')}
            {field('priority', 'Priorità')}
            {field('contact', 'Nome referente')}
            {field('role', 'Ruolo')}
            {field('email', 'Email', 'email')}
            {field('phone', 'Telefono con prefisso')}
            {field('whatsapp', 'WhatsApp con prefisso')}
            {field('source', 'Fonte', 'url')}
            <label>
              Stato
              <select
                className={selectClass + ' block w-full'}
                value={p.stage}
                onChange={(e) => set({ ...p, stage: e.target.value })}
              >
                {(p.supplier ? supplierStages : stages).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {field('next', 'Prossima attività', 'date')}
          </div>
          <label className="block space-y-1">
            <span>Note e resoconto chiamate</span>
            <Textarea rows={3} value={notes}
              onChange={(e) => setNotes(e.target.value)} />
          </label>
          {p.approach && <p className="rounded-lg bg-muted p-3">{p.approach}</p>}
          {p.script && (
            <details>
              <summary className="cursor-pointer font-medium">Traccia per la chiamata</summary>
              <p className="mt-2 whitespace-pre-wrap">{p.script}</p>
            </details>
          )}
          <label className="flex gap-2 font-semibold text-destructive">
            <input
              type="checkbox"
              checked={p.blocked}
              onChange={(e) => set({ ...p, blocked: e.target.checked })}
            />
            Non contattare · revoca tutti i canali
          </label>
          {record.revision > 0 && !p.blocked && (
            <fieldset className="space-y-2 rounded-xl border p-4">
              <legend className="px-1 font-semibold">Autorizzazioni per canale</legend>
              <p className="text-muted-foreground">
                Solo dopo verifica documentata. Indica data, fonte, scopo e prova. Un recapito pubblico non
                basta. Salva prima i nuovi numeri o indirizzi.
              </p>
              {p.email && p.email === record.email && field('emailProof', 'Consenso email')}
              {p.whatsapp && p.whatsapp === record.whatsapp && field('whatsappProof', 'Consenso WhatsApp')}
              {p.phone && p.phone === record.phone && field('callProof', 'Verifica chiamate e opposizioni')}
            </fieldset>
          )}
          {history.length > 0 && (
            <details>
              <summary className="cursor-pointer font-medium">Storico recente ({history.length})</summary>
              {history.map((x) => (
                <p key={x.id} className="border-b py-2">
                  {new Date(x.date).toLocaleString()} · {x.channel} · {states[x.state]} · {x.subject}
                </p>
              ))}
            </details>
          )}
          <div className="sticky bottom-0 bg-background py-3">
            <Button block loading={busy} disabled={busy || !dirty}>
              Salva scheda
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
