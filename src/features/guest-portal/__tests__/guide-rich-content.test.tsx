import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GuideRichContent } from '../guide-rich-content';
import { sectionLayout, videoEmbed } from '../guide-layout';
import { HouseGuideSections } from '../house-guide';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
const img = 'https://cdn.example.com/map.png';
describe('inline house instructions', () => {
  it('shows formatted text, a photo and a video in document order', () => {
    const { container } = render(<GuideRichContent text={'PrimaDopo\nEntrare'} media={[]} fileUrl={id => id} label="Arrivo" blocks={[
      { type: 'heading3', runs: [{ size: 5, style: 1 }, { src: img, kind: 'image' }, { size: 4, style: 6 }] },
      { type: 'number', runs: [{ size: 7, href: 'https://example.com/' }, { src: 'https://cdn.example.com/door.mp4', kind: 'video' }] },
    ]} />);
    expect([...screen.getByRole('heading').children].map(el => el.tagName)).toEqual(['STRONG', 'IMG', 'U']);
    expect(container.querySelector('u em')).toHaveTextContent('Dopo');
    expect(container.querySelector('ol li a')).toHaveTextContent('Entrare');
    expect(container.querySelector('ol li video')).toHaveAttribute('controls');
  });

  it('keeps an external video-only section visible and embeds only recognized player URLs', () => {
    const { container } = render(<HouseGuideSections mediaPath="/media" guide={{ content: { sections: [], media: [],
      layout: { arrival: [{ type: 'paragraph', runs: [{ src: 'https://youtu.be/abcdefghijk', kind: 'video' }] }] } } }} />);
    expect(container.querySelector('iframe')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/abcdefghijk');
    expect(videoEmbed('https://www.youtube.com.example.org/watch?v=abcdefghijk')).toBeUndefined();
  });

  it('preserves translated prose and keeps the existing media between its paragraphs', () => {
    const layout = sectionLayout('Where to park\nOpening the garage', [
      { type: 'heading2', runs: [{ size: 10 }, { src: img, kind: 'image' }] }, { type: 'paragraph', runs: [{ size: 6 }] },
    ], []);
    expect(layout[0].runs.map(run => run.text || run.src)).toEqual(['Where to park', img]);
    expect(layout[1].runs[0].text).toBe('Opening the garage');
  });
});
