import { createElement } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from '@/i18n/config';
import { expectNoAxeViolations } from '@/test/axe';
import { DocumentReadStep } from '../components/document-read-step';
import { isPhone, phoneHandoffUrl } from '../lib/phone-handoff';

vi.mock('@/lib/qr-print-sheet', () => ({
  useQrDataUrl: (url: string) => (url === '' ? null : `data:image/png;qr,${encodeURIComponent(url)}`),
}));

vi.mock('../components/document-camera-guide', () => ({
  DocumentCameraGuide: () => createElement('div', { 'data-testid': 'checkin-identity-camera' }),
}));

function device(coarse: boolean, width: number, height: number) {
  return {
    matchMedia: (query: string) => ({ matches: coarse && query === '(pointer: coarse)' }) as MediaQueryList,
    screen: { width, height } as Screen,
  };
}

function renderStep() {
  return render(
    <div className="@container">
      <DocumentReadStep reading={false} review={null} onConfirm={vi.fn()} onReject={vi.fn()} message={null} readCount={0}
        onPhoto={vi.fn(async () => true)} onManual={vi.fn()} onContinue={vi.fn()} />
    </div>,
  );
}

const sharedMatchMedia = window.matchMedia;

function pretendToBeAPhone() {
  window.matchMedia = ((query: string) => ({
    matches: query === '(pointer: coarse)', media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  Object.defineProperty(window.screen, 'width', { value: 390, configurable: true });
  Object.defineProperty(window.screen, 'height', { value: 844, configurable: true });
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

afterEach(() => {
  cleanup();
  window.matchMedia = sharedMatchMedia;
  Reflect.deleteProperty(window.screen, 'width');
  Reflect.deleteProperty(window.screen, 'height');
  window.history.replaceState(null, '', '/');
});

describe('isPhone', () => {
  it.each([
    ['a phone held upright', true, 390, 844, true],
    ['a phone held sideways', true, 844, 390, true],
    ['a tablet', true, 820, 1180, false],
    ['a computer', false, 1920, 1080, false],
    ['a computer with a small screen', false, 500, 900, false],
  ])('isPhone_%s_Is%s', (_name, coarse, width, height, expected) => {
    expect(isPhone(device(coarse, width, height))).toBe(expected);
  });
});

describe('phoneHandoffUrl', () => {
  it('phoneHandoffUrl_PortalCheckIn_KeepsThePageAndTheLanguage', () => {
    expect(phoneHandoffUrl('https://casazen.example/s/abc?page=checkin&lang=en')).toBe('https://casazen.example/s/abc?page=checkin&lang=en');
  });

  it('phoneHandoffUrl_StepPlaceAndPaymentReturn_StayOnThisDevice', () => {
    const url = phoneHandoffUrl('https://casazen.example/checkin/tok?resume=guests&payment_intent=pi_1&payment_intent_client_secret=sec&redirect_status=succeeded#guest-2');
    expect(url).toBe('https://casazen.example/checkin/tok');
  });
});

describe('DocumentReadStep on a device that is not a phone', () => {
  it('documentStep_OnAComputer_ShowsTheCodeOfThisCheckIn', async () => {
    window.history.replaceState(null, '', '/s/abc?page=checkin&resume=guests');
    const { container } = renderStep();

    const panel = screen.getByTestId('checkin-continue-on-phone');
    expect(panel).toHaveTextContent(i18n.t('checkin.continueOnPhone.title'));
    expect(panel).toHaveTextContent(i18n.t('checkin.continueOnPhone.note'));
    const code = screen.getByRole('img', { name: i18n.t('checkin.continueOnPhone.qrAlt') });
    expect(code).toHaveAttribute('src', `data:image/png;qr,${encodeURIComponent(`${window.location.origin}/s/abc?page=checkin`)}`);
    await expectNoAxeViolations(container);
  });

  it('documentStep_DocumentChosen_HidesTheCode', () => {
    renderStep();

    fireEvent.click(screen.getByTestId('checkin-scan-type-Passport'));

    expect(screen.queryByTestId('checkin-continue-on-phone')).toBeNull();
    expect(screen.getByTestId('checkin-identity-camera')).toBeInTheDocument();
  });

  it('documentStep_OnAPhone_ShowsNoCode', () => {
    pretendToBeAPhone();
    renderStep();

    expect(screen.getByTestId('checkin-scan-type-IdentityCard')).toBeInTheDocument();
    expect(screen.queryByTestId('checkin-continue-on-phone')).toBeNull();
  });
});
