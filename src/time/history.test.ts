import { describe, expect, it } from 'vitest';
import { captureDate, localReleases, pdokYears, stepFor, waybackReleases } from './history';

const layer = (name: string) => `<Layer><ows:Title>x</ows:Title><ows:Identifier>${name}</ows:Identifier></Layer>`;

describe('PDOK years', () => {
  it('takes one layer per year from the capabilities, the sharpest there is, oldest first', () => {
    const xml = ['Actueel_orthoHR', '2026_orthoHR', '2026_quickortho25', '2021_orthoHR', '2016_ortho25', '2025_ortho25', '2025_orthoHR'].map(layer).join('');
    expect(pdokYears(`<Capabilities><Contents>${xml}</Contents></Capabilities>`)).toEqual([
      { date: '2016-12-31', label: '2016', layer: '2016_ortho25' },
      { date: '2021-12-31', label: '2021', layer: '2021_orthoHR' },
      { date: '2025-12-31', label: '2025', layer: '2025_orthoHR' },
      { date: '2026-12-31', label: '2026', layer: '2026_orthoHR' },
    ]);
  });
});

const config = {
  '10': { itemTitle: 'World Imagery (Wayback 2014-02-20)', metadataLayerUrl: 'https://meta/a' },
  '30': { itemTitle: 'World Imagery (Wayback 2020-01-08)', metadataLayerUrl: 'https://meta/c' },
  '20': { itemTitle: 'World Imagery (Wayback 2016-05-01)', metadataLayerUrl: 'https://meta/b' },
};

describe('Wayback releases', () => {
  const releases = waybackReleases(config);

  it('are listed by release date', () => {
    expect(releases.map((r) => [r.date, r.id])).toEqual([['2014-02-20', 10], ['2016-05-01', 20], ['2020-01-08', 30]]);
  });

  it('are reduced to the ones that changed this spot', async () => {
    // The newest release repeats the middle one here.
    const holds: Record<number, number> = { 30: 20, 20: 20, 10: 10 };
    const asked: number[] = [];
    const local = await localReleases(releases, (id) => (asked.push(id), Promise.resolve({ data: [1], select: [holds[id]!] })));
    expect(local.map((r) => r.id)).toEqual([10, 20]);
    expect(asked).toEqual([30, 10]);
  });

  it('skips releases without a tile here', async () => {
    const local = await localReleases(releases, (id) => Promise.resolve({ data: [id === 30 ? 0 : 1] }));
    expect(local.map((r) => r.id)).toEqual([10, 20]);
  });

  it('gives the capture date the metadata knows', async () => {
    let url = '';
    const date = await captureDate(releases[0]!, 2.3, 48.9, 16, (u) => ((url = u), Promise.resolve({ features: [{ attributes: { SRC_DATE2: 1744416000000 } }] })));
    expect(date).toBe('2025-04-12');
    expect(url).toContain('https://meta/a/7/query?');
    expect(await captureDate(releases[0]!, 0, 0, 16, () => Promise.resolve({ features: [] }))).toBeUndefined();
  });
});

describe('stepFor', () => {
  const steps = [{ date: '2016-12-31' }, { date: '2019-12-31' }, { date: '2021-12-31' }];
  it('takes the latest step up to the chosen date, or the first there is', () => {
    expect(stepFor(steps, '2020-06-01')).toBe(steps[1]);
    expect(stepFor(steps, '2021-12-31')).toBe(steps[2]);
    expect(stepFor(steps, '2010-01-01')).toBe(steps[0]);
    expect(stepFor([], '2010-01-01')).toBeUndefined();
  });
});
