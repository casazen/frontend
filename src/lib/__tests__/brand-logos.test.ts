import { describe, expect, it } from 'vitest';
import { brandLogoFor } from '../brand-logos';
import { monogramTone } from '../monogram';

describe('brandLogoFor', () => {
  it.each([
    ['Airbnb', '/integrations/ota/airbnb.svg'],
    ['BookingCom', '/integrations/ota/booking-com.svg'],
    ['BOOKING_COM', '/integrations/ota/booking-com.svg'],
    ['Booking', '/integrations/ota/booking-com.svg'],
    ['booking.com', '/integrations/ota/booking-com.svg'],
    ['TripAdvisor', '/integrations/metasearch/tripadvisor.webp'],
    ['Apple', '/integrations/software/icloud.webp'],
    ['Stripe', '/integrations/payments/stripe.webp'],
  ])('brandLogoFor_%s_IsTheFileOnOurHost', (name, src) => {
    expect(brandLogoFor(name)?.src).toBe(src);
  });

  it.each([null, undefined, '', 'Manuale', 'Sito diretto', 'Google Calendar'])('brandLogoFor_%j_HasNoLogo', (name) => {
    expect(brandLogoFor(name)).toBeNull();
  });

  it('brandLogoFor_AnyLogo_IsAFileOfThisSiteAndNeverAThirdPartyAddress', () => {
    for (const name of ['Airbnb', 'Expedia', 'Agoda', 'Vrbo', 'Holidu', 'HomeToGo', 'Outlook', 'PayPal']) {
      expect(brandLogoFor(name)?.src).toMatch(/^\/integrations\/[a-z-]+\/[a-z0-9-]+\.(svg|webp)$/);
    }
  });
});

describe('monogramTone', () => {
  it('monogramTone_DifferentNames_DoNotAllShareOneColour', () => {
    const tones = new Set(['Pulizie Rossi', 'Idraulica Bianchi', 'Elettrica Verdi', 'Giardini Neri', 'Lavanderia Blu', 'Casa Gialla'].map(monogramTone));
    expect(tones.size).toBeGreaterThan(2);
  });
});
