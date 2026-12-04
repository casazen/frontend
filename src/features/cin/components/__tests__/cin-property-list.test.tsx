import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { CinComplianceItem } from '@/types/cin.types';
import { CinPropertyList } from '../cin-property-list';

const WITH_PHOTO: CinComplianceItem = { propertyId: 'p-1', propertyName: 'Casa Mare', cinCode: null, cinStatus: 'missing', city: 'Bari' };
const WITHOUT_PHOTO: CinComplianceItem = { propertyId: 'p-2', propertyName: 'Casa Monte', cinCode: 'IT072006C2ABC123', cinStatus: 'valid', city: 'Bari' };

describe('CinPropertyList', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('CinPropertyList_EachRow_HasTheCoverOfItsPropertyOrTheIconOfAHouse', () => {
    render(
      <MemoryRouter>
        <CinPropertyList items={[WITH_PHOTO, WITHOUT_PHOTO]} canWrite propertyPhotos={new Map([['p-1', ['https://media.example.com/casa-mare.jpg']]])} />
      </MemoryRouter>,
    );

    const withPhoto = screen.getByTestId('cin-row-p-1');
    expect(withPhoto.querySelector('img')).toHaveAttribute('src', 'https://media.example.com/casa-mare.jpg');
    expect(withPhoto.querySelector('img')).toHaveAttribute('alt', '');
    const withoutPhoto = screen.getByTestId('cin-row-p-2');
    expect(withoutPhoto.querySelector('img')).toBeNull();
    expect(withoutPhoto.querySelector('svg')).not.toBeNull();
  });
});
