import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextControl } from '../next-control';

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

function scopeOf(html: string): HTMLElement {
  document.body.innerHTML = `<section>${html}</section>`;
  return document.querySelector('section')!;
}
const nextOf = (html: string, decision = false) => {
  const next = nextControl(scopeOf(html), decision);
  return next && [next.element.id, next.kind];
};

describe('nextControl', () => {
  it('points at the first field asked for that is still empty', () => {
    expect(nextOf('<input id="a" required value="x"><input id="b" aria-required="true"><button id="s" type="submit"></button>')).toEqual(['b', 'fill']);
  });

  it('points at the button once the fields are filled', () => {
    expect(nextOf('<input id="a" required value="x"><button id="s" type="submit"></button>')).toEqual(['s', 'press']);
  });

  it('points at the first empty field while the button is off, although nothing says it is asked for', () => {
    expect(nextOf('<select id="a"><option value=""></option></select><button id="s" type="submit" disabled></button>')).toEqual(['a', 'choose']);
  });

  it('points at a refused field although it is filled', () => {
    expect(nextOf('<input id="a" aria-invalid="true" value="x"><button id="s" type="submit"></button>')).toEqual(['a', 'fill']);
  });

  it('points at the area of a file that is missing, and at a box to tick', () => {
    expect(nextOf('<div id="f" data-guide-required="true"><input type="file"></div>')).toEqual(['f', 'file']);
    expect(nextOf('<input id="c" type="checkbox" required>')).toEqual(['c', 'tick']);
  });

  it('starts from the button the part names, while it can be pressed', () => {
    expect(nextOf('<button id="a"></button><button id="b" data-guide-step></button>')).toEqual(['b', 'press']);
    expect(nextOf('<button id="a" disabled data-guide-step></button><button id="b" data-guide-step></button>')).toEqual(['b', 'press']);
  });

  it('shows where to decide without suggesting an answer', () => {
    expect(nextOf('<div id="answers"><button>No</button><button class="cz-primary-action">Sì</button></div>', true)).toEqual(['answers', 'decide']);
  });

  it('says nothing while the work is being saved, or when more than one button could be the one', () => {
    expect(nextOf('<button type="submit" aria-busy="true" aria-disabled="true"></button>')).toBeNull();
    expect(nextOf('<button></button><button></button>')).toBeNull();
  });
});
