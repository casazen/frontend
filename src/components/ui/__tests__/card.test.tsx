import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CardContent, CardHeader, CardTitle } from '../card';

describe('Card spacing in the redesign', () => {
  it('CardParts_DefaultSpacing_AddRedesignValues', () => {
    render(
      <>
        <CardHeader data-testid="header" />
        <CardTitle>Titolo</CardTitle>
        <CardContent data-testid="content" />
      </>,
    );
    expect(screen.getByTestId('header')).toHaveClass('p-6', 'v2:px-5', 'v2:py-4');
    expect(screen.getByRole('heading', { name: 'Titolo' })).toHaveClass('text-xl', 'v2:text-base');
    expect(screen.getByTestId('content')).toHaveClass('v2:px-5', 'v2:pb-4');
  });

  it('CardParts_OwnSpacing_KeepTheCallerValues', () => {
    render(
      <>
        <CardHeader data-testid="header" className="pb-2" />
        <CardTitle className="text-lg">Titolo</CardTitle>
        <CardContent data-testid="content" className="p-0" />
        <CardContent data-testid="responsive" className="max-md:px-3" />
      </>,
    );
    expect(screen.getByTestId('header').className).not.toContain('v2:');
    expect(screen.getByRole('heading', { name: 'Titolo' }).className).not.toContain('v2:');
    expect(screen.getByTestId('content').className).not.toContain('v2:');
    expect(screen.getByTestId('responsive').className).not.toContain('v2:');
  });
});
