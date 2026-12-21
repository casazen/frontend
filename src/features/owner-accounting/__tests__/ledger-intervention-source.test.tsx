import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import it_ from '@/i18n/locales/it.json';
import en from '@/i18n/locales/en.json';
import { OWNER_LEDGER_SOURCE_TYPES } from '@/types';
import { sourceLinkLabelOf, sourcePathOf } from '../owner-accounting-model';
import { LedgerLineDrawer } from '../components/ledger-line-drawer';
import { entry } from './owner-accounting-fixtures';

const permissions = vi.hoisted(() => ({ granted: new Set<string>() }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_context: string, key: string) => permissions.granted.has(key) }),
}));

const REQUEST_ID = '99999999-9999-4999-8999-999999999999';
const intervention = entry({
  type: 'OwnerExpense',
  source: 'InterventionRequest',
  sourceId: REQUEST_ID,
  sourceReference: null,
  description: 'Intervento · Idraulico · 14/01/2025',
  amount: -120,
  sourceAmount: -120,
  originalAmount: -120,
});

const labelsOf = (locale: typeof it_) => locale.ownerAccounting.line.source as Record<string, string>;

afterEach(async () => {
  cleanup();
  permissions.granted.clear();
  await i18n.changeLanguage('it');
});

describe('the intervention a supplier did for the owner, as a source of the ledger', () => {
  it('ownerAccountingLineSource_EverySourceOfTheServer_HasALabelInBothLanguages', () => {
    for (const source of OWNER_LEDGER_SOURCE_TYPES) {
      expect(labelsOf(it_)[source], `it ${source}`).toEqual(expect.any(String));
      expect(labelsOf(en)[source], `en ${source}`).toEqual(expect.any(String));
    }
    expect(labelsOf(it_).InterventionRequest).toBe('Intervento');
    expect(labelsOf(en).InterventionRequest).toBe('Intervention');
  });

  it('sourcePathOf_AnInterventionRequest_OpensTheInterventionOfTheHost', () => {
    expect(sourcePathOf({ source: 'InterventionRequest', sourceId: REQUEST_ID, sourceReference: null })).toBe(`/app/short-rent/interventions/${REQUEST_ID}`);
    expect(sourcePathOf({ source: 'InterventionRequest', sourceId: null, sourceReference: null })).toBeNull();
    expect(sourceLinkLabelOf('InterventionRequest')).toBe('intervention');
    expect(sourceLinkLabelOf('WireBatch')).toBe('wires');
    expect(sourceLinkLabelOf('Booking')).toBe('booking');
  });

  it('LedgerLineDrawer_AnInterventionLine_NamesItsSourceAndOpensTheIntervention_ForWhoMayReadTheProperties', () => {
    permissions.granted.add('property.read');
    render(
      <MemoryRouter>
        <LedgerLineDrawer entry={intervention} onClose={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Intervento')).toBeInTheDocument();
    expect(screen.getByTestId('line-description')).toHaveTextContent('Intervento · Idraulico · 14/01/2025');
    const link = screen.getByTestId('line-open-source');
    expect(link).toHaveTextContent("Apri l'intervento");
    expect(link).toHaveAttribute('href', `/app/short-rent/interventions/${REQUEST_ID}`);
  });

  it('LedgerLineDrawer_AnInterventionLine_WithoutThePropertiesPermission_HasNoLink_EvenWithTheBookings', () => {
    permissions.granted.add('booking.read');
    render(
      <MemoryRouter>
        <LedgerLineDrawer entry={intervention} onClose={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Intervento')).toBeInTheDocument();
    expect(screen.queryByTestId('line-open-source')).not.toBeInTheDocument();
  });

  it('LedgerLineDrawer_AnInterventionLine_InEnglish_SaysIntervention', async () => {
    await i18n.changeLanguage('en');
    permissions.granted.add('property.read');
    render(
      <MemoryRouter>
        <LedgerLineDrawer entry={intervention} onClose={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Intervention')).toBeInTheDocument();
    expect(screen.getByTestId('line-open-source')).toHaveTextContent('Open the intervention');
  });
});
