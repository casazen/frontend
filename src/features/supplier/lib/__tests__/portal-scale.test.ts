import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SUPPLIER_SCALE_ATTRIBUTE, useSupplierPortalScale } from '../portal-scale';

describe('useSupplierPortalScale', () => {
  afterEach(cleanup);

  it('useSupplierPortalScale_Enabled_MarksTheDocumentUntilThePageLeaves', () => {
    const { unmount } = renderHook(() => useSupplierPortalScale(true));

    expect(document.documentElement.getAttribute(SUPPLIER_SCALE_ATTRIBUTE)).toBe('app');
    unmount();
    expect(document.documentElement.hasAttribute(SUPPLIER_SCALE_ATTRIBUTE)).toBe(false);
  });

  it('useSupplierPortalScale_Disabled_LeavesTheDocumentAsItIs', () => {
    renderHook(() => useSupplierPortalScale(false));

    expect(document.documentElement.hasAttribute(SUPPLIER_SCALE_ATTRIBUTE)).toBe(false);
  });
});
