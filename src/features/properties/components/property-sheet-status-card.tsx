import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OverviewCard } from '@/components/shared/overview-card';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/shared/status/status-pill';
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
      data-testid="property-sheet-status"
    >
      <table className="w-full text-sm">
        <thead className="max-md:sr-only">
          <tr className="border-b bg-surface-2 text-xs text-foreground/70">
            <th scope="col" className="px-3 py-2.5 text-start font-semibold">{t('property.detail.sheetStatus.section')}</th>
            <th scope="col" className="px-3 py-2.5 text-start font-semibold">{t('property.detail.sheetStatus.state')}</th>
            <th scope="col" className="px-3 py-2.5"><span className="sr-only">{t('property.detail.sheetStatus.actions')}</span></th>
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => {
            const state = sectionState(completeness.data, section.key);
            const label = t(sheetSectionLabelKey(section.slug));
            return (
              <tr key={section.slug} className="border-b border-border/70 last:border-b-0">
                <th scope="row" className="px-3 py-2.5 text-start font-semibold max-md:py-1.5 max-md:ps-0">{label}</th>
                <td className="px-3 py-2.5 max-md:px-1 max-md:py-1.5"><SheetState status={state.status} count={state.count} missing={state.missing.length} /></td>
                <td className="px-3 py-2.5 text-end max-md:py-1.5 max-md:pe-0">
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
      <p className="text-xs text-foreground/70 max-md:hidden">{t('property.detail.sheetStatus.where')}</p>
    </OverviewCard>
  );
}

function SheetState({ status, count, missing }: { status: string | null; count: number | null; missing: number }) {
  const { t } = useTranslation();
  if (status === 'Complete') return <StatusPill tone="success">{t('propertySheet.status.complete')}</StatusPill>;
  if (status === 'ToComplete') return <StatusPill tone="warning" className="whitespace-nowrap">{t('propertySheet.status.toComplete', { count: Math.max(missing, 1) })}</StatusPill>;
  if (status === 'NotIncluded') return <StatusPill>{t('propertySheet.status.notIncluded')}</StatusPill>;
  if (count !== null) return <span className="text-xs text-foreground/70">{count}</span>;
  return null;
}
