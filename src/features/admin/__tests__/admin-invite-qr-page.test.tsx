import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { AdminInviteQrPage } from '../admin-invite-qr-page';

describe('AdminInviteQrPage', () => {
  beforeEach(async () => { await i18n.changeLanguage('it'); });

  it('offers a code for suppliers and one for hosts, and puts the campaign in the address of the hosts', async () => {
    render(<MemoryRouter><AdminInviteQrPage /></MemoryRouter>);
    expect(await screen.findByTestId('qr-supplier-image')).toBeInTheDocument();
    expect(screen.getByTestId('qr-supplier-url')).toHaveTextContent(/\/register$/);

    fireEvent.change(screen.getByLabelText(i18n.t('admin.inviteQr.campaign')), { target: { value: 'Volantino Test' } });

    expect(screen.getByTestId('qr-host-url')).toHaveTextContent('utm_campaign=volantino-test');
    expect(screen.getByTestId('qr-host-url')).toHaveTextContent('role=host');
  });
});
