import { WhatsAppLink } from './whatsapp';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { type Prospect, type Snapshot, type Channel, exclusion, personalize } from './model';

// Keep the CRM tokens literal until each recipient is known.
const invitationTokens = { company: '{azienda}', area: '{zona}' };

export function Composer({
  list,
  config,
  close,
  busy,
  submit,
}: {
  list: Prospect[];
  config: Snapshot;
  close: () => void;
  busy: boolean;
  submit: (body: unknown) => void;
}) {
  const { t } = useTranslation();
  const suppliers = list.length > 0 && list.every((p) => p.supplier);
  const channels: Channel[] = suppliers ? ['invite', 'email', 'whatsapp'] : ['email', 'whatsapp'];
  const [message, setMessage] = useState(() => t('supplierCrm.message', invitationTokens));
  const single = list.length === 1;
  const [channel, setChannel] = useState<Channel>(suppliers ? 'invite' : 'email');
  const [subject, setSubject] = useState(single ? list[0].subject : '');
  const [text, setText] = useState(single ? list[0].draft : '');
  const [batch] = useState(() => crypto.randomUUID());
  const [confirmed, confirm] = useState(false);
  const email = channel === 'email';
  const invite = channel === 'invite';
  const reasonFor = (p: Prospect) => {
    const missing = exclusion(p, channel);
    if (!invite || missing) return missing;
    if (
      config.invitations?.some((i) => i.prospect === p.id && ['pending', 'joined'].includes(i.status)) ||
      config.history.some(
        (h) => h.prospect === p.id && h.channel === 'invite' && ['queued', 'sending'].includes(h.state),
      )
    )
      return t('supplierCrm.active');
    return '';
  };
  const body = invite ? message : email ? text : config.templateText;
  const ready = list.filter((p) => !reasonFor(p));
  const incomplete =
    (invite && ready.some((p) => personalize(body, p).length > 1000)) ||
    ready.some((p) =>
      [personalize(body, p), email ? personalize(subject, p) : 'ok'].some(
        (v) => !v.trim() || /\[[^\]]+\]|\{[^}]+\}/.test(v),
      ),
    ) ||
    ((email || invite) &&
      [email ? subject : '', body].some(
        (s) => s.includes('{referente}') && ready.some((p) => !p.contact.trim()),
      ));
  const valid = !!ready.length && ready.length <= 500 && config[channel] && !incomplete;
  return (
    <Sheet
      open
      onOpenChange={(v) => {
        if (!v && !busy) close();
      }}
    >
      <SheetContent className="w-full max-w-2xl overflow-y-auto p-5 sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{single ? list[0].name : 'Nuova campagna'}</SheetTitle>
          <SheetDescription>
            Un messaggio separato per ogni destinatario. Controlla contenuto, scopo e autorizzazioni.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-5 space-y-4 text-sm">
          <div className="flex flex-wrap gap-2">
            {single && <WhatsAppLink record={list[0]} />}
            {channels.filter((c) => !single || c !== 'whatsapp' || config.whatsapp).map((c) => (
              <Button
                key={c}
                variant={channel === c ? 'default' : 'outline'}
                onClick={() => {
                  setChannel(c);
                  confirm(false);
                }}
              >
                {c === 'invite' ? t('supplierCrm.invite') : c === 'email' ? 'Email' : single ? 'WhatsApp Business API' : 'WhatsApp'}
              </Button>
            ))}
          </div>
          {!config[channel] && (
            <p role="status" className="rounded-lg bg-muted p-3">
              Invio disattivato. Verificare configurazione CRM e{' '}
              {email || invite ? 'Resend' : 'modello approvato da Meta'} sul server.
            </p>
          )}
          {invite ? (
            <>
              <p className="rounded-lg bg-muted p-3">{t('supplierCrm.hint', invitationTokens)}</p>
              <label className="block">
                {t('supplierCrm.note')}
                <Textarea
                  rows={5}
                  value={message}
                  maxLength={1000}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    confirm(false);
                  }}
                />
              </label>
            </>
          ) : email ? (
            <>
              <label className="block">
                Oggetto
                <Input
                  value={subject}
                  maxLength={180}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    confirm(false);
                  }}
                />
              </label>
              <label className="block">
                Messaggio
                <Textarea
                  rows={8}
                  maxLength={6000}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    confirm(false);
                  }}
                />
              </label>
              <p className="text-muted-foreground">
                Usa {'{azienda}'}, {'{zona}'} e {'{referente}'}. Aggiungi firma e informativa. Il link di
                disiscrizione viene aggiunto dal server.
              </p>
            </>
          ) : (
            <p className="whitespace-pre-wrap rounded-lg border p-3">
              Modello Meta · {config.template} · {config.language}
              {'\n'}
              {body}
            </p>
          )}
          <h3 className="font-semibold">
            {ready.length} destinatari · {list.length - ready.length} esclusi
          </h3>
          <div className="max-h-72 divide-y overflow-auto rounded-lg border">
            {list.map((p) => {
              const reason = reasonFor(p);
              return (
                <details key={p.id} className="p-3" open={single}>
                  <summary className="cursor-pointer break-words">
                    {p.name} · {reason || p[invite ? 'email' : channel]}
                  </summary>
                  {!reason && (
                    <div className="mt-2 whitespace-pre-wrap break-words">
                      {email && (
                        <strong>
                          {personalize(subject, p)}
                          {'\n'}
                        </strong>
                      )}
                      {invite && (
                        <p className="font-medium">
                          {p.area} · {p.comuneCode} ·{' '}
                          {t('serviceRequest.categories.' + p.segment, { defaultValue: p.segment })}
                        </p>
                      )}
                      {personalize(body, p)}
                    </div>
                  )}
                </details>
              );
            })}
          </div>
          {incomplete && (
            <p role="alert">
              {invite
                ? t('supplierCrm.incomplete')
                : 'Completa il testo e sostituisci i segnaposto tra parentesi prima di inviare.'}
            </p>
          )}
          {ready.length > 500 && <p>Seleziona al massimo 500 destinatari per campagna.</p>}
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              disabled={!valid}
              checked={confirmed}
              onChange={(e) => confirm(e.target.checked)}
            />
            Ho verificato le anteprime e che ogni autorizzazione copra questo messaggio e canale.
          </label>
          <Button
            block
            loading={busy}
            disabled={!valid || !confirmed || busy}
            onClick={() =>
              submit({
                batch,
                channel,
                subject: email ? subject : '',
                body,
                recipients: Object.fromEntries(ready.map((p) => [p.id, p.revision])),
              })
            }
          >
            Metti in coda · {ready.length}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
