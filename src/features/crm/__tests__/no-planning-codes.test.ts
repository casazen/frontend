import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

const CRM_OR_MARKETING = /crm|marketing/i;

const PLANNING_CODE = /\b(E[0-9]{2}\/F[0-9]{2}|NF-[0-9]+|CRM-[0-9]+|PO-[0-9]+|AC-NF[0-9]+|ADR-[0-9]+|Q1-[0-9]+|DEB-[0-9]+)|docs\/runbooks\//;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

describe('the CRM and marketing code says why, never which planning item or runbook path', () => {
  it('has no planning code and no runbook path', () => {
    const files = sourceFiles(join(ROOT, 'src'))
      .map((path) => relative(ROOT, path).replaceAll('\\', '/'))
      .filter((path) => CRM_OR_MARKETING.test(path));
    expect(files).toContain('src/api/crm.api.ts');
    expect(files).toContain('src/features/public-marketing/welcome-page.tsx');

    const offending = files.flatMap((path) =>
      readFileSync(join(ROOT, path), 'utf8')
        .split('\n')
        .flatMap((line, index) => (PLANNING_CODE.test(line) ? [`${path}:${index + 1}: ${line.trim()}`] : [])),
    );

    expect(offending).toEqual([]);
  });
});
