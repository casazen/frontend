import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { propertiesApi } from '@/api/properties.api';
import { propertySenderApi } from '@/api/property-sender.api';
import i18n from '@/i18n/config';
import type { Property, PropertySender } from '@/types';
import { InstitutionalSenderSettings } from '../institutional-sender-settings';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function open(canWrite = true, available = true, octorateActive = false, area?: 'NoAddress' | 'ToVerify') {
  await i18n.changeLanguage('it');
  const properties = [
    { id: 'one', name: 'TEST Como', country: 'IT' }, { id: 'two', name: 'TEST Roma', country: 'IT' },
    { id: 'three', name: 'TEST Ticino', country: 'CH' },
  ] as Property[];
  vi.spyOn(propertiesApi, 'getAll').mockResolvedValue(properties);
  const read = {
    sender: octorateActive ? 'ChannelManager' : 'CasaZen', istatSender: octorateActive ? 'ChannelManager' : 'Manual', source: 'Stored', state: 'Unverified', applies: true,
    delegationAccepted: false, delegationTextVersion: '2026-11-v1', channelManagerAvailable: available,
  } as PropertySender;
  vi.spyOn(propertySenderApi, 'get').mockImplementation(async id => ({ ...read, propertyId: id }));
  vi.spyOn(ApiClient, 'get').mockResolvedValue({ effectiveFrom: { alloggiati: octorateActive ? null : '2026-11-06', istat: null },
    alloggiatiAvailable: true, istatSupported: available, istatAvailable: available, delegationVersion: read.delegationTextVersion,
    istatArea: area && { status: area, host: null, source: '', checkedOn: '2026-12-24' } });
  const put = vi.spyOn(ApiClient, 'put').mockResolvedValue({ ...read, propertyId: 'two', sender: 'Manual' });
  render(<I18nextProvider i18n={i18n}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><InstitutionalSenderSettings canWrite={canWrite} /></MemoryRouter>
  </QueryClientProvider></I18nextProvider>);
  const select = await screen.findByRole('combobox');
  expect(screen.queryByRole('option', { name: 'TEST Ticino' })).toBeNull();
  fireEvent.change(select, { target: { value: 'two' } });
  await screen.findByRole('link', { name: i18n.t('senderSettings.credentials') });
  return { put, select };
}

describe('organization reporting sender settings', () => {
  it('switches both services of the chosen property to manual only after confirmation', async () => {
    const { put } = await open();
    fireEvent.click(screen.getByRole('radio', { name: 'Lo faccio io, con il file' }));
    const save = screen.getByRole('button', { name: i18n.t('senderSettings.saveManual') });
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(save);
    await waitFor(() => expect(put).toHaveBeenCalledWith('/properties/two/sender/settings', {
      sender: 'Manual', expectedSenders: { alloggiati: 'CasaZen', istat: 'Manual' }, confirmed: true, delegationConsent: false,
    }));
  });

  it('allows cancelling manual submission from the review without changing the property', async () => {
    const { put } = await open();
    const manual = screen.getByRole('radio', { name: 'Lo faccio io, con il file' });
    fireEvent.click(manual);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: i18n.t('questuraCredentials.cancel') }));
    expect(manual).toHaveFocus();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.click(manual);
    expect(screen.getByRole('button', { name: i18n.t('senderSettings.saveManual') })).toBeDisabled();
    expect(put).not.toHaveBeenCalled();
  });

  it('discards outstanding choices when changing property and requires the Octorate delegation', async () => {
    const { put, select } = await open();
    fireEvent.click(screen.getByRole('radio', { name: 'Il tuo channel manager' }));
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.getByRole('button', { name: i18n.t('senderSettings.saveOctorate') })).toBeDisabled();
    fireEvent.change(select, { target: { value: 'one' } });
    fireEvent.click(await screen.findByRole('radio', { name: 'Il tuo channel manager' }));
    for (const check of screen.getAllByRole('checkbox')) {
      expect(check).not.toBeChecked();
      fireEvent.click(check);
    }
    fireEvent.click(screen.getByRole('button', { name: i18n.t('senderSettings.saveOctorate') }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/properties/one/sender/settings', expect.objectContaining({
      sender: 'ChannelManager', delegationConsent: true, delegationTextVersion: '2026-11-v1',
    })));
  });

  it('opens the per-service CasaZen activation without writing and explains unavailable routes', async () => {
    const { put } = await open(true, false);
    fireEvent.click(screen.getByRole('radio', { name: 'CasaZen' }));
    fireEvent.click(screen.getByRole('radio', { name: i18n.t('institutionalPortals.ross1000') }));
    expect(screen.getByText(i18n.t('senderSettings.istatUnavailable'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: i18n.t('connectionHealth.topic.Alloggiati') }));
    expect(screen.getByText(i18n.t('institutionalPortals.directSince', { date: '2026-11-06' }))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Il tuo channel manager' }));
    expect(screen.getByText(i18n.t('senderSettings.octorateUnavailable'))).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });

  it.each([['ToVerify', 'to_verify'], ['NoAddress', 'no_address']] as const)('says why nothing is sent from here where the area is %s', async (area, key) => {
    await open(true, false, false, area);
    fireEvent.click(screen.getByRole('radio', { name: 'CasaZen' }));
    fireEvent.click(screen.getByRole('radio', { name: i18n.t('institutionalPortals.ross1000') }));
    expect(screen.getByText(i18n.t(`ross1000.area.${key}`))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('senderSettings.istatUnavailable'))).toBeNull();
  });

  it('activates only ROSS1000 when selected from organization settings', async () => {
    const { put } = await open();
    fireEvent.click(screen.getByRole('radio', { name: 'CasaZen' }));
    fireEvent.click(screen.getByRole('radio', { name: i18n.t('institutionalPortals.ross1000') }));
    expect(screen.getByText(i18n.t('senderSettings.istatCredentialsStatus'))).toBeInTheDocument();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(within(rows[1]).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['CasaZen', 'CasaZen']);
    expect(within(rows[2]).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['Lo faccio io, con il file', 'CasaZen']);
    const submit = screen.getByRole('button', { name: i18n.t('senderSettings.activateIstat') });
    expect(submit).toBeDisabled();
    for (const check of screen.getAllByRole('checkbox')) fireEvent.click(check);
    put.mockResolvedValue({ alloggiatiAvailable: true, istatSupported: true, istatAvailable: true,
      effectiveFrom: { alloggiati: '2026-11-06', istat: '2026-11-07' }, delegationVersion: '2026-11-v1' });
    fireEvent.click(submit);
    await waitFor(() => expect(put).toHaveBeenCalledWith('/properties/two/institutional-routes/istat', {
      expectedSenders: { alloggiati: 'CasaZen', istat: 'Manual' },
      previousSendersDisabled: true, periodReconciled: true, delegationVersion: null,
    }));
  });

  it('previews the Octorate handover for both portals and discards consent on cancel or change', async () => {
    const { put } = await open(true, true, true);
    fireEvent.click(screen.getByRole('radio', { name: 'CasaZen' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    const police = screen.getByRole('radio', { name: i18n.t('connectionHealth.topic.Alloggiati') });
    const istat = screen.getByRole('radio', { name: i18n.t('institutionalPortals.ross1000') });
    fireEvent.click(police);
    const review = screen.getByRole('table', { name: i18n.t('senderSettings.review', { property: 'TEST Roma' }) });
    const rows = within(review).getAllByRole('row');
    expect(within(rows[1]).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['Il tuo channel manager', 'CasaZen']);
    expect(within(rows[2]).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['Il tuo channel manager', 'Lo faccio io, con il file']);
    for (const check of screen.getAllByRole('checkbox')) fireEvent.click(check);
    expect(screen.getByRole('button', { name: i18n.t('senderSettings.activatePolice') })).toBeEnabled();
    fireEvent.click(istat);
    expect(screen.getByRole('button', { name: i18n.t('senderSettings.activateIstat') })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('questuraCredentials.cancel') }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(istat).toHaveFocus();
    expect(put).not.toHaveBeenCalled();
  });

  it('keeps current senders readable without property write permission', async () => {
    const { put } = await open(false);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByText('CasaZen')).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });
});
