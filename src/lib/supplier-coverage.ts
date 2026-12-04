import type { TFunction } from 'i18next';
import type { SupplierCoverage, SupplierCoverageRadius } from '@/types/supplier';

export const ITALIAN_REGIONS = [
  { istatCode: '01', code: 'PIE', name: 'Piemonte' },
  { istatCode: '02', code: 'VDA', name: "Valle d'Aosta" },
  { istatCode: '03', code: 'LOM', name: 'Lombardia' },
  { istatCode: '04', code: 'TAA', name: 'Trentino-Alto Adige' },
  { istatCode: '05', code: 'VEN', name: 'Veneto' },
  { istatCode: '06', code: 'FVG', name: 'Friuli-Venezia Giulia' },
  { istatCode: '07', code: 'LIG', name: 'Liguria' },
  { istatCode: '08', code: 'EMR', name: 'Emilia-Romagna' },
  { istatCode: '09', code: 'TOS', name: 'Toscana' },
  { istatCode: '10', code: 'UMB', name: 'Umbria' },
  { istatCode: '11', code: 'MAR', name: 'Marche' },
  { istatCode: '12', code: 'LAZ', name: 'Lazio' },
  { istatCode: '13', code: 'ABR', name: 'Abruzzo' },
  { istatCode: '14', code: 'MOL', name: 'Molise' },
  { istatCode: '15', code: 'CAM', name: 'Campania' },
  { istatCode: '16', code: 'PUG', name: 'Puglia' },
  { istatCode: '17', code: 'BAS', name: 'Basilicata' },
  { istatCode: '18', code: 'CAL', name: 'Calabria' },
  { istatCode: '19', code: 'SIC', name: 'Sicilia' },
  { istatCode: '20', code: 'SAR', name: 'Sardegna' },
] as const;

export const RADIUS_KM = { min: 1, max: 200, suggested: 20, maxAreas: 10 } as const;

export interface SupplierCoverageValue {
  regions: string[];
  radiusAreas: { comuneIstatCode: string; radiusKm: number }[];
}

export function coverageValueOf(coverage: SupplierCoverage | undefined): SupplierCoverageValue {
  return {
    regions: (coverage?.regions ?? []).map((region) => region.istatCode),
    radiusAreas: (coverage?.radiusAreas ?? []).map(({ comuneIstatCode, radiusKm }) => ({ comuneIstatCode, radiusKm })),
  };
}

export function regionName(istatCode: string): string {
  return ITALIAN_REGIONS.find((region) => region.istatCode === istatCode)?.name ?? istatCode;
}

export function radiusPlace(area: Pick<SupplierCoverageRadius, 'comuneIstatCode' | 'comuneName' | 'provinceCode'>, t: TFunction): string {
  if (!area.comuneName) return t('supplier.comuni.codeOnly', { code: area.comuneIstatCode });
  return area.provinceCode ? `${area.comuneName} (${area.provinceCode})` : area.comuneName;
}

export function coverageLabels(coverage: SupplierCoverage | undefined, t: TFunction): string[] {
  return [
    ...(coverage?.regions ?? []).map((region) => t('supplier.coverage.regionLabel', { name: region.name })),
    ...(coverage?.radiusAreas ?? []).map((area) => t('supplier.coverage.radiusLabel', { km: area.radiusKm, place: radiusPlace(area, t) })),
  ];
}
