import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { PublicPropertyDetailDto } from '@/types';
import { PropertyLocation } from '../property-location';

const property = { id: 'p1', name: 'Lario Suite', city: 'Como', latitude: 45.82, longitude: 9.06 } as PublicPropertyDetailDto;

describe('PropertyLocation', () => {
  afterEach(cleanup);

  it.each([
    [' Via Test & Sole, 8 ', 'Via Test & Sole, 8, Como', '17'],
    [undefined, 'Como', '13'],
    ['  ', 'Como', '13'],
  ])('shows the embedded map immediately for %s without a link or toggle', (mapAddress, query, zoom) => {
    render(<PropertyLocation property={{ ...property, mapAddress }} />);
    const src = new URL(screen.getByTitle('Google Maps · Lario Suite').getAttribute('src')!);
    expect(src.origin).toBe('https://www.google.com');
    expect(src.searchParams.get('output')).toBe('embed');
    expect(src.searchParams.get('q')).toBe(query);
    expect(src.searchParams.get('z')).toBe(zoom);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('uses the municipality without coordinates', () => {
    render(<PropertyLocation property={{ ...property, latitude: 0, longitude: 0 }} />);
    expect(screen.getByTitle('Google Maps · Lario Suite')).toHaveAttribute('src', expect.stringContaining('q=Como'));
  });

  it('shows no empty frame when the location is unknown', () => {
    render(<PropertyLocation property={{ ...property, city: ' ', latitude: 0, longitude: 0 }} />);
    expect(screen.queryByTestId('property-location')).toBeNull();
  });
});
