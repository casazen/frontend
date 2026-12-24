import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/config';

const state = vi.hoisted(() => ({ permissions: [] as string[], report: false, evidenceError: false }));
const idle = { isLoading: false, isError: false, isPlaceholderData: false, error: null, refetch: () => undefined };

vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, primary }: { title: string; primary?: { label: string; onClick: () => void } }) => (
    <header><h1>{title}</h1>{primary ? <button onClick={primary.onClick}>header upload</button> : null}</header>
  ),
}));
vi.mock('@/features/compliance/components/compliance-configure-link', () => ({ ComplianceConfigureLink: () => null }));
vi.mock('@/features/compliance/components/istat-coverage-notice', () => ({ IstatCoverageNotice: () => null }));
vi.mock('@/features/compliance/components/ross1000-panel', () => ({ Ross1000Panel: ({ propertyId }: { propertyId: string }) => <div data-testid="ross">{propertyId}</div> }));
vi.mock('@/features/compliance/components/proof-upload-dialog', () => ({
  ProofUploadDialog: ({ open, prefill }: { open: boolean; prefill?: unknown }) => (open ? <div role="dialog">{JSON.stringify(prefill)}</div> : null),
}));
vi.mock('@/features/compliance/use-compliance', () => ({
  useComplianceSummary: () => ({
    data: { periodItems: { count: 1, items: [{ id: 'p1', label: 'Casa Como', action: 'UploadIstatProof', propertyId: 'p1', bookingId: null, period: '2026-09', light: 'Red' }] } },
  }),
}));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ isLoading: false, flags: { complianceTrafficLight: state.report } }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: (_area: string, permission: string) => state.permissions.includes(permission), contexts: [] }) }));
vi.mock('@/queries/use-direct-routes', () => ({ useDirectRoutes: () => ({ data: undefined }) }));
vi.mock('@/queries/use-properties', () => ({
  useProperties: () => ({
    ...idle,
    data: [
      { id: 'p1', name: 'Casa Como', country: 'IT', comuneIstatCode: '013075' },
      { id: 'p2', name: 'Casa Roma', country: 'IT', comuneIstatCode: '058091' },
      { id: 'p3', name: 'Casa Lugano', country: 'CH' },
    ],
  }),
}));
vi.mock('@/queries/compliance-archive', () => ({
  useComplianceEvidence: ({ from }: { from: string }) => ({
    ...idle,
    isError: state.evidenceError,
    data: state.evidenceError ? undefined : { items: [{ id: 'f1', kind: 'IstatProof', propertyId: 'p2', propertyName: 'Casa Roma', day: from, period: from.slice(0, 7) }] },
  }),
  useCoverageReport: ({ from }: { from: string }) => ({
    ...idle,
    data: { rows: [{ kind: 'Istat', propertyId: 'p1', propertyName: 'Casa Como', period: from.slice(0, 7), evidenceClass: 'Missing', reason: 'evidence_missing', deadlineAt: null }] },
  }),
  useDownloadProof: () => ({ isPending: false, mutate: vi.fn() }),
}));

import { IstatPage } from '../istat-page';

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}

const show = (search = '?period=2026-10') =>
  render(<MemoryRouter initialEntries={[`/app/short-rent/compliance/istat${search}`]}><IstatPage /><Address /></MemoryRouter>);

const stateOf = (id: string) => within(screen.getAllByTestId(`istat-row-${id}`)[0]).getByTestId('istat-state').getAttribute('data-state');

describe('IstatPage', () => {
  beforeEach(() => {
    state.permissions = ['alloggiati.submit', 'property.write', 'guest.read'];
    state.report = false;
    state.evidenceError = false;
  });

  it('IstatPage_WithoutTheReport_ShowsTheItalianPropertiesAndTheirProofs', () => {
    show();
    expect(stateOf('p1')).toBe('noProof');
    expect(stateOf('p2')).toBe('proven');
    expect(screen.queryByTestId('istat-row-p3')).not.toBeInTheDocument();
  });

  it('IstatPage_WithTheReport_SaysThatTheProofIsMissing', () => {
    state.report = true;
    show();
    expect(stateOf('p1')).toBe('missing');
  });

  it('IstatPage_AMonthToProve_IsChosenWithItsPill', () => {
    show();
    fireEvent.click(screen.getByTestId('istat-pending-2026-09'));
    expect(screen.getByTestId('address')).toHaveTextContent('?period=2026-09');
    expect(screen.getByTestId('istat-month')).toHaveValue('2026-09');
  });

  it('IstatPage_LinkOfATask_OpensTheUploadOnThePropertyAndTheMonth', () => {
    show('?property=p1&period=2026-09&upload=1');
    expect(JSON.parse(screen.getByRole('dialog').textContent ?? '')).toEqual({ propertyId: 'p1', kind: 'IstatProof', period: '2026-09' });
  });

  it('IstatPage_WithoutThePermissionToSend_NeverOffersTheUpload', () => {
    state.permissions = [];
    show('?period=2026-09&upload=1');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('header upload')).not.toBeInTheDocument();
    expect(screen.queryByTestId('istat-daily')).not.toBeInTheDocument();
  });

  it('IstatPage_DailySend_IsOnlyForThePropertiesInTheProvinceOfComo', () => {
    show();
    expect(screen.getByTestId('ross')).toHaveTextContent('p1');
  });

  it('IstatPage_ArchiveNotRead_SaysSoAndNeverShowsAnEmptyMonth', () => {
    state.evidenceError = true;
    show();
    expect(screen.getByTestId('istat-error')).toBeInTheDocument();
    expect(screen.queryByTestId('istat-row-p1')).not.toBeInTheDocument();
  });
});
