import { paragraphsText } from '@/features/approvals/lib/approval-model';

export function plainTextOf(body: string): string {
  const paragraphs = paragraphsText(body);
  if (paragraphs) return paragraphs;
  const parsed = new DOMParser().parseFromString(body, 'text/html');
  parsed.querySelectorAll('br').forEach((node) => node.replaceWith('\n'));
  parsed.querySelectorAll('p, div, h1, h2, h3, li').forEach((node) => node.append('\n\n'));
  return (parsed.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}
