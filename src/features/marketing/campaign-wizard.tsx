import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, LayoutTemplate, Pencil, Plus, Send, Sparkles, UsersRound } from 'lucide-react';
import { campaignsApi } from '@/api/campaigns.api';
import { assetQueryKey, contentStudioApi, dismissAsset, marketingStudioApi, saveAssetDraft, type GeneratedContent, type LocalEvent } from '@/api/marketing-studio.api';
import type { MarketingTemplate, TemplateApplied, TemplateLanguage } from '@/api/marketing-templates.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import { SEGMENTS_QUERY_KEY, refreshSegmentList, usePreviewCondition, usePreviewCount, useSegments } from '@/queries/campaigns';
import { useApplyTemplate } from '@/queries/marketing-templates';
import { useMarketingSender } from '@/queries/marketing-sender';
import { useMarketingSettings } from '@/queries/marketing-settings';
import { useProperties } from '@/queries/use-properties';
import type { ConditionDefinition, Segment } from '@/types/campaign.types';
import { ConditionCount, MonthlyCapNotice, PausedNotice, SegmentCount } from './audience-count';
import { CAMPAIGN_GOALS, TONE_STEERS, goalById, type CampaignGoal, type GoalId, type ToneSteer } from './campaign-goals';
import { EMPTY_CAMPAIGN_DRAFT, useCampaignDraftStore, type CampaignDraft } from './campaign-draft-store';
import { EmailPreview } from './email-preview';
import { EventFinder } from './event-finder';
import { AudienceGroups, ZeroReachExplanation } from './groups/audience-groups';
import { systemKeyOfRecipe } from './groups/system-groups';
import { LayerWizard } from './layer-wizard';
import { replaceManualEvent, type ManualEvent } from './manual-event';
import { marketingErrorText } from './marketing-error';
import { PickCard } from './pick-card';
import { PropertyScopePicker } from './places/property-scope-picker';
import { apiPropertyId, apiSubject, choiceOf, isAllHomes, isNoHome, useAllHomesAllowed, useNoHomeAllowed } from './places/property-scope';
import { propertyOption, type PropertyOption } from './property-options';
import { reachOf, useEmailsPaused } from './reach';
import { recipeText } from './recipe-text';
import { recipeById } from './segment-recipes';
import { describeRule, rulesOf } from './segment-rules';
import { SegmentWizard } from './segment-wizard';
import { SettingsWizard } from './settings-wizard';
import { ContentStudio } from './studio/content-studio';
import { EmailRenderPreview } from './studio/email-render-preview';
import { SenderNotice } from './studio/sender-notice';
import { TemplateApplyPanel } from './templates/template-apply-panel';
import { TemplateGallery } from './templates/template-gallery';
import { BLANK_TEMPLATE, defaultTemplateLanguage, goalOfTemplate, templatesOfGoal } from './templates/template-model';

type StepId = 'goal' | 'audience' | 'event' | 'message' | 'confirm';

interface Finished {
  campaignId: string;
  submitted: boolean;
}

export interface CampaignWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSegmentId?: string;
  initialGoalId?: GoalId;
  initialIdea?: GeneratedContent;
  initialTemplate?: MarketingTemplate;
}

const RELEVANT_KEYS: ReadonlyArray<keyof CampaignDraft> = ['goalId', 'propertyId', 'segmentId', 'recipeId', 'event'];

const sameCondition = (a: ConditionDefinition, b: ConditionDefinition) => JSON.stringify(a.groups) === JSON.stringify(b.groups);

const NEXT_STEPS = ['approve', 'schedule', 'results'] as const;

export function CampaignWizard(props: CampaignWizardProps) {
  return props.open ? <CampaignWizardBody {...props} /> : null;
}

function draftOfIdea(idea: GeneratedContent): CampaignDraft {
  return {
    ...EMPTY_CAMPAIGN_DRAFT,
    goalId: idea.sourceEvent ? 'event' : 'custom',
    propertyId: choiceOf(idea),
    segmentId: idea.segmentId ?? '',
    event: idea.sourceEvent ?? null,
    assetId: idea.id,
    subject: idea.subject,
    body: idea.body,
  };
}

function CampaignWizardBody({ onOpenChange, initialSegmentId, initialGoalId, initialIdea, initialTemplate }: CampaignWizardProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const properties = useProperties({ mode: 'short' });
  const segments = useSegments();
  const remembered = useCampaignDraftStore((state) => state.remembered);
  const remember = useCampaignDraftStore((state) => state.remember);
  const forget = useCampaignDraftStore((state) => state.forget);

  const startGoal = goalById(initialGoalId ?? (initialTemplate ? goalOfTemplate(initialTemplate) : null));
  const [draft, setDraft] = useState<CampaignDraft>(() =>
    initialIdea
      ? draftOfIdea(initialIdea)
      : {
          ...EMPTY_CAMPAIGN_DRAFT,
          segmentId: initialSegmentId ?? '',
          ...(startGoal ? { goalId: startGoal.id, recipeId: initialSegmentId ? null : startGoal.recipeId } : {}),
        },
  );
  const [stepId, setStepId] = useState<StepId>(initialIdea ? 'message' : startGoal ? 'audience' : 'goal');
  const [resumeOffer, setResumeOffer] = useState(Boolean(remembered) && !initialSegmentId && !startGoal && !initialIdea);
  const [groupWizardOpen, setGroupWizardOpen] = useState(false);
  const [settingsWizardOpen, setSettingsWizardOpen] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [studioDirty, setStudioDirty] = useState(false);
  const [manualEvent, setManualEvent] = useState<ManualEvent | null>(null);
  const { flags } = useFeatureFlags();
  const studio = flags.marketingContentStudio && draft.assetId !== null;

  const propertyOptions: PropertyOption[] = useMemo(() => (properties.data ?? []).map(propertyOption), [properties.data]);
  const goal = goalById(draft.goalId);
  const propertyId = draft.propertyId || (propertyOptions.length === 1 ? propertyOptions[0].id : '');
  const property = propertyOptions.find((option) => option.id === propertyId);
  const segment = segments.data?.find((item) => item.id === draft.segmentId);
  const reach = usePreviewCount(draft.segmentId, apiPropertyId(propertyId) ?? undefined);
  const paused = useEmailsPaused();
  const { unreachable, capped } = reachOf(reach.data, paused);

  const ids: StepId[] = goal?.needsEvent ? ['goal', 'audience', 'event', 'message', 'confirm'] : ['goal', 'audience', 'message', 'confirm'];
  const stepList = ids.map((id) => ({ id, label: t(`marketingHub.campaignWizard.steps.${id}`) }));
  const stepIndex = Math.max(0, ids.indexOf(stepId));

  useEffect(() => {
    if (!finished && draft.goalId) remember(draft, stepId);
  }, [draft, stepId, finished, remember]);

  const move = (next: StepId) => setStepId(next);

  const update = (patch: Partial<CampaignDraft>) => {
    const next = { ...draft, ...patch };
    const stale = draft.assetId !== null && RELEVANT_KEYS.some((key) => key in patch && patch[key] !== draft[key]);
    if (stale) {
      void dismissAsset(draft.assetId as string).catch(() => undefined);
      setDraft({ ...next, assetId: null, subject: '', body: '' });
    } else {
      setDraft(next);
    }
  };

  const propertyList = propertyOptions.map(({ id, name }) => ({ id, name }));

  const insights = flags.marketingAudienceInsights;
  const systemGroupOf = (recipeId: string | null | undefined) => {
    const key = systemKeyOfRecipe(recipeId);
    return key ? segments.data?.find((item) => item.systemKey === key) : undefined;
  };

  // A template names the system groups it was written for: the first one the organization has is proposed once, the host can change it.
  const [templateGroupDone, setTemplateGroupDone] = useState(!initialTemplate);
  if (!templateGroupDone && segments.data) {
    setTemplateGroupDone(true);
    const group = insights && !draft.segmentId ? initialTemplate?.audiences.map((key) => segments.data.find((item) => item.systemKey === key)).find(Boolean) : undefined;
    if (group) setDraft({ ...draft, segmentId: group.id, recipeId: null });
  }

  const recommendedFor = (chosen: CampaignGoal): Partial<CampaignDraft> => {
    if (draft.segmentId || !chosen.recipeId) return {};
    if (insights) {
      const system = systemGroupOf(chosen.recipeId);
      return system ? { segmentId: system.id, recipeId: null } : { recipeId: chosen.recipeId };
    }
    const recipe = recipeById(chosen.recipeId, propertyList);
    const existing = recipe ? segments.data?.find((item) => sameCondition(item.condition, recipe.condition)) : undefined;
    return existing ? { segmentId: existing.id, recipeId: null } : { recipeId: chosen.recipeId };
  };

  const pickGoal = (chosen: CampaignGoal) => {
    if (draft.goalId === chosen.id) {
      setDraft({ ...draft, ...recommendedFor(chosen) });
    } else {
      if (draft.assetId !== null) void dismissAsset(draft.assetId).catch(() => undefined);
      const details = replaceManualEvent(draft.details, manualEvent, null);
      setManualEvent(null);
      setDraft({ ...draft, goalId: chosen.id, event: null, skippedEvent: false, details, assetId: null, subject: '', body: '', ...recommendedFor(chosen) });
    }
    move('audience');
  };

  const createGroup = useMutation({
    mutationFn: campaignsApi.createSegment,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SEGMENTS_QUERY_KEY }),
  });

  const confirmAudience = async () => {
    let segmentId = draft.segmentId;
    if (insights) {
      segmentId ||= systemGroupOf(draft.recipeId)?.id ?? '';
    } else if (!segmentId && draft.recipeId) {
      const recipe = recipeById(draft.recipeId, propertyList);
      if (recipe) {
        const existing = segments.data?.find((item) => sameCondition(item.condition, recipe.condition));
        segmentId = existing ? existing.id : (await createGroup.mutateAsync({ name: recipeText(t, recipe).title, condition: recipe.condition })).id;
      }
    }
    update({ propertyId, segmentId, recipeId: null });
    move(goal?.needsEvent ? 'event' : 'message');
  };

  const finish = useMutation({
    mutationFn: async (submit: boolean): Promise<Finished> => {
      const subject = draft.subject.trim();
      const body = draft.body.trim();
      let campaignId = savedId;
      // A content's draft is saved again at every attempt: words changed after a failed send reach the campaign, and the same ones are a no-op.
      if (draft.assetId) {
        campaignId = (await saveAssetDraft(draft.assetId, { subject, body })).id;
        setSavedId(campaignId);
      } else if (!campaignId) {
        campaignId = (
          await campaignsApi.createDraft({
            propertyId: apiPropertyId(propertyId),
            subjectKind: apiSubject(propertyId),
            segmentId: draft.segmentId,
            subject,
            body,
            bodyFormat: 'text',
          })
        ).id;
        setSavedId(campaignId);
      }
      if (submit) await campaignsApi.submitForApproval({ campaignId });
      return { campaignId, submitted: submit };
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      void queryClient.invalidateQueries({ queryKey: assetQueryKey });
      // A group counts its campaigns, and a group in use cannot be deleted: the groups page may be open under the wizard.
      void refreshSegmentList(queryClient);
      forget();
      setFinished(result);
    },
  });

  const busy = finish.isPending || createGroup.isPending;

  if (finished) {
    return (
      <LayerWizard
        open
        onOpenChange={onOpenChange}
        icon={Send}
        title={t('marketingHub.campaignWizard.title')}
        steps={stepList}
        stepIndex={stepList.length - 1}
        showStepper={false}
        heading={t(finished.submitted ? 'marketingHub.campaignWizard.done.sentTitle' : 'marketingHub.campaignWizard.done.draftTitle')}
        testId="campaign-wizard"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-card px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-8 sm:py-4">
            <Button type="button" variant={finished.submitted ? 'outline' : 'default'} onClick={() => onOpenChange(false)} data-testid="campaign-wizard-close">
              {t('marketingHub.campaignWizard.done.close')}
            </Button>
            {finished.submitted ? (
              <Button asChild>
                <Link to="/app/short-rent/approval-queue" onClick={() => onOpenChange(false)} data-testid="campaign-wizard-queue">
                  {t('marketingHub.campaignWizard.done.openQueue')}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      >
        <div className="space-y-5">
          <div className="flex items-start gap-4 rounded-2xl bg-success-soft p-5 ring-1 ring-inset ring-success-border">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-success-foreground" />
            <p className="text-foreground/85">{t(finished.submitted ? 'marketingHub.campaignWizard.done.sentText' : 'marketingHub.campaignWizard.done.draftText')}</p>
          </div>
          {finished.submitted ? (
            <section aria-labelledby="campaign-next-title" className="space-y-3">
              <h4 id="campaign-next-title" className="font-semibold">
                {t('marketingHub.campaignWizard.done.nextTitle')}
              </h4>
              <ol className="space-y-2">
                {NEXT_STEPS.map((item, index) => (
                  <li key={item} className="flex items-start gap-3 rounded-xl bg-card p-3 ring-1 ring-inset ring-border">
                    <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary-text">
                      {index + 1}
                    </span>
                    <span className="min-w-0 text-sm">{t(`marketingHub.campaignWizard.done.next.${item}`)}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </LayerWizard>
    );
  }

  const messageReady = draft.subject.trim().length > 0 && draft.body.trim().length > 0 && !(studio && studioDirty);
  const audienceReady = Boolean(propertyId) && Boolean(draft.segmentId || (insights ? systemGroupOf(draft.recipeId) : draft.recipeId));

  const next =
    stepId === 'audience'
      ? { label: t('marketingHub.layer.continue'), onClick: () => void confirmAudience().catch(() => undefined), disabled: !audienceReady, loading: createGroup.isPending }
      : stepId === 'event'
        ? { label: t('marketingHub.layer.continue'), onClick: () => move('message'), disabled: draft.event === null && !draft.skippedEvent }
        : stepId === 'message'
          ? { label: t('marketingHub.layer.continue'), onClick: () => move('confirm'), disabled: !messageReady }
          : stepId === 'confirm'
            ? { label: t('marketingHub.campaignWizard.confirm.send'), onClick: () => finish.mutate(true), loading: finish.isPending, icon: <Send />, disabled: !messageReady || !audienceReady || unreachable || paused }
            : undefined;

  const back = stepId === 'goal' ? undefined : () => move(ids[Math.max(0, stepIndex - 1)]);

  return (
    <>
      <LayerWizard
        open
        onOpenChange={onOpenChange}
        icon={Send}
        title={t('marketingHub.campaignWizard.title')}
        steps={stepList}
        stepIndex={stepIndex}
        heading={t(`marketingHub.campaignWizard.${stepId}.title`)}
        purpose={t(`marketingHub.campaignWizard.${stepId}.purpose`)}
        busy={busy}
        onBack={back}
        size="wide"
        onStepSelect={(index) => move(ids[index])}
        next={next}
        footerExtra={
          stepId === 'confirm' ? (
            <>
              {unreachable || paused ? (
                <span className="text-sm font-medium text-warning-foreground" data-testid="campaign-send-blocked">
                  {unreachable ? t('marketingStudio.wizardAudience.sendBlocked') : t('marketingHub.campaignWizard.confirm.pausedTitle')}
                </span>
              ) : null}
              <Button type="button" variant="outline" disabled={!messageReady || finish.isPending} onClick={() => finish.mutate(false)} data-testid="campaign-save-draft">
                {t('marketingHub.campaignWizard.confirm.saveDraft')}
              </Button>
            </>
          ) : stepId === 'event' ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                update({ skippedEvent: true });
                move('message');
              }}
              data-testid="campaign-skip-event"
            >
              {t('marketingHub.campaignWizard.event.skip')}
            </Button>
          ) : undefined
        }
        testId="campaign-wizard"
      >
        {stepId === 'goal' ? (
          <div className="space-y-5">
            {resumeOffer && remembered ? (
              <Alert
                variant="info"
                title={t('marketingHub.campaignWizard.resume.title')}
                action={
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setDraft(remembered.draft);
                        setStepId(remembered.stepId as StepId);
                        setResumeOffer(false);
                      }}
                      data-testid="campaign-resume"
                    >
                      {t('marketingHub.campaignWizard.resume.resume')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        forget();
                        setResumeOffer(false);
                      }}
                      data-testid="campaign-restart"
                    >
                      {t('marketingHub.campaignWizard.resume.restart')}
                    </Button>
                  </>
                }
              >
                {t('marketingHub.campaignWizard.resume.text')}
              </Alert>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2" data-testid="campaign-goals">
              {CAMPAIGN_GOALS.map((item) => {
                const recipe = item.recipeId ? recipeById(item.recipeId, propertyList) : undefined;
                return (
                  <PickCard
                    key={item.id}
                    icon={item.icon}
                    tone={item.tone}
                    title={t(`marketingHub.goals.${item.id}.title`)}
                    description={t(`marketingHub.goals.${item.id}.description`)}
                    footer={
                      recipe ? (
                        <span className="text-foreground/70">{t('marketingHub.campaignWizard.goal.recommended', { group: recipeText(t, recipe).title })}</span>
                      ) : undefined
                    }
                    onPick={() => pickGoal(item)}
                    testId={`campaign-goal-${item.id}`}
                  />
                );
              })}
            </div>
          </div>
        ) : null}

        {stepId === 'audience' ? (
          <AudienceStep
            draft={draft}
            goal={goal}
            propertyId={propertyId}
            properties={propertyOptions}
            loadingProperties={properties.isPending}
            propertiesError={properties.isError ? marketingErrorText(properties.error, t) : null}
            segments={segments.data ?? []}
            loadingSegments={segments.isPending}
            onUpdate={update}
            onCreateAnother={() => setGroupWizardOpen(true)}
            error={createGroup.isError ? marketingErrorText(createGroup.error, t, t('marketingHub.errors.segmentSave')) : null}
          />
        ) : null}

        {stepId === 'event' ? <EventStep draft={draft} propertyId={propertyId} manual={manualEvent} onManualChange={setManualEvent} onUpdate={update} /> : null}

        {stepId === 'message' && goal ? (
          <MessageStep
            draft={draft}
            goal={goal}
            propertyId={propertyId}
            property={property}
            studio={studio}
            studioDirty={studioDirty}
            onStudioDirtyChange={setStudioDirty}
            onUpdate={update}
            onDraftChange={setDraft}
            templates={flags.marketingEmailTemplates && flags.marketingContentStudio}
            initialTemplate={initialTemplate}
          />
        ) : null}

        {stepId === 'confirm' && goal ? (
          <ConfirmStep
            draft={draft}
            studio={studio}
            goal={goal}
            property={property}
            allHomes={isAllHomes(propertyId) ? propertyOptions.length : null}
            noHome={isNoHome(propertyId)}
            segment={segment}
            unreachable={unreachable}
            capped={capped}
            error={finish.isError ? marketingErrorText(finish.error, t, t('marketingHub.errors.campaignSave')) : null}
            onOpenSettings={() => setSettingsWizardOpen(true)}
            onChangeGroup={() => move('audience')}
          />
        ) : null}
      </LayerWizard>
      <SegmentWizard
        open={groupWizardOpen}
        onOpenChange={setGroupWizardOpen}
        onCreated={(created: Segment) => update({ segmentId: created.id, recipeId: null })}
      />
      <SettingsWizard open={settingsWizardOpen} onOpenChange={setSettingsWizardOpen} />
    </>
  );
}

interface AudienceStepProps {
  draft: CampaignDraft;
  goal: CampaignGoal | undefined;
  propertyId: string;
  properties: PropertyOption[];
  loadingProperties: boolean;
  propertiesError: string | null;
  segments: Segment[];
  loadingSegments: boolean;
  onUpdate: (patch: Partial<CampaignDraft>) => void;
  onCreateAnother: () => void;
  error: string | null;
}

function AudienceStep({ draft, goal, propertyId, properties, loadingProperties, propertiesError, segments, loadingSegments, onUpdate, onCreateAnother, error }: AudienceStepProps) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const insights = flags.marketingAudienceInsights;
  const propertyList = properties.map(({ id, name }) => ({ id, name }));
  const recipe = !insights && goal?.recipeId ? recipeById(goal.recipeId, propertyList) : undefined;
  const matching = recipe ? segments.find((item) => sameCondition(item.condition, recipe.condition)) : undefined;
  const systemKey = insights ? systemKeyOfRecipe(goal?.recipeId) : undefined;
  const systemRecommended = systemKey ? segments.find((item) => item.systemKey === systemKey) : undefined;
  const recommendedId = insights ? systemRecommended?.id : matching?.id;
  const selectedSegmentId = draft.segmentId || (recommendedId && draft.recipeId === goal?.recipeId ? recommendedId : '');
  const env = { t, language: i18n.language, propertyName: (id: string) => properties.find((item) => item.id === id)?.name };
  const allowAll = useAllHomesAllowed(properties.length);
  const allowNoHome = useNoHomeAllowed(properties.length) || isNoHome(propertyId);
  const reachProperty = apiPropertyId(propertyId) ?? undefined;
  const chosenRecipe = !selectedSegmentId && recipe && draft.recipeId === recipe.id ? recipe : undefined;
  const segmentReach = usePreviewCount(selectedSegmentId, reachProperty);
  const recipeReach = usePreviewCondition(chosenRecipe?.condition ?? null, reachProperty);
  const paused = useEmailsPaused();
  const groupReach = reachOf(selectedSegmentId ? segmentReach.data : chosenRecipe ? recipeReach.data : undefined, paused);

  return (
    <div className="space-y-7">
      {propertiesError ? <Alert variant="danger">{propertiesError}</Alert> : null}
      {!propertiesError && !loadingProperties && properties.length === 0 ? (
        <Alert
          variant="warning"
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/app/short-rent/properties">{t('marketingHub.campaignWizard.audience.noPropertiesAction')}</Link>
            </Button>
          }
        >
          {t('marketingHub.campaignWizard.audience.noProperties')}
        </Alert>
      ) : null}
      {properties.length > 1 || loadingProperties || (allowNoHome && properties.length > 0) ? (
        <section aria-labelledby="campaign-property-title" className="space-y-3">
          <h4 id="campaign-property-title" className="font-semibold">
            {t('marketingHub.campaignWizard.audience.property')}
          </h4>
          {loadingProperties ? (
            <Skeleton className="h-24 w-full rounded-xl" />
          ) : (
            <PropertyScopePicker
              legend={t('marketingHub.campaignWizard.audience.property')}
              name="campaign-property"
              options={properties}
              value={propertyId}
              onChange={(id) => onUpdate({ propertyId: id })}
              testIdPrefix="campaign-property"
              allowAll={allowAll || isAllHomes(propertyId)}
              allowNoHome={allowNoHome}
            />
          )}
        </section>
      ) : null}

      <section aria-labelledby="campaign-group-title" className="space-y-3">
        <h4 id="campaign-group-title" className="font-semibold">
          {t('marketingHub.campaignWizard.audience.group')}
        </h4>
        {loadingSegments ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : insights ? (
          <AudienceGroups
            segments={segments}
            selectedId={selectedSegmentId}
            recommendedId={recommendedId}
            propertyId={reachProperty}
            env={env}
            onSelect={(segmentId) => onUpdate({ segmentId, recipeId: null })}
          />
        ) : (
          <ChoiceGroup legend={t('marketingHub.campaignWizard.audience.group')} minCardWidth={16}>
            {segments.map((item) => {
              const sentences = rulesOf(item.condition).map((rule) => describeRule(rule, env));
              return (
                <ChoiceCard
                  key={item.id}
                  name="campaign-group"
                  value={item.id}
                  checked={selectedSegmentId === item.id}
                  onChange={() => onUpdate({ segmentId: item.id, recipeId: null })}
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      {item.name}
                      {matching?.id === item.id ? (
                        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary-text">{t('marketingHub.campaignWizard.audience.recommended')}</span>
                      ) : null}
                    </span>
                  }
                  description={
                    <span className="block space-y-1">
                      <span className="block">{sentences.length > 0 ? sentences.join(' · ') : t('marketingHub.segmentWizard.refine.noRules')}</span>
                      <span className="block font-medium">
                        <SegmentCount segmentId={item.id} propertyId={reachProperty} />
                      </span>
                    </span>
                  }
                  data-testid={`campaign-group-${item.id}`}
                />
              );
            })}
            {recipe && !matching ? (
              <ChoiceCard
                name="campaign-group"
                value={`recipe:${recipe.id}`}
                checked={!draft.segmentId && draft.recipeId === recipe.id}
                onChange={() => onUpdate({ segmentId: '', recipeId: recipe.id })}
                icon={Sparkles}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    {recipeText(t, recipe).title}
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary-text">{t('marketingHub.campaignWizard.audience.recommended')}</span>
                  </span>
                }
                description={
                  <span className="block space-y-1">
                    <span className="block">{t('marketingHub.campaignWizard.audience.createForYou', { description: recipeText(t, recipe).description })}</span>
                    <span className="block font-medium">
                      <ConditionCount condition={recipe.condition} propertyId={reachProperty} />
                    </span>
                  </span>
                }
                data-testid={`campaign-recipe-${recipe.id}`}
              />
            ) : null}
          </ChoiceGroup>
        )}
        {groupReach.unreachable && insights && selectedSegmentId ? (
          <ZeroReachExplanation segmentId={selectedSegmentId} propertyId={reachProperty} />
        ) : groupReach.unreachable ? (
          <Alert variant="warning" data-testid="campaign-group-unreachable">
            {t('marketingStudio.wizardAudience.zeroEarly')}
          </Alert>
        ) : paused ? (
          <PausedNotice testId="campaign-group-paused" />
        ) : groupReach.capped ? (
          <MonthlyCapNotice testId="campaign-group-capped" />
        ) : null}
        <Button type="button" variant="outline" onClick={onCreateAnother} data-testid="campaign-create-group">
          <Plus aria-hidden="true" className="size-4" />
          {t('marketingHub.campaignWizard.audience.createAnother')}
        </Button>
      </section>
      {error ? <Alert variant="danger">{error}</Alert> : null}
    </div>
  );
}

interface EventStepProps {
  draft: CampaignDraft;
  propertyId: string;
  manual: ManualEvent | null;
  onManualChange: (manual: ManualEvent | null) => void;
  onUpdate: (patch: Partial<CampaignDraft>) => void;
}

// A hand-added event travels in the details; with an event of the search they are hidden, so its sentence must leave them.
function EventStep({ draft, propertyId, manual, onManualChange, onUpdate }: EventStepProps) {
  const choose = (event: LocalEvent | null, next: ManualEvent | null) => {
    onUpdate({ event, skippedEvent: next !== null, ...(manual || next ? { details: replaceManualEvent(draft.details, manual, next) } : {}) });
    onManualChange(next);
  };
  return (
    <EventFinder
      propertyId={propertyId}
      selected={draft.event}
      manual={manual}
      onSelect={(event) => choose(event, null)}
      onManual={(next) => choose(null, next)}
    />
  );
}

interface MessageStepProps {
  draft: CampaignDraft;
  goal: CampaignGoal;
  propertyId: string;
  property: PropertyOption | undefined;
  studio: boolean;
  studioDirty: boolean;
  onStudioDirtyChange: (dirty: boolean) => void;
  onUpdate: (patch: Partial<CampaignDraft>) => void;
  onDraftChange: (draft: CampaignDraft) => void;
  templates: boolean;
  initialTemplate?: MarketingTemplate;
}

function MessageStep({ draft, goal, propertyId, property, studio, studioDirty, onStudioDirtyChange, onUpdate, onDraftChange, templates, initialTemplate }: MessageStepProps) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const senderName = useMarketingSender().data?.fromName || property?.name || '';
  const [manual, setManual] = useState(false);
  const fromTemplate = templates && Boolean(initialTemplate) && draft.assetId === null;
  const [picking, setPicking] = useState(fromTemplate);
  const [chosen, setChosen] = useState<MarketingTemplate | null>(fromTemplate ? (initialTemplate ?? null) : null);
  const [templateLanguage, setTemplateLanguage] = useState<TemplateLanguage | undefined>(initialTemplate?.language);
  const blank = useApplyTemplate();
  const askDetails = goal.needsDetails || (goal.needsEvent && draft.event === null);
  const hasText = draft.assetId !== null || manual || draft.subject !== '' || draft.body !== '';

  const briefFor = (steer: ToneSteer | null) =>
    [
      t(`marketingHub.goals.${goal.id}.brief`),
      draft.details.trim(),
      draft.event ? t('marketingHub.campaignWizard.message.eventBrief', { name: draft.event.name, date: draft.event.date }) : '',
      steer ? t(`marketingHub.campaignWizard.message.steer.${steer}Brief`) : '',
    ]
      .filter(Boolean)
      .join('\n\n');

  const generate = useMutation({
    mutationFn: (steer: ToneSteer | null) =>
      marketingStudioApi.generate({
        propertyId: apiPropertyId(propertyId),
        subjectKind: apiSubject(propertyId),
        segmentId: draft.segmentId,
        channel: 'email',
        brief: briefFor(steer),
        eventName: draft.event?.name,
        sourceEvent: draft.event ?? undefined,
      }),
    onSuccess: (result, steer) => {
      if (draft.assetId) void dismissAsset(draft.assetId).catch(() => undefined);
      onStudioDirtyChange(false);
      queryClient.setQueryData<GeneratedContent[]>(assetQueryKey, (list) => (list ? [result, ...list.filter((item) => item.id !== result.id)] : list));
      void queryClient.invalidateQueries({ queryKey: assetQueryKey });
      void refreshSegmentList(queryClient);
      onDraftChange({ ...draft, assetId: result.id, subject: result.subject, body: result.body, steer });
    },
  });

  const { aiAccess } = useFeatureFlags();
  const canGenerate = !askDetails || draft.details.trim().length >= 5;

  const templateApplied = (applied: TemplateApplied) => {
    if (draft.assetId && draft.assetId !== applied.assetId) void dismissAsset(draft.assetId).catch(() => undefined);
    onStudioDirtyChange(false);
    setPicking(false);
    setChosen(null);
    onDraftChange({ ...draft, assetId: applied.assetId, subject: applied.subject, body: applied.body, steer: null });
  };
  const templateTarget = { propertyId: apiPropertyId(propertyId), subjectKind: apiSubject(propertyId), segmentId: draft.segmentId, event: draft.event };
  // With templates on, writing by hand starts from the blank template: the text is a content of the studio, with its layout and history.
  const writeMyself = () =>
    templates
      ? blank.mutate(
          {
            template: BLANK_TEMPLATE,
            language: defaultTemplateLanguage(i18n.language),
            propertyId: templateTarget.propertyId,
            subjectKind: templateTarget.subjectKind,
            segmentId: draft.segmentId,
            sourceEvent: draft.event ?? undefined,
          },
          { onSuccess: (applied) => templateApplied(applied) },
        )
      : setManual(true);

  return (
    <div className="space-y-5">
      {aiAccess !== false && askDetails && !picking ? (
        <div className="space-y-1.5">
          <Label htmlFor="campaign-details">{t(`marketingHub.goals.${goal.id}.detailsLabel`)}</Label>
          <Textarea
            id="campaign-details"
            rows={3}
            maxLength={1500}
            value={draft.details}
            placeholder={t(`marketingHub.goals.${goal.id}.detailsPlaceholder`)}
            onChange={(event) => onDraftChange({ ...draft, details: event.target.value })}
            data-testid="campaign-details"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {aiAccess !== false && <Button
          type="button"
          onClick={() => {
            setPicking(false);
            generate.mutate(null);
          }}
          loading={generate.isPending}
          disabled={!canGenerate || (studio && studioDirty) || blank.isPending}
          data-testid="campaign-generate"
        >
          <Sparkles aria-hidden="true" className="size-4" />
          {generate.isPending
            ? t('marketingHub.campaignWizard.message.working')
            : draft.assetId
              ? t('marketingHub.campaignWizard.message.regenerate')
              : t('marketingHub.campaignWizard.message.generate')}
        </Button>}
        {templates ? (
          <Button
            type="button"
            variant="outline"
            aria-pressed={picking}
            disabled={(studio && studioDirty) || generate.isPending || blank.isPending}
            onClick={() => setPicking(true)}
            data-testid="campaign-from-template"
          >
            <LayoutTemplate aria-hidden="true" className="size-4" />
            {t(draft.assetId ? 'marketingTemplates.wizard.otherTemplate' : 'marketingTemplates.wizard.fromTemplate')}
          </Button>
        ) : null}
        {!hasText ? (
          <Button type="button" variant="ghost" onClick={writeMyself} loading={blank.isPending} disabled={generate.isPending} data-testid="campaign-manual">
            <Pencil aria-hidden="true" className="size-4" />
            {t('marketingHub.campaignWizard.message.manual')}
          </Button>
        ) : null}
      </div>
      {blank.isError ? <Alert variant="danger">{marketingErrorText(blank.error, t)}</Alert> : null}
      {picking && !generate.isPending ? (
        <section aria-label={t('marketingTemplates.wizard.pickTitle')} className="space-y-3 rounded-2xl bg-muted/30 p-3 sm:p-4" data-testid="campaign-template-picker">
          {chosen ? (
            <TemplateApplyPanel template={chosen} target={templateTarget} senderName={senderName} onBack={() => setChosen(null)} onApplied={templateApplied} />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold">{t('marketingTemplates.wizard.pickTitle')}</h4>
                <Button type="button" variant="ghost" size="sm" onClick={() => setPicking(false)} data-testid="campaign-template-close">
                  {t('marketingTemplates.wizard.close')}
                </Button>
              </div>
              <TemplateGallery language={templateLanguage} onLanguageChange={setTemplateLanguage} onUse={setChosen} suggested={templatesOfGoal(goal.id)} />
            </>
          )}
        </section>
      ) : null}
      {generate.isError ? (
        <Alert variant="danger" action={<Button type="button" size="sm" variant="outline" onClick={() => setManual(true)}>{t('marketingHub.campaignWizard.message.manual')}</Button>}>
          {marketingErrorText(generate.error, t)}
        </Alert>
      ) : null}
      {generate.isPending ? <Skeleton className="h-40 w-full rounded-2xl" /> : null}

      {studio && draft.assetId && !generate.isPending && !picking ? (
        <div className="space-y-3">
          <p className="flex items-start gap-2 rounded-xl bg-primary-soft/70 p-3 text-sm">
            <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-text" />
            {t('marketingHub.studio.wizardNotice')}
          </p>
          <ContentStudio
            key={draft.assetId}
            assetId={draft.assetId}
            propertyName={property?.name}
            onSaved={(asset) => onDraftChange({ ...draft, subject: asset.subject, body: asset.body })}
            onDirtyChange={onStudioDirtyChange}
          />
          {studioDirty ? (
            <Alert variant="warning" data-testid="campaign-studio-unsaved">
              {t('marketingHub.studio.wizardUnsaved')}
            </Alert>
          ) : null}
        </div>
      ) : null}

      {hasText && !studio && !generate.isPending ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            {draft.assetId ? (
              <p className="flex items-start gap-2 rounded-xl bg-primary-soft/70 p-3 text-sm">
                <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-text" />
                {t('marketingHub.campaignWizard.message.aiNotice')}
              </p>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="campaign-subject">{t('marketingHub.campaignWizard.message.subject')}</Label>
              <Input id="campaign-subject" value={draft.subject} maxLength={200} onChange={(event) => onUpdate({ subject: event.target.value })} data-testid="campaign-subject" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="campaign-body">{t('marketingHub.campaignWizard.message.body')}</Label>
              <Textarea id="campaign-body" rows={9} value={draft.body} onChange={(event) => onUpdate({ body: event.target.value })} data-testid="campaign-body" />
            </div>
            {aiAccess !== false && draft.assetId ? (
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground/80">{t('marketingHub.campaignWizard.message.steerLabel')}</p>
                <div className="flex flex-wrap gap-2">
                  {TONE_STEERS.map((steer) => (
                    <button
                      key={steer}
                      type="button"
                      disabled={generate.isPending}
                      onClick={() => generate.mutate(steer)}
                      className={cn(
                        'min-h-9 rounded-full bg-card px-3.5 text-sm font-medium ring-1 ring-inset ring-border hover:bg-muted pointer-coarse:min-h-11 disabled:opacity-60',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      )}
                    >
                      {t(`marketingHub.campaignWizard.message.steer.${steer}`)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <EmailPreview subject={draft.subject} body={draft.body} senderName={senderName} photoUrl={property?.photoUrl} />
        </div>
      ) : null}
    </div>
  );
}

interface ConfirmStepProps {
  draft: CampaignDraft;
  studio: boolean;
  goal: CampaignGoal;
  property: PropertyOption | undefined;
  allHomes: number | null;
  noHome: boolean;
  segment: Segment | undefined;
  unreachable: boolean;
  capped: boolean;
  error: string | null;
  onOpenSettings: () => void;
  onChangeGroup: () => void;
}

function ConfirmStep({ draft, studio, goal, property, allHomes, noHome, segment, unreachable, capped, error, onOpenSettings, onChangeGroup }: ConfirmStepProps) {
  const { t } = useTranslation();
  const settings = useMarketingSettings();
  const senderName = useMarketingSender().data?.fromName || property?.name || '';
  const rendered = useQuery({
    queryKey: ['marketing-email-preview', draft.assetId, 'saved', draft.subject, draft.body],
    queryFn: () => contentStudioApi.emailPreview(draft.assetId as string),
    enabled: studio && draft.assetId !== null,
    retry: false,
  });
  const limit = settings.data?.monthlyEmailLimit ?? 2;
  const rows: Array<{ label: string; value: React.ReactNode }> = [
    { label: t('marketingHub.campaignWizard.confirm.goal'), value: t(`marketingHub.goals.${goal.id}.title`) },
    {
      label: t('marketingHub.campaignWizard.confirm.property'),
      value: noHome
        ? t('marketingMedia.scope.noHomeSummary')
        : allHomes !== null
          ? t('marketingMedia.scope.allSummary', { count: allHomes })
          : (property?.name ?? '—'),
    },
    {
      label: t('marketingHub.campaignWizard.confirm.group'),
      value: (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {segment?.name ?? '—'}
          {segment ? <SegmentCount segmentId={segment.id} propertyId={property?.id} /> : null}
        </span>
      ),
    },
    { label: t('marketingHub.campaignWizard.confirm.subject'), value: draft.subject },
  ];
  return (
    <div className="space-y-5">
      <dl className="divide-y rounded-2xl bg-card ring-1 ring-inset ring-border">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
            <dt className="text-sm text-foreground/70">{row.label}</dt>
            <dd className="min-w-0 break-words font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
      {unreachable ? (
        <Alert
          variant="warning"
          title={t('marketingStudio.wizardAudience.zeroTitle')}
          data-testid="campaign-unreachable"
          action={
            <Button type="button" size="sm" variant="outline" onClick={onChangeGroup} data-testid="campaign-change-group">
              <UsersRound aria-hidden="true" className="size-4" />
              {t('marketingStudio.wizardAudience.changeGroup')}
            </Button>
          }
        >
          {t('marketingStudio.wizardAudience.zero')}
        </Alert>
      ) : capped ? (
        <MonthlyCapNotice testId="campaign-capped" />
      ) : null}
      {studio ? (
        rendered.isError ? (
          <Alert variant="danger">{marketingErrorText(rendered.error, t)}</Alert>
        ) : (
          <EmailRenderPreview rendered={rendered.data} senderName={senderName || t('marketingHub.studio.preview.sender')} device="desktop" loading={rendered.isPending} />
        )
      ) : (
        <EmailPreview subject={draft.subject} body={draft.body} senderName={senderName} photoUrl={property?.photoUrl} />
      )}
      <SenderNotice />
      <Alert variant="info" title={t('marketingHub.campaignWizard.confirm.afterTitle')}>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t('marketingHub.campaignWizard.confirm.after.approve')}</li>
          {limit > 0 ? <li>{t('marketingHub.campaignWizard.confirm.after.limit', { count: limit })}</li> : null}
        </ul>
      </Alert>
      {limit === 0 ? (
        <PausedNotice
          testId="campaign-paused"
          action={
            <Button type="button" size="sm" variant="outline" onClick={onOpenSettings} data-testid="campaign-open-settings">
              {t('marketingHub.campaignWizard.confirm.pausedAction')}
            </Button>
          }
        />
      ) : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}
    </div>
  );
}
