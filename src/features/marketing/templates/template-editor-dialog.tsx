import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { Braces, Sparkles } from 'lucide-react';
import {
  TEMPLATE_LANGUAGES,
  TEMPLATE_THEMES,
  TEMPLATE_VARIABLES,
  marketingTemplatesApi,
  type MarketingTemplate,
  type TemplateContent,
  type TemplateLanguage,
  type TemplateTheme,
  type TemplateWrite,
} from '@/api/marketing-templates.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useSaveTemplate } from '@/queries/marketing-templates';
import { marketingErrorText } from '../marketing-error';
import { TEMPLATE_DESCRIPTION_MIN, TEMPLATE_LIMITS, unknownVariables } from './template-model';

export type TemplateEditorMode =
  | { kind: 'create'; language: TemplateLanguage; via: 'ai' | 'manual' }
  | { kind: 'edit'; template: MarketingTemplate }
  | { kind: 'duplicate'; template: MarketingTemplate };

interface Draft {
  language: TemplateLanguage;
  name: string;
  theme: TemplateTheme;
  content: TemplateContent;
  source: 'ai' | 'manual' | 'copy';
  prompt?: string;
}

const HEAD_FIELDS = ['subject', 'preheader', 'headline'] as const;
const CTA_FIELD = 'callToAction' as const;

const EMPTY_CONTENT: TemplateContent = { subject: '', preheader: '', headline: '', body: '', callToAction: '' };

function initialDraft(mode: TemplateEditorMode, copyName: (name: string) => string): Draft {
  if (mode.kind === 'create') return { language: mode.language, name: '', theme: 'news', content: EMPTY_CONTENT, source: mode.via };
  const { template } = mode;
  return {
    language: template.language,
    name: mode.kind === 'duplicate' ? copyName(template.name).slice(0, TEMPLATE_LIMITS.name) : template.name,
    theme: template.theme,
    content: { ...template.content },
    source: mode.kind === 'duplicate' ? 'copy' : (template.source ?? 'manual'),
  };
}

interface TemplateEditorDialogProps {
  mode: TemplateEditorMode | null;
  onClose: () => void;
  onSaved?: (template: MarketingTemplate) => void;
}

export function TemplateEditorDialog({ mode, onClose, onSaved }: TemplateEditorDialogProps) {
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:w-[94vw] sm:max-w-6xl" data-testid="template-editor">
        {mode ? <TemplateEditor key={mode.kind === 'create' ? `create-${mode.language}-${mode.via}` : `${mode.kind}-${mode.template.key}`} mode={mode} onClose={onClose} onSaved={onSaved} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function TemplateEditor({ mode, onClose, onSaved }: { mode: TemplateEditorMode; onClose: () => void; onSaved?: (template: MarketingTemplate) => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(mode, (name) => t('marketingTemplates.editor.copyName', { name })));
  const [describing, setDescribing] = useState(mode.kind === 'create' && mode.via === 'ai');
  const [description, setDescription] = useState('');
  const body = useRef<HTMLTextAreaElement>(null);
  const save = useSaveTemplate();
  const propose = useMutation({
    mutationFn: () => marketingTemplatesApi.propose({ language: draft.language, theme: draft.theme, description: description.trim() }),
    onSuccess: (proposal) => {
      setDraft((current) => ({ ...current, name: proposal.name, theme: proposal.theme, content: proposal.content, source: 'ai', prompt: proposal.prompt }));
      setDescribing(false);
    },
  });

  const setContent = (field: keyof TemplateContent, value: string) => setDraft((current) => ({ ...current, content: { ...current.content, [field]: value } }));

  const insertVariable = (name: string) => {
    const token = `{{${name}}}`;
    const element = body.current;
    const text = draft.content.body;
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    setContent('body', text.slice(0, start) + token + text.slice(end));
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const unknown = [...new Set(Object.values(draft.content).flatMap(unknownVariables))];
  const ready = draft.name.trim().length > 0 && draft.content.subject.trim().length > 0 && draft.content.body.trim().length > 0 && unknown.length === 0;

  const submit = () => {
    const write: TemplateWrite = {
      language: draft.language,
      name: draft.name.trim(),
      theme: draft.theme,
      content: draft.content,
      source: draft.source,
      prompt: draft.prompt,
      basedOn: mode.kind === 'duplicate' ? mode.template.key : undefined,
      baseRevision: mode.kind === 'edit' ? mode.template.revision : undefined,
    };
    save.mutate(
      { id: mode.kind === 'edit' ? mode.template.id : null, write },
      {
        onSuccess: (saved) => {
          onSaved?.(saved);
          onClose();
        },
      },
    );
  };

  const titleKey = mode.kind === 'edit' ? 'edit' : mode.kind === 'duplicate' ? 'duplicate' : mode.via === 'ai' ? 'createAi' : 'createManual';
  const languageOptions = TEMPLATE_LANGUAGES.map((value) => ({ value, label: t(`marketingTemplates.languages.${value}`), testId: `template-editor-language-${value}` }));
  const themeSelect = (
    <Field label={t('marketingTemplates.editor.theme')}>
      <Select value={draft.theme} onChange={(event) => setDraft((current) => ({ ...current, theme: event.target.value as TemplateTheme }))} data-testid="template-editor-theme">
        {TEMPLATE_THEMES.map((theme) => (
          <option key={theme} value={theme}>
            {t(`marketingTemplates.themes.${theme}`)}
          </option>
        ))}
      </Select>
    </Field>
  );

  if (describing) {
    const trimmed = description.trim().length;
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t(`marketingTemplates.editor.title.${titleKey}`)}</DialogTitle>
          <DialogDescription>{t('marketingTemplates.editor.describeIntro')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Segmented label={t('marketingTemplates.editor.language')} value={draft.language} onValueChange={(language) => setDraft((current) => ({ ...current, language }))} options={languageOptions} />
          {themeSelect}
          <Field label={t('marketingTemplates.editor.description')} hint={t('marketingTemplates.editor.descriptionHint')} counter={`${trimmed}/${TEMPLATE_LIMITS.description}`}>
            <Textarea
              value={description}
              rows={4}
              maxLength={TEMPLATE_LIMITS.description}
              placeholder={t('marketingTemplates.editor.descriptionPlaceholder')}
              onChange={(event) => setDescription(event.target.value)}
              data-testid="template-editor-description"
            />
          </Field>
          <p className="text-xs text-foreground/65">{t('marketingTemplates.editor.languageNote', { language: t(`marketingTemplates.languages.${draft.language}`) })}</p>
          {propose.isError ? <Alert variant="danger">{marketingErrorText(propose.error, t)}</Alert> : null}
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={() => setDescribing(false)} data-testid="template-editor-skip-ai">
            {t('marketingTemplates.editor.writeMyself')}
          </Button>
          <Button
            type="button"
            onClick={() => propose.mutate()}
            loading={propose.isPending}
            disabled={trimmed < TEMPLATE_DESCRIPTION_MIN || propose.isPending}
            data-testid="template-editor-propose"
          >
            <Sparkles aria-hidden="true" className="size-4" />
            {t('marketingTemplates.editor.propose')}
          </Button>
        </DialogFooter>
      </>
    );
  }

  const field = (name: Exclude<keyof TemplateContent, 'body'>) => (
    <Field key={name} label={t(`marketingTemplates.editor.fields.${name}`)} optional={name !== 'subject'} counter={`${draft.content[name].length}/${TEMPLATE_LIMITS[name]}`}>
      <Input value={draft.content[name]} maxLength={TEMPLATE_LIMITS[name]} onChange={(event) => setContent(name, event.target.value)} data-testid={`template-editor-${name}`} />
    </Field>
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t(`marketingTemplates.editor.title.${titleKey}`)}</DialogTitle>
        <DialogDescription>{t('marketingTemplates.editor.intro')}</DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        {mode.kind === 'edit' ? (
          <p className="text-sm text-foreground/75">{t('marketingTemplates.editor.languageFixed', { language: t(`marketingTemplates.languages.${draft.language}`) })}</p>
        ) : (
          <Segmented label={t('marketingTemplates.editor.language')} value={draft.language} onValueChange={(language) => setDraft((current) => ({ ...current, language }))} options={languageOptions} />
        )}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <Field label={t('marketingTemplates.editor.name')} counter={`${draft.name.length}/${TEMPLATE_LIMITS.name}`}>
            <Input value={draft.name} maxLength={TEMPLATE_LIMITS.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} data-testid="template-editor-name" />
          </Field>
          {themeSelect}
        </div>
        {HEAD_FIELDS.map(field)}
        <Field label={t('marketingTemplates.editor.fields.body')} counter={`${draft.content.body.length}/${TEMPLATE_LIMITS.body}`}>
          <Textarea
            ref={body}
            value={draft.content.body}
            rows={9}
            maxLength={TEMPLATE_LIMITS.body}
            onChange={(event) => setContent('body', event.target.value)}
            data-testid="template-editor-body"
          />
        </Field>
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <Braces aria-hidden="true" className="size-4" />
            {t('marketingTemplates.editor.variables')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATE_VARIABLES.map((name) => (
              <Button key={name} type="button" size="sm" variant="outline" onClick={() => insertVariable(name)} data-testid={`template-variable-${name}`}>
                {t(`marketingTemplates.variables.${name}`)}
              </Button>
            ))}
          </div>
          <p className="text-xs text-foreground/65">{t('marketingTemplates.editor.variablesHint')}</p>
        </div>
        {field(CTA_FIELD)}
        {unknown.length > 0 ? (
          <Alert variant="warning" data-testid="template-editor-unknown">
            {t('marketingTemplates.editor.unknownVariables', { names: unknown.map((name) => `{{${name}}}`).join(', ') })}
          </Alert>
        ) : null}
        {save.isError ? <Alert variant="danger">{marketingErrorText(save.error, t)}</Alert> : null}
      </div>
      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          {t('marketingTemplates.editor.cancel')}
        </Button>
        <Button type="button" onClick={submit} loading={save.isPending} disabled={!ready || save.isPending} data-testid="template-editor-save">
          {t('marketingTemplates.editor.save')}
        </Button>
      </DialogFooter>
    </>
  );
}
