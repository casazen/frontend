import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlayOnView } from '../components/use-play-on-view';

type Entry = { target: Element; isIntersecting: boolean };

let notify: ((entries: Entry[]) => void) | null = null;
const observed: Element[] = [];

class FakeIntersectionObserver {
  constructor(callback: (entries: Entry[]) => void) {
    notify = callback;
  }

  observe(target: Element) {
    observed.push(target);
  }

  unobserve() {}

  disconnect() {}
}

function motion(allowed: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: allowed && query.includes('no-preference'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

function topAt(top: number) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
}

function Scene({ each }: { each?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  usePlayOnView(ref, each);
  return (
    <div ref={ref} data-testid="scene" data-play="">
      <p className="card" data-play="" />
      <p className="card" data-play="" />
    </div>
  );
}

const sharedMatchMedia = window.matchMedia;
const sharedObserver = globalThis.IntersectionObserver;

beforeEach(() => {
  notify = null;
  observed.length = 0;
  globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
});

afterEach(() => {
  window.matchMedia = sharedMatchMedia;
  globalThis.IntersectionObserver = sharedObserver;
  vi.restoreAllMocks();
});

describe('usePlayOnView', () => {
  it('mount_onScreen_keepsPlayingFromTheServerHtml', () => {
    motion(true);
    topAt(120);
    const { getByTestId } = render(<Scene />);

    expect(getByTestId('scene').getAttribute('data-play')).toBe('');
    expect(observed).toHaveLength(0);
  });

  it('mount_belowTheFold_waitsAndPlaysWhenItScrollsIn', () => {
    motion(true);
    topAt(1400);
    const { getByTestId } = render(<Scene />);
    const scene = getByTestId('scene');

    expect(scene.hasAttribute('data-play')).toBe(false);
    act(() => notify?.([{ target: scene, isIntersecting: true }]));
    expect(scene.getAttribute('data-play')).toBe('');
  });

  it('mount_withEach_waitsForEveryMatchingChildOnItsOwn', () => {
    motion(true);
    topAt(1400);
    const { getByTestId } = render(<Scene each=".card" />);
    const [first, second] = getByTestId('scene').querySelectorAll('.card');

    expect(getByTestId('scene').getAttribute('data-play')).toBe('');
    expect(observed).toEqual([first, second]);
    act(() => notify?.([{ target: first, isIntersecting: true }]));
    expect(first.hasAttribute('data-play')).toBe(true);
    expect(second.hasAttribute('data-play')).toBe(false);
  });

  it('mount_withReducedMotion_leavesTheSceneAlone', () => {
    motion(false);
    topAt(1400);
    const { getByTestId } = render(<Scene />);

    expect(getByTestId('scene').getAttribute('data-play')).toBe('');
    expect(observed).toHaveLength(0);
  });
});
