import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { formatStayDate } from '@/lib/stay-dates';
import type { OwnerPortalStatement, OwnerPortalStatementProperty } from '@/types';
import { formatMoney } from './owner-statement-model';
import { homeLabel, statementTotals, type StatementRange } from './statements-layout-model';
import { StatementDetailView } from './statement-detail-view';
import { TOUCH } from './portal-parts';

interface StatementChoice extends StatementRange {
  propertyId: string;
}

interface StatementFilterProps extends StatementChoice {
  homes: readonly OwnerPortalStatementProperty[];
  onSearch: (choice: StatementChoice) => void;
}

export function StatementFilter({ from, to, propertyId, homes, onSearch }: StatementFilterProps) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const home = homes.find((item) => item.propertyId === propertyId);
  const range = [
    from ? `${t('ownerPortal.layout.statements.from')} ${formatStayDate(from, i18n.language)}` : null,
    to ? `${t('ownerPortal.layout.statements.to')} ${formatStayDate(to, i18n.language)}` : null,
  ].filter(Boolean).join(' · ');
  const chosen = [range, home ? homeLabel(home) : null].filter(Boolean).join(' · ');
  const count = (range ? 1 : 0) + (home ? 1 : 0);
  return (
    <>
      {chosen ? <span className="hidden text-sm text-muted-foreground md:inline" data-testid="owner-statements-range">{chosen}</span> : null}
      <FiltersMenu
        open={open}
        onOpenChange={setOpen}
        count={count}
        onClear={count > 0 ? () => onSearch({ from: '', to: '', propertyId: '' }) : undefined}
        triggerTestId="owner-statements-filters-button"
        panelTestId="owner-statements-filters-panel"
      >
        <StatementFilterForm
          from={from}
          to={to}
          propertyId={home ? propertyId : ''}
          homes={homes}
          onSearch={(choice) => {
            onSearch(choice);
            setOpen(false);
          }}
        />
      </FiltersMenu>
    </>
  );
}

function StatementFilterForm({ from, to, propertyId, homes, onSearch }: StatementFilterProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<StatementChoice>({ from, to, propertyId });
  const wrong = Boolean(draft.from && draft.to && draft.to < draft.from);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!wrong) onSearch(draft);
  };
  return (
    <form onSubmit={submit} data-testid="owner-statements-filter">
      <FiltersFields>
        <Field label={t('ownerPortal.layout.statements.from')}>
          <Input type="date" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} data-testid="owner-statements-from" />
        </Field>
        <Field label={t('ownerPortal.layout.statements.to')} error={wrong ? t('ownerPortal.layout.statements.rangeError') : undefined}>
          <Input type="date" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} data-testid="owner-statements-to" />
        </Field>
        {homes.length > 1 ? (
          <Field label={t('ownerPortal.layout.statements.home')}>
            <Select value={draft.propertyId} onChange={(event) => setDraft({ ...draft, propertyId: event.target.value })} data-testid="owner-statements-home">
              <option value="">{t('ownerPortal.layout.statements.allHomes', { count: homes.length })}</option>
              {homes.map((item) => <option key={item.propertyId} value={item.propertyId}>{homeLabel(item)}</option>)}
            </Select>
          </Field>
        ) : null}
        <Button type="submit" className={TOUCH} disabled={wrong} data-testid="owner-statements-search">
          <Search aria-hidden="true" className="size-4" />
          {t('ownerPortal.layout.statements.search')}
        </Button>
      </FiltersFields>
    </form>
  );
}

export function StatementTotals({ statements }: { statements: readonly OwnerPortalStatement[] }) {
  const { t, i18n } = useTranslation();
  const totals = statementTotals(statements);
  if (totals.length === 0) return null;
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 rounded-2xl border bg-muted/30 p-4 text-sm" data-testid="owner-statements-totals">
      {totals.map((total) => (
        <div key={total.currency} className="contents">
          <dt>{t('ownerPortal.layout.statements.total', { count: total.count, currency: total.currency || '—' })}</dt>
          <dd className="text-end font-semibold tabular-nums" data-testid={`owner-statements-total-${total.currency || 'none'}`}>{formatMoney(total.net, total.currency, i18n.language)}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The statement opened from the list in a side panel (board 13, notes 4 and 4·390), with the previous and the next one of the list. Board 148 draws the same detail as a page:
 * the page stays at its own address for the links of e-mails and messages.
 */
export function StatementPanel({ statements, statementId, onMove, onClose }: { statements: readonly OwnerPortalStatement[]; statementId: string; onMove: (statementId: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const index = statements.findIndex((statement) => statement.statementId === statementId);
  const previous = index > 0 ? statements[index - 1] : undefined;
  const next = index >= 0 ? statements[index + 1] : undefined;
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full max-w-none overflow-y-auto p-4 sm:max-w-2xl md:p-6" aria-describedby={undefined} data-testid="owner-statement-panel">
        <div className="flex items-center gap-1 pe-10">
          <SheetTitle className="flex-1 text-sm font-medium text-muted-foreground" data-testid="owner-statement-panel-position">
            {index >= 0 ? t('ownerPortal.layout.statements.position', { index: index + 1, count: statements.length }) : t('ownerPortal.layout.statements.panelTitle')}
          </SheetTitle>
          <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!previous} onClick={() => previous && onMove(previous.statementId)} aria-label={t('ownerPortal.layout.statements.previous')} data-testid="owner-statement-panel-previous">
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!next} onClick={() => next && onMove(next.statementId)} aria-label={t('ownerPortal.layout.statements.next')} data-testid="owner-statement-panel-next">
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        <StatementDetailView key={statementId} statementId={statementId} variant="panel" />
      </SheetContent>
    </Sheet>
  );
}
