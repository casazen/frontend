import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ServiceCover } from '../service-cover';

it('marks only usable supplier photos for the compact mobile catalogue', () => {
  const { container, rerender } = render(<ServiceCover name="Tour" />);
  const photo = () => container.querySelector('[data-service-photo]');
  expect(photo()).toBeNull();
  rerender(<ServiceCover name="Tour" photo="/uploads/missing.jpg" />);
  expect(photo()).toBeNull();
  rerender(<ServiceCover name="Tour" photo="https://example.test/tour.jpg" />);
  expect(photo()).toHaveAttribute('src', 'https://example.test/tour.jpg');
  fireEvent.error(photo()!);
  expect(photo()).toBeNull();
  rerender(<ServiceCover name="Tour" photo="https://example.test/new.jpg" />);
  expect(photo()).toHaveAttribute('src', 'https://example.test/new.jpg');
});
