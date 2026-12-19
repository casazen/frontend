import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SectionStatus } from '@/features/settings-center/property-sheet/property-sheet-page';
import { SHEET_SECTIONS, propertySheetPath, sectionState } from '@/features/settings-center/property-sheet/property-sheet-model';
import { usePropertyCompleteness } from '@/queries/use-property-sheet';

/**
 * «Stato della scheda» of the property overview (board 8a): the state of every section of the sheet, each with «Configura» to its
 * page in Impostazioni. Only for whoever opens Impostazioni; nothing is edited here. Hidden while the completeness is not there.
 */
export function PropertySheetStatusCard({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const completeness = usePropertyCompleteness(propertyId);
  if (!completeness.data) return null;
  const sections = SHEET_SECTIONS.filter((section) => section.key !== null);
  return (
    <section aria-labelledby="property-sheet-status-title" className="rounded-xl border bg-card p-4 md:p-5" data-testid="property-sheet-status">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="property-sheet-status-title" className="text-base font-semibold">{t('property.detail.sheetStatus.title')}</h2>
        <p className="text-sm text-muted-foreground">
          {t('property.detail.sheetStatus.summary', { complete: completeness.data.complete, total: completeness.data.total })}
        </p>
      </div>
      <table className="w-full text-sm">
        <thead className="sr-only md:not-sr-only">
          <tr className="text-start text-muted-foreground">
            <th scope="col" className="py-1 text-start font-medium">{t('property.detail.sheetStatus.section')}</th>
            <th scope="col" className="py-1 text-start font-medium">{t('property.detail.sheetStatus.state')}</th>
            <th scope="col" className="py-1"><span className="sr-only">{t('property.detail.sheetStatus.actions')}</span></th>
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => {
            const state = sectionState(completeness.data, section.key);
            const label = t(`propertySheet.sections.${section.slug}`);
            return (
              <tr key={section.slug} className="border-t">
                <th scope="row" className="py-1.5 pe-2 text-start font-normal">{label}</th>
                <td className="py-1.5 pe-2"><SectionStatus status={state.status} count={state.count} missing={state.missing.length} /></td>
                <td className="py-1.5 text-end">
                  <Link
                    to={propertySheetPath(propertyId, section.slug)}
                    className="inline-flex min-h-11 items-center font-medium text-primary-text hover:underline"
                    aria-label={t('property.detail.sheetStatus.configureSection', { section: label })}
                  >
                    {t('property.detail.sheetStatus.configure')}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
