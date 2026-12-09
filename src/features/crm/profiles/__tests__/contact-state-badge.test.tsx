import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { contactStateOf, type ContactState } from '../contact-state';
import { ContactStateBadge } from '../contact-state-badge';

const STATES: ContactState[] = ['consent', 'softOptIn', 'toConfirm', 'serviceOnly', 'unsubscribed', 'undeliverable', 'noContact'];

describe('contactStateOf: the e-mail state of a profile or of a contact', () => {
  it.each([
    ['a confirmed consent', { hasAddress: true, basis: 'Consent', reachable: true }, 'consent'],
    ['a soft opt-in that may receive marketing', { hasAddress: true, basis: 'SoftOptIn', reachable: true }, 'softOptIn'],
    ['a consent that is not confirmed yet', { hasAddress: true, basis: 'Consent', reachable: false }, 'toConfirm'],
    ['a service-only address', { hasAddress: true, basis: 'ServiceOnly', reachable: false }, 'serviceOnly'],
    ['a soft opt-in of a direct booking not confirmed yet', { hasAddress: true, basis: 'SoftOptIn', reachable: false }, 'toConfirm'],
    ['a soft opt-in the guest withdrew', { hasAddress: true, basis: 'SoftOptIn', reachable: false, suppressed: true }, 'unsubscribed'],
    ['an address with no basis at all', { hasAddress: true, basis: 'None', reachable: false }, 'noContact'],
    ['no address', { hasAddress: false, basis: 'None', reachable: false }, 'noContact'],
    ['a contact that opted out', { hasAddress: true, basis: 'Consent', reachable: false, suppressed: true }, 'unsubscribed'],
    ['a contact whose e-mails bounced or were reported as spam', { hasAddress: true, basis: 'SoftOptIn', reachable: false, suppressed: true, undeliverable: true }, 'undeliverable'],
    ['an undeliverable flag without a suppression', { hasAddress: true, basis: 'Consent', reachable: true, undeliverable: true }, 'consent'],
    ['the forward address of a channel', { hasAddress: true, basis: 'ServiceOnly', reachable: false, otaForward: true }, 'serviceOnly'],
  ] as const)('%s', (_name, facts, expected) => {
    expect(contactStateOf(facts)).toBe(expected);
  });

  it('contactStateOf_AGuestWhoOptedOut_IsNeverReachableWhateverTheBasis', () => {
    expect(contactStateOf({ hasAddress: true, basis: 'Consent', reachable: true, suppressed: true })).toBe('unsubscribed');
  });
});

describe('ContactStateBadge', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it.each(['it', 'en'])('says every state with a word and a tooltip in plain words (%s)', async (language) => {
    await i18n.changeLanguage(language);
    for (const state of STATES) {
      const { unmount } = render(
        <I18nextProvider i18n={i18n}>
          <ContactStateBadge state={state} />
        </I18nextProvider>,
      );

      const badge = screen.getByTestId('contact-state-badge');
      expect(badge).toHaveAttribute('data-state', state);
      expect(badge.textContent).toBeTruthy();
      expect(badge.textContent).not.toMatch(/^crm\./);
      expect(badge.getAttribute('title')).toBeTruthy();
      expect(badge.getAttribute('title')).not.toMatch(/^crm\./);
      expect(badge.getAttribute('title')!.length).toBeGreaterThan(40);
      unmount();
    }
  });

  it('shows the words of the state in the language of the app', async () => {
    render(
      <I18nextProvider i18n={i18n}>
        <ContactStateBadge state="toConfirm" />
      </I18nextProvider>,
    );
    expect(screen.getByText("Deve confermare l'e-mail")).toBeInTheDocument();

    await i18n.changeLanguage('en');
    expect(await screen.findByText('Must confirm the e-mail')).toBeInTheDocument();
  });

  it('says a soft opt-in is a confirmed direct customer, unless the soft opt-in of the stay is on', () => {
    const { unmount } = render(
      <I18nextProvider i18n={i18n}>
        <ContactStateBadge state="softOptIn" />
      </I18nextProvider>,
    );
    expect(screen.getByText('Cliente diretto, confermato')).toBeInTheDocument();
    expect(screen.getByTestId('contact-state-badge').getAttribute('title')).toContain("ha confermato l'indirizzo");
    unmount();

    render(
      <I18nextProvider i18n={i18n}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, checkInSoftOptIn: true }, isLoading: false }}>
          <ContactStateBadge state="softOptIn" />
        </FeatureFlagsContext.Provider>
      </I18nextProvider>,
    );
    expect(screen.getByText('Cliente diretto')).toBeInTheDocument();
    expect(screen.getByTestId('contact-state-badge').getAttribute('title')).toContain('non si è opposto');
  });
});
