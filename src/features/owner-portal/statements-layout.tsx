import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import type { OwnerPortalStatement } from '@/types';
import { formatMoney } from './owner-statement-model';
import { statementTotals } from './statements-layout-model';
import { StatementDetailView } from './statement-detail-view';
import { TOUCH } from './portal-parts';

/** Dal · Al and «Cerca» (board 13, note 1): the range is applied when the person searches, and stays in the address. Sticky on the phone, so the list scrolls under it. */
export function StatementFilter({ from, to, onSearch }: { from: string; to: string; onSearch: (from: string, to: string) => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState({ from, to });
  const wrong = Boolean(draft.from && draft.to && draft.to < draft.from);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!wrong) onSearch(draft.from, draft.to);
  };
  return (
    <form onSubmit={submit} className="sticky top-0 z-10 flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-3 md:static" data-testid="owner-statements-filter">
      <label className="space-y-1 text-sm">
        <span className="block text-xs font-medium text-muted-foreground">{t('ownerPortal.layout.statements.from')}</span>
        <Input type="date" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} className="min-h-11" data-testid="owner-statements-from" />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block text-xs font-medium text-muted-foreground">{t('ownerPortal.layout.statements.to')}</span>
        <Input type="date" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} className="min-h-11" aria-invalid={wrong || undefined} aria-describedby={wrong ? 'owner-statements-range-error' : undefined} data-testid="owner-statements-to" />
      </label>
      <Button type="submit" className={TOUCH} disabled={wrong} data-testid="owner-statements-search">
        <Search aria-hidden="true" className="size-4" />
        {t('ownerPortal.layout.statements.search')}
      </Button>
      {wrong ? <p id="owner-statements-range-error" className="w-full text-sm text-destructive">{t('ownerPortal.layout.statements.rangeError')}</p> : null}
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
