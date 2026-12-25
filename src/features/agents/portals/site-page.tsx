import { useEffect, useId, useState, type FormEvent, type MouseEvent } from 'react';
import { ArrowDown, ArrowUp, CornerDownLeft, Delete, Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { usePortalPage } from '@/queries/use-portal-page';
import type { AgentPortalPage } from '@/types/agents.types';
import { StageFooter } from '../builder/builder-parts';
import { PanelAlert } from '../components/agent-panel';
import { SendProblem } from './portal-fields';
import { StageTitle } from './portal-frame';
import { TimeLeft } from './time-left';
import { useTimeLeft } from './use-time-left';

interface SitePageProps {
  connectionId: string;
  name: string;
  opened: AgentPortalPage;
  reopening: boolean;
  onReopen: () => void;
  onEntered: () => void;
  onBack: () => void;
}

/** The real page of the site, in a browser of CasaZen: the person touches it and writes in it, and CasaZen does not keep what goes through. */
export function SitePage({ connectionId, name, opened, reopening, onReopen, onEntered, onBack }: SitePageProps) {
  const { t } = useTranslation();
  const { page, picture, lost, error, act } = usePortalPage(connectionId, opened);
  const seconds = useTimeLeft(page.expiresAt);
  const over = page.state === 'ended' || (page.state === 'open' && page.expiresAt !== null && seconds === 0);
  const { state } = page;
  useEffect(() => {
    if (state === 'signedIn') onEntered();
  }, [state, onEntered]);

  if (over) {
    return (
      <>
        <StageTitle>{name}</StageTitle>
        <PanelAlert tone="warning" title={t('agents.portals.page.over')}>{t('agents.portals.page.overText')}</PanelAlert>
        <StageFooter>
          <Button type="button" variant="outline" disabled={reopening} onClick={onBack}>{t('agents.portals.later')}</Button>
          <Button type="button" loading={reopening} onClick={onReopen}>{t('agents.portals.page.reopen')}</Button>
        </StageFooter>
      </>
    );
  }

  const touch = (event: MouseEvent<HTMLImageElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = (value: number) => Math.min(1, Math.max(0, value));
    if (box.width && box.height) void act({ kind: 'pointer', x: part((event.clientX - box.left) / box.width), y: part((event.clientY - box.top) / box.height) });
  };
  return (
    <div className="space-y-3" data-testid="agent-portal-page">
      <StageTitle>{name}</StageTitle>
      <p className="text-sm">{t('agents.portals.page.how')}</p>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {/* The address is the proof that this is the real site. */}
        <p className="min-w-0 text-sm font-semibold wrap-anywhere" data-testid="agent-portal-host">{page.host}</p>
        {page.expiresAt ? <TimeLeft seconds={seconds} /> : null}
      </div>
      {picture ? (
        <img src={picture} alt={t('agents.portals.page.picture', { site: page.host ?? name })} draggable={false} onClick={touch} className="block w-full cursor-pointer touch-manipulation rounded-md border select-none" data-testid="agent-portal-picture" />
      ) : <Skeleton className="h-80" />}
      {lost ? <p role="status" className="text-sm text-warning-foreground">{t('agents.portals.page.lost')}</p> : null}
      <SendProblem error={error} />
      <WriteOnPage act={act} />
      <StageFooter><Button type="button" variant="outline" onClick={onBack}>{t('agents.builder.back')}</Button></StageFooter>
    </div>
  );
}

// On a phone they stay on one line, to leave room for the site: a word or an arrow each.
const ICON_ONLY = { icon: '', label: 'max-sm:sr-only' } as const;
const WORD_ONLY = { icon: 'max-sm:hidden', label: '' } as const;
const KEYS = [
  { key: 'next', gesture: { kind: 'key', value: 'Tab' }, icon: null, onPhone: WORD_ONLY },
  { key: 'confirm', gesture: { kind: 'key', value: 'Enter' }, icon: CornerDownLeft, onPhone: WORD_ONLY },
  { key: 'delete', gesture: { kind: 'key', value: 'Backspace' }, icon: Delete, onPhone: WORD_ONLY },
  { key: 'up', gesture: { kind: 'scroll', y: -0.6 }, icon: ArrowUp, onPhone: ICON_ONLY },
  { key: 'down', gesture: { kind: 'scroll', y: 0.6 }, icon: ArrowDown, onPhone: ICON_ONLY },
] as const;

function WriteOnPage({ act }: { act: ReturnType<typeof usePortalPage>['act'] }) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const Look = visible ? EyeOff : Eye;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text) return;
    const typed = text;
    setText('');
    setBusy(true);
    await act({ kind: 'type', value: typed });
    setBusy(false);
  }

  return (
    // Always in sight at the foot of the panel: the page above can be taller than a phone.
    <div className="sticky -bottom-5 -mx-6 -mb-5 space-y-2.5 border-t bg-card px-6 pt-3 pb-4" data-testid="agent-portal-writing">
      <form onSubmit={(event) => void submit(event)}>
        <label htmlFor={id} className="text-sm font-semibold">{t('agents.portals.page.write')}</label>
        <div className="mt-1.5 flex gap-2">
          <div className="relative min-w-0 flex-1">
            {/* It can be a password: hidden until the person asks to see it, and never offered to the memory of the browser. */}
            <Input id={id} type={visible ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} className="h-11 pe-12 md:text-base" value={text} onChange={(event) => setText(event.target.value)} />
            <button type="button" aria-pressed={visible} aria-label={t('agents.portals.page.show')} onClick={() => setVisible(!visible)} className="absolute inset-y-0 end-0 grid w-11 place-items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Look aria-hidden="true" className="size-4" />
            </button>
          </div>
          <Button type="submit" className="min-h-11" disabled={!text} loading={busy}>{t('agents.portals.page.put')}</Button>
        </div>
      </form>
      <div role="group" aria-label={t('agents.portals.page.keys')} className="flex flex-wrap gap-2 max-sm:gap-1.5">
        {KEYS.map(({ key, gesture, icon: Icon, onPhone }) => (
          <Button key={key} type="button" variant="outline" className="min-h-11 min-w-11 px-3 text-[13px] max-sm:px-2" onClick={() => void act(gesture)}>
            {Icon ? <Icon aria-hidden="true" className={cn('size-4', onPhone.icon)} /> : null}
            <span className={onPhone.label}>{t(`agents.portals.page.key.${key}`)}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
