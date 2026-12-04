import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { MarketingCreative } from '@/api/marketing-studio.api';
import i18n from '@/i18n/config';
import { SocialPostPreview } from '../social-post-preview';

const creative = (change: Partial<MarketingCreative> = {}): MarketingCreative => ({
  headline: 'Vendemmia in Chianti',
  preheader: '',
  body: 'Tre notti tra i filari.',
  hashtags: ['Toscana'],
  callToAction: 'Prenota ora',
  mediaUrls: ['https://img.example/1.jpg', 'https://img.example/2.jpg'],
  html: null,
  ...change,
});

beforeEach(async () => {
  await i18n.changeLanguage('it');
});

describe('social post preview', () => {
  it('shows an Instagram post with the account handle, the photo carousel and the hashtags', () => {
    render(<SocialPostPreview platform="instagram" creative={creative()} accountName="Villa Sofia" />);
    const post = screen.getByTestId('social-preview-instagram');
    expect(within(post).getAllByText('villasofia')[0]).toBeVisible();
    expect(within(post).getByText('1/2')).toBeVisible();
    expect(within(post).getByText('#Toscana')).toBeVisible();
    fireEvent.click(within(post).getByRole('button', { name: 'Foto successiva' }));
    expect(within(post).getByText('2/2')).toBeVisible();
  });

  it('folds a long Instagram caption behind «altro» as the feed does', () => {
    render(<SocialPostPreview platform="instagram" creative={creative({ body: 'parola '.repeat(60) })} accountName="Villa Sofia" />);
    const more = screen.getByRole('button', { name: 'altro' });
    fireEvent.click(more);
    expect(screen.queryByRole('button', { name: 'altro' })).not.toBeInTheDocument();
    expect(screen.getByText('#Toscana')).toBeVisible();
  });

  it('tells the host that Instagram needs a photo', () => {
    render(<SocialPostPreview platform="instagram" creative={creative({ mediaUrls: [] })} accountName="Villa Sofia" />);
    expect(screen.getByText(/Instagram pubblica solo post con almeno una foto/)).toBeVisible();
  });

  it('lays out Facebook and LinkedIn posts with their own actions', () => {
    const { rerender } = render(<SocialPostPreview platform="facebook" creative={creative()} accountName="Villa Sofia" />);
    expect(within(screen.getByTestId('social-preview-facebook')).getByText('Villa Sofia')).toBeVisible();
    expect(screen.getByText('Mi piace')).toBeVisible();
    rerender(<SocialPostPreview platform="linkedin" creative={creative({ mediaUrls: [] })} accountName="Villa Sofia" />);
    expect(within(screen.getByTestId('social-preview-linkedin')).getByText('Consiglia')).toBeVisible();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
