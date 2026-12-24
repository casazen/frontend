import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { useApeAutoRead, useReadApeIdentification, useUpdateApeIdentification } from '@/queries/use-properties';
import type { PropertyDocumentDto } from '@/types';
import { ApeIdentificationForm } from '../ape-identification-form';

vi.mock('@/queries/use-properties', () => ({ useApeAutoRead: vi.fn(), useReadApeIdentification: vi.fn(), useUpdateApeIdentification: vi.fn() }));

const stored = { id: 'd1', propertyId: 'p1', apeCode: 'TEST-APE-0458', apeEnergyClass: 'C' } as PropertyDocumentDto;
const save = vi.fn().mockResolvedValue(stored);

function readAgain(found: Pick<PropertyDocumentDto, 'apeReadCode' | 'apeReadEnergyClass'>) {
  const mutate = vi.fn((_: unknown, options: { onSuccess: (document: PropertyDocumentDto) => void }) => options.onSuccess({ ...stored, ...found }));
  vi.mocked(useReadApeIdentification).mockReturnValue({ mutate, isPending: false, isSuccess: false } as never);
  render(<ApeIdentificationForm propertyId="p1" document={stored} look="card" />);
  fireEvent.click(screen.getByRole('button', { name: /Leggi dall.APE/ }));
}

describe('ApeIdentificationForm: the certificate is read again when code and class are already there', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    vi.mocked(useApeAutoRead).mockReturnValue({ isFetching: false, isSuccess: false } as never);
    vi.mocked(useUpdateApeIdentification).mockReturnValue({ mutateAsync: save, isPending: false } as never);
  });

  it('sameValues_AreConfirmed', () => {
    readAgain({ apeReadCode: 'TEST-APE-0458', apeReadEnergyClass: 'C' });
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('property.ape.readSame'));
    expect(save).not.toHaveBeenCalled();
  });

  it('nothingRead_IsSaid_AndTheStoredValuesStay', () => {
    readAgain({ apeReadCode: null, apeReadEnergyClass: null });
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('property.ape.readNothing'));
    expect(screen.getByText('TEST-APE-0458')).toBeInTheDocument();
  });

  it('differentValues_AreProposed_AndSavedOnlyByTheHost', () => {
    readAgain({ apeReadCode: 'TEST-APE-0459', apeReadEnergyClass: null });
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('property.ape.readDifferent'));
    expect(screen.getByLabelText(i18n.t('property.documents.apeCode'))).toHaveValue('TEST-APE-0459');
    expect(screen.getByLabelText(i18n.t('property.documents.apeEnergyClass'))).toHaveValue('C');
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('property.documents.apeIdentificationSave') }));
    expect(save).toHaveBeenCalledWith({ propertyId: 'p1', docId: 'd1', data: { code: 'TEST-APE-0459', energyClass: 'C' } });
  });
});
