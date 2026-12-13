import { fireEvent, render, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import { HomeHero } from '../components/home-hero';
import { createSiteI18n } from '../site-i18n';

describe('HomeHero module previews', () => {
  it.each(['it', 'en'] as const)('opens the selected details from both the map and the list in %s', lng => {
    const i18n = createSiteI18n(lng);
    const { container } = render(<I18nextProvider i18n={i18n}><HomeHero /></I18nextProvider>);
    const dialog = container.querySelector('dialog')!;
    dialog.showModal = vi.fn(() => dialog.setAttribute('open', ''));
    dialog.close = vi.fn(() => {
      dialog.removeAttribute('open');
      fireEvent(dialog, new Event('close'));
    });

    for (const [region, id] of [['.cz-module-map', 'channels'], ['.cz-modules', 'booking'], ['.cz-module-map', 'ai']] as const) {
      const link = container.querySelector(`${region} a[href="/funzionalita#${id}"]`)!;
      expect(fireEvent.click(link)).toBe(false);
      expect(dialog.open).toBe(true);
      expect(within(dialog).getByRole('heading').textContent).toBe(i18n.t(`site.modules.${id}.name`));
      expect(within(dialog).getByRole('link').getAttribute('href')).toBe(id === 'ai' ? '/pms-ai' : '#prezzi');
      fireEvent.click(within(dialog).getByRole('button'));
      expect(dialog.open).toBe(false);
    }
    expect(dialog.showModal).toHaveBeenCalledTimes(3);
  });
});
