import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { StayChecklist } from '../stay-checklist';
import { StayHero, StayPhotoStrip } from '../stay-hero';

describe('StayChecklist', () => {
  it('CountsDoneItemsAndLinksOnlyOpenOnes', () => {
    render(<MemoryRouter><StayChecklist title="Before you go" progress={(done, total) => `${done} of ${total} done`} items={[
      { key: 'checkin', label: 'Check-in completed', state: 'done', href: '?page=checkin' },
      { key: 'extra', label: 'Pay the extra', hint: 'Before the deadline', state: 'urgent', href: '?page=extras&order=o1' },
      { key: 'guide', label: 'Read the guide', state: 'waiting' },
    ]} /></MemoryRouter>);

    expect(screen.getByText('1 of 3 done')).toBeInTheDocument();
    expect(within(screen.getByTestId('guest-checklist-checkin')).queryByRole('link')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('guest-checklist-extra')).getByRole('link')).toHaveAttribute('href', '/?page=extras&order=o1');
    expect(screen.getByTestId('guest-checklist-extra')).toHaveAttribute('data-state', 'urgent');
  });

  it('NothingToShow_RendersNothing', () => {
    const { container } = render(<MemoryRouter><StayChecklist title="t" progress={() => ''} items={[]} /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('StayHero', () => {
  it('UsesTheFirstPhotoAsBackgroundAndListsTheOthers', () => {
    const photos = ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/b.jpg'];
    render(<>
      <StayHero photo={photos[0]}><h1>Villa</h1></StayHero>
      <StayPhotoStrip photos={photos} label="Photos" photoLabel={(n) => `Photo ${n}`} />
    </>);

    expect(screen.getByTestId('guest-stay-hero')).toHaveAttribute('data-photo', 'true');
    expect(screen.getByRole('img', { name: 'Photo 2' })).toHaveAttribute('src', photos[1]);
    expect(screen.getByRole('region', { name: 'Photos' })).toBeInTheDocument();
  });

  it('OnePhoto_ShowsNoStrip', () => {
    render(<StayPhotoStrip photos={['https://cdn.example.com/a.jpg']} label="Photos" photoLabel={(n) => `Photo ${n}`} />);
    expect(screen.queryByRole('region', { name: 'Photos' })).not.toBeInTheDocument();
  });
});
