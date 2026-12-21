import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { ServiceThumb } from '../service-thumb';

describe('ServiceThumb', () => {
  it('ServiceThumb_WithAPhoto_ShowsTheCover', () => {
    const { container } = render(<ServiceThumb service={{ category: 'cleaning', photoUrls: ['/uploads/old.jpg', 'https://cdn.example/a.jpg'] }} />);

    expect(container.querySelector('img')).toHaveAttribute('src', 'https://cdn.example/a.jpg');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('ServiceThumb_WithoutAPhoto_ShowsDefaultCover', () => {
    const { container } = render(<ServiceThumb service={{ category: 'gardening', photoUrls: [] }} />);

    expect(container.querySelector('img')).toHaveAttribute('src', '/service-covers/bedroom.jpg');
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('ServiceThumb_PhotoThatDoesNotLoad_FallsBackToDefaultCover', () => {
    const { container } = render(<ServiceThumb service={{ category: 'cleaning', photoUrls: ['https://cdn.example/broken.jpg'] }} />);

    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toHaveAttribute('src', '/service-covers/bedroom.jpg');
  });

  it('ServiceThumb_UnknownCategory_ShowsDefaultCover', () => {
    const { container } = render(<ServiceThumb service={{ category: 'something-new', photoUrls: [] }} />);

    expect(container.querySelector('img')).toHaveAttribute('src', '/service-covers/bedroom.jpg');
  });
});
