import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { HostExtraDialog } from '../host-extra-dialog';
import { emptyHostExtra, looksLikeStayTime, type Extra } from '../host-extra-model';

const flags = vi.hoisted(() => ({ value: { bookingFlowAgreedTimes: true } as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));

function open(item: Extra) {
  const client = new QueryClient();
  render(<I18nextProvider i18n={i18n}><QueryClientProvider client={client}>
    <HostExtraDialog item={item} catalogPath="/properties/p1/guest-host-extras" onClose={() => {}} refresh={() => Promise.resolve()} />
  </QueryClientProvider></I18nextProvider>);
  fireEvent.click(screen.getByRole('button', { name: i18n.t('portalSetupDialog.next') }));
}

describe('host extra default time', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    flags.value = { bookingFlowAgreedTimes: true };
  });

  it.each([
    ['Late check-out fino alle 13:00', 'None', true],
    ['Early check-in', 'None', true],
    ['Check-in anticipato', 'None', true],
    ['Late check-out fino alle 13:00', 'LateCheckOut', false],
    ['Check-in tardivo (fino alle 20:00)', 'None', false],
    ['Colazione in camera', 'None', false],
  ] as const)('flags «%s» with calendar %s: %s', (name, calendar, expected) => {
    expect(looksLikeStayTime({ name, calendar })).toBe(expected);
  });

  it('warns when a late check-out moves no time', () => {
    open({ ...emptyHostExtra, name: 'Late check-out fino alle 13:00' });

    expect(screen.getByTestId('host-extra-calendar-hint')).toHaveTextContent(i18n.t('portalSetupDialog.calendarHint'));
    expect(screen.queryByLabelText(i18n.t('portalSetupDialog.defaultTime'))).toBeNull();
  });

  it('saves the default time of a late check-out', async () => {
    const put = vi.spyOn(ApiClient, 'put').mockResolvedValue({});
    open({ ...emptyHostExtra, name: 'Late check-out fino alle 13:00' });

    fireEvent.change(screen.getByLabelText(i18n.t('portalSetupDialog.calendar')), { target: { value: 'LateCheckOut' } });
    fireEvent.change(screen.getByLabelText(i18n.t('portalSetupDialog.defaultTime')), { target: { value: '13:00' } });
    expect(screen.queryByTestId('host-extra-calendar-hint')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('portalSetupDialog.next') }));
    fireEvent.click(screen.getByRole('button', { name: i18n.t('portalSetupDialog.save') }));

    await waitFor(() => expect(put).toHaveBeenCalledWith('/properties/p1/guest-host-extras/' + emptyHostExtra.id,
      expect.objectContaining({ calendar: 'LateCheckOut', defaultTime: '13:00' })));
  });

  it('drops the default time when the extra no longer moves the stay', async () => {
    const put = vi.spyOn(ApiClient, 'put').mockResolvedValue({});
    open({ ...emptyHostExtra, name: 'Late check-out', calendar: 'LateCheckOut', defaultTime: '13:00' });

    fireEvent.change(screen.getByLabelText(i18n.t('portalSetupDialog.calendar')), { target: { value: 'None' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('portalSetupDialog.next') }));
    fireEvent.click(screen.getByRole('button', { name: i18n.t('portalSetupDialog.save') }));

    await waitFor(() => expect(put).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ calendar: 'None', defaultTime: null })));
  });

  it('hides the default time while agreed times are off', () => {
    flags.value = {};
    open({ ...emptyHostExtra, name: 'Late check-out', calendar: 'LateCheckOut' });

    expect(screen.queryByLabelText(i18n.t('portalSetupDialog.defaultTime'))).toBeNull();
  });
});
