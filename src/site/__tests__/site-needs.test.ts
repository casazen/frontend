import { describe, expect, it } from 'vitest';
import { interpretNeeds } from '../site-needs';

describe('interpretNeeds', () => {
  it.each([
    'Gestisco 5 immobili e 30 soggiorni al mese. Voglio automatizzare i messaggi e spendo 240 € al mese di software.',
    'I manage 5 properties and 30 stays a month. I want to automate messages and spend €240 a month on software.',
  ])('recognizes the calculator example in either language: %s', text => {
    expect(interpretNeeds(text)).toStrictEqual({ properties: 5, bookings: 30, tools: 240, modules: ['ai'], owners: false });
  });

  it.each([
    '12 unità, 45 prenotazioni mensili. Il gestionale costa 85 €/mese. Risparmio 12 minuti per soggiorno a 24 euro all’ora.',
    '12 rentals, 45 monthly bookings. Software costs €85/month. I save 12 minutes per stay at €24/hour.',
  ])('extracts monthly quantities separately from hourly and per-stay amounts: %s', text => {
    expect(interpretNeeds(text)).toMatchObject({ properties: 12, bookings: 45, tools: 85, minutes: 12, hourly: 24 });
  });

  it.each([
    'Airbnb e Booking.com, sito per prenotazioni dirette, pulizie automatiche e rendiconti ai proprietari.',
    'Website bookings, Airbnb, automatic cleaning and owner statements.',
  ])('finds several needs without repeating a module: %s', text => {
    const result = interpretNeeds(text);
    expect(result.owners).toBe(true);
    expect(result.modules.sort()).toEqual(['ai', 'booking', 'channels', 'operations']);
  });

  it('distinguishes commercial modules and recognizes an explicit agency mandate', () => {
    const result = interpretNeeds('Per conto terzi. Alloggiati Web, verifica documenti, fatture elettroniche, prezzi dinamici, CRM.');
    expect(result.owners).toBe(true);
    expect(result.modules.sort()).toEqual(['compliance', 'crm', 'fiscal', 'identification', 'revenue', 'sdi']);
  });

  it('recognizes shortened expressions and new requests after a negative', () => {
    expect(interpretNeeds('Non uso il CRM e vorrei sincronizzare le disponibilità. AI per le pulizie, 15min per ogni soggiorno. Pago 60 € di software al mese.'))
      .toStrictEqual({ modules: ['ai', 'channels', 'operations'], owners: false, minutes: 15, tools: 60 });
  });

  it.each([
    'Niente CRM, senza AI. Voglio solo manutenzione, non gestisco case per conto terzi.',
    'No AI or CRM, just maintenance. I don’t manage properties for other owners.',
  ])('ignores simple negations: %s', text => {
    expect(interpretNeeds(text)).toStrictEqual({ modules: ['operations'], owners: false });
  });

  it.each([
    'Sono proprietario. Ho 3 dipendenti, 60 prenotazioni annuali e spendo 240 € al mese per la luce.',
    'I own my home. I spend 15 minutes per stay, have 90 bookings per year and pay €80 a year for software.',
    'Budget di 240 € al mese per il software. Spendo 20 minuti a prenotazione.',
    'Spendo 80 €/mese di energia e 100 € di software all’anno. Gestisco 2 o 3 immobili.',
    'Sono proprietario. Scrivo ai miei ospiti per ogni soggiorno.',
    '3,5 immobili, -5 prenotazioni al mese. Valore 33.25 €/ora. Risparmio 10–20 minuti a soggiorno.',
    'Due alternative: 2 case oppure 5 appartamenti.',
    'x'.repeat(400) + ' 20 case su Airbnb',
    '',
  ])('avoids inferring missing or ambiguous values: %s', text => {
    expect(interpretNeeds(text)).toStrictEqual({ modules: [], owners: false });
  });

  it('accepts explicit zeros and repeated identical values', () => {
    expect(interpretNeeds('1 alloggio. 1 immobile. 0 soggiorni al mese e 0 €/mese per il gestionale.'))
      .toStrictEqual({ properties: 1, bookings: 0, tools: 0, modules: [], owners: false });
  });
});
