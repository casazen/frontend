import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { marketingSocialApi, socialStatusQueryKey, type MetaLinkView, type MetaPageCandidate } from '@/api/marketing-social.api';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import { marketingErrorText } from '../marketing-error';
import { postErrorKey } from '../studio/publish-errors';
import { announceMetaChange, MARKETING_CAMPAIGNS_PATH, META_SOCIAL_PAGE_PATH, readMetaCallback, safeReturnPath, takeReturnPath, type MetaReturnState } from './meta-callback';

type Stage = { kind: 'working' } | { kind: 'refused' } | { kind: 'expired' } | { kind: 'pick'; candidates: MetaPageCandidate[] } | { kind: 'error'; error: unknown };

// The page Facebook sends the host back to. The code is single use: it is read once (a ref, not an effect that can run twice), then the
// address is cleaned so a reload or «back» never sends it again; a reload asks the backend where the link stands instead.
export function MetaCallbackPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const started = useRef(false);
  const [callback] = useState(() => readMetaCallback(new URLSearchParams(window.location.search)));
  const [stage, setStage] = useState<Stage>(() => (callback?.kind === 'refused' ? { kind: 'refused' } : { kind: 'working' }));
  const [returnTo] = useState(() => takeReturnPath());
  const [chosen, setChosen] = useState<string | null>(null);
  const { flags } = useFeatureFlags();
  const home = returnTo ?? (flags.marketingSocialHub ? META_SOCIAL_PAGE_PATH : MARKETING_CAMPAIGNS_PATH);

  const finish = (view: MetaLinkView) => {
    if (view.state === 'pick') {
      setChosen(view.candidates[0]?.id ?? null);
      setStage({ kind: 'pick', candidates: view.candidates });
      return;
    }
    if (view.state === 'none') {
      setStage({ kind: 'expired' });
      return;
    }
    if (view.status) client.setQueryData(socialStatusQueryKey, view.status);
    void client.invalidateQueries({ queryKey: socialStatusQueryKey });
    announceMetaChange();
    const publish = view.publish;
    if (!publish) toast.success(t('marketingMeta.callback.connected'));
    else if (publish.outcome === 'error') toast.error(t('marketingMeta.callback.failed', { reason: t(postErrorKey(publish.error)) }));
    else toast.success(t(publish.outcome === 'scheduled' ? 'marketingMeta.callback.scheduled' : 'marketingMeta.callback.published'));
    const state: MetaReturnState = { metaPublish: publish, metaConnected: true };
    navigate(safeReturnPath(view.returnPath) ?? home, { replace: true, state });
  };

  const complete = useMutation({
    mutationFn: ({ code, state }: { code: string; state: string }) => marketingSocialApi.metaComplete(code, state),
    onSuccess: finish,
    onError: (error) => setStage({ kind: 'error', error }),
  });
  const session = useMutation({ mutationFn: marketingSocialApi.metaSession, onSuccess: finish, onError: (error) => setStage({ kind: 'error', error }) });
  const select = useMutation({ mutationFn: marketingSocialApi.metaSelect, onSuccess: finish });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Facebook appends `#_=_` to the redirect; the code and the state must not stay in the history either.
    window.history.replaceState(window.history.state, '', window.location.pathname);
    if (callback?.kind === 'granted') complete.mutate({ code: callback.code, state: callback.state });
    else if (!callback) session.mutate();
  }, [callback, complete, session]);

  const back = () => navigate(home, { replace: true });

  return (
    <div className="mx-auto min-w-0 max-w-xl space-y-6" data-testid="meta-callback-page">
      <PageHeader icon={Share2} title={t('marketingMeta.callback.title')} />

      {stage.kind === 'working' ? (
        <p className="flex items-center gap-2 text-sm text-foreground/75" role="status">
          <Spinner className="size-4" />
          {t('marketingMeta.callback.working')}
        </p>
      ) : null}

      {stage.kind === 'refused' || stage.kind === 'expired' || stage.kind === 'error' ? (
        <Alert
          variant={stage.kind === 'error' ? 'danger' : 'info'}
          title={stage.kind === 'refused' ? t('marketingMeta.callback.refusedTitle') : stage.kind === 'expired' ? t('marketingMeta.callback.expiredTitle') : undefined}
          action={
            <Button type="button" size="sm" variant="outline" onClick={back} data-testid="meta-callback-back">
              {t('marketingMeta.callback.back')}
            </Button>
          }
          data-testid={`meta-callback-${stage.kind}`}
        >
          {stage.kind === 'refused'
            ? t('marketingMeta.callback.refused')
            : stage.kind === 'expired'
              ? t('marketingMeta.callback.expired')
              : <ProblemText error={stage.error} />}
        </Alert>
      ) : null}

      {stage.kind === 'pick' ? (
        <section className="space-y-4" aria-labelledby="meta-pick-title">
          <div className="space-y-1">
            <h2 id="meta-pick-title" className="text-base font-semibold">
              {t('marketingMeta.callback.pickTitle')}
            </h2>
            <p className="text-sm text-foreground/75">{t('marketingMeta.callback.pickIntro')}</p>
          </div>
          <div role="radiogroup" aria-labelledby="meta-pick-title" className="space-y-2">
            {stage.candidates.map((page) => (
              <button
                key={page.id}
                type="button"
                role="radio"
                aria-checked={chosen === page.id}
                onClick={() => setChosen(page.id)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-xl p-3 text-left ring-1 ring-inset ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  chosen === page.id && 'ring-2 ring-primary',
                )}
                data-testid={`meta-page-${page.id}`}
              >
                <span className="min-w-0">
                  <span className="block font-medium">{page.name}</span>
                  <span className="block text-sm text-foreground/70">
                    {page.instagramUsername
                      ? t('marketingMeta.callback.pickInstagram', { username: page.instagramUsername })
                      : t('marketingMeta.callback.pickNoInstagram')}
                  </span>
                </span>
                {chosen === page.id ? <Check aria-hidden="true" className="size-4 shrink-0 text-primary-text" /> : null}
              </button>
            ))}
          </div>
          {select.isError ? (
            <Alert variant="danger">
              <ProblemText error={select.error} />
            </Alert>
          ) : null}
          <Button type="button" disabled={!chosen} loading={select.isPending} onClick={() => chosen && select.mutate(chosen)} data-testid="meta-page-confirm">
            {t('marketingMeta.callback.pickConfirm')}
          </Button>
        </section>
      ) : null}
    </div>
  );
}

function ProblemText({ error }: { error: unknown }) {
  const { t } = useTranslation();
  return <>{marketingErrorText(error, t)}</>;
}
