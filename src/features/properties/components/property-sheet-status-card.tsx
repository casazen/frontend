import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OverviewCard } from '@/components/shared/overview-card';
import { Button } from '@/components/ui/button';
import { SectionStatus } from '@/features/settings-center/property-sheet/property-sheet-page';
import { SHEET_SECTIONS, propertySheetPath, sectionState, sheetSectionLabelKey } from '@/features/settings-center/property-sheet/property-sheet-model';
import { usePropertyCompleteness } from '@/queries/use-property-sheet';

export function PropertySheetStatusCard({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const completeness = usePropertyCompleteness(propertyId);
  if (!completeness.data) return null;
  const sections = SHEET_SECTIONS.filter((section) => section.key !== null);
  return (
    <OverviewCard
      title={t('property.detail.sheetStatus.title')}
      aside={
        <p className="text-[0.8125rem] text-foreground/70">
          {t('property.detail.sheetStatus.summary', { complete: completeness.data.complete, total: completeness.data.total })}
        </p>
      }
      data-testid="property-sheet-status"
    >
      <table className="w-full text-sm">
        <thead className="max-sm:sr-only">
          <tr className="bg-muted text-xs text-foreground/70">
            <th scope="col" className="px-3 py-2 text-start font-semibold">{t('property.detail.sheetStatus.section')}</th>
            <th scope="col" className="px-3 py-2 text-start font-semibold">{t('property.detail.sheetStatus.state')}</th>
            <th scope="col" className="px-3 py-2"><span className="sr-only">{t('property.detail.sheetStatus.actions')}</span></th>
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => {
            const state = sectionState(completeness.data, section.key);
            const label = t(sheetSectionLabelKey(section.slug));
            return (
              <tr key={section.slug} className="border-b border-border/70 last:border-b-0">
                <th scope="row" className="px-3 py-2 text-start font-semibold max-sm:ps-0">{label}</th>
                <td className="px-3 py-2 max-sm:px-1"><SectionStatus status={state.status} count={state.count} missing={state.missing.length} /></td>
                <td className="px-3 py-2 text-end max-sm:pe-0">
                  <Button asChild variant="outline" size="sm">
                    <Link to={propertySheetPath(propertyId, section.slug)} aria-label={t('property.detail.sheetStatus.configureSection', { section: label })}>
                      {t('property.detail.sheetStatus.configure')}
                    </Link>
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </OverviewCard>
  );
}
