import { ArrowDown, ArrowUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { GuideMediaInput, type GuideContentDraft } from './guide-media-input';

export function GuideCustomSections(draft: GuideContentDraft & { disabled: boolean }) {
  const { t } = useTranslation();
  const { content, update } = draft;

  function move(index: number, offset: number) {
    const sections = [...content.sections];
    const [section] = sections.splice(index, 1);
    sections.splice(index + offset, 0, section);
    update({ ...content, sections });
  }

  return (
    <fieldset className="grid min-w-0 gap-4" disabled={draft.disabled}>
      <legend className="font-semibold">{t('guestPortal.guide.customSections')}</legend>
      <p className="text-sm text-muted-foreground">{t('guestPortal.guide.customVisibility')}</p>
      {content.sections.map((section, index) => (
        <fieldset key={section.id} className="grid min-w-0 gap-4 rounded-xl border p-4">
          <label className="grid gap-1 text-sm font-medium">{t('guestPortal.guide.sectionTitle')}
            <Input required maxLength={100} value={section.title} onChange={(event) => update({
              ...content, sections: content.sections.map((s) => s.id === section.id ? { ...s, title: event.target.value } : s),
            })} />
          </label>
          <label className="grid gap-1 text-sm font-medium">{t('guestPortal.guide.sectionText')}
            <Textarea required={!content.media.some((m) => m.section === section.id)} maxLength={2000} value={section.text ?? ''} onChange={(event) => update({
              ...content, sections: content.sections.map((s) => s.id === section.id ? { ...s, text: event.target.value } : s),
            })} />
          </label>
          <GuideMediaInput {...draft} section={section.id} title={section.title} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" disabled={index === 0} aria-label={t('guestPortal.guide.moveUp', { title: section.title })} onClick={() => move(index, -1)}>
              <ArrowUp className="size-4" aria-hidden="true" />
            </Button>
            <Button type="button" variant="outline" disabled={index === content.sections.length - 1} aria-label={t('guestPortal.guide.moveDown', { title: section.title })} onClick={() => move(index, 1)}>
              <ArrowDown className="size-4" aria-hidden="true" />
            </Button>
            <Button type="button" variant="ghost" className="justify-self-start" onClick={() => update({
              sections: content.sections.filter((s) => s.id !== section.id),
              media: content.media.filter((m) => m.section !== section.id),
            })}>{t('guestPortal.guide.removeSection')}</Button>
          </div>
        </fieldset>
      ))}
      <Button type="button" variant="outline" className="justify-self-start" disabled={content.sections.length >= 16}
        onClick={() => update({ ...content, sections: [...content.sections, { id: crypto.randomUUID(), title: '', text: '' }] })}>
        {t('guestPortal.guide.addSection')}
      </Button>
    </fieldset>
  );
}
