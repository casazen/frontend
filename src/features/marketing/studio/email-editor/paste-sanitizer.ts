// Ported from @react-email/editor 1.8.14 (src/utils/paste-sanitizer.ts), which does not export it. Unlike the library's paste handler, it
// runs on every paste through `transformPastedHTML`, a single pasted paragraph included.
//
// Copyright 2026 Plus Five Five, Inc
//
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
// "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
// distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
// the following conditions:
//
// The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
// MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
// CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
// SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
import { isAllowedLink } from './link-rules';

const EDITOR_CLASS_PATTERN = /class="[^"]*node-/;
const FORBIDDEN_TAGS = ['script', 'iframe', 'object', 'embed', 'meta', 'base'];
const URL_ATTRIBUTES = ['href', 'src'];
const PRESERVED_ATTRIBUTES: Record<string, string[]> = {
  a: ['href', 'target', 'rel'],
  img: ['src', 'alt', 'width', 'height'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan', 'scope'],
  table: ['border', 'cellpadding', 'cellspacing'],
  '*': ['id'],
};

function isSafeUrl(value: string, allowDataImage: boolean): boolean {
  // The URL parser drops tab and newline inside a scheme, so `java\tscript:` is still a script URL. Anything else has to be a link the
  // server keeps (https or mailto); an image may also be a data image.
  const normalized = value.trim().replaceAll('\t', '').replaceAll('\n', '').replaceAll('\r', '');
  if (allowDataImage && /^data:image\//i.test(normalized)) return true;
  return isAllowedLink(normalized);
}

function sanitizeElement(element: Element): void {
  const allowed = new Set([...(PRESERVED_ATTRIBUTES[element.tagName.toLowerCase()] ?? []), ...PRESERVED_ATTRIBUTES['*']]);
  for (const attribute of Array.from(element.attributes)) {
    if (attribute.name.startsWith('data-') || !allowed.has(attribute.name)) element.removeAttribute(attribute.name);
  }
}

function sanitizeNode(node: Node): void {
  if (node.nodeType === Node.ELEMENT_NODE) sanitizeElement(node as Element);
  for (const child of Array.from(node.childNodes)) sanitizeNode(child);
}

export function sanitizePastedHtml(html: string): string {
  const document = new DOMParser().parseFromString(html, 'text/html');
  for (const tag of FORBIDDEN_TAGS) for (const element of Array.from(document.body.getElementsByTagName(tag))) element.remove();
  for (const element of Array.from(document.body.querySelectorAll('[href], [src]'))) {
    const allowDataImage = element.tagName.toLowerCase() === 'img';
    for (const attribute of URL_ATTRIBUTES) {
      const value = element.getAttribute(attribute);
      if (value !== null && !isSafeUrl(value, allowDataImage)) element.removeAttribute(attribute);
    }
  }
  // A copy from the editor itself keeps its attributes, so its blocks come back as they were; anything else keeps only plain markup.
  if (!EDITOR_CLASS_PATTERN.test(html)) sanitizeNode(document.body);
  return document.body.innerHTML;
}
