import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BrandLogo } from '../brand-logo';
import { Monogram } from '../monogram';

describe('BrandLogo', () => {
  afterEach(() => {
    cleanup();
  });

  it('BrandLogo_KnownPortal_ShowsOurCopyOfItsLogoWithItsNameForScreenReaders', () => {
    const { container } = render(<BrandLogo brand="BookingCom" label="Booking.com" />);

    expect(container.querySelector('img')).toHaveAttribute('src', '/integrations/ota/booking-com.svg');
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(screen.getByText('Booking.com')).toHaveClass('sr-only');
  });

  it('BrandLogo_LogoOfTheData_IsTriedFirstAndOursTakesOverWhenItDoesNotLoad', () => {
    const { container } = render(<BrandLogo brand="Airbnb" src="https://cdn.example.com/airbnb.png" alt="Logo di Airbnb" variant="tile" />);
    const picture = () => container.querySelector('img')!;

    expect(picture()).toHaveAttribute('src', 'https://cdn.example.com/airbnb.png');
    fireEvent.error(picture());

    expect(picture()).toHaveAttribute('src', '/integrations/ota/airbnb.svg');
    expect(screen.getByRole('img', { name: 'Logo di Airbnb' })).toBeInTheDocument();
  });

  it('BrandLogo_NoLogoOrNoneThatLoads_ShowsTheFallback', () => {
    render(<BrandLogo brand="Sito diretto" fallback={<span>Sito diretto</span>} />);
    expect(screen.getByText('Sito diretto')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
    cleanup();

    const { container } = render(<BrandLogo brand="Vrbo" fallback={<span>Vrbo</span>} />);
    fireEvent.error(container.querySelector('img')!);
    expect(screen.getByText('Vrbo')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });

  it('BrandLogo_LogoDrawnForADarkBackground_SitsOnTheInkOfTheBrand', () => {
    const { container } = render(<BrandLogo brand="Outlook" />);

    expect(container.querySelector('[data-brand-logo]')).toHaveClass('bg-[var(--ink-700)]');
    expect(container.querySelector('[data-brand-logo]')).not.toHaveClass('bg-white');
  });
});

describe('Monogram', () => {
  afterEach(() => {
    cleanup();
  });

  it('Monogram_SameName_HasTheSameInitialsAndColourEveryTime', () => {
    render(
      <>
        <Monogram name="Pulizie Rossi Srl" />
        <Monogram name="  pulizie rossi srl " />
      </>,
    );
    const [first, second] = document.querySelectorAll('[data-monogram]');

    expect(first).toHaveTextContent('PR');
    expect(first).toHaveAttribute('aria-hidden', 'true');
    expect(second.className).toBe(first.className);
  });
});
