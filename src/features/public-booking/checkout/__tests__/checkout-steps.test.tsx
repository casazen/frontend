import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { CheckoutSteps } from '@/features/public-booking/checkout/checkout-steps';
import type { CheckoutStep } from '@/features/public-booking/checkout/checkout-model';

function renderSteps(step: CheckoutStep, publicSiteTokens: boolean, onGo = vi.fn()) {
  render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, publicSiteTokens }, isLoading: false }}>
      <CheckoutSteps step={step} canGoBack request={false} onGo={onGo} />
    </FeatureFlagsContext.Provider>,
  );
  return onGo;
}

const labels = () =>
  within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('.co-steps__label')?.textContent);

describe('CheckoutSteps', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('it');
  });

  it('CheckoutSteps_FlagOff_ShowsTheThreeStepsOfToday', () => {
    renderSteps(2, false);

    expect(labels()).toEqual(['Il soggiorno', 'I tuoi dati', 'Pagamento']);
    expect(screen.getByText('Passo 2 di 3')).toBeInTheDocument();
    expect(screen.queryByTestId('checkout-step-4')).not.toBeInTheDocument();
  });

  it('CheckoutSteps_PublicSiteTokens_ShowsFourNamedStepsWithTheConfirmationStillToDo', () => {
    renderSteps(3, true);

    expect(labels()).toEqual(['Soggiorno', 'Ospiti', 'Pagamento', 'Conferma']);
    expect(screen.getByText('Passo 3 di 4')).toBeInTheDocument();
    expect(screen.getByTestId('checkout-step-3')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId('checkout-step-4').closest('li')).toHaveClass('is-todo');
    expect(screen.getByTestId('checkout-step-4').tagName).toBe('SPAN');
  });

  it('CheckoutSteps_PublicSiteTokens_GoesBackToAStepDone', () => {
    const onGo = renderSteps(3, true);

    fireEvent.click(screen.getByTestId('checkout-step-1'));

    expect(onGo).toHaveBeenCalledWith(1);
  });
});
