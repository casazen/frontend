import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isAllowedLink } from './link-rules';

interface LinkFormProps {
  editor: Editor;
  onDone: () => void;
}

export function LinkForm({ editor, onDone }: LinkFormProps) {
  const { t } = useTranslation();
  const [href, setHref] = useState(() => (editor.getAttributes('link').href as string | undefined) ?? '');
  const [invalid, setInvalid] = useState(false);
  const linked = editor.isActive('link');

  const apply = () => {
    if (!isAllowedLink(href)) {
      setInvalid(true);
      return;
    }
    editor.chain().focus().extendMarkRange('link').setMark('link', { href: href.trim() }).run();
    onDone();
  };
  const remove = () => {
    editor.chain().focus().extendMarkRange('link').unsetMark('link').run();
    onDone();
  };

  return (
    <form
      className="flex flex-col gap-1 p-1"
      data-testid="email-editor-link-form"
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      <div className="flex items-center gap-1">
        <Input
          autoFocus
          type="url"
          value={href}
          placeholder={t('marketingHub.studio.editor.link.placeholder')}
          aria-label={t('marketingHub.studio.editor.link.label')}
          aria-invalid={invalid || undefined}
          className="h-8 min-w-56 text-sm"
          onChange={(event) => {
            setHref(event.target.value);
            setInvalid(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') onDone();
          }}
        />
        <Button type="submit" size="sm">
          {t('marketingHub.studio.editor.link.apply')}
        </Button>
        {linked ? (
          <Button type="button" size="sm" variant="ghost" onClick={remove}>
            {t('marketingHub.studio.editor.link.remove')}
          </Button>
        ) : null}
      </div>
      {invalid ? (
        <p role="alert" className="px-1 text-xs text-destructive">
          {t('marketingHub.studio.editor.link.invalid')}
        </p>
      ) : null}
    </form>
  );
}
