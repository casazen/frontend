import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useAiSettings, useUpdateAiSettings } from '@/queries/use-admin-seo';
import type { AiAdminSettings, AiProviderName } from '@/types/seo.types';
import { AgentPlaygroundCard, AgentPlaygroundLink } from './agent-playground';
import { SecretSetAt } from './components/secret-set-at';
import { SettingsNotice } from './components/settings-notice';
import { SettingsActionBar } from './components/settings-save-bar';

const PROVIDERS: AiProviderName[] = ['Stub', 'DeepSeek', 'OpenAI', 'Anthropic', 'OpenAiCompatible'];

const PRESETS: Record<AiProviderName, { model: string; baseUrl: string }> = {
  Stub: { model: '', baseUrl: '' },
  DeepSeek: { model: 'deepseek-v4-flash', baseUrl: 'https://api.deepseek.com' },
  OpenAI: { model: 'gpt-4o-mini', baseUrl: 'https://api.openai.com/v1' },
  Anthropic: { model: 'claude-3-5-haiku-latest', baseUrl: 'https://api.anthropic.com' },
  OpenAiCompatible: { model: '', baseUrl: '' },
};

function knownProvider(value: string): AiProviderName {
  return PROVIDERS.includes(value as AiProviderName) ? (value as AiProviderName) : 'Stub';
}

function AiProviderForm({ settings }: { settings: AiAdminSettings }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const [replacing, setReplacing] = useState(false);
  const update = useUpdateAiSettings();
  const [provider, setProvider] = useState<AiProviderName>(() => knownProvider(settings.provider));
  const [model, setModel] = useState(settings.model ?? '');
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl ?? '');
  const [apiKey, setApiKey] = useState('');
  const [clearApiKey, setClearApiKey] = useState(false);

  function handleProvider(next: AiProviderName) {
    setProvider(next);
    const preset = PRESETS[next];
    setModel(preset.model);
    setBaseUrl(preset.baseUrl);
  }

  function handleSave() {
    const trimmedKey = apiKey.trim();
    update.mutate(
      {
        provider,
        model: model.trim(),
        baseUrl: baseUrl.trim(),
        clearApiKey,
        ...(trimmedKey ? { apiKey: trimmedKey } : {}),
      },
      { onSuccess: () => { setApiKey(''); setReplacing(false); setClearApiKey(false); } },
    );
  }

  const external = provider !== 'Stub';
  const isPhone = useMediaQuery(PHONE_QUERY);
  const keySaved = flags.staffConsole && settings.hasStoredKey && !replacing && !clearApiKey;

  return (
    <>
      <p role="status" className="flex items-start gap-2.5 rounded-lg border border-info-foreground bg-info-soft px-3.5 py-2.5 text-[13px] leading-snug text-info-foreground" data-testid="admin-ai-status">
        <Sparkles className="mt-px size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">
          {settings.externalActive
            ? t('admin.ai.statusActive', { provider: settings.provider })
            : t('admin.ai.statusInactive')}
          {settings.apiKeyHint && !flags.staffConsole ? ` · ${t('admin.ai.keyHint', { hint: settings.apiKeyHint })}` : ''}
          {` · ${t(settings.source === 'admin' ? 'admin.ai.sourceAdmin' : 'admin.ai.sourceEnvironment')}`}
        </span>
      </p>
      <PanelSection level={2} title={t('admin.ai.formTitle')}>
        <p className="text-[13px] text-muted-foreground">{t('admin.ai.formDescription')}</p>
        <Field label={t('admin.ai.providerLabel')}>
          <select id="admin-ai-provider" value={provider} data-testid="admin-ai-provider"
            className="min-h-11 w-full rounded-md border border-input bg-card px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
            onChange={(event) => handleProvider(event.target.value as AiProviderName)}>
            {PROVIDERS.map((item) => <option key={item} value={item}>{t(`admin.ai.providers.${item}`)}</option>)}
          </select>
        </Field>
        {external && (
          <SettingsNotice tone="warning" testId="admin-ai-transfer-warning">
            {provider === 'DeepSeek' ? t('admin.ai.deepSeekWarning') : t('admin.ai.transferWarning')}
          </SettingsNotice>
        )}
        <div className="grid gap-3.5 md:grid-cols-2 [&_input]:min-h-11">
          <Field label={t('admin.ai.modelLabel')}>
            <Input id="admin-ai-model" value={model} maxLength={100} disabled={!external} placeholder={t('admin.ai.modelPlaceholder')}
              onChange={(event) => setModel(event.target.value)} data-testid="admin-ai-model" />
          </Field>
          {external && (
            <Field label={t('admin.ai.baseUrlLabel')}>
              <Input id="admin-ai-base-url" value={baseUrl} maxLength={300}
                placeholder={t(provider === 'OpenAiCompatible' ? 'admin.ai.baseUrlRequired' : 'admin.ai.baseUrlPlaceholder')}
                onChange={(event) => setBaseUrl(event.target.value)} data-testid="admin-ai-base-url" />
            </Field>
          )}
        </div>
        {keySaved ? (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">{t('admin.ai.keyLabel')}</p>
            <SecretSetAt label="key" setAt={settings.apiKeySetAt} onReplace={() => setReplacing(true)} testId="admin-ai-key-set"
              onRemove={() => { setApiKey(''); setClearApiKey(true); }} />
          </div>
        ) : external && !clearApiKey ? (
          <Field label={t('admin.ai.keyLabel')} hint={t('admin.ai.keyHelp')}>
            <Input id="admin-ai-key" type="password" autoComplete="off" value={apiKey} maxLength={500} className="min-h-11"
              placeholder={t(settings.apiKeyConfigured ? 'admin.ai.keyKeepPlaceholder' : 'admin.ai.keyPlaceholder')}
              onChange={(event) => setApiKey(event.target.value)} autoFocus={replacing} data-testid="admin-ai-key" />
          </Field>
        ) : null}
        {clearApiKey && (
          <SettingsNotice tone="warning" action={<Button type="button" variant="outline" size="sm" className="text-foreground pointer-coarse:min-h-11" onClick={() => setClearApiKey(false)}>{t('admin.ai.keepKey')}</Button>}>
            {t('admin.ai.clearKeyPending')}
          </SettingsNotice>
        )}
        {settings.hasStoredKey && !keySaved && !clearApiKey && (
          <Button type="button" variant="danger-outline" size="sm" className="max-md:min-h-12 max-md:w-full pointer-coarse:min-h-11" onClick={() => { setApiKey(''); setClearApiKey(true); }} data-testid="admin-ai-clear-key">
            {t('admin.secrets.remove')}
          </Button>
        )}
        <SettingsActionBar className="justify-end">
          <Button type="button" variant={isPhone ? 'default' : 'ink'} className="min-h-11 max-md:min-h-12 max-md:w-full" onClick={handleSave} loading={update.isPending} data-testid="admin-ai-save">
            {t('admin.ai.save')}
          </Button>
        </SettingsActionBar>
      </PanelSection>
    </>
  );
}

export function AdminAiPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const settings = useAiSettings();
  const data = settings.data;
  const formKey = data
    ? `${data.provider}|${data.model}|${data.baseUrl}|${data.source}|${data.hasStoredKey}|${data.apiKeyHint ?? ''}`
    : 'empty';

  return (
    <div className="space-y-5 max-md:space-y-3" data-testid="admin-ai-page">
      <PageHeader title={t('admin.ai.title')} description={t('admin.ai.description')} action={flags.staffConsole ? undefined : <AgentPlaygroundLink />} />
      {settings.isLoading ? (
        <SkeletonLine lines={6} label={t('admin.ai.loading')} />
      ) : settings.isError || !data ? (
        <ErrorState title={t('admin.ai.loadError')} onRetry={() => void settings.refetch()} testId="admin-ai-error" />
      ) : (
        <AiProviderForm key={formKey} settings={data} />
      )}
      {flags.staffConsole && <AgentPlaygroundCard />}
    </div>
  );
}
