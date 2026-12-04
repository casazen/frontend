import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { ServiceThumb } from '../service-thumb';

describe('ServiceThumb', () => {
  it('ServiceThumb_WithAPhoto_ShowsTheCover', () => {
    const { container } = render(<ServiceThumb service={{ category: 'cleaning', photoUrls: ['/uploads/old.jpg', 'https://cdn.example/a.jpg'] }} />);

    expect(container.querySelector('img')).toHaveAttribute('src', 'https://cdn.example/a.jpg');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('ServiceThumb_WithoutAPhoto_ShowsTheIconOfTheCategory', () => {
    const { container } = render(<ServiceThumb service={{ category: 'gardening', photoUrls: [] }} />);

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg.lucide-leaf')).not.toBeNull();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('ServiceThumb_PhotoThatDoesNotLoad_FallsBackToTheIconOfTheCategory', () => {
    const { container } = render(<ServiceThumb service={{ category: 'cleaning', photoUrls: ['https://cdn.example/broken.jpg'] }} />);

    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg.lucide-sparkles')).not.toBeNull();
  });

  it('ServiceThumb_UnknownCategory_ShowsTheGenericTag', () => {
    const { container } = render(<ServiceThumb service={{ category: 'something-new', photoUrls: [] }} />);

    expect(container.querySelector('svg.lucide-tag')).not.toBeNull();
  });
});
