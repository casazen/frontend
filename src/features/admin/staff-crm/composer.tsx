import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Textarea } from '@/components/ui/textarea';
import { categoryText, exclusion, isPending, MAX_RECIPIENTS, personalize, type Channel, type Exclusion, type Prospect, type Snapshot } from './model';
import { WhatsAppLink } from './whatsapp';

// The tokens stay as written until each recipient is known.
const TOKENS = { company: '{azienda}', area: '{zona}', contact: '{referente}' };
const PLACEHOLDER = /\[[^\]]+\]|\{[^}]+\}/;

interface ComposerProps {
  list: Prospect[];
  config: Snapshot;
  busy: boolean;
  close: () => void;
  submit: (body: unknown) => void;
}

export function Composer({ list, config, close, busy, submit }: ComposerProps) {
  const { t } = useTranslation();
  const suppliers = list.length > 0 && list.every((p) => p.supplier);
  const single = list.length === 1;
  const channels: Channel[] = suppliers ? ['invite', 'email', 'whatsapp'] : ['email', 'whatsapp'];
  const [message, setMessage] = useState(() => t('staffCrm.compose.invitationText', TOKENS));
  const [channel, setChannel] = useState<Channel>(channels[0]);
  const [subject, setSubject] = useState(single ? list[0].subject : '');
  const [text, setText] = useState(single ? list[0].draft : '');
  const [batch] = useState(() => crypto.randomUUID());
  const [confirmed, confirm] = useState(false);
  const email = channel === 'email';
  const invite = channel === 'invite';

  const reasonFor = (p: Prospect): Exclusion => {
    const missing = exclusion(p, channel);
    if (!invite || missing) return missing;
    const invited = config.invitations?.some((i) => i.prospect === p.id && ['pending', 'joined'].includes(i.status))
      || config.history.some((h) => h.prospect === p.id && h.channel === 'invite' && isPending(h.state));
    return invited ? 'active' : '';
  };
  const body = invite ? message : email ? text : config.templateText;
  const ready = list.filter((p) => !reasonFor(p));
  const written = email ? [subject, body] : [body];
  const incomplete = ready.some((p) =>
    (invite && personalize(body, p).length > 1000)
    || written.some((part) => !personalize(part, p).trim() || PLACEHOLDER.test(personalize(part, p)))
    || (channel !== 'whatsapp' && !p.contact.trim() && written.some((part) => part.includes('{referente}'))));
  const tooMany = ready.length > MAX_RECIPIENTS;
  const valid = ready.length > 0 && !tooMany && Boolean(config[channel]) && !incomplete;
  // What was confirmed is what was on the screen: a change asks for the check again.
  const editing = (write: (value: string) => void) => (event: { target: { value: string } }) => {
    write(event.target.value);
    confirm(false);
  };

  return (
    <ListPanel
      open
      onOpenChange={(open) => !open && !busy && close()}
      eyebrow={t('staffCrm.compose.eyebrow')}
      title={single ? t('staffCrm.compose.toOne', { name: list[0].name }) : t('staffCrm.compose.toMany', { count: list.length })}
      description={t('staffCrm.compose.description')}
      testId="staff-crm-composer"
      footer={
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={close}>{t('shared.cancel')}</Button>
          <Button
            type="button"
            variant="ink"
            loading={busy}
            disabled={!valid || !confirmed || busy}
            onClick={() => submit({
              batch,
              channel,
              subject: email ? subject : '',
              body,
              recipients: Object.fromEntries(ready.map((p) => [p.id, p.revision])),
            })}
          >
            {t('staffCrm.compose.queue', { count: ready.length })}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label={t('staffCrm.channel.label')}
            value={channel}
            onValueChange={(next) => { setChannel(next); confirm(false); }}
            options={channels.filter((c) => !single || c !== 'whatsapp' || config.whatsapp).map((c) => ({ value: c, label: t(`staffCrm.activity.${c}`) }))}
          />
          {single ? <WhatsAppLink record={list[0]} /> : null}
        </div>
        {!config[channel] ? <Alert variant="warning">{t(channel === 'whatsapp' ? 'staffCrm.compose.offWhatsapp' : 'staffCrm.compose.offEmail')}</Alert> : null}
        {invite ? (
          <Field label={t('staffCrm.compose.note')} hint={t('staffCrm.compose.noteHint', TOKENS)}>
            <Textarea rows={5} value={message} maxLength={1000} onChange={editing(setMessage)} />
          </Field>
        ) : email ? (
          <>
            <Field label={t('staffCrm.subject')}>
              <Input value={subject} maxLength={180} onChange={editing(setSubject)} />
            </Field>
            <Field label={t('staffCrm.compose.message')} hint={t('staffCrm.compose.messageHint', TOKENS)}>
              <Textarea rows={8} maxLength={6000} value={text} onChange={editing(setText)} />
            </Field>
          </>
        ) : (
          <div className="space-y-1 rounded-lg border px-3.5 py-3">
            <p className="text-xs text-muted-foreground">{t('staffCrm.compose.template', { name: config.template, language: config.language })}</p>
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{body}</p>
          </div>
        )}
        <h3 className="font-sans text-sm font-semibold tracking-normal">
          {t('staffCrm.compose.recipients', { count: ready.length })} · {t('staffCrm.compose.excluded', { count: list.length - ready.length })}
        </h3>
        <div className="max-h-72 divide-y overflow-auto rounded-lg border">
          {list.map((p) => {
            const reason = reasonFor(p);
            return (
              <details key={p.id} className="px-3.5 py-2.5" open={single}>
                <summary className="cursor-pointer [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <strong className="font-semibold">{p.name}</strong> · <span className={reason ? 'text-danger-foreground' : 'text-muted-foreground'}>{reason ? t(`staffCrm.reason.${reason}`) : p[invite ? 'email' : channel]}</span>
                </summary>
                {!reason ? (
                  <div className="mt-2 space-y-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {email ? <p className="font-semibold">{personalize(subject, p)}</p> : null}
                    {invite ? <p className="font-medium">{[p.area, p.comuneCode, categoryText(p, t)].join(' · ')}</p> : null}
                    <p>{personalize(body, p)}</p>
                  </div>
                ) : null}
              </details>
            );
          })}
        </div>
        {incomplete ? <Alert variant="warning">{t(invite ? 'staffCrm.compose.incompleteInvitation' : 'staffCrm.compose.incomplete')}</Alert> : null}
        {tooMany ? <Alert variant="warning">{t('staffCrm.compose.tooMany', { count: MAX_RECIPIENTS })}</Alert> : null}
        <label className="flex min-h-11 items-start gap-2.5">
          <input type="checkbox" className="mt-0.5 size-4.5 shrink-0 accent-primary" disabled={!valid} checked={confirmed} onChange={(event) => confirm(event.target.checked)} />
          <span>{t('staffCrm.compose.confirm')}</span>
        </label>
      </div>
    </ListPanel>
  );
}
