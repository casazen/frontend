import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { verificationApi } from '@/api/verification.api';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EvidenceImage } from '@/features/verification/workbench/evidence-image';
import {
  channelLabelKey, cleanDocument, DATE_FIELDS, defaultComparison, DOCUMENT_FIELDS, initialDocument, isExpired, MANUAL_METHODS, missingDocumentFields,
  NOTE_MAX_LENGTH, NOTE_MIN_LENGTH, REQUIRED_DOCUMENT_FIELDS, showDate, type DocumentField,
} from '@/features/verification/workbench/workbench-model';
import { getProblemMessage } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { useVerificationCase } from '@/queries/verification';
import type { IdentityVerificationMethod, NewPhotoRequested, VerificationCase } from '@/types/verification.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PANEL_SELECT, PanelCheck, PanelFacts, PanelNote } from '../panel-parts';

const CHECKS = ['face', 'document', 'data'] as const;
type Check = (typeof CHECKS)[number];
const SIDES = ['face', 'document'] as const;

export default function IdentityPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const query = useVerificationCase(item.bookingId ?? '');
  if (!query.data) {
    return <PanelFrame loading={query.isPending} failed={query.isError && { error: getProblemMessage(query.error, t), onRetry: () => void query.refetch() }} />;
  }
  if (!query.data.canDecide) return <PanelFrame><PanelNote>{t('panels.guests.identity.notYours')}</PanelNote></PanelFrame>;
  return <Decision key={query.data.bookingId} identity={query.data} />;
}

function Photos({ identity }: { identity: VerificationCase }) {
  const { t } = useTranslation();
  const chosen = defaultComparison(identity.evidence);
  if (identity.evidence.length === 0) return <PanelNote tone="warn">{t('verification.workbench.photos.none')}</PanelNote>;
  return (
    <div className="grid grid-cols-2 gap-3">
      {SIDES.map((side) => {
        const photo = identity.evidence.find((evidence) => evidence.id === chosen[side]);
        return (
          <figure key={side} className="min-w-0 space-y-1.5">
            {photo ? <EvidenceImage bookingId={identity.bookingId} item={photo} className="aspect-4/3 w-full" /> : (
              <div className="flex aspect-4/3 items-center justify-center rounded-lg border border-dashed p-3 text-center text-sm text-muted-foreground">{t('verification.workbench.photos.missing')}</div>
            )}
            <figcaption className="text-sm font-medium">{t(`verification.workbench.photos.${side}`)}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

function Decision({ identity }: { identity: VerificationCase }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const { bookingId, guestName } = identity;
  const offered = MANUAL_METHODS.filter((value) => identity.methods.includes(value));
  const [method, setMethod] = useState<IdentityVerificationMethod>(offered[0] ?? 'online_review');
  const [document, setDocument] = useState(() => initialDocument(identity.prefill));
  const [asked] = useState<readonly DocumentField[]>(() => missingDocumentFields(initialDocument(identity.prefill)));
  const [checks, setChecks] = useState<ReadonlySet<Check>>(new Set());
  const [note, setNote] = useState('');
  const [sendCode, setSendCode] = useState(true);
  const [rejecting, setRejecting] = useState(false);
  const [photoAsked, setPhotoAsked] = useState<NewPhotoRequested | null>(null);

  const noteMissing = note.trim().length < NOTE_MIN_LENGTH;
  const missing = missingDocumentFields(document);

  const decide = (approve: boolean) => void action.run(async () => {
    const result = await verificationApi.decide(bookingId, {
      approve, method, note: note.trim(), document: approve ? cleanDocument(document) : null, sendAccessCode: approve && sendCode,
    });
    if (!approve) return { title: t('panels.guests.identity.rejected', { name: guestName }), body: t('panels.guests.identity.rejectedBody') };
    const code = result.accessCode;
    return {
      title: t('panels.guests.identity.approved', { name: guestName }),
      body: code?.status === 'sent' ? t('panels.guests.codeSentBy', { channels: code.channels.map((channel) => t(channelLabelKey(channel))).join(', ') })
        : code ? t('verification.workbench.code.noChannel') : undefined,
    };
  });

  const askPhoto = () => void action.run(async () => {
    const asked = await verificationApi.requestNewPhoto(bookingId);
    const channels = asked?.channels ?? [];
    if (channels.length === 0) {
      setPhotoAsked(asked ?? { channels });
      return;
    }
    return {
      title: t('panels.guests.identity.photoAsked', { name: guestName }),
      body: t('verification.workbench.newPhoto.sentBy', { channels: channels.map((channel) => t(channelLabelKey(channel))).join(', ') }),
    };
  }, { key: 'photo' });

  const field = (name: DocumentField) => {
    const required = REQUIRED_DOCUMENT_FIELDS.includes(name);
    return (
      <PanelField key={name} label={`${t(`verification.workbench.document.${name}`)}${required ? ' *' : ''}`} needed={!rejecting && missing.includes(name)}>
        <Input type={DATE_FIELDS.includes(name) ? 'date' : 'text'} className="h-11" value={document[name] ?? ''} maxLength={100}
          onChange={(event) => setDocument((previous) => ({ ...previous, [name]: event.target.value }))} />
      </PanelField>
    );
  };

  const noteField = (
    <PanelField label={rejecting ? t('verification.workbench.reject.note') : t('panels.guests.identity.note')} needed={noteMissing}
      hint={t(rejecting ? 'verification.workbench.reject.noteHint' : 'verification.workbench.approve.noteHint')}>
      <Textarea rows={2} value={note} maxLength={NOTE_MAX_LENGTH} onChange={(event) => setNote(event.target.value)} data-testid="identity-note" />
    </PanelField>
  );

  if (rejecting) {
    return (
      <PanelFrame action={action} submitLabel={t('verification.workbench.reject.submit')} submitVariant="danger-outline" onSubmit={() => decide(false)}
        others={[{ label: t('panels.guests.back'), onClick: () => { action.setError(null); setRejecting(false); } }]}>
        <Photos identity={identity} />
        {noteField}
      </PanelFrame>
    );
  }

  const shown = (value?: string | null) => showDate(value, i18n.language);
  const others = DOCUMENT_FIELDS.filter((name) => !asked.includes(name));
  return (
    <PanelFrame action={action} submitLabel={t('panels.guests.identity.approve')} onSubmit={() => decide(true)}
      others={[
        { label: t('verification.workbench.reject.submit'), onClick: () => { action.setError(null); setRejecting(true); }, variant: 'danger-outline', key: 'reject' },
        { label: t('panels.guests.identity.askPhoto'), onClick: askPhoto, key: 'photo' },
      ]}>
      <Photos identity={identity} />
      <PanelFacts facts={[
        { label: t('panels.guests.identity.inCheckIn'), value: [guestName, shown(identity.prefill.birthDate)].filter(Boolean).join(', ') },
        { label: t('panels.guests.identity.number'), value: document.documentNumber },
        { label: t('verification.workbench.document.expiryDate'), value: shown(document.expiryDate) },
      ]} />
      {isExpired(document, todayInRome()) ? <PanelNote tone="warn">{t('verification.workbench.document.expired')}</PanelNote> : null}
      {photoAsked ? (
        <PanelNote tone="warn" testId="photo-not-sent">
          <p>{t('verification.workbench.newPhoto.noChannel')}</p>
          {photoAsked.link ? <Input readOnly value={photoAsked.link} aria-label={t('verification.workbench.newPhoto.link')} className="mt-2 font-mono text-xs" onFocus={(event) => event.currentTarget.select()} /> : null}
        </PanelNote>
      ) : null}
      {asked.length > 0 ? <div className="grid gap-3 sm:grid-cols-2">{asked.map(field)}</div> : null}
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">{t('panels.guests.identity.checks')}</legend>
        {CHECKS.map((check) => (
          <PanelCheck key={check} needed={!checks.has(check)} title={t(`panels.guests.identity.check.${check}`)} checked={checks.has(check)}
            onChange={(event) => {
              const next = new Set(checks);
              if (event.target.checked) next.add(check);
              else next.delete(check);
              setChecks(next);
            }} />
        ))}
      </fieldset>
      <PanelField label={t('verification.workbench.method.label')}>
        {(control) => (
          <select {...control} className={PANEL_SELECT} value={method} onChange={(event) => setMethod(event.target.value as IdentityVerificationMethod)}>
            {offered.map((value) => <option key={value} value={value}>{t(`verification.workbench.method.${value}`)}</option>)}
          </select>
        )}
      </PanelField>
      {noteField}
      <PanelCheck title={t('panels.guests.identity.sendCode')} checked={sendCode} onChange={(event) => setSendCode(event.target.checked)} />
      {others.length > 0 ? (
        <details className="rounded-lg border px-3.5 py-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">{t('panels.guests.identity.editData')}</summary>
          <div className="grid gap-3 pb-3 sm:grid-cols-2">{others.map(field)}</div>
        </details>
      ) : null}
    </PanelFrame>
  );
}
