import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { BrandHeader } from '../brand-header';

function renderHeader(path = '/') {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <BrandHeader />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('BrandHeader', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cleanup();
  });

  it.each(['/search', '/search/?where=Como'])('keeps %s focused on travellers', (path) => {
    renderHeader(path);

    expect(screen.getByRole('link', { name: i18n.t('site.nav.home') })).toHaveAttribute('href', '/search');
    expect(screen.getByRole('link', { name: 'Cerca casa' })).toHaveAttribute('aria-current', 'location');
    expect(screen.getByRole('link', { name: 'Gestionale' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'Guide', hidden: true })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Prezzi', hidden: true })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Accedi', hidden: true })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Prova la demo', hidden: true })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: i18n.t('site.reach.nav.switchLanguageLabel') })).toBeVisible();
  });

  it.each(['/p/affitti-brevi', '/p/affitti-brevi/lombardia/como', '/p/tassa-soggiorno/como'])(
    'uses the management navigation for the host guide at %s',
    (path) => {
      renderHeader(path);

      expect(screen.getByRole('link', { name: i18n.t('site.nav.home') })).toHaveAttribute('href', '/');
      expect(screen.getByRole('link', { name: 'Cerca casa' })).toHaveAttribute('href', '/search');
      expect(screen.getByRole('link', { name: 'Gestionale' })).toHaveAttribute('aria-current', 'location');
      expect(screen.getByRole('link', { name: 'Guide', hidden: true })).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('link', { name: 'Guide', hidden: true })).toHaveAttribute('href', '/p/affitti-brevi');
      expect(screen.getByRole('link', { name: 'Prezzi', hidden: true })).toHaveAttribute('href', '/#prezzi');
    },
  );

  it('BrandHeader_PreviewOrLocalBuild_OffersTheWayInToTheApp', () => {
    vi.stubEnv('VITE_PUBLIC_SITE_URL', '');

    renderHeader();

    expect(screen.getByRole('link', { name: i18n.t('site.nav.login'), hidden: true })).toHaveAttribute('href', '/login');
  });

  it('BrandHeader_ProductionBuild_HasNoWayInToTheAppButKeepsTheSearch', () => {
    vi.stubEnv('VITE_PUBLIC_SITE_URL', 'https://www.example.test');

    renderHeader();

    expect(screen.queryByRole('link', { name: i18n.t('site.nav.login'), hidden: true })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: i18n.t('site.reach.nav.search') })).toHaveAttribute('href', '/search');
  });
});
