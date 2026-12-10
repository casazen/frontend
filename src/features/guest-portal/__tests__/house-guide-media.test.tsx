import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { HouseGuideSections } from '../house-guide';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

it('shows images and playable videos in their own sections even when a section contains only media', () => {
  render(<HouseGuideSections mediaPath="/public/welcome/demo/guide/media" guide={{
    arrival: 'Ingresso dal cortile',
    content: {
      sections: [{ id: 'kitchen', title: 'Piastre elettriche', text: null }],
      media: [
        { id: 'photo', section: 'arrival', name: 'Cortile.jpg', contentType: 'image/jpeg' },
        { id: 'video', section: 'kitchen', name: 'Accensione.mp4', contentType: 'video/mp4' },
      ],
    },
  }} />);
  expect(screen.getByRole('img', { name: 'Cortile.jpg' }).getAttribute('src')).toMatch(/guide\/media\/photo$/);
  const video = screen.getByLabelText('Accensione.mp4');
  expect(video.closest('details')).toHaveTextContent('Piastre elettriche');
  expect(video).toHaveAttribute('controls');
  expect(video.getAttribute('src')).toMatch(/guide\/media\/video$/);
});
