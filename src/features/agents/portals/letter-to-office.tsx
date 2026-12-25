import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { useAgentPortalLetter, useSendAgentPortalLetter } from '@/queries/agents.queries';
import { StageFooter } from '../builder/builder-parts';
import { CasaZenSays } from '../components/agent-panel';
import { FactList } from '../components/agent-parts';
import { LINK_BUTTON } from '../components/agent-looks';
import { ListLoading } from '../components/list-states';
import { ResultList, ResultRow } from './portal-fields';
import { StageTitle } from './portal-frame';
import type { SiteChoice } from './portal-model';
import { usePortalWords } from './use-portal-words';

/** Who has no password does not have to know whom to ask: the letter is ready, and leaves only with a yes. */
export function LetterToOffice({ choice: { site, homes }, onClose }: { choice: SiteChoice; onClose: () => void }) {
  const { t } = useTranslation();
  const { where } = usePortalWords();
  const ids = homes.map(({ id }) => id);
  const letter = useAgentPortalLetter(site.key, ids);
  const send = useSendAgentPortalLetter();
  const [reading, setReading] = useState(false);
  const place = where(site);

  if (send.isSuccess) {
    return (
      <>
        <StageTitle>{t('agents.portals.letter.sent')}</StageTitle>
        <ResultList><ResultRow ok title={t('agents.portals.letter.sentTo', { office: send.data.office })} detail={t('agents.portals.letter.whereItGoesOn')} /></ResultList>
        <StageFooter><Button type="button" onClick={onClose}>{t('agents.understood')}</Button></StageFooter>
      </>
    );
  }
  return (
    <>
      <StageTitle>{t('agents.portals.letter.title')}</StageTitle>
      {letter.isPending ? <ListLoading testId="agent-portal-letter-loading" /> : letter.isError ? (
        <ErrorState title={t('agents.portals.letter.loadError')} error={letter.error} onRetry={() => void letter.refetch()} testId="agent-portal-letter-error" />
      ) : (
        <>
          <CasaZenSays>{t(place ? 'agents.portals.letter.askRegion' : 'agents.portals.letter.askOffice', { count: homes.length })}</CasaZenSays>
          <FactList facts={[
            { term: t('agents.portals.letter.to'), value: letter.data.office },
            { term: t('agents.portals.letter.from'), value: letter.data.from },
            { term: t('agents.portals.letter.homes'), value: [letter.data.houses, place].filter(Boolean).join(' ') },
          ]} />
          <button type="button" className={LINK_BUTTON} aria-expanded={reading} onClick={() => setReading(!reading)}>{t(reading ? 'agents.portals.letter.hide' : 'agents.portals.letter.read')}</button>
          {reading ? (
            <div className="rounded-lg bg-(--stone-50) px-3.5 py-3 text-sm wrap-anywhere" data-testid="agent-portal-letter">
              <p className="font-semibold">{letter.data.subject}</p>
              <p className="mt-2 whitespace-pre-line">{letter.data.body}</p>
            </div>
          ) : null}
        </>
      )}
      <StageFooter>
        <Button type="button" variant="outline" disabled={send.isPending} onClick={onClose}>{t('agents.portals.later')}</Button>
        <Button type="button" disabled={!letter.data?.to} loading={send.isPending} onClick={() => send.mutate({ portalKey: site.key, propertyIds: ids })}>{t('agents.portals.letter.send')}</Button>
      </StageFooter>
    </>
  );
}
