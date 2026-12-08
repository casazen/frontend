import { describe, expect, it } from 'vitest';
import { sanitizePastedHtml } from '../paste-sanitizer';

describe('sanitizePastedHtml', () => {
  it('removes scripts, frames and javascript links, and the styles and classes of a page pasted from outside', () => {
    const clean = sanitizePastedHtml(
      '<p class="x" style="color:red" data-track="1">Ciao <a href="javascript:alert(1)" onclick="x()">qui</a></p><script>alert(1)</script><iframe src="https://evil.example"></iframe><img src="data:text/html,x" alt="a">',
    );
    expect(clean).toBe('<p>Ciao <a>qui</a></p><img alt="a">');
  });

  it('sanitizes a single pasted paragraph too, and keeps safe links and images', () => {
    expect(sanitizePastedHtml('<p style="font-size:40px"><a href="https://villa.example" target="_blank" class="btn">Villa</a></p>')).toBe(
      '<p><a href="https://villa.example" target="_blank">Villa</a></p>',
    );
    expect(sanitizePastedHtml('<img src="data:image/png;base64,AAAA" width="10">')).toBe('<img src="data:image/png;base64,AAAA" width="10">');
  });

  it('drops links the e-mail would lose, including a script url with a tab or a newline in the scheme', () => {
    expect(sanitizePastedHtml('<a href="java\tscript:alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizePastedHtml('<a href="java\nscript:alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizePastedHtml('<a href="http://x.it">x</a>')).toBe('<a>x</a>');
    expect(sanitizePastedHtml('<a href="//evil.example/x">x</a>')).toBe('<a>x</a>');
    expect(sanitizePastedHtml('<a href="mailto:info@villa.example">x</a>')).toBe('<a href="mailto:info@villa.example">x</a>');
    expect(sanitizePastedHtml('<img src="https://img.example/a.png" alt="a">')).toBe('<img src="https://img.example/a.png" alt="a">');
    expect(sanitizePastedHtml('<img src="http://img.example/a.png" alt="a">')).toBe('<img alt="a">');
    expect(sanitizePastedHtml('<img src="java\tscript:alert(1)" alt="a">')).toBe('<img alt="a">');
  });

  it('keeps the attributes of a copy from the editor itself, still without scripts', () => {
    expect(sanitizePastedHtml('<p class="node-paragraph" style="margin:0">Ciao</p><script>x()</script>')).toBe('<p class="node-paragraph" style="margin:0">Ciao</p>');
  });
});
