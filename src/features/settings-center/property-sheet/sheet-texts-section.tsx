import { useTranslation } from 'react-i18next';
import type { Property } from '@/types';
import type { SectionState } from './property-sheet-model';
import { SheetEditorSection } from './sheet-editor-section';

/**
 * The per-language state of the texts (written, auto-translated, to review) needs an API that does not exist yet: until then the
 * sheet shows the current description and opens the existing editor, which keeps Suggerisci and Traduci.
 */
export function SheetTextsSection({ property, state }: { property: Property; state: SectionState }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <SheetEditorSection property={property} section="texts" state={state} />
      <section className="rounded-xl border bg-card p-4 md:p-5">
        <h3 className="text-sm font-semibold">{t('propertySheet.texts.current')}</h3>
        {property.description ? (
          <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{property.description}</p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t('propertySheet.texts.empty')}</p>
        )}
      </section>
    </div>
  );
}
