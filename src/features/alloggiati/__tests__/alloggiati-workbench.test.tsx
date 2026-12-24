import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { alloggiatiApi } from '@/api/alloggiati.api';

const state = vi.hoisted(() => ({ flag: true, permissions: ['alloggiati.submit'] }));
vi.mock('@/api/alloggiati.api', () => ({ alloggiatiApi: { getSummary: vi.fn(), send: vi.fn(), exportRegister: vi.fn() } }));
vi.mock('@/lib/file-download', async (original) => ({ ...(await original<object>()), saveBlobAs: vi.fn() }));
vi.mock('@/components/layout/app-shell', () => ({ AppShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ action, primary }: { action?: ReactNode; primary?: { label: string; onClick: () => void } }) => (
    <header>{action}{primary ? <button onClick={primary.onClick}>{primary.label}</button> : null}</header>
  ),
}));
vi.mock('../components/alloggiati-side-column', () => ({ AlloggiatiSideColumn: () => null }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ isLoading: false, flags: { complianceWorkbench: state.flag } }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ contexts: [], hasPermission: (_area: string, name: string) => state.permissions.includes(name) }) }));

import { AlloggiatiDashboardPage } from '../alloggiati-dashboard-page';

const row = (id: string, readyToSend: boolean) => ({
  bookingId: id, guestName: `Ospite ${id}`, propertyName: 'Casa TEST', propertyId: 'p1', bookingCode: 'AAAAA-BBBBB', guestCount: 3, readyToSend,
  checkInDate: '2026-10-01T00:00:00Z', deadlineAt: '2026-10-02T00:00:00Z', status: 'DaInviareManualmente' as const, dataComplete: true, isOverdue: false, hoursUntilDeadline: 5, isShortStay: false,
});
const refusal = (status: number) =>
  new AxiosError('refused', undefined, undefined, undefined, { status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: { code: 'x', detail: 'Dati da correggere' } });
const show = () =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><AlloggiatiDashboardPage /></MemoryRouter></QueryClientProvider>);
const send = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Invia le schedine' }));
};

describe('Alloggiati workbench', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.resetAllMocks();
    state.flag = true;
    state.permissions = ['alloggiati.submit'];
    vi.mocked(alloggiatiApi.getSummary).mockResolvedValue([row('a', true), row('b', false), row('c', true)]);
  });

  it('SendReady_SendsOnlyTheReadyOnes_AndARefusalDoesNotStopTheOthers', async () => {
    vi.mocked(alloggiatiApi.send).mockRejectedValueOnce(refusal(409)).mockResolvedValueOnce({} as never);
    show();
    await send('Invia le schedine (2)');
    expect(await screen.findByText('1 prenotazione inviata.')).toBeInTheDocument();
    expect(vi.mocked(alloggiatiApi.send).mock.calls).toEqual([['a'], ['c']]);
    expect(within(screen.getByRole('dialog')).getByText('Ospite a, Casa TEST')).toBeInTheDocument();
  });

  it('SendReady_WhenThePortalIsDown_Stops', async () => {
    vi.mocked(alloggiatiApi.send).mockRejectedValue(refusal(503));
    show();
    await send('Invia le schedine (2)');
    expect(await screen.findByText('Nessuna schedina inviata.')).toBeInTheDocument();
    expect(alloggiatiApi.send).toHaveBeenCalledTimes(1);
  });

  it.each([[false, ['alloggiati.submit']], [true, []]])('SendReady_WithFlag%sAndPermissions%s_IsNotOffered', async (flag, permissions) => {
    state.flag = flag;
    state.permissions = permissions;
    show();
    await screen.findAllByText('Ospite a +2');
    expect(screen.queryByRole('button', { name: /Invia le schedine/ })).toBeNull();
  });

  it('Register_AsksForThePeriodOnScreen', async () => {
    vi.mocked(alloggiatiApi.exportRegister).mockResolvedValue(new Blob(['x']));
    show();
    fireEvent.click(await screen.findByTestId('alloggiati-register-export'));
    fireEvent.change(screen.getByTestId('alloggiati-register-from'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByTestId('alloggiati-register-to'), { target: { value: '2026-10-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Scarica il CSV' }));
    await waitFor(() => expect(alloggiatiApi.exportRegister).toHaveBeenCalledWith({ from: '2026-10-01', to: '2026-10-31', propertyId: undefined }));
  });
});
