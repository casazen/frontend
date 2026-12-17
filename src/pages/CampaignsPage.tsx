import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, LayoutTemplate, Mail, MessageSquare, Send, Settings2, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';
import type { GeneratedContent } from '@/api/marketing-studio.api';
import type { MarketingTemplate } from '@/api/marketing-templates.api';
import { CampaignAssets } from '@/components/campaigns/CampaignAssets';
import { CampaignEditor } from '@/components/campaigns/CampaignEditor';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CampaignCard } from '@/features/marketing/campaign-card';
import { CAMPAIGN_GOALS, type GoalId } from '@/features/marketing/campaign-goals';
import { CampaignWizard } from '@/features/marketing/campaign-wizard';
import { CampaignList } from '@/features/marketing/viewer/campaign-list';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { CampaignArt, SocialArt } from '@/features/marketing/illustrations';
import { IdeasStrip } from '@/features/marketing/ideas-strip';
import { PickCard } from '@/features/marketing/pick-card';
import { SettingsWizard } from '@/features/marketing/settings-wizard';
import { META_SOCIAL_PAGE_PATH } from '@/features/marketing/meta/meta-callback';
import { SocialPostWizard } from '@/features/marketing/social/social-post-wizard';
import { SeasonalStrip } from '@/features/marketing/templates/seasonal-strip';
import { TemplateArt } from '@/features/marketing/templates/template-art';
import { TemplatesDialog } from '@/features/marketing/templates/templates-dialog';
import { CARD_LIFT } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useCampaigns } from '@/queries/campaigns';

interface WizardRequest {
  goalId?: GoalId;
  idea?: GeneratedContent;
  template?: MarketingTemplate;
}

const STARTER_GOALS = CAMPAIGN_GOALS.slice(0, 3);
// With the social page, posts and adverts live there: this library keeps the e-mails.
const EMAIL_ONLY = ['email'] as const;
const EMPTY_STEPS = [
  { id: 'group', icon: UsersRound },
  { id: 'write', icon: Sparkles },
  { id: 'approve', icon: ShieldCheck },
] as const;

interface CreateCardProps {
  art: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  cta: string;
  onClick: () => void;
  testId: string;
}

function CreateCard({ art: Art, title, description, cta, onClick, testId }: CreateCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className={cn(
        'group grid min-w-0 items-center gap-4 rounded-3xl border bg-card p-4 text-left sm:grid-cols-[9rem_minmax(0,1fr)] sm:p-5',
        CARD_LIFT,
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      )}
    >
      <Art className="h-24 w-full sm:h-auto" />
      <span className="min-w-0 space-y-1.5">
        <span className="block break-words text-base font-semibold leading-snug">{title}</span>
        <span className="block break-words text-sm text-foreground/75">{description}</span>
        <span className="inline-flex items-center gap-1.5 pt-1 text-sm font-semibold text-primary-text">
          {cta}
          <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </span>
    </button>
  );
}

export function CampaignsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const campaigns = useCampaigns();
  const { flags } = useFeatureFlags();
  const viewer = flags.marketingCampaignViewer && flags.marketingContentStudio;
  const templates = flags.marketingEmailTemplates && flags.marketingContentStudio;
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [wizard, setWizard] = useState<WizardRequest | null>(() => (params.has('new') ? {} : null));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [contentOpen, setContentOpen] = useState(false);
  const navigate = useNavigate();
  const createdPost = useRef(false);
  const socialHub = flags.marketingSocialHub;
  const closeSocialWizard = () => {
    setContentOpen(false);
    if (createdPost.current) navigate(META_SOCIAL_PAGE_PATH);
  };
  const libraryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!params.has('new')) return;
    const next = new URLSearchParams(params);
    next.delete('new');
    setParams(next, { replace: true });
  }, [params, setParams]);

  const showLibrary = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    libraryRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="min-w-0 space-y-4" data-testid="campaigns-page">
      <PageHeader
        icon={Send}
        title={t('marketingHub.campaigns.title')}
        description={t('marketingHub.campaigns.description')}
        secondary={[{ label: t('marketingStudio.settings'), icon: Settings2, onClick: () => setSettingsOpen(true), testId: 'campaigns-settings' }]}
      />

      {campaigns.data?.length === 0 ? (
        <section aria-labelledby="create-title" className="space-y-3">
          <h2 id="create-title" className="text-lg font-semibold">
            {t('marketingHub.create.title')}
          </h2>
          <div className={cn('grid gap-4 lg:grid-cols-2', templates && '2xl:grid-cols-3')}>
            <CreateCard
              art={CampaignArt}
              title={t('marketingHub.create.email.title')}
              description={t('marketingHub.create.email.description')}
              cta={t('marketingHub.create.email.cta')}
              onClick={() => setWizard({})}
              testId="campaigns-create-email"
            />
            <CreateCard
              art={SocialArt}
              title={t('marketingHub.create.social.title')}
              description={t('marketingHub.create.social.description')}
              cta={t('marketingHub.create.social.cta')}
              onClick={() => setContentOpen(true)}
              testId="campaigns-create-social"
            />
            {templates ? (
              <CreateCard
                art={TemplateArt}
                title={t('marketingTemplates.create.title')}
                description={t('marketingTemplates.create.description')}
                cta={t('marketingTemplates.create.cta')}
                onClick={() => setTemplatesOpen(true)}
                testId="campaigns-create-template"
              />
            ) : null}
          </div>
        </section>
      ) : (
        <div role="group" aria-label={t('marketingHub.create.title')} className="flex flex-wrap gap-2" data-testid="campaign-quick-actions">
          <Button type="button" className="min-h-11" onClick={() => setWizard({})} data-testid="campaigns-create-email">
            <Mail className="size-4" aria-hidden="true" />{t('marketingHub.create.email.cta')}
          </Button>
          <Button type="button" className="min-h-11" variant="outline" onClick={() => setContentOpen(true)} data-testid="campaigns-create-social">
            <MessageSquare className="size-4" aria-hidden="true" />{t('marketingHub.create.social.cta')}
          </Button>
          {templates && (
            <Button type="button" className="min-h-11" variant="outline" onClick={() => setTemplatesOpen(true)} data-testid="campaigns-create-template">
              <LayoutTemplate className="size-4" aria-hidden="true" />{t('marketingTemplates.create.cta')}
            </Button>
          )}
        </div>
      )}

      {campaigns.data && campaigns.data.length > 0 ? (
        <section aria-labelledby="campaign-list-title" className="space-y-3">
          <h2 id="campaign-list-title" className="text-lg font-semibold">
            {t('marketingHub.campaigns.listTitle')}
          </h2>
          {viewer ? (
            <CampaignList campaigns={campaigns.data} />
          ) : (
            <div className="space-y-3" data-testid="campaign-list">
              {campaigns.data.map((campaign) => (
                <CampaignCard key={campaign.id} campaign={campaign} />
              ))}
            </div>
          )}
        </section>
      ) : null}

      <IdeasStrip onUse={(idea) => setWizard({ idea })} onSeeAll={showLibrary} />
      {templates ? <SeasonalStrip onUse={(template) => setWizard({ template })} onSeeAll={() => setTemplatesOpen(true)} /> : null}

      {campaigns.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      ) : null}

      {campaigns.isError ? (
        <ErrorState title={t('campaigns.loadError')} error={campaigns.error} onRetry={() => void campaigns.refetch()} testId="campaigns-error" />
      ) : null}

      {campaigns.data && campaigns.data.length === 0 ? (
        <div className="space-y-6" data-testid="campaigns-empty">
          <section aria-labelledby="campaigns-empty-title" className="rounded-3xl bg-primary-soft/60 p-5 ring-1 ring-inset ring-border sm:p-6">
            <h2 id="campaigns-empty-title" className="text-balance text-xl font-semibold tracking-tight">
              {t('marketingHub.campaigns.empty.title')}
            </h2>
            <p className="mt-1 max-w-prose text-foreground/80">{t('marketingHub.campaigns.empty.text')}</p>
            <ol className="mt-4 grid gap-3 sm:grid-cols-3">
              {EMPTY_STEPS.map((step, index) => (
                <li key={step.id} className="flex items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-inset ring-border">
                  <span aria-hidden="true" className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-text">
                    <step.icon className="size-5" />
                    <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-primary text-[0.7rem] font-bold text-primary-foreground">
                      {index + 1}
                    </span>
                  </span>
                  <span className="min-w-0 text-sm font-medium">{t(`marketingHub.campaigns.empty.steps.${step.id}`)}</span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="starter-goals-title" className="space-y-3">
            <h2 id="starter-goals-title" className="text-lg font-semibold">
              {t('marketingHub.campaigns.empty.starters')}
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {STARTER_GOALS.map((goal) => (
                <PickCard
                  key={goal.id}
                  icon={goal.icon}
                  tone={goal.tone}
                  title={t(`marketingHub.goals.${goal.id}.title`)}
                  description={t(`marketingHub.goals.${goal.id}.description`)}
                  onPick={() => setWizard({ goalId: goal.id })}
                  testId={`campaign-starter-${goal.id}`}
                />
              ))}
            </div>
          </section>
        </div>
      ) : null}

      <div ref={libraryRef} className="scroll-mt-24" data-testid="campaigns-ideas-view">
        <CampaignAssets kinds={socialHub ? EMAIL_ONLY : undefined} />
      </div>

      <CampaignWizard
        open={wizard !== null}
        onOpenChange={(open) => {
          if (!open) setWizard(null);
        }}
        initialGoalId={wizard?.goalId}
        initialIdea={wizard?.idea}
        initialTemplate={wizard?.template}
      />
      {templates ? <TemplatesDialog open={templatesOpen} onOpenChange={setTemplatesOpen} onUse={(template) => setWizard({ template })} /> : null}

      <SettingsWizard
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onWriteCampaign={() => {
          setSettingsOpen(false);
          setWizard({});
        }}
      />

      {socialHub ? (
        <SocialPostWizard
          open={contentOpen}
          onOpenChange={(open) => !open && closeSocialWizard()}
          onCreated={() => {
            createdPost.current = true;
          }}
        />
      ) : (
        <Dialog open={contentOpen} onOpenChange={setContentOpen}>
          <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{t('marketingHub.campaigns.content')}</DialogTitle>
              <DialogDescription>{t('marketingHub.campaigns.contentIntro')}</DialogDescription>
            </DialogHeader>
            {contentOpen ? (
              <CampaignEditor
                onSaved={() => {
                  setContentOpen(false);
                  requestAnimationFrame(showLibrary);
                }}
              />
            ) : null}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
