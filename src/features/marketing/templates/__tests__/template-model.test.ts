import { describe, expect, it } from 'vitest';
import itTexts from '@/i18n/locales/marketing-templates.it.json';
import enTexts from '@/i18n/locales/marketing-templates.en.json';
import { goalOfTemplate, inputsToAsk, missingInputs, orderTemplates, templatesOfGoal, unknownVariables } from '../template-model';
import { comeback, localEvent, orgTemplate, template } from './fixtures';

const keysOf = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object' ? Object.entries(value).flatMap(([key, inner]) => keysOf(inner, `${prefix}${key}.`)) : [prefix.slice(0, -1)];

describe('template model', () => {
  it('puts the templates of the goal first, then the ones in season, then the rest as listed', () => {
    const summer = template({ key: 'summer', months: [6, 7] });
    const ordered = orderTemplates([summer, orgTemplate, template(), comeback], templatesOfGoal('comeback'), 10);
    expect(ordered.map((item) => item.key)).toEqual(['comeback-discount', 'autumn', 'summer', 'org-7']);
  });

  it('maps a template back to the goal that suggests it, and any other one to a custom campaign', () => {
    expect(goalOfTemplate(comeback)).toBe('comeback');
    expect(goalOfTemplate(localEvent)).toBe('event');
    expect(goalOfTemplate(template())).toBe('custom');
  });

  it('does not ask for the event when one was chosen, and asks for every empty input otherwise', () => {
    const event = { name: 'Sagra', date: '2026-10-18', source: 'https://example.com', description: '' };
    expect(inputsToAsk(localEvent, event)).toEqual([]);
    expect(inputsToAsk(localEvent, null)).toEqual(['event_name', 'event_date']);
    expect(missingInputs(comeback, null, { discount: '10%', offer_period: '  ' })).toEqual(['offer_period']);
  });

  it('finds the fields the server does not know', () => {
    expect(unknownVariables('Ciao {{ property_name }} e {{guest_name}} e {{discount}}')).toEqual(['guest_name']);
  });

  it('has the same keys in Italian and English', () => {
    expect(keysOf(enTexts).sort()).toEqual(keysOf(itTexts).sort());
  });
});
