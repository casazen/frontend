import { useTranslation } from 'react-i18next';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import type { PropertyPreparationEvidence } from '@/types/octorate.types';

export function PropertyPreparationFacts({ evidence }: { evidence: PropertyPreparationEvidence }) {
  const { t, i18n } = useTranslation();
  const { accommodationVerifiedAt, verifiedLicenseTier, verifiedRoomsLimit, verifiedLicenseExpiry, inventoryRoomCount, licenseBlockReason } = evidence;
  if (!accommodationVerifiedAt && !verifiedLicenseTier && verifiedRoomsLimit == null &&
      !verifiedLicenseExpiry && inventoryRoomCount == null && !licenseBlockReason) return null;

  const locale = i18n.resolvedLanguage ?? 'it';
  const unavailable = t('octorate.preparationFacts.unavailable');
  const verifiedAt = accommodationVerifiedAt && formatRomeDateTime(accommodationVerifiedAt, locale, { dateStyle: 'medium', timeStyle: 'short' });
  const expiry = verifiedLicenseExpiry && formatStayDate(verifiedLicenseExpiry, locale);
  const fields = [
    [t('octorate.preparationFacts.apiAccess'), verifiedAt
      ? t('octorate.preparationFacts.verifiedAt', { date: verifiedAt }) : unavailable],
    [t('octorate.preparationFacts.tier'), verifiedLicenseTier === 'other'
      ? t('octorate.preparationFacts.otherTier') : verifiedLicenseTier || unavailable],
    [t('octorate.preparationFacts.expiry'), expiry || unavailable],
    [t('octorate.preparationFacts.roomLimit'), verifiedRoomsLimit ?? unavailable],
    [t('octorate.preparationFacts.inventory'), inventoryRoomCount ?? unavailable],
  ];
  return (
    <div className="space-y-2 text-sm">
      {licenseBlockReason && <p className="font-medium">{t(`octorate.preparationFacts.block.${licenseBlockReason}`, { defaultValue: '' })}</p>}
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
