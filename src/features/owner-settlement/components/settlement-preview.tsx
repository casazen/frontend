import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calculator, Download } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { saveBlobAs } from '@/lib/file-download';
import { todayInRome } from '@/lib/stay-dates';
import { usePreviewPropertySettlement } from '@/queries/use-owner-settlement';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { codeWords } from '@/features/owner-accounting/bulk-close-model';
import { messageOf } from '@/features/owner-accounting/owner-accounting-model';
import { settingsOf, type SettlementDraft } from '../settlement-model';
import { policySheet } from '../policy-sheet';
import type { Sheet } from '../simulator/documents';

const EXPORT_TYPES = ['pdf', 'csv'] as const;

interface PreviewProps {
  propertyId: string;
  propertyName: string;
  draft: SettlementDraft;
  valid: boolean;
  onInvalid: () => void;
}

export function SettlementPreview({ propertyId, propertyName, draft, valid, onInvalid }: PreviewProps) {
  const { t, i18n } = useTranslation();
  const format = useOwnerFormat();
  const [period, setPeriod] = useState(() => todayInRome().slice(0, 7));
  const preview = usePreviewPropertySettlement(propertyId);
  const settings = useMemo(() => settingsOf(draft), [draft]);
  const current = preview.variables?.settings === settings && preview.variables.period === period;
  const result = current ? preview.data : undefined;
  const [exporting, setExporting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [year, month] = period.split('-').map(Number);
  const validPeriod = year >= 2000 && year <= 2100 && month >= 1 && month <= 12;
  const exportSheet = async (sheet: Sheet, fileType: 'pdf' | 'csv', suffix: string) => {
    setFailed(false);
    setExporting(true);
    try {
      const { asCsv, asPdf } = await import('../simulator/documents');
      const file = fileType === 'csv' ? asCsv(sheet) : await asPdf([sheet], t('ownerSettlement.preview.watermark'));
      saveBlobAs(file, `CasaZen-${propertyId}-${suffix}.${fileType}`);
    } catch {
      setFailed(true);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card className="space-y-4 p-4 sm:p-5" data-testid="settlement-preview">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-[1_1_18rem] space-y-1">
          <CardTitle>{t('ownerSettlement.preview.title')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('ownerSettlement.preview.hint')}</p>
        </div>
        <Field label={t('ownerSettlement.preview.month')}>
          <Input type="month" min="2000-01" max="2100-12" value={period} onChange={(e) => setPeriod(e.target.value)} />
        </Field>
        <Button
          type="button"
          variant="outline"
          disabled={!validPeriod}
          loading={preview.isPending}
          data-testid="preview-month"
          onClick={() => {
            if (!valid) return onInvalid();
            setFailed(false);
            preview.mutate({ period, settings });
          }}
        >
          <Calculator aria-hidden="true" />
          {t('ownerSettlement.preview.calculate')}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t pt-3">
        <span className="mr-auto text-sm font-medium">{t('ownerSettlement.preview.rules')}</span>
        {EXPORT_TYPES.map((type) => (
          <Button
            type="button"
            key={type}
            variant="outline"
            size="sm"
            disabled={exporting || !Object.values(settings).some((rows) => rows.length)}
            data-testid={`export-rules-${type}`}
            onClick={() => {
              if (!valid) return onInvalid();
              void exportSheet(policySheet(settings, propertyName, t, i18n.language), type, 'rules');
            }}
          >
            <Download aria-hidden="true" />
            {t(`settlementStudio.${type}`)}
          </Button>
        ))}
      </div>
      {failed && <Alert variant="danger">{t('settlementStudio.exportError')}</Alert>}
      {current && preview.isError && <Alert variant="danger">{messageOf(preview.error, t)}</Alert>}
      {result && (
        <div className="space-y-3" aria-live="polite">
          {result.issues.length > 0 && (
            <Alert variant="warning" title={t('ownerSettlement.preview.incomplete')}>
              {result.issues.map((code) => (
                <p key={code}>{codeWords(code, t, (key) => i18n.exists(key))}</p>
              ))}
            </Alert>
          )}
          {!result.groups.length && !result.issues.length && <p className="text-sm">{t('ownerSettlement.preview.empty')}</p>}
          {result.groups.map((group, index) => {
            const money = (amount: number) => format.money(amount, group.currency);
            const rows: [string, string][] = group.lines.map((line) => [
              [t(`ownerAccounting.line.type.${line.type}`), line.description, line.informational && t('ownerSettlement.preview.memo')]
                .filter(Boolean)
                .join(' · '),
              money(line.amount),
            ]);
            const sheet: Sheet = {
              title: t('ownerSettlement.preview.title'),
              context: [
                propertyName,
                group.owner,
                format.month(year, month),
                group.currency,
                group.closed && t('ownerSettlement.preview.closed'),
                t('ownerSettlement.preview.hint'),
              ]
                .filter(Boolean)
                .join(' · '),
              rows: [...rows, [t('ownerSettlement.preview.movement'), money(group.movement)]],
            };
            return (
              <div key={group.ownerId + group.currency} className="space-y-3 border-t pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="break-words font-medium">
                    {group.owner} · {group.currency}
                  </h4>
                  {group.closed && <Badge variant="outline">{t('ownerSettlement.preview.closed')}</Badge>}
                </div>
                <dl className="space-y-2 text-sm">
                  {rows.map(([label, amount], i) => (
                    <div key={i} className="flex flex-wrap justify-between gap-x-3">
                      <dt className="min-w-0 break-words text-muted-foreground">{label}</dt>
                      <dd className="tabular-nums">{amount}</dd>
                    </div>
                  ))}
                  <div className="flex flex-wrap justify-between gap-2 border-t pt-2 font-semibold">
                    <dt>{t('ownerSettlement.preview.movement')}</dt>
                    <dd className="tabular-nums">{money(group.movement)}</dd>
                  </div>
                </dl>
                {!result.issues.length && (
                  <div className="flex flex-wrap gap-2">
                    {EXPORT_TYPES.map((type) => (
                      <Button
                        key={type}
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={exporting}
                        onClick={() => void exportSheet(sheet, type, `${period}-${index + 1}`)}
                      >
                        <Download aria-hidden="true" />
                        {t(`settlementStudio.${type}`)}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
