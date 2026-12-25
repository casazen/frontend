import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AGENTS_SETTINGS_PATH } from '@/features/agents/agents-paths';
import { CleaningFlowNote } from '@/features/agents/places/cleaning-flow';
import { useAgentsOn } from '@/features/agents/use-agents-on';
import type { Property } from '@/types';
import { SECTION_EDITORS, missingKey, type SectionState, type SheetSectionSlug } from './property-sheet-model';

/**
 * Sections whose editor is still the existing page (wizard step, pricing, channels): the sheet says where things stand and opens
 * that editor, so there is one form per setting and no second copy.
 */
export function SheetEditorSection({ property, section, state }: { property: Property; section: SheetSectionSlug; state: SectionState }) {
  const { t } = useTranslation();
  const inAgents = useAgentsOn().on && section === 'messages';
  const editor = inAgents ? AGENTS_SETTINGS_PATH : SECTION_EDITORS[section]?.(property.id);
  const key = section.replace(/-/g, '_');

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 md:p-5" data-testid={`sheet-section-${section}`}>
      <div>
        <h2 className="text-base font-semibold">{t(`propertySheet.sections.${key}`)}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t(`propertySheet.sectionHelp.${key}`)}</p>
      </div>
      {state.status === 'ToComplete' && state.missing.length > 0 && (
        <div className="rounded-lg border border-warning-border bg-warning-soft p-3 text-sm text-warning-foreground">
          <p className="font-medium">{t('propertySheet.missingTitle')}</p>
          <ul className="mt-1 list-disc pl-5">
            {state.missing.map((code) => (
              <li key={code}>{t(missingKey(code))}</li>
            ))}
          </ul>
        </div>
      )}
      {state.status === 'NotIncluded' && <p className="text-sm text-muted-foreground">{t('propertySheet.notIncludedHelp')}</p>}
      {state.count !== null && <p className="text-sm">{t('propertySheet.count', { count: state.count })}</p>}
      {section === 'cleaning' ? <CleaningFlowNote>{null}</CleaningFlowNote> : null}
      {editor && state.status !== 'NotIncluded' && (
        <Button asChild variant="outline">
          <Link to={editor}>
            {t(inAgents ? 'agents.places.editInAgents' : 'propertySheet.openEditor')}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </Button>
      )}
    </section>
  );
}
