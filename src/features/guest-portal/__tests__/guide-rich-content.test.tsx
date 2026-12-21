import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GuideRichContent } from '../guide-rich-content';
import { mediaKind, sectionLayout, videoEmbed } from '../guide-layout';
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
    expect(container.querySelector('iframe')).toHaveAttribute('referrerpolicy', 'strict-origin');
    expect(videoEmbed('https://www.youtube.com.example.org/watch?v=abcdefghijk')).toBeUndefined();
  });

  it('plays a video whose address is linked on its own line and keeps other links as links', () => {
    const youtube = 'https://www.youtube.com/watch?v=abcdefghijk';
    const file = 'https://cdn.example.com/tour.mp4';
    const share = 'https://contoso-my.sharepoint.com/:v:/r/personal/host_example_com/Documents/Tour.mp4?csf=1&web=1';
    const text = ['Ecco il video', youtube, file, share, `Guarda ${file}`].join('\n');
    const { container } = render(<GuideRichContent text={text} media={[]} fileUrl={id => id} label="Zona" blocks={[
      { type: 'paragraph', runs: [{ size: 13 }] },
      { type: 'paragraph', runs: [{ size: youtube.length, href: youtube }] },
      { type: 'paragraph', runs: [{ size: file.length }] },
      { type: 'paragraph', runs: [{ size: share.length, href: share }] },
      { type: 'paragraph', runs: [{ size: 7 }, { size: file.length, href: file }] },
    ]} />);
    expect(container.querySelector('iframe')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/abcdefghijk');
    expect(container.querySelector('video')).toHaveAttribute('src', file);
    expect(container.querySelectorAll('video')).toHaveLength(1);
    expect(screen.getByRole('link', { name: share })).toHaveAttribute('href', share);
    expect(screen.getByRole('link', { name: file })).toHaveAttribute('href', file);
    expect(mediaKind(share)).toBeUndefined();
  });

  it('preserves translated prose and keeps the existing media between its paragraphs', () => {
    const layout = sectionLayout('Where to park\nOpening the garage', [
      { type: 'heading2', runs: [{ size: 10 }, { src: img, kind: 'image' }] }, { type: 'paragraph', runs: [{ size: 6 }] },
    ], []);
    expect(layout[0].runs.map(run => run.text || run.src)).toEqual(['Where to park', img]);
    expect(layout[1].runs[0].text).toBe('Opening the garage');
  });
});
