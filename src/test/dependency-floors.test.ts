import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface LockedPackage {
  version?: string;
}

interface LockedCopy {
  path: string;
  version: string;
}

const readJson = <T>(file: string): T => JSON.parse(readFileSync(resolve(process.cwd(), file), 'utf8')) as T;

const lockfile = readJson<{ packages: Record<string, LockedPackage> }>('package-lock.json');
const manifest = readJson<{ dependencies: Record<string, string>; devDependencies: Record<string, string> }>('package.json');

// The first patched release on each affected line. A greater major is not that fix: ws 8.22.x is still
// inside the advisory patched by 8.23.0, and react-router 8.5.0 is still inside the one patched by 8.5.1.
// A lockfile merged from an older branch brings the vulnerable release back without any other check failing,
// and `npm audit` in CI only blocks on critical advisories. Every copy counts, nested ones included.
const FLOORS: Readonly<Record<string, readonly string[]>> = {
  axios: ['1.21.0'],
  'react-router': ['7.18.5', '8.5.1'],
  'react-router-dom': ['7.18.5'],
  dompurify: ['3.5.0'],
  i18next: ['26.3.4', '27.0.0'],
  zod: ['4.6.6'],
  '@vercel/functions': ['3.12.1', '4.0.0'],
  'cross-spawn': ['7.1.1'],
  postcss: ['8.5.23'],
  nanoid: ['3.3.18'],
  'source-map-js': ['1.2.2'],
  lodash: ['4.18.0'],
  'lodash-es': ['4.18.0'],
  moment: ['2.31.0'],
  ws: ['7.5.14', '8.23.0'],
  'follow-redirects': ['1.16.0'],
  'form-data': ['4.0.6'],
  vite: ['8.1.6'],
  // Installed from the SheetJS tarball, so neither npm audit nor Dependabot sees it.
  xlsx: ['0.20.2'],
};

function versionParts(version: string): number[] {
  return version
    .split(/[-+]/)[0]
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0);
}

const isPrerelease = (version: string) => /^[^+]*-/.test(version);

function isAtLeast(version: string, floor: string): boolean {
  const have = versionParts(version);
  const need = versionParts(floor);
  // Advisories are patched per release line. 8.0.0 is not a fix for a 7.x floor.
  if ((have[0] ?? 0) !== (need[0] ?? 0)) return false;
  for (let i = 1; i < Math.max(have.length, need.length); i++) {
    const difference = (have[i] ?? 0) - (need[i] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return !isPrerelease(version) || isPrerelease(floor);
}

function meetsFloor(version: string, floors: readonly string[]): boolean {
  return floors.some((floor) => isAtLeast(version, floor));
}

function lowestDeclaredVersion(range: string): string | undefined {
  return /^[\^~]?(\d+\.\d+\.\d+)$/.exec(range)?.[1] ?? /-(\d+\.\d+\.\d+)\.tgz$/.exec(range)?.[1];
}

function lockedCopies(packages: Record<string, LockedPackage>, name: string): LockedCopy[] {
  return Object.entries(packages)
    .filter(([path]) => path === `node_modules/${name}` || path.endsWith(`/node_modules/${name}`))
    .map(([path, entry]) => ({ path, version: entry.version ?? '' }));
}

function copiesBelowFloor(
  packages: Record<string, LockedPackage>,
  floors: Readonly<Record<string, readonly string[]>>,
): LockedCopy[] {
  return Object.entries(floors).flatMap(([name, lines]) =>
    lockedCopies(packages, name).filter((copy) => !meetsFloor(copy.version, lines)),
  );
}

const declared = { ...manifest.dependencies, ...manifest.devDependencies };
const declaredWithFloor = Object.keys(FLOORS).filter((name) => name in declared);

describe('dependency floors', () => {
  it.each(Object.entries(FLOORS))('lockfile_%s_everyCopyIsAtLeast_%s', (name, floors) => {
    expect(copiesBelowFloor(lockfile.packages, { [name]: floors })).toEqual([]);
  });

  it.each(declaredWithFloor)('manifest_%s_isLockedAndItsRangeStartsAtTheFloor', (name) => {
    const lowest = lowestDeclaredVersion(declared[name]);

    expect(lockedCopies(lockfile.packages, name).length).toBeGreaterThan(0);
    expect(lowest).toBeDefined();
    expect(meetsFloor(lowest ?? '0.0.0', FLOORS[name])).toBe(true);
  });

  it('copiesBelowFloor_nestedCopyUnderTheFloor_isReported', () => {
    const packages = {
      '': { version: '0.0.0' },
      'node_modules/zod': { version: '4.6.7' },
      'node_modules/@vercel/cli-config/node_modules/zod': { version: '4.1.11' },
      'node_modules/zod-to-json-schema': { version: '1.0.0' },
    };

    expect(copiesBelowFloor(packages, { zod: ['4.6.6'] })).toEqual([
      { path: 'node_modules/@vercel/cli-config/node_modules/zod', version: '4.1.11' },
    ]);
  });

  it('copiesBelowFloor_transitivePackageNoLongerInstalled_passes', () => {
    expect(copiesBelowFloor({ 'node_modules/axios': { version: '1.22.0' } }, { 'follow-redirects': ['1.16.0'] })).toEqual([]);
  });

  it('copiesBelowFloor_vulnerableReleaseOnAnotherLine_isReported', () => {
    const packages = {
      'node_modules/axios': { version: '1.20.0' },
      'node_modules/react-router': { version: '8.5.0' },
      'node_modules/ws': { version: '8.22.0' },
      'node_modules/@microsoft/signalr/node_modules/ws': { version: '7.5.14' },
    };

    expect(
      copiesBelowFloor(packages, {
        axios: ['1.21.0'],
        'react-router': ['7.18.5', '8.5.1'],
        ws: ['7.5.14', '8.23.0'],
      }),
    ).toEqual([
      { path: 'node_modules/axios', version: '1.20.0' },
      { path: 'node_modules/react-router', version: '8.5.0' },
      { path: 'node_modules/ws', version: '8.22.0' },
    ]);
  });

  it.each([
    ['1.10.0', '1.9.0', true],
    ['1.9.9', '1.10.0', false],
    ['1.20.0', '1.21.0', false],
    ['1.21.0', '1.21.0', true],
    ['8.23.1', '7.5.14', false],
    ['8.22.9', '8.23.0', false],
    ['8.23.0', '8.23.0', true],
    ['7.5.13', '7.5.14', false],
    ['7.18.5', '7.18.5', true],
    ['8.5.0', '7.18.5', false],
    ['8.5.0', '8.5.1', false],
    ['8.5.1', '8.5.1', true],
    ['26.3.4-beta.1', '26.3.4', false],
    ['26.3.5-beta.1', '26.3.4', true],
  ])('isAtLeast_%s_against_%s_is_%s', (version, floor, expected) => {
    expect(isAtLeast(version, floor)).toBe(expected);
  });
});
