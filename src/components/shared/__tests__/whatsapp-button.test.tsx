import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { WhatsAppButton } from '../whatsapp-button';

const renderButton = (phone: string | null, message?: string) =>
  render(
    <I18nextProvider i18n={i18n}>
      <WhatsAppButton phone={phone} message={message} testId="wa" />
    </I18nextProvider>,
  );

describe('WhatsAppButton', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  afterEach(cleanup);

  it('WhatsAppButton_Number_OpensItsChatInANewTabWithTheMessage', () => {
    renderButton('347 123 4567', 'Ciao Mario,');

    const link = screen.getByRole('link', { name: /^Scrivi su WhatsApp\s*\(si apre WhatsApp in una nuova scheda\)$/ });
    expect(link).toHaveAttribute('href', 'https://wa.me/393471234567?text=Ciao%20Mario%2C');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it.each([null, '', 'non disponibile'])('WhatsAppButton_%s_IsNotShown', (phone) => {
    renderButton(phone);

    expect(screen.queryByTestId('wa')).not.toBeInTheDocument();
  });
});
